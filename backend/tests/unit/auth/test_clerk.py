"""REQ-AUTH-03: Clerk session-token checks and user parsing (``bridge.auth.clerk``) against respx fakes only.

Signature (RS256 by ``kid`` from the issuer's JWKS), pinned algorithm, issuer, authorised party, expiry, not-before,
required claims, size cap, key rotation, the verified-primary-address rule, configuration (both values or neither) and
Clerk being unreachable. Keys are generated here; no test reaches Clerk.
"""

from __future__ import annotations

import asyncio
import json
import time
from collections.abc import Iterator
from typing import Any

import httpx
import jwt
import pytest
import respx
from cryptography.hazmat.primitives.asymmetric import rsa
from pydantic import SecretStr, ValidationError

from bridge.auth import clerk
from bridge.config import Settings

ISSUER = "https://clerk.bridge.test"
JWKS_URL = f"{ISSUER}/.well-known/jwks.json"
API = "https://api.clerk.com"
WEB = "https://bridge.test"
SUBJECT = "user_2abcDEF"


def make_settings(**overrides: Any) -> Settings:
    values: dict[str, Any] = {
        "database_url": SecretStr("postgresql+psycopg://u:p@localhost/db"),
        "secret_key": SecretStr("s" * 40),
        "data_encryption_key": SecretStr("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="),
        "recovery_code_pepper": SecretStr("p" * 40),
        "public_base_url": WEB,
        "clerk_secret_key": SecretStr("sk_test_fake"),
        "clerk_issuer": ISSUER,
    }
    values.update(overrides)
    return Settings(**values)


def config(**overrides: Any) -> clerk.ClerkConfig:
    found = clerk.configured(make_settings(**overrides))
    assert found is not None
    return found


class Signer:
    def __init__(self, kid: str = "ins_key_1") -> None:
        self.kid = kid
        self.key = rsa.generate_private_key(public_exponent=65537, key_size=2048)

    def jwk(self) -> dict[str, Any]:
        public = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(self.key.public_key()))
        return {**public, "kid": self.kid, "use": "sig", "alg": "RS256"}

    def token(self, *, headers: dict[str, Any] | None = None, **claims: Any) -> str:
        now = int(time.time())
        body = {"iss": ISSUER, "sub": SUBJECT, "azp": WEB, "iat": now, "nbf": now - 1, "exp": now + 60, "sid": "sess_1"}
        body.update(claims)
        body = {k: v for k, v in body.items() if v is not None}
        return jwt.encode(body, self.key, algorithm="RS256", headers={"kid": self.kid, **(headers or {})})


@pytest.fixture(autouse=True)
def fresh_cache() -> Iterator[None]:
    clerk.reset_key_cache()
    yield
    clerk.reset_key_cache()


@pytest.fixture
def signer() -> Signer:
    return Signer()


def serve_keys(router: respx.MockRouter, *signers: Signer) -> respx.Route:
    return router.get(JWKS_URL).mock(return_value=httpx.Response(200, json={"keys": [s.jwk() for s in signers]}))


async def verify(token: str, **overrides: Any) -> str:
    return (await clerk.verify_token(config(**overrides), token)).subject


# ------------------------------------------------------------------ configuration


def test_clerk_is_off_unless_both_values_are_set() -> None:
    assert clerk.configured(make_settings(clerk_secret_key=None, clerk_issuer=None)) is None
    with pytest.raises(ValidationError, match="CLERK_SECRET_KEY and CLERK_ISSUER"):
        make_settings(clerk_issuer=None)
    with pytest.raises(ValidationError, match="CLERK_SECRET_KEY and CLERK_ISSUER"):
        make_settings(clerk_secret_key=None)


@pytest.mark.parametrize("env", ["staging", "production"])
@pytest.mark.parametrize(
    ("secret", "issuer"),
    [("sk_test_fake", ISSUER), ("sk_live_fake", "https://wise-owl-1.clerk.accounts.dev")],
    ids=["test-key", "dev-issuer"],
)
def test_a_development_instance_is_refused_outside_dev_and_test(env: str, secret: str, issuer: str) -> None:
    # A development instance takes its browser identity from a link (__clerk_db_jwt): security review round 2.
    with pytest.raises(ValidationError, match="Clerk production instance"):
        Settings.model_validate(
            {
                **make_settings().model_dump(),
                "app_env": env,
                "clerk_secret_key": SecretStr(secret),
                "clerk_issuer": issuer,
            }
        )


def test_a_development_instance_is_allowed_in_dev_and_test() -> None:
    assert clerk.configured(make_settings(app_env="dev", clerk_issuer="https://wise-owl-1.clerk.accounts.dev"))
    assert clerk.configured(make_settings(app_env="test"))


def test_the_issuer_must_be_https() -> None:
    with pytest.raises(ValidationError, match="CLERK_ISSUER must be an https"):
        make_settings(clerk_issuer="http://clerk.bridge.test")


def test_authorised_parties_default_to_the_web_origin() -> None:
    assert config().authorized_parties == frozenset({WEB})
    parties = config(clerk_authorized_parties="https://a.test/, https://B.test:8443/x")
    assert parties.authorized_parties == frozenset({"https://a.test", "https://b.test:8443"})


def test_the_secret_key_is_never_in_the_repr() -> None:
    assert "sk_test_fake" not in repr(config())


# ------------------------------------------------------------------ token checks


async def test_a_valid_token_names_its_user(signer: Signer) -> None:
    with respx.mock() as router:
        serve_keys(router, signer)
        assert await verify(signer.token()) == SUBJECT


class FromNow(int):
    """Seconds from the moment the test runs."""


@pytest.mark.parametrize(
    "claims",
    [
        {"iss": "https://evil.test"},
        {"azp": "https://evil.test"},
        {"azp": None},
        {"exp": FromNow(-60)},
        {"nbf": FromNow(60)},
        {"exp": None},
        {"nbf": None},
        {"iat": None},
        {"sub": None},
        {"sub": "org_123"},
        {"sid": None},
        {"sid": "client_123"},
    ],
    ids=[
        "issuer",
        "party",
        "no-party",
        "expired",
        "not-yet",
        "no-exp",
        "no-nbf",
        "no-iat",
        "no-sub",
        "not-a-user",
        "no-session",
        "not-a-session",
    ],
)
async def test_a_token_failing_a_check_is_refused(signer: Signer, claims: dict[str, Any]) -> None:
    now = int(time.time())  # times are set when the test runs, not when it is collected (a long suite outlives them)
    claims = {k: now + v if isinstance(v, FromNow) else v for k, v in claims.items()}
    with respx.mock() as router:
        serve_keys(router, signer)
        with pytest.raises(clerk.ClerkError) as caught:
            await verify(signer.token(**claims))
    assert (caught.value.code, caught.value.status) == ("clerk_token_invalid", 401)


async def test_a_token_signed_by_another_key_is_refused(signer: Signer) -> None:
    impostor = Signer(kid=signer.kid)  # same kid, different key
    with respx.mock() as router:
        serve_keys(router, signer)
        with pytest.raises(clerk.ClerkError, match="clerk_token_invalid"):
            await verify(impostor.token())


async def test_a_tampered_token_is_refused(signer: Signer) -> None:
    header, payload, signature = signer.token().split(".")
    claims = json.loads(jwt.utils.base64url_decode(payload))
    claims["sub"] = "user_someone_else"
    forged = jwt.utils.base64url_encode(json.dumps(claims).encode()).decode()
    with respx.mock() as router:
        serve_keys(router, signer)
        with pytest.raises(clerk.ClerkError, match="clerk_token_invalid"):
            await verify(f"{header}.{forged}.{signature}")


@pytest.mark.parametrize("alg", ["HS256", "none", "RS512"])
async def test_only_rs256_is_accepted(signer: Signer, alg: str) -> None:
    now = int(time.time())
    claims = {"iss": ISSUER, "sub": SUBJECT, "azp": WEB, "iat": now, "nbf": now, "exp": now + 60}
    if alg == "HS256":
        token = jwt.encode(claims, "x" * 32, algorithm="HS256", headers={"kid": signer.kid})
    elif alg == "RS512":
        token = jwt.encode(claims, signer.key, algorithm="RS512", headers={"kid": signer.kid})
    else:
        token = jwt.encode(claims, "", algorithm="none", headers={"kid": signer.kid})
    with respx.mock(assert_all_called=False) as router:
        keys = serve_keys(router, signer)
        with pytest.raises(clerk.ClerkError, match="clerk_token_invalid"):
            await verify(token)
    assert not keys.called  # refused before any key is fetched


async def test_oversized_and_malformed_tokens_are_refused_without_a_fetch() -> None:
    with respx.mock(assert_all_called=False) as router:
        keys = router.get(JWKS_URL).mock(return_value=httpx.Response(200, json={"keys": []}))
        for token in ("", "x" * (clerk.MAX_TOKEN_CHARS + 1), "not.a.jwt", "a.b"):
            with pytest.raises(clerk.ClerkError, match="clerk_token_invalid"):
                await verify(token)
    assert not keys.called


async def test_keys_are_cached_and_a_rotated_key_is_fetched_once(signer: Signer) -> None:
    rotated = Signer(kid="ins_key_2")
    with respx.mock() as router:
        route = serve_keys(router, signer)
        assert await verify(signer.token()) == SUBJECT
        assert await verify(signer.token()) == SUBJECT
        assert route.call_count == 1
        serve_keys(router, signer, rotated)
        clerk._JWKS[ISSUER].tried_at -= clerk.JWKS_REFETCH_MIN_SECONDS + 1  # past the refetch pause
        assert await verify(rotated.token()) == SUBJECT


async def test_an_unknown_kid_does_not_refetch_within_the_pause(signer: Signer) -> None:
    stranger = Signer(kid="ins_unknown")
    with respx.mock() as router:
        route = serve_keys(router, signer)
        assert await verify(signer.token()) == SUBJECT
        for _ in range(3):
            with pytest.raises(clerk.ClerkError, match="clerk_token_invalid"):
                await verify(stranger.token())
        assert route.call_count == 1


async def test_concurrent_exchanges_fetch_the_keys_once(signer: Signer) -> None:
    with respx.mock() as router:
        route = serve_keys(router, signer)
        results = await asyncio.gather(*(verify(signer.token()) for _ in range(8)))
    assert results == [SUBJECT] * 8
    assert route.call_count == 1


async def test_cached_keys_outlive_a_failed_refetch(signer: Signer) -> None:
    with respx.mock() as router:
        serve_keys(router, signer)
        assert await verify(signer.token()) == SUBJECT
    cache = clerk._JWKS[ISSUER]
    cache.fetched_at -= clerk.JWKS_TTL_SECONDS + 1  # stale: the next exchange refetches
    cache.tried_at = cache.fetched_at
    with respx.mock() as router:
        down = router.get(JWKS_URL).mock(side_effect=httpx.ConnectError("down"))
        assert await verify(signer.token()) == SUBJECT  # the refetch failed; the cached key still answers
        assert await verify(signer.token()) == SUBJECT
        assert down.call_count == 1  # and the refetch pause holds during the outage
    cache.fetched_at -= clerk.JWKS_MAX_STALE_SECONDS  # far too old now
    cache.tried_at -= clerk.JWKS_REFETCH_MIN_SECONDS + 1
    with respx.mock() as router:
        router.get(JWKS_URL).mock(side_effect=httpx.ConnectError("down"))
        with pytest.raises(clerk.ClerkError, match="clerk_unavailable"):
            await verify(signer.token())


async def test_an_outage_is_not_fetched_on_every_exchange(signer: Signer) -> None:
    with respx.mock() as router:
        down = router.get(JWKS_URL).mock(side_effect=httpx.ConnectError("down"))
        for _ in range(3):
            with pytest.raises(clerk.ClerkError, match="clerk_unavailable"):
                await verify(signer.token())
        assert down.call_count == 1


async def test_clerk_unreachable_is_503_not_a_crash(signer: Signer) -> None:
    with respx.mock() as router:
        router.get(JWKS_URL).mock(side_effect=httpx.ConnectError("down"))
        with pytest.raises(clerk.ClerkError) as caught:
            await verify(signer.token())
    assert (caught.value.code, caught.value.status) == ("clerk_unavailable", 503)


async def test_a_valid_token_names_its_session(signer: Signer) -> None:
    with respx.mock() as router:
        serve_keys(router, signer)
        verified = await clerk.verify_token(config(), signer.token())
    assert verified == clerk.VerifiedToken(SUBJECT, "sess_1")


# ------------------------------------------------------------------ the Clerk session


SESSION_URL = f"{API}/v1/sessions/sess_1"


async def test_an_active_session_of_the_user_passes() -> None:
    with respx.mock() as router:
        route = router.get(SESSION_URL).mock(
            return_value=httpx.Response(200, json={"id": "sess_1", "user_id": SUBJECT, "status": "active"})
        )
        await clerk.check_session(config(), clerk.VerifiedToken(SUBJECT, "sess_1"))
    assert route.calls.last.request.headers["Authorization"] == "Bearer sk_test_fake"


@pytest.mark.parametrize(
    "body",
    [
        {"id": "sess_1", "user_id": SUBJECT, "status": "ended"},
        {"id": "sess_1", "user_id": SUBJECT, "status": "revoked"},
        {"id": "sess_1", "user_id": "user_someone_else", "status": "active"},
    ],
    ids=["ended", "revoked", "other-user"],
)
async def test_a_session_ended_or_of_another_user_is_refused(body: dict[str, Any]) -> None:
    with respx.mock() as router:
        router.get(SESSION_URL).mock(return_value=httpx.Response(200, json=body))
        with pytest.raises(clerk.ClerkError) as caught:
            await clerk.check_session(config(), clerk.VerifiedToken(SUBJECT, "sess_1"))
    assert (caught.value.code, caught.value.status) == ("clerk_token_invalid", 401)


async def test_an_unexpected_session_answer_is_503() -> None:
    with respx.mock() as router:
        router.get(SESSION_URL).mock(return_value=httpx.Response(404, json={}))
        with pytest.raises(clerk.ClerkError, match="clerk_unavailable"):
            await clerk.check_session(config(), clerk.VerifiedToken(SUBJECT, "sess_1"))


# ------------------------------------------------------------------ the user's address


def clerk_user(status: str = "verified", **overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "id": SUBJECT,
        "primary_email_address_id": "idn_1",
        "email_addresses": [
            {"id": "idn_0", "email_address": "other@example.com", "verification": {"status": "verified"}},
            {"id": "idn_1", "email_address": " Dev@Example.com ", "verification": {"status": status}},
        ],
        "first_name": "Amani",
        "last_name": "Dev‮",
        "username": "amani",
    }
    body.update(overrides)
    return body


def test_only_a_verified_primary_address_counts() -> None:
    assert clerk.parse_user(SUBJECT, clerk_user()).email == "dev@example.com"
    assert clerk.parse_user(SUBJECT, clerk_user("unverified")).email is None
    assert clerk.parse_user(SUBJECT, clerk_user(primary_email_address_id=None)).email is None
    assert clerk.parse_user(SUBJECT, clerk_user(primary_email_address_id="idn_missing")).email is None
    assert clerk.parse_user(SUBJECT, clerk_user(email_addresses="x")).email is None


def test_the_display_name_is_printable_text() -> None:
    assert clerk.parse_user(SUBJECT, clerk_user()).display_name == "Amani Dev"
    nameless = clerk.parse_user(SUBJECT, clerk_user(first_name=None, last_name=None))
    assert nameless.display_name == "amani"


def test_a_user_object_for_someone_else_is_refused() -> None:
    with pytest.raises(clerk.ClerkError, match="clerk_unavailable"):
        clerk.parse_user(SUBJECT, clerk_user(id="user_other"))


async def test_the_user_is_read_with_the_secret_key() -> None:
    with respx.mock() as router:
        route = router.get(f"{API}/v1/users/{SUBJECT}").mock(return_value=httpx.Response(200, json=clerk_user()))
        found = await clerk.fetch_user(config(), SUBJECT)
    assert found.email == "dev@example.com"
    assert route.calls.last.request.headers["authorization"] == "Bearer sk_test_fake"


async def test_a_refusal_from_clerk_is_503() -> None:
    with respx.mock() as router:
        router.get(f"{API}/v1/users/{SUBJECT}").mock(return_value=httpx.Response(401, json={"errors": []}))
        with pytest.raises(clerk.ClerkError, match="clerk_unavailable"):
            await clerk.fetch_user(config(), SUBJECT)
