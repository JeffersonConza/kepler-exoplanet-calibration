"""Browser smoke test for the built website (dist/).

Opens the app in headless Chromium in English and Spanish, light and dark, desktop
and phone, and checks that it renders and that the interactive parts respond:

  * no JavaScript errors (page errors or console errors);
  * the page has its 5 sections and the Recharts charts;
  * moving the first feature slider changes the probability;
  * clicking a preset changes the probability;
  * moving the "I don't know" threshold changes the policy numbers.

Usage:
  npm run build
  python3 -m http.server 8000 --directory dist &
  python3 tests/smoke_test.py http://127.0.0.1:8000/

Needs: pip install playwright && python3 -m playwright install chromium
"""

import sys

from playwright.sync_api import sync_playwright

CASES = [
    ("en", "dark", 1280, 900),
    ("es", "light", 1280, 900),
    ("es", "dark", 390, 844),  # phone
]


def run_case(browser, base: str, lang: str, scheme: str, width: int, height: int) -> list[str]:
    problems = []
    ctx = browser.new_context(viewport={"width": width, "height": height}, color_scheme=scheme)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(f"page error: {e}"))
    page.on("console", lambda m: errors.append(f"console error: {m.text}") if m.type == "error" else None)

    page.goto(base + ("?lang=es" if lang == "es" else ""), wait_until="networkidle")
    page.wait_for_timeout(1000)

    if page.evaluate("document.documentElement.lang") != lang:
        problems.append(f"<html lang> is not {lang}")
    if page.locator("h2").count() != 5:
        problems.append(f"expected 5 sections, found {page.locator('h2').count()}")
    if page.locator("svg.recharts-surface").count() < 4:
        problems.append("charts did not render")

    prob = page.locator(".prob-big").first
    start = prob.inner_text()

    slider = page.locator("input[type=range]").first
    slider.focus()
    for _ in range(15):
        page.keyboard.press("ArrowRight")
    page.wait_for_timeout(300)
    after_slider = prob.inner_text()
    if after_slider == start:
        problems.append(f"slider did not change the probability ({start})")

    presets = page.locator(".btn-row").first.locator("button")
    presets.nth(2).click()
    page.wait_for_timeout(300)
    if prob.inner_text() == after_slider:
        problems.append("preset button did not change the probability")

    kpis = page.locator(".policy-kpis")
    before = kpis.inner_text()
    page.locator("#low-cut").focus()
    for _ in range(3):
        page.keyboard.press("ArrowRight")
    page.wait_for_timeout(300)
    if kpis.inner_text() == before:
        problems.append("threshold slider did not change the policy numbers")

    problems += errors
    ctx.close()
    return problems


def main() -> None:
    base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000/"
    failed = False
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for lang, scheme, width, height in CASES:
            name = f"{lang}/{scheme}/{width}px"
            problems = run_case(browser, base, lang, scheme, width, height)
            if problems:
                failed = True
                print(f"FAIL {name}")
                for msg in problems:
                    print(f"  - {msg}")
            else:
                print(f"ok   {name}")
        browser.close()
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
