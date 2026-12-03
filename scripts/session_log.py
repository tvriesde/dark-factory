"""Validate and append agent session-log entries (JSON Lines).

Each issue run writes one file: use-case/<slug>/sessions/issue-<n>.jsonl
"""

import argparse
import json
import re
from datetime import datetime
from pathlib import Path

AGENTS = (
    "triage", "business-analyst", "ux", "product-manager",
    "architecture", "developer", "tester", "deployment",
)
RECIPIENTS = AGENTS + ("maintainer",)
TYPES = ("start", "handoff", "reply", "summary", "decision", "blocked", "end")
NEEDS_RECIPIENT = {"handoff", "reply"}
FIELDS = {"ts", "agent", "type", "to", "text", "outcome", "issue", "title", "recordedBy"}
MAX_TEXT = 400
SESSION_NAME = re.compile(r"issue-([1-9]\d*)")


def validate_entry(entry: object) -> dict:
    if not isinstance(entry, dict):
        raise ValueError("entry must be a JSON object")
    unknown = set(entry) - FIELDS
    if unknown:
        raise ValueError(f"unknown fields: {', '.join(sorted(unknown))}")
    for key in ("agent", "type", "text"):
        if not isinstance(entry.get(key), str) or not entry[key].strip():
            raise ValueError(f"'{key}' must be a non-empty string")
    if "ts" in entry:
        if not isinstance(entry["ts"], str):
            raise ValueError("'ts' must be a string")
        try:
            datetime.fromisoformat(entry["ts"].replace("Z", "+00:00"))
        except ValueError:
            raise ValueError(f"'ts' is not ISO 8601: {entry['ts']}") from None
    if entry["agent"] not in AGENTS:
        raise ValueError(f"unknown agent: {entry['agent']}")
    if entry["type"] not in TYPES:
        raise ValueError(f"unknown type: {entry['type']}")
    if entry["type"] in NEEDS_RECIPIENT and entry.get("to") not in RECIPIENTS:
        raise ValueError(f"'{entry['type']}' needs 'to' set to one of: {', '.join(RECIPIENTS)}")
    if "to" in entry and entry["to"] not in RECIPIENTS:
        raise ValueError(f"unknown recipient: {entry['to']}")
    if len(entry["text"]) > MAX_TEXT:
        raise ValueError(f"'text' exceeds {MAX_TEXT} characters")
    if "issue" in entry and (not isinstance(entry["issue"], int) or entry["issue"] < 1):
        raise ValueError("'issue' must be a positive integer")
    for key in ("outcome", "title"):
        if key in entry and not isinstance(entry[key], str):
            raise ValueError(f"'{key}' must be a string")
    if "recordedBy" in entry and entry["recordedBy"] not in AGENTS:
        raise ValueError(f"unknown recordedBy: {entry['recordedBy']}")
    return entry


def load_session(path: Path) -> dict:
    name = SESSION_NAME.fullmatch(path.stem)
    if not name:
        raise ValueError(f"Invalid session file name (expected issue-<n>.jsonl): {path}")
    issue = int(name.group(1))
    entries = []
    for number, line in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
        if not line.strip():
            continue
        try:
            entries.append(validate_entry(json.loads(line)))
        except (json.JSONDecodeError, ValueError) as exc:
            raise ValueError(f"{path}:{number}: {exc}") from None
    if not entries:
        raise ValueError(f"Session log is empty: {path}")
    if entries[0]["type"] != "start":
        raise ValueError(f"{path}:1: first entry must be a 'start' entry")
    if entries[0].get("issue", issue) != issue:
        raise ValueError(f"{path}:1: 'issue' does not match the file name")
    return {"id": path.stem, "issue": issue, "entries": entries}


def load_sessions(case: Path) -> list:
    folder = case / "sessions"
    if not folder.exists():
        return []
    if folder.is_symlink() or not folder.is_dir():
        raise ValueError(f"Session folder must be a real directory: {folder}")
    sessions = []
    for path in sorted(folder.iterdir()):
        if path.name.startswith(".") or path.suffix != ".jsonl":
            continue
        if path.is_symlink():
            raise ValueError(f"Session log must not be a symlink: {path}")
        sessions.append(load_session(path))
    return sorted(sessions, key=lambda session: session["issue"], reverse=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    append = commands.add_parser("append", help="Validate entries and append them to a session log")
    append.add_argument("file", type=Path)
    append.add_argument("entries", nargs="+", help="One JSON object per argument")
    check = commands.add_parser("check", help="Validate session logs")
    check.add_argument("files", type=Path, nargs="+")
    args = parser.parse_args()
    try:
        if args.command == "append":
            name = SESSION_NAME.fullmatch(args.file.stem)
            if args.file.suffix != ".jsonl" or not name:
                raise ValueError(f"expected use-case/<slug>/sessions/issue-<n>.jsonl, got {args.file}")
            entries = [validate_entry(json.loads(raw)) for raw in args.entries]
            existing = args.file.read_text(encoding="utf-8-sig") if args.file.exists() else ""
            if not existing.strip():
                if entries[0]["type"] != "start":
                    raise ValueError("a new session log must begin with a 'start' entry")
                if entries[0].get("issue", int(name.group(1))) != int(name.group(1)):
                    raise ValueError("'issue' in the start entry does not match the file name")
            lines = [json.dumps(entry, ensure_ascii=False) for entry in entries]
            args.file.parent.mkdir(parents=True, exist_ok=True)
            with args.file.open("a", encoding="utf-8") as handle:
                if existing and not existing.endswith("\n"):
                    handle.write("\n")
                handle.writelines(line + "\n" for line in lines)
            load_session(args.file)
        else:
            for path in args.files:
                load_session(path)
    except (OSError, json.JSONDecodeError, ValueError) as exc:
        parser.exit(1, f"Session log error: {exc}\n")


if __name__ == "__main__":
    main()
