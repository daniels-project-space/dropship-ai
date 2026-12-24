"""Exercise the local fixture only; no application or third-party requests."""
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get("CHROME_BIN", "/opt/google/chrome/chrome"), headless=True, args=["--no-sandbox"])
    for width, height in ((390, 844), (1280, 800)):
        context = browser.new_context(viewport={"width": width, "height": height})
        context.route("**/*", lambda route: route.continue_() if route.request.url.startswith("file://") else route.abort())
        page = context.new_page()
        page.goto(sys.argv[1])
        page.wait_for_function("document.body.dataset.result !== undefined")
        assert page.evaluate("document.body.dataset.result") == "pass", "Drawer coverage or dismissal failed"
        assert page.evaluate("[innerWidth, innerHeight]") == [width, height]
        print(f"Drawer coverage and dismissal passed at {width}x{height}")
        context.close()
    browser.close()
