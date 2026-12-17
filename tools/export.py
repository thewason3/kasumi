import base64, pathlib, sys
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    b = w.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    p = b.new_page(viewport={"width": 960, "height": 1080}, device_scale_factor=1.5)
    p.on("pageerror", lambda e: print(e, flush=True))
    p.on(
        "console",
        lambda c: print(c.text[:130], flush=True) if c.type == "error" else None,
    )
    p.goto("http://localhost:5173/tools/portrait.html")
    p.wait_for_function("!!window.show")
    for j in range(6):
        name = p.evaluate("id=>show(id)", j)
        folder = pathlib.Path("art/personajes") / name
        folder.mkdir(parents=True, exist_ok=True)
        p.screenshot(path=str(folder / (name + ".jpg")), quality=96, timeout=60000)
        if not sys.argv[1:]:
            blob = p.evaluate("id=>exportModel(id)", j)
            (folder / (name + ".glb")).write_bytes(base64.b64decode(blob.split(",")[1]))
        print(name, flush=True)
