"""Unit tests for helpers in the ai module (no network or API key needed)."""

import ai


def test_summarize_notes_returns_placeholder_when_empty():
    assert ai._summarize_notes([]) == "(no notes)"


def test_summarize_notes_joins_short_notes_unchanged():
    notes = [
        {"created_by": "Agent", "note_text": " Customer reports no power. "},
        {"created_by": "Lead", "note_text": "Replaced PSU."},
    ]

    assert ai._summarize_notes(notes) == "Agent: Customer reports no power. | Lead: Replaced PSU."


def test_summarize_notes_keeps_most_recent_text_when_too_long():
    notes = [{"created_by": "Agent", "note_text": "early triage " * 100}]
    notes.append({"created_by": "Agent", "note_text": "Fixed by reflashing firmware v2.1."})

    summary = ai._summarize_notes(notes, max_chars=100)

    assert len(summary) == 100
    assert summary.startswith("…")
    assert summary.endswith("Agent: Fixed by reflashing firmware v2.1.")
