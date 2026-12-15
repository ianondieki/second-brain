"""Clerk sign-in and sign-up (REQ-AUTH-03, D-74): Clerk proves who the person is once; Bridge issues the session.

The web app signs the person in with Clerk's components, takes the 60-second Clerk session token (a JWT) and posts it
to ``POST /api/auth/clerk/exchange``. This module checks the token and decides what it may reach; the router then sets
the ordinary Bridge session cookie, and the web app ends the Clerk session. No other route accepts a Clerk token, so
every rule of ``bridge.auth.deps`` (Postgres sessions, CSRF, tenancy, MFA pending, ADR-002 step-up) stays as it is.

Token checks (Clerk "Manual JWT verification"): RS256 only, the key chosen by ``kid`` from the issuer's JWKS
(``{CLERK_ISSUER}/.well-known/jwks.json``), ``iss`` equal to ``CLERK_ISSUER``, ``azp`` one of the allowed web origins,
``exp``, ``nbf``, ``iat`` and ``sub`` required (5 s leeway). The address comes from Clerk's Backend API
(``GET /v1/users/{sub}`` with ``CLERK_SECRET_KEY``), never from the browser: only a primary address Clerk marks
``verified`` is used. Account rules mirror REQ-AUTH-02 rules 2 and 3 (``bridge.auth.identities``) without an identity
row (no ``auth_provider`` value, so no migration):

1. No verified primary address: refused (``clerk_email_unverified``), whether or not an account exists.
2. An active account with that address and a verified address is signed in as an emailed link would sign it in (MFA
   pending when TOTP is on). An account whose address is unverified gets a link instead; a suspended one is refused.
3. No account: ``login`` answers ``clerk_no_account``; ``signup`` creates one with the form's choices, its address
   verified by Clerk, and signs it in.

All HTTP goes through httpx, so tests use respx fakes and the egress guard stays armed (AC-SEC-5). Tokens, keys and
Clerk's answers are never logged; logs carry the stage and the error type only.
"""

from __future__ import annotations

import asyncio
import time
import unicodedata
from dataclasses import dataclass, field
from datetime import timedelta
from typing import Any, Literal
from urllib.parse import quote, urlsplit

import httpx
import jwt
from sqlalchemy.ext.asyncio import AsyncSession

from bridge import clock
from bridge.audit.service import record as audit
from bridge.auth import service, sessions, throttle
from bridge.auth.mailer import PendingEmail
from bridge.auth.models import User
from bridge.auth.schemas import OAuthSignup
from bridge.config import Settings
from bridge.db import bind_tenant
from bridge.logging import get_logger
from bridge.models.enums import UserStatus
from bridge.notifications.email import is_mailbox
from bridge.profiles.consents import consents_version

HTTP_TIMEOUT_SECONDS = 10.0
LEEWAY_SECONDS = 5
MAX_TOKEN_CHARS = 8192
MAX_NAME_CHARS = 120  # users.display_name
JWKS_TTL_SECONDS = 3600.0
JWKS_REFETCH_MIN_SECONDS = 30.0  # a fetch is tried at most this often (key rotation or an outage, not a flood)
JWKS_MAX_STALE_SECONDS = 24 * 3600.0  # cached keys outlive a failed refetch this long, then the exchange answers 503
REQUESTS_PER_IP_PER_MINUTE = 10
SESSION_REUSE_WINDOW = timedelta(days=1)  # each Clerk session is traded once; the page ends it at once anyway
ALGORITHMS = ["RS256"]

log = get_logger("bridge.auth.clerk")


class ClerkError(Exception):
    """A refused exchange; ``code`` is the stable API error code."""

    def __init__(self, code: str, status: int) -> None:
        super().__init__(code)
        self.code = code
        self.status = status


@dataclass(frozen=True, slots=True)
class ClerkConfig:
    issuer: str
    secret_key: str = field(repr=False)
    api_url: str
    authorized_parties: frozenset[str]


@dataclass(frozen=True, slots=True)
class VerifiedToken:
    subject: str  # the Clerk user id (``sub``)
    session_id: str  # the Clerk session id (``sid``)


@dataclass(frozen=True, slots=True)
class ClerkUser:
    subject: str
    email: str | None  # the primary address, only when Clerk verified it
    display_name: str | None = field(repr=False)


@dataclass(slots=True)
class Outcome:
    """A session to set (signed in), or none: the owner of an unverified account was emailed a link."""

    session: sessions.LiveSession | None = None
    mfa_required: bool = False
    pending: list[PendingEmail] = field(default_factory=list)


def _origin(url: str) -> str:
    parts = urlsplit(url.strip())
    return f"{parts.scheme}://{parts.netloc}".lower()


def configured(settings: Settings) -> ClerkConfig | None:
    """The Clerk settings when both the secret key and the issuer are set, else None (the exchange answers 404)."""
    secret = settings.clerk_secret_key.get_secret_value().strip() if settings.clerk_secret_key else ""
    issuer = (settings.clerk_issuer or "").strip().rstrip("/")
    if not secret or not issuer:
        return None
    parties = [p for p in (settings.clerk_authorized_parties or "").split(",") if p.strip()]
    allowed = frozenset(_origin(p) for p in (parties or [settings.public_base_url]))
    return ClerkConfig(issuer, secret, settings.clerk_api_url.rstrip("/"), allowed)


# ------------------------------------------------------------------------------------------------ HTTP


async def _get_json(url: str, stage: str, headers: dict[str, str] | None = None) -> Any:
    try:
        async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS, follow_redirects=False) as http:
            response = await http.get(url, headers={"Accept": "application/json", **(headers or {})})
    except httpx.HTTPError as exc:  # no network, DNS, TLS, timeouts: the type only, never the message
        log.warning("auth.clerk_unreachable", stage=stage, error_type=type(exc).__name__)
        raise ClerkError("clerk_unavailable", 503) from None
    if not response.is_success:
        log.warning("auth.clerk_refused", stage=stage, status=response.status_code)
        raise ClerkError("clerk_unavailable", 503)
    try:
        return response.json()
    except ValueError:
        raise ClerkError("clerk_unavailable", 503) from None


@dataclass(slots=True)
class _Keys:
    keys: dict[str, Any] = field(default_factory=dict)
    fetched_at: float = float("-inf")  # last successful fetch
    tried_at: float = float("-inf")  # last fetch attempt, successful or not (the refetch pause counts from here)
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)  # one fetch at a time per issuer


_JWKS: dict[str, _Keys] = {}


def reset_key_cache() -> None:
    """Forget every cached JWKS (tests; a rotated key is otherwise picked up on its first unknown ``kid``)."""
    _JWKS.clear()


async def _fetch_keys(config: ClerkConfig) -> dict[str, Any]:
    body = await _get_json(f"{config.issuer}/.well-known/jwks.json", "jwks")
    found: dict[str, Any] = {}
    entries = body.get("keys") if isinstance(body, dict) else None
    for jwk in entries if isinstance(entries, list) else []:
        if not isinstance(jwk, dict) or jwk.get("kty") != "RSA" or not isinstance(jwk.get("kid"), str):
            continue
        if jwk.get("use", "sig") != "sig":
            continue
        try:
            found[jwk["kid"]] = jwt.PyJWK(jwk, algorithm="RS256").key
        except jwt.PyJWTError:
            continue
    return found


async def _key_for(config: ClerkConfig, kid: str) -> Any:
    """The verification key for ``kid``.

    Fresh cached keys answer without a lock. Otherwise one request per issuer fetches (the lock), at most once per
    ``JWKS_REFETCH_MIN_SECONDS`` whether the fetch worked or not, so neither unknown ``kid`` values nor a Clerk outage
    turn into a flood of fetches. When a refetch fails, keys fetched within ``JWKS_MAX_STALE_SECONDS`` keep working.
    """
    cache = _JWKS.setdefault(config.issuer, _Keys())
    if kid in cache.keys and time.monotonic() - cache.fetched_at <= JWKS_TTL_SECONDS:
        return cache.keys[kid]
    async with cache.lock:
        now = time.monotonic()
        wanted = kid not in cache.keys or now - cache.fetched_at > JWKS_TTL_SECONDS
        if wanted and now - cache.tried_at > JWKS_REFETCH_MIN_SECONDS:
            cache.tried_at = now
            try:
                cache.keys = await _fetch_keys(config)
                cache.fetched_at = now
            except ClerkError:
                if kid not in cache.keys or now - cache.fetched_at > JWKS_MAX_STALE_SECONDS:
                    raise
                log.warning("auth.clerk_keys_kept", stage="jwks")
        if now - cache.fetched_at > JWKS_MAX_STALE_SECONDS:
            raise ClerkError("clerk_unavailable", 503)  # never fetched, or too long without a fetch
        key = cache.keys.get(kid)
    if key is None:
        raise ClerkError("clerk_token_invalid", 401)
    return key


# ------------------------------------------------------------------------------------------------ token


async def verify_token(config: ClerkConfig, token: str) -> VerifiedToken:
    """The Clerk user and session of a valid session token; raises ``ClerkError`` otherwise."""
    if not token or len(token) > MAX_TOKEN_CHARS:
        raise ClerkError("clerk_token_invalid", 401)
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError:
        raise ClerkError("clerk_token_invalid", 401) from None
    kid = header.get("kid")
    if header.get("alg") not in ALGORITHMS or not isinstance(kid, str) or not kid:
        raise ClerkError("clerk_token_invalid", 401)
    key = await _key_for(config, kid)
    try:
        claims = jwt.decode(
            token,
            key,
            algorithms=ALGORITHMS,
            issuer=config.issuer,
            leeway=LEEWAY_SECONDS,
            options={"require": ["exp", "nbf", "iat", "iss", "sub", "sid"], "verify_aud": False},
        )
    except jwt.PyJWTError as exc:
        log.info("auth.clerk_token_refused", reason=type(exc).__name__)
        raise ClerkError("clerk_token_invalid", 401) from None
    azp = claims.get("azp")
    if not isinstance(azp, str) or _origin(azp) not in config.authorized_parties:
        log.info("auth.clerk_token_refused", reason="azp")
        raise ClerkError("clerk_token_invalid", 401)
    subject = claims.get("sub")
    if not isinstance(subject, str) or not subject.startswith("user_") or len(subject) > 255:
        raise ClerkError("clerk_token_invalid", 401)
    session_id = claims.get("sid")
    if not isinstance(session_id, str) or not session_id.startswith("sess_") or len(session_id) > 255:
        raise ClerkError("clerk_token_invalid", 401)
    return VerifiedToken(subject, session_id)


async def check_session(config: ClerkConfig, verified: VerifiedToken) -> None:
    """The token's Clerk session must still be active and belong to its user (Backend API ``GET /v1/sessions/{sid}``).

    A token is a stateless 60-second credential; this refuses one minted for a session the page already ended, which
    matters when someone else holds the same Clerk client (a fixed development browser, security review round 2).
    """
    body = await _get_json(
        f"{config.api_url}/v1/sessions/{quote(verified.session_id, safe='')}",
        "session",
        headers={"Authorization": f"Bearer {config.secret_key}"},
    )
    if not isinstance(body, dict) or body.get("id") != verified.session_id:
        raise ClerkError("clerk_unavailable", 503)
    if body.get("user_id") != verified.subject or body.get("status") != "active":
        log.info("auth.clerk_token_refused", reason="session")
        raise ClerkError("clerk_token_invalid", 401)


# ------------------------------------------------------------------------------------------------ user


def _mailbox(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    email = value.strip().lower()
    return email if is_mailbox(email) else None


def _display_name(*parts: object) -> str | None:
    """Printable text only (no control or bidi-override characters), whitespace collapsed, at most 120 characters."""
    text = " ".join(p for p in parts if isinstance(p, str))
    printable = "".join(ch for ch in text if not unicodedata.category(ch).startswith("C"))
    return " ".join(printable.split())[:MAX_NAME_CHARS].rstrip() or None


def parse_user(subject: str, body: Any) -> ClerkUser:
    """Clerk's user object: only the primary address counts, and only when its verification status is ``verified``."""
    if not isinstance(body, dict) or body.get("id") != subject:
        raise ClerkError("clerk_unavailable", 503)
    primary_id = body.get("primary_email_address_id")
    addresses = body.get("email_addresses")
    primary: dict[str, Any] | None = None
    if isinstance(addresses, list) and isinstance(primary_id, str):
        primary = next((a for a in addresses if isinstance(a, dict) and a.get("id") == primary_id), None)
    email = _mailbox(primary.get("email_address")) if primary is not None else None
    verification = primary.get("verification") if primary is not None else None
    verified = isinstance(verification, dict) and verification.get("status") == "verified"
    name = _display_name(body.get("first_name"), body.get("last_name")) or _display_name(body.get("username"))
    return ClerkUser(subject, email if verified else None, name)


async def fetch_user(config: ClerkConfig, subject: str) -> ClerkUser:
    body = await _get_json(
        f"{config.api_url}/v1/users/{quote(subject, safe='')}",
        "user",
        headers={"Authorization": f"Bearer {config.secret_key}"},
    )
    return parse_user(subject, body)


# ------------------------------------------------------------------------------------------------ rules


async def allow_request(db: AsyncSession, settings: Settings, ip: str) -> bool:
    """At most ``REQUESTS_PER_IP_PER_MINUTE`` exchanges a minute from one client IP; the caller commits."""
    keys = throttle.ip_keys(settings.secret_key.get_secret_value(), "clerk_exchange", ip)
    if await throttle.ip_blocked(db, keys, limit=REQUESTS_PER_IP_PER_MINUTE):
        log.info("auth.clerk_throttled")
        return False
    throttle.record(db, keys, succeeded=True)
    return True


async def spend_session(db: AsyncSession, settings: Settings, session_id: str) -> bool:
    """True the first time a token of this Clerk session is exchanged (an HMAC digest in the ledger); False after.

    Spending the session rather than the token also refuses a second, different token minted for the same session.
    """
    secret = settings.secret_key.get_secret_value()
    return await throttle.first_use(db, secret, "clerk_session", session_id, window=SESSION_REUSE_WINDOW)


def check_signup(settings: Settings, choices: OAuthSignup | None) -> OAuthSignup:
    """The email form's checks minus the address and password (Clerk supplies the address). Raises
    ``service.AuthError``, so the router answers with the same codes and words as the email signup."""
    if choices is None or not choices.accept_terms:
        raise service.AuthError("terms_not_accepted", 422)
    if choices.side == "org" and choices.org is None:
        raise service.AuthError("org_details_required", 422)
    service.refuse_session_only(choices.consents)
    if choices.consents and choices.consents_version is None:
        raise service.AuthError("consents_version_required", 422)
    if choices.consents_version is not None and choices.consents_version != consents_version(settings):
        raise service.AuthError("consent_text_changed", 409)
    return choices


async def _signed_in(
    db: AsyncSession, settings: Settings, user: User, user_agent: str | None, via: Literal["email", "signup"]
) -> Outcome:
    started = await service.start_session(db, settings, user, user_agent)
    await audit(
        db,
        "auth.clerk_login",
        actor_user_id=user.id,
        subject_type="user",
        subject_id=user.id,
        payload={"via": via},
    )
    return Outcome(session=started.session, mfa_required=started.mfa_required)


async def complete(
    db: AsyncSession,
    settings: Settings,
    person: ClerkUser,
    intent: Literal["login", "signup"],
    choices: OAuthSignup | None,
    *,
    ip: str,
    user_agent: str | None,
) -> Outcome:
    """Decide what a verified Clerk user may reach (rules in the module docstring). Raises ``ClerkError`` or
    ``service.AuthError``."""
    if person.email is None:
        raise ClerkError("clerk_email_unverified", 422)
    user = await service.user_by_email(db, person.email)
    if user is not None:
        if user.status != UserStatus.ACTIVE:
            raise ClerkError("clerk_failed", 403)
        if user.email_verified_at is None:
            # Both sides must have proven the address before it signs anyone in: the owner gets a link.
            return Outcome(pending=await service.request_magic_link(db, settings, user.email, ip))
        await bind_tenant(db, user_id=user.id)
        return await _signed_in(db, settings, user, user_agent, "email")
    if intent == "login":
        raise ClerkError("clerk_no_account", 409)
    checked = check_signup(settings, choices)
    account = service.NewAccount(
        email=person.email,
        display_name=person.display_name or person.email.partition("@")[0],
        locale=checked.locale,
        side=checked.side,
        org=checked.org,
        consents=checked.consents,
        method="clerk",
    )
    created = await service.create_account(db, settings, account, password_hash=None, verified_at=clock.utcnow())
    if created is None:  # a concurrent signup took the address first
        raise ClerkError("clerk_failed", 409)
    return await _signed_in(db, settings, created, user_agent, "signup")
