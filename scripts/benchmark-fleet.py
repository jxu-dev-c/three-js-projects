"""Run after npm run build with Python Playwright and Chrome on a high-refresh display.

Measure animation frame intervals on a visible, GPU-accelerated page. Keep the
window in front. Requests are served from dist, excluding network variability.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright

DIST = Path(__file__).resolve().parents[1] / "dist"
ORIGIN = "http://cosmodyn.local/"
SECTORS = [["PRX-01"], ["STN-01", "STN-02", "STN-03"],
           ["LNA-01", "LNA-02", "LNA-03"], ["JOV-01", "JOV-02"]]


def serve(route):
    url = route.request.url
    if not url.startswith(ORIGIN):
        return route.abort()
    path = (DIST / (url[len(ORIGIN):] or "index.html")).resolve()
    if not path.is_relative_to(DIST) or not path.is_file():
        return route.abort()
    route.fulfill(path=path)


def measure(page, label, duration=1750):
    page.wait_for_timeout(duration)
    fps, p95, peak, slow = page.evaluate("""() => {
      const dt = framesMs.slice(1).map((t,i) => t - framesMs[i]).sort((a,b) => a-b);
      const fps = 1000 * dt.length / (framesMs.at(-1) - framesMs[0]);
      framesMs = framesMs.slice(-1);
      return [fps, dt[Math.ceil(0.95 * dt.length)-1], dt.at(-1), dt.filter(x => x > 20).length];
    }""")
    print(f"{label:16} {fps:6.1f} {p95:7.2f} {peak:7.2f} {slow:6}", flush=True)


def benchmark(page):
    page.route("**/*", serve)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(ORIGIN)
    page.wait_for_selector(".canvas canvas")
    page.evaluate("""() => {
      window.framesMs = [];
      requestAnimationFrame(function frame(t) {
        framesMs.push(t);
        requestAnimationFrame(frame);
      });
    }""")
    print("Drawing buffer", page.locator("canvas").evaluate("c => [c.width, c.height]"))
    print("Operation           FPS  p95 ms  max ms  >20ms")
    measure(page, "Startup effects", 2500)
    measure(page, "Overview")
    for sector, sites in enumerate(SECTORS):
        if sector:
            page.locator(".sector-tab").nth(sector).click()
            measure(page, f"Flight {sector}", 3700)
        for index, site in enumerate(sites):
            if index:
                page.locator(".asset-roster tr", has_text=site).click(force=True)
            elif not sector:
                # The pin is in continuous motion, so click its current position.
                pin = page.locator('[data-station-id="PRX-01"]').bounding_box()
                page.mouse.click(pin["x"] + 30, pin["y"] + 10)
            else:
                # A planet can obscure the first site at the time of arrival.
                page.evaluate("""id => window.dispatchEvent(
                    new CustomEvent('station-select', {detail:{id}}))""", site)
            measure(page, site)
            assert site in page.locator(".briefing__coords").inner_text()
        if not sector:
            page.mouse.move(360, 400)
            page.mouse.wheel(0, -450)
            measure(page, "Zoom", 650)
            page.mouse.down()
            page.mouse.move(820, 320, steps=75)
            page.mouse.up()
            measure(page, "Rotate", 500)
            page.keyboard.down("Shift")
            page.mouse.down()
            page.mouse.move(420, 450, steps=60)
            page.mouse.up()
            page.keyboard.up("Shift")
            measure(page, "Pan", 500)
            for label in ["HIDE INFO", "RESET VIEW", "SHOW INFO"]:
                page.get_by_text(label, exact=True).click()
                measure(page, label, 700)
        page.keyboard.press("Escape")
        measure(page, "Overview", 1350)
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=False,
                                    args=["--window-position=10,30", "--window-size=1480,950"])
        try:
            benchmark(browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=2))
        finally:
            browser.close()
