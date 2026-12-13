"""Run after npm run build with Python Playwright and Chrome.

Run headlessly with the browser’s normal animation cadence. Requests are
served from dist, excluding network variability.
"""
from argparse import ArgumentParser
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
    count, fps, p95, p99, peak, missed = page.evaluate("""() => {
      const dt = framesMs.slice(1).map((t,i) => t - framesMs[i]).sort((a,b) => a-b);
      if (dt.length < 2 || document.hidden || lostVisibility) throw Error("No foreground frame sample");
      const fps = 1000 * dt.length / (framesMs.at(-1) - framesMs[0]);
      framesMs = framesMs.slice(-1);
      const percentile = p => dt[Math.ceil(p * dt.length)-1];
      return [dt.length, fps, percentile(.95), percentile(.99), dt.at(-1),
              dt.filter(x => x >= 1000/90).length];
    }""")
    print(f"{label:18} {count:5} {fps:6.1f} {p95:7.2f} {p99:7.2f} {peak:7.2f} {missed:6}", flush=True)
    return count, peak, missed


def benchmark(page, strict=False):
    samples = []

    def record(label, duration=1750):
        samples.append(measure(page, label, duration))

    page.route("**/*", serve)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if
            "WebGLProgram: Shader Error" in msg.text or "Unable to load sector" in msg.text else None)
    # Start on the first frame with a mounted canvas. Waiting for the selector
    # first can omit several frames while the test runner regains control.
    page.add_init_script("""
      window.framesMs = [];
      window.lostVisibility = false;
      const observer = new MutationObserver(() => {
        const canvas = document.querySelector('.canvas canvas');
        if (!canvas) return;
        observer.disconnect();
        document.addEventListener('visibilitychange', () => { lostVisibility ||= document.hidden; });
        canvas.addEventListener('webglcontextlost', () => { throw Error('WebGL context lost'); });
        requestAnimationFrame(function frame(t) {
          framesMs.push(t);
          requestAnimationFrame(frame);
        });
      });
      observer.observe(document, { childList: true, subtree: true });
    """)
    page.goto(ORIGIN)
    page.wait_for_selector(".canvas canvas")
    print("Drawing buffer", page.locator(".canvas canvas").evaluate("c => [c.width, c.height]"))
    print("Renderer", page.locator(".canvas canvas").evaluate("""canvas => {
      const gl = canvas.getContext('webgl2');
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    }"""))
    print("Operation          count    FPS  p95 ms  p99 ms  max ms  >=11.11ms")
    record("Startup effects", 2500)
    record("Overview")
    for sector, sites in enumerate(SECTORS):
        if sector:
            page.locator(".sector-tab").nth(sector).click()
            record(f"Flight {sector}", 3700)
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
            record(site)
            assert site in page.locator(".briefing__coords").inner_text()
            page.mouse.move(360, 400)
            page.mouse.wheel(0, -850)
            record(site + " zoom 5x", 650)
            page.mouse.down()
            page.mouse.move(820, 320, steps=75)
            page.mouse.up()
            record(site + " orbit", 500)
            page.keyboard.down("Shift")
            page.mouse.down()
            page.mouse.move(420, 450, steps=60)
            page.mouse.up()
            page.keyboard.up("Shift")
            record(site + " pan", 500)
            controls = ["HIDE INFO", "RESET VIEW", "SHOW INFO"] if not sector else ["RESET VIEW"]
            for label in controls:
                page.get_by_text(label, exact=True).click()
                record(label, 700)
        page.keyboard.press("Escape")
        record("Overview", 1350)
    assert not errors, errors
    total = sum(s[0] for s in samples)
    peak = max(s[1] for s in samples)
    missed = sum(s[2] for s in samples)
    print(f"{total} frame intervals, worst {peak:.2f} ms, {missed} at or below 90 FPS")
    if strict and missed:
        raise SystemExit("90 FPS frame budget exceeded")


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--strict", action="store_true", help="Fail if any measured frame takes >= 1000/90 ms")
    parser.add_argument("--full-hd", action="store_true", help="Use 1920x1080 at 1x instead of 1440x900 at 2x")
    parser.add_argument("--uncapped", action="store_true",
                        help="Measure headless throughput without the virtual display's refresh limit")
    args = parser.parse_args()
    width, height, dpr = (1920, 1080, 1) if args.full_hd else (1440, 900, 2)
    with sync_playwright() as p:
        flags = ["--disable-frame-rate-limit", "--disable-gpu-vsync"] if args.uncapped else []
        browser = p.chromium.launch(channel="chrome", headless=True, args=flags)
        try:
            print("Headless Chrome", browser.version, f"{width}x{height} @ {dpr}x",
                  "uncapped" if args.uncapped else "default refresh")
            page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=dpr)
            benchmark(page, args.strict)
        finally:
            browser.close()
