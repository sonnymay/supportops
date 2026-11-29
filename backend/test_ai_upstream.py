"""Tests for how ai.py handles the Anthropic client and upstream failures.

test_main.py replaces the ``ai`` module with a stub, so this file loads the
real module from disk under a private name.
"""

import importlib.util
from pathlib import Path
from unittest.mock import MagicMock

import anthropic
import pytest


@pytest.fixture
def ai_module(monkeypatch):
    spec = importlib.util.spec_from_file_location(
        "_ai_under_test", Path(__file__).with_name("ai.py")
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)

    ticket = {"id": "t1", "title": "Printer offline", "status": "Open"}
    resolved = [{"id": "t2", "title": "Printer jam", "status": "Resolved"}]

    def fake_db_get(table, params=""):
        if table == "tickets" and params.startswith("id=eq."):
            return [ticket]
        if table == "tickets":
            return resolved
        return []

    monkeypatch.setattr(module, "db_get", fake_db_get)
    return module


def _request():
    # The SDK's httpx flavour differs between versions, and these exceptions only
    # store the request/response, so plain mocks keep the tests version-agnostic.
    return MagicMock(name="request")


def _response(status_code):
    return MagicMock(name="response", status_code=status_code, headers={}, request=_request())


def test_client_uses_bounded_timeout_and_retries(ai_module, monkeypatch):
    monkeypatch.setattr(ai_module, "ANTHROPIC_API_KEY", "test-key")
    monkeypatch.setattr(ai_module, "_client", None)

    client = ai_module._get_client()

    assert client.timeout == ai_module.AI_REQUEST_TIMEOUT_SECONDS
    assert client.max_retries == ai_module.AI_MAX_RETRIES
    # Worst case (every attempt times out) must finish before the frontend's 90s abort.
    attempts = ai_module.AI_MAX_RETRIES + 1
    assert ai_module.AI_REQUEST_TIMEOUT_SECONDS * attempts < 90


@pytest.mark.parametrize(
    "error",
    [
        anthropic.APITimeoutError(request=_request()),
        anthropic.APIConnectionError(request=_request()),
        anthropic.RateLimitError(
            "rate limited",
            response=_response(429),
            body=None,
        ),
        anthropic.InternalServerError(
            "overloaded",
            response=_response(529),
            body=None,
        ),
    ],
)
def test_upstream_api_errors_become_runtime_error(ai_module, monkeypatch, error):
    fake_client = MagicMock()
    fake_client.messages.create.side_effect = error
    monkeypatch.setattr(ai_module, "_get_client", lambda: fake_client)

    with pytest.raises(RuntimeError) as excinfo:
        ai_module.suggest_for_ticket("t1")

    assert str(excinfo.value) == ai_module.AI_UNAVAILABLE_DETAIL
    assert excinfo.value.__cause__ is error


def test_successful_response_is_unchanged(ai_module, monkeypatch):
    block = MagicMock(type="text", text='{"matches": [{"ticket_id": "t2"}]}')
    fake_client = MagicMock()
    fake_client.messages.create.return_value = MagicMock(content=[block])
    monkeypatch.setattr(ai_module, "_get_client", lambda: fake_client)

    assert ai_module.suggest_for_ticket("t1") == {"matches": [{"ticket_id": "t2"}]}
