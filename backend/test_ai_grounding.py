"""Tests that AI suggestions only cite tickets that were given to the model.

test_main.py replaces ``sys.modules["ai"]`` with a stub, so load the real module
directly from its file.
"""

import importlib.util
import json
from pathlib import Path
from unittest.mock import MagicMock

import pytest

HISTORY = [{"id": f"p{i}", "title": f"Past ticket {i}"} for i in range(1, 5)]


@pytest.fixture
def suggest(monkeypatch):
    spec = importlib.util.spec_from_file_location("ai_real", Path(__file__).with_name("ai.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    monkeypatch.setattr(module, "_fetch_ticket", lambda _id: {"id": "t1", "title": "Open one"})
    monkeypatch.setattr(module, "_fetch_notes", lambda _id: [])
    monkeypatch.setattr(module, "_fetch_recent_resolved", lambda limit=30: HISTORY)

    def run(matches):
        client = MagicMock()
        client.messages.create.return_value = MagicMock(
            content=[MagicMock(type="text", text=json.dumps({"matches": matches}))]
        )
        monkeypatch.setattr(module, "_get_client", lambda: client)
        return module.suggest_for_ticket("t1")["matches"]

    return run


def test_drops_unknown_tickets_before_capping_at_three(suggest):
    cited = ["made-up", "p1", "p2", "p3", "p4"]
    result = suggest([{"ticket_id": i, "title": "x"} for i in cited])
    assert [m["ticket_id"] for m in result] == ["p1", "p2", "p3"]


def test_uses_the_stored_title_and_keeps_other_fields(suggest):
    match = {"ticket_id": "p1", "title": "Wrong title", "confidence": "high"}
    assert suggest([match]) == [{**match, "title": "Past ticket 1"}]


@pytest.mark.parametrize("match", [{"title": "No id"}, {"ticket_id": None}, "p1"])
def test_drops_matches_without_a_usable_ticket_id(suggest, match):
    assert suggest([match]) == []
