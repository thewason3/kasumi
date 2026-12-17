"""Prueba de galería local o publicada. No requiere la interfaz de depuración."""

import os
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    browser = w.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--no-sandbox"]
    )
    page = browser.new_page(
        viewport={"width": 1024, "height": 768}, ignore_https_errors=True
    )
    page.goto(
        os.getenv("GAME_URL", "http://localhost:5173").rstrip("/") + "/art/personajes/"
    )
    page.wait_for_function(
        "document.images.length===6 && Array.from(document.images).every(i=>i.naturalWidth===1440)"
    )
    for width in (1024, 390):
        page.set_viewport_size({"width": width, "height": 768})
        for label, names in [
            ("Hyūga", ["Kasumi", "Sora"]),
            ("Uchiha", ["Rei", "Ren"]),
            ("Nara", ["Akio", "Yume"]),
            ("Todos", []),
        ]:
            page.get_by_role("button", name=label).click()
            rows = page.locator("article:visible")
            assert rows.count() == (len(names) or 6)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            for j, name in enumerate(names):
                assert name in rows.nth(j).locator("img").get_attribute("alt")
                assert rows.nth(j).locator("a[download]").count() == 3
    print("Galería verificada")
