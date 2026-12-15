"""REQ-AUTH-03 through the API: ``POST /api/auth/clerk/exchange`` trades a Clerk session token for a Bridge session.

Clerk is a respx fake of its JWKS and Backend API (AC-SEC-5: the egress guard stays armed). Covers: off unless
configured, CSRF required, login and signup, the verified-address rules (no pre-hijacking through an unverified Clerk
address, no sign-in to an unverified Bridge account), TOTP accounts stay MFA-pending, one use per Clerk session (and an
ended session refused), the per-IP throttle, Clerk being down, and that the session issued is an ordinary Bridge session
(``/me``, logout).
"""

from __future__ import annotations

import json
import time
from collections.abc import AsyncIterator, Iterator
from typing import Any
from uuid import uuid4

import httpx
import jwt
import pytest
import respx
from cryptography.hazmat.primitives.asymmetric import rsa
from pydantic import SecretStr
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from bridge.auth import clerk
from bridge.config import Settings, get_settings
from bridge.profiles.consents import consents_version
from bridge.seed.reference import seed_all
from tests.integration.api import make_client, outbox, refresh_csrf
from tests.integration.test_oauth_flows import audit_trail, email_account, enrol_totp, last_link, me, new_ip

WEB = "https://web.test"
ISSUER = "https://clerk.web.test"
JWKS_URL = f"{ISSUER}/.well-known/jwks.json"
API = "https://api.clerk.com"
EXCHANGE = "/api/auth/clerk/exchange"
KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
KID = "ins_test_key"


def clerk_settings() -> Settings:
    return get_settings().model_copy(
        update={
            "public_base_url": WEB,
            "clerk_secret_key": SecretStr("sk_test_fake"),
            "clerk_issuer": ISSUER,
        }
    )


@pytest.fixture(scope="module", autouse=True)
async def seeded(owner_engine: AsyncEngine) -> None:
    async with owner_engine.begin() as conn:
        await seed_all(conn, get_settings())


@pytest.fixture(autouse=True)
def fresh_keys() -> Iterator[None]:
    clerk.reset_key_cache()
    yield
    clerk.reset_key_cache()


@pytest.fixture
async def client(app_engine: AsyncEngine) -> AsyncIterator[httpx.AsyncClient]:
    async with make_client(app_engine, settings=clerk_settings(), ip=new_ip()) as c:
        yield c


def address() -> str:
    return f"clerk-{uuid4().hex[:10]}@example.com"


def token(subject: str, **claims: Any) -> str:
    now = int(time.time())
    sid = f"sess_{uuid4().hex[:12]}"  # a new Clerk session per token unless the test names one
    body = {"iss": ISSUER, "sub": subject, "azp": WEB, "iat": now, "nbf": now - 1, "exp": now + 60, "sid": sid}
    body.update(claims)
    return jwt.encode(body, KEY, algorithm="RS256", headers={"kid": KID})


def fake_clerk(
    router: respx.MockRouter, subject: str, email: str, *, verified: bool = True, session_status: str = "active"
) -> respx.Route:
    jwk = {**json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(KEY.public_key())), "kid": KID, "use": "sig"}
    router.get(JWKS_URL).mock(return_value=httpx.Response(200, json={"keys": [jwk]}))

    def session(request: httpx.Request) -> httpx.Response:
        sid = request.url.path.rsplit("/", 1)[-1]
        return httpx.Response(200, json={"id": sid, "user_id": subject, "status": session_status})

    router.get(url__regex=rf"^{API}/v1/sessions/sess_[0-9a-f]+$").mock(side_effect=session)
    status = "verified" if verified else "unverified"
    user = {
        "id": subject,
        "primary_email_address_id": "idn_1",
        "email_addresses": [{"id": "idn_1", "email_address": email, "verification": {"status": status}}],
        "first_name": "Clerk",
        "last_name": "Person",
    }
    return router.get(f"{API}/v1/users/{subject}").mock(return_value=httpx.Response(200, json=user))


def choices(side: str = "developer", **overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "side": side,
        "accept_terms": True,
        "consents": {"marketing": False, "reminders": True},
        "consents_version": consents_version(get_settings()),
    }
    if side == "org":
        body["org"] = {"legal_name": "Clerk Org (fixture)", "kind": "company"}
    body.update(overrides)
    return body


async def exchange(
    client: httpx.AsyncClient,
    email: str,
    *,
    intent: str = "login",
    verified: bool = True,
    signup: dict[str, Any] | None = None,
    presented: str | None = None,
) -> httpx.Response:
    subject = f"user_{uuid4().hex[:12]}"
    body: dict[str, Any] = {"token": presented or token(subject), "intent": intent}
    if signup is not None:
        body["signup"] = signup
    with respx.mock(assert_all_called=False) as router:
        fake_clerk(router, subject, email, verified=verified)
        return await client.post(EXCHANGE, json=body)


async def user_count(owner_engine: AsyncEngine, email: str) -> int:
    async with owner_engine.connect() as conn:
        return int((await conn.execute(text("SELECT count(*) FROM users WHERE email = :e"), {"e": email})).scalar_one())


def code(response: httpx.Response) -> str:
    return str(response.json()["detail"]["code"])


def session_set(response: httpx.Response) -> bool:
    name = get_settings().session_cookie_name
    return any(h.startswith(f"{name}=") for h in response.headers.get_list("set-cookie"))


# ------------------------------------------------------------------ configuration and CSRF


async def test_the_exchange_is_404_when_clerk_is_not_configured(app_engine: AsyncEngine) -> None:
    async with make_client(app_engine, settings=get_settings(), ip=new_ip()) as plain:
        response = await plain.post(EXCHANGE, json={"token": "x" * 40})
    assert response.status_code == 404


async def test_the_exchange_needs_the_csrf_header(client: httpx.AsyncClient) -> None:
    del client.headers["X-CSRF-Token"]
    response = await exchange(client, address(), intent="signup", signup=choices())
    assert response.status_code == 403, response.text


# ------------------------------------------------------------------ signup and login


async def test_a_new_developer_signs_up_and_gets_an_ordinary_session(
    client: httpx.AsyncClient, owner_engine: AsyncEngine
) -> None:
    email = address()
    response = await exchange(client, email, intent="signup", signup=choices())
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["status"] == "signed_in"
    assert body["mfa_required"] is False
    assert body["user"]["email"] == email
    assert body["user"]["email_verified"] is True
    assert body["user"]["password_set"] is False
    assert body["user"]["display_name"] == "Clerk Person"
    assert (await me(client))["user"]["email"] == email
    trail = dict(await audit_trail(owner_engine, body["user"]["id"]))
    assert trail["auth.signup"]["method"] == "clerk"
    assert trail["auth.clerk_login"] == {"via": "signup"}
    # Logout ends it like any other session.
    assert (await client.post("/api/auth/logout")).status_code == 204
    await refresh_csrf(client)
    assert (await client.get("/api/auth/me")).status_code == 401


async def test_a_new_organisation_owner_signs_up(client: httpx.AsyncClient) -> None:
    response = await exchange(client, address(), intent="signup", signup=choices("org"))
    assert response.status_code == 200, response.text
    assert (await me(client))["memberships"], "the new organisation is the owner's"


@pytest.mark.parametrize(
    ("signup", "expected"),
    [
        (None, "terms_not_accepted"),
        ({"accept_terms": False}, "terms_not_accepted"),
        ({"side": "org", "org": None}, "org_details_required"),
        ({"consents_version": "stale"}, "consent_text_changed"),
    ],
)
async def test_signup_choices_are_checked_before_clerk_is_called(
    client: httpx.AsyncClient, owner_engine: AsyncEngine, signup: dict[str, Any] | None, expected: str
) -> None:
    email = address()
    subject = f"user_{uuid4().hex[:12]}"
    payload: dict[str, Any] = {"token": token(subject), "intent": "signup"}
    if signup is not None:
        payload["signup"] = choices(**signup)
    with respx.mock(assert_all_called=False) as router:
        route = fake_clerk(router, subject, email)
        response = await client.post(EXCHANGE, json=payload)
    assert response.status_code in (409, 422), response.text
    assert code(response) == expected
    assert not route.called
    assert await user_count(owner_engine, email) == 0


async def test_login_without_an_account_sends_the_person_to_signup(
    client: httpx.AsyncClient, owner_engine: AsyncEngine
) -> None:
    email = address()
    response = await exchange(client, email)
    assert response.status_code == 409
    assert code(response) == "clerk_no_account"
    assert await user_count(owner_engine, email) == 0
    assert not session_set(response)


async def test_an_existing_verified_account_signs_in_by_its_address(
    app_engine: AsyncEngine, owner_engine: AsyncEngine
) -> None:
    email = address()
    async with make_client(app_engine, settings=clerk_settings(), ip=new_ip()) as first:
        await email_account(first, email)
    async with make_client(app_engine, settings=clerk_settings(), ip=new_ip()) as browser:
        response = await exchange(browser, email)
        assert response.status_code == 200, response.text
        assert response.json()["user"]["password_set"] is True  # the same account, nothing replaced
        assert (await me(browser))["user"]["email"] == email
    assert await user_count(owner_engine, email) == 1


async def test_a_totp_account_is_signed_in_mfa_pending(app_engine: AsyncEngine) -> None:
    email = address()
    async with make_client(app_engine, settings=clerk_settings(), ip=new_ip()) as first:
        await email_account(first, email)
        await enrol_totp(first)
    async with make_client(app_engine, settings=clerk_settings(), ip=new_ip()) as browser:
        response = await exchange(browser, email)
        assert response.status_code == 200, response.text
        assert response.json()["mfa_required"] is True
        await refresh_csrf(browser)
        blocked = await browser.get("/api/me/identities")  # any CurrentSession route
        assert blocked.status_code == 401
        assert code(blocked) == "mfa_required"


# ------------------------------------------------------------------ verified-address rules


@pytest.mark.parametrize("intent", ["login", "signup"])
async def test_an_unverified_clerk_address_never_signs_in_or_creates(
    app_engine: AsyncEngine, owner_engine: AsyncEngine, intent: str
) -> None:
    victim = address()
    fresh = address()
    async with make_client(app_engine, settings=clerk_settings(), ip=new_ip()) as first:
        await email_account(first, victim)
    async with make_client(app_engine, settings=clerk_settings(), ip=new_ip()) as attacker:
        signup = choices() if intent == "signup" else None
        response = await exchange(attacker, victim, intent=intent, verified=False, signup=signup)
        assert response.status_code == 422
        assert code(response) == "clerk_email_unverified"
        assert (await attacker.get("/api/auth/me")).status_code == 401
        created = await exchange(attacker, fresh, intent="signup", verified=False, signup=choices())
        assert code(created) == "clerk_email_unverified"
    assert await user_count(owner_engine, fresh) == 0


async def test_an_unverified_bridge_account_gets_a_link_not_a_session(client: httpx.AsyncClient) -> None:
    email = address()
    body = {
        "email": email,
        "password": "correct horse battery staple",
        "display_name": "Unverified",
        "side": "developer",
        "accept_terms": True,
    }
    assert (await client.post("/api/auth/signup", json=body)).status_code == 202
    sent = len(outbox(client).outbox)
    response = await exchange(client, email)
    assert response.status_code == 200, response.text
    assert response.json() == {"status": "check_email", "user": None, "mfa_required": False}
    assert not session_set(response)
    assert len(outbox(client).outbox) == sent + 1
    assert last_link(client, email)


# ------------------------------------------------------------------ one use, throttle, outage


async def test_a_token_is_accepted_once(client: httpx.AsyncClient, app_engine: AsyncEngine) -> None:
    email = address()
    subject = f"user_{uuid4().hex[:12]}"
    presented = token(subject)
    with respx.mock(assert_all_called=False) as router:
        fake_clerk(router, subject, email)
        first = await client.post(EXCHANGE, json={"token": presented, "intent": "signup", "signup": choices()})
        assert first.status_code == 200, first.text
        async with make_client(app_engine, settings=clerk_settings(), ip=new_ip()) as thief:
            replay = await thief.post(EXCHANGE, json={"token": presented})
    assert replay.status_code == 401
    assert code(replay) == "clerk_token_invalid"


async def test_a_second_token_of_a_used_clerk_session_is_refused(
    client: httpx.AsyncClient, app_engine: AsyncEngine
) -> None:
    # Someone holding the same Clerk client (a fixed development browser) mints a new token for the session the
    # person just traded: a different token, the same session, refused (security review round 2).
    email = address()
    subject = f"user_{uuid4().hex[:12]}"
    with respx.mock(assert_all_called=False) as router:
        fake_clerk(router, subject, email)
        first = await client.post(
            EXCHANGE, json={"token": token(subject, sid="sess_0123abcd"), "intent": "signup", "signup": choices()}
        )
        assert first.status_code == 200, first.text
        async with make_client(app_engine, settings=clerk_settings(), ip=new_ip()) as thief:
            second = await thief.post(
                EXCHANGE, json={"token": token(subject, sid="sess_0123abcd", iat=int(time.time()))}
            )
    assert second.status_code == 401
    assert code(second) == "clerk_token_invalid"


async def test_a_token_of_an_ended_clerk_session_is_refused(
    client: httpx.AsyncClient, owner_engine: AsyncEngine
) -> None:
    email = address()
    subject = f"user_{uuid4().hex[:12]}"
    with respx.mock(assert_all_called=False) as router:
        fake_clerk(router, subject, email, session_status="ended")
        response = await client.post(EXCHANGE, json={"token": token(subject), "intent": "signup", "signup": choices()})
    assert response.status_code == 401
    assert code(response) == "clerk_token_invalid"
    assert await user_count(owner_engine, email) == 0


async def test_a_token_for_another_site_is_refused(client: httpx.AsyncClient) -> None:
    subject = f"user_{uuid4().hex[:12]}"
    response = await exchange(client, address(), presented=token(subject, azp="https://evil.test"))
    assert response.status_code == 401
    assert code(response) == "clerk_token_invalid"


async def test_exchanges_are_throttled_per_ip(client: httpx.AsyncClient) -> None:
    statuses = [(await exchange(client, address())).status_code for _ in range(clerk.REQUESTS_PER_IP_PER_MINUTE + 1)]
    assert statuses[:-1] == [409] * clerk.REQUESTS_PER_IP_PER_MINUTE
    assert statuses[-1] == 429


async def test_clerk_down_is_503_and_other_sign_ins_still_work(client: httpx.AsyncClient) -> None:
    with respx.mock(assert_all_called=False) as router:
        router.get(JWKS_URL).mock(side_effect=httpx.ConnectError("down"))
        response = await client.post(EXCHANGE, json={"token": token("user_down")})
    assert response.status_code == 503
    assert code(response) == "clerk_unavailable"
    email = address()
    await email_account(client, email)  # password signup and emailed link are untouched
    assert (await me(client))["user"]["email"] == email
