"""Check a built Pages artifact: the catalog links every use case and every local link resolves."""

import argparse
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
LINK_ATTRIBUTES = {"href", "src", "poster", "data"}


class Links(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: list[str] = []

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if value and name in LINK_ATTRIBUTES:
                self.links.append(value)


def local_target(page: Path, link: str) -> Path | None:
    parts = urlsplit(link)
    if parts.scheme or parts.netloc or not parts.path:
        return None  # external, data:, mailto:, or a same-page anchor
    target = (page.parent / unquote(parts.path)).resolve()
    return target / "index.html" if link.split("#")[0].split("?")[0].endswith("/") or target.is_dir() else target


def check(site: Path, cases: list[str]) -> list[str]:
    errors = []
    catalog = site / "index.html"
    if not catalog.is_file():
        return [f"Missing catalog: {catalog}"]
    parser = Links()
    parser.feed(catalog.read_text(encoding="utf-8"))
    for slug in cases:
        if f"use-case/{slug}/" not in parser.links:
            errors.append(f"use-case/{slug} is not linked from the Pages catalog")
    for page in sorted(site.rglob("*.html")):
        links = Links()
        links.feed(page.read_text(encoding="utf-8"))
        for link in links.links:
            target = local_target(page, link)
            if target is None:
                continue
            if not target.is_relative_to(site.resolve()):
                errors.append(f"{page.relative_to(site)} links outside the site: {link}")
            elif not target.is_file():
                errors.append(f"{page.relative_to(site)} links a missing file: {link}")
    return errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path, help="Directory produced by scripts/build_pages.py")
    args = parser.parse_args()
    cases = [d.name for d in sorted((ROOT / "use-case").iterdir()) if d.is_dir() and not d.name.startswith(".")]
    problems = check(args.site.resolve(), cases)
    for problem in problems:
        print(f"::error::{problem}")
    sys.exit(1 if problems else 0)
