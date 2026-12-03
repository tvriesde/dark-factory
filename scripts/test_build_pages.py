import json
import shutil
import tempfile
import unittest
from pathlib import Path

from build_pages import build
from session_log import load_session

SCRIPTS = Path(__file__).resolve().parent


def line(**entry):
    return json.dumps(entry)


class SessionInsightsTest(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root)
        shutil.copytree(SCRIPTS / "insights", self.root / "scripts" / "insights")
        shutil.copy(SCRIPTS / "pages-index.html", self.root / "scripts")
        self.case = self.root / "use-case" / "demo"
        (self.case / "sessions").mkdir(parents=True)
        (self.case / "index.html").write_text("<h1>Demo</h1>", encoding="utf-8")

    def write_log(self, name, *lines):
        path = self.case / "sessions" / name
        path.write_text("\n".join(lines) + "\n", encoding="utf-8")
        return path

    def test_builds_insights_page_with_embedded_escaped_sessions(self):
        self.write_log(
            "issue-3.jsonl",
            line(agent="triage", type="start", issue=3, text="Start </script><b>x</b>"),
            line(agent="triage", type="handoff", to="tester", text="Please test"),
        )
        self.write_log("issue-10.jsonl", line(agent="triage", type="start", text="Later run"))
        out = self.root / "site"
        build(self.root, out)

        page = (out / "use-case" / "demo" / "insights" / "index.html").read_text(encoding="utf-8")
        self.assertNotIn("</script><b>", page)
        data = json.loads(page.split('id="session-data" type="application/json">')[1].split("</script>")[0])
        self.assertEqual([s["issue"] for s in data["sessions"]], [10, 3])
        self.assertTrue((out / "use-case" / "demo" / "insights" / "insights.js").is_file())
        self.assertIn('href="use-case/demo/insights/"', (out / "index.html").read_text(encoding="utf-8"))
        self.assertEqual(list(out.rglob("*.jsonl")), [])

    def test_case_without_sessions_has_no_insights_link(self):
        out = self.root / "site"
        build(self.root, out)
        self.assertFalse((out / "use-case" / "demo" / "insights").exists())
        self.assertNotIn("Session insights", (out / "index.html").read_text(encoding="utf-8"))

    def test_rejects_case_owned_insights_folder(self):
        self.write_log("issue-1.jsonl", line(agent="triage", type="start", text="Go"))
        (self.case / "insights").mkdir()
        with self.assertRaisesRegex(ValueError, "reserved"):
            build(self.root, self.root / "site")

    def test_validation_errors(self):
        start = line(agent="triage", type="start", text="Go")
        cases = {
            "issue-1.jsonl": ([line(agent="triage", type="handoff", to="ux", text="Hi")], "first entry"),
            "issue-2.jsonl": ([start, line(agent="triage", type="handoff", text="Hi")], "needs 'to'"),
            "issue-3.jsonl": ([start, line(agent="robot", type="reply", to="triage", text="Hi")], "unknown agent"),
            "issue-4.jsonl": ([start, line(agent="ux", type="summary", text="Hi", cmd="ls")], "unknown fields"),
            "issue-5.jsonl": ([start, line(agent="ux", type="summary", text="x" * 401)], "exceeds"),
            "issue-6.jsonl": ([line(agent="triage", type="start", issue=7, text="Go")], "does not match"),
            "notes.jsonl": ([start], "file name"),
        }
        for name, (lines, message) in cases.items():
            with self.subTest(name):
                with self.assertRaisesRegex(ValueError, message):
                    load_session(self.write_log(name, *lines))


if __name__ == "__main__":
    unittest.main()
