"""Comprueba ratón y teclado simultáneos con y sin captura."""

import os
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    browser = w.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--no-sandbox", "--disable-webgl"]
    )
    for capture in [True, False]:
        page = browser.new_page(viewport={"width": 1152, "height": 648})
        if not capture:
            page.add_init_script(
                "HTMLCanvasElement.prototype.requestPointerLock=()=>Promise.reject(new Error('denied'))"
            )
        page.goto(os.getenv("GAME_URL", "http://localhost:5173/?map=valle"))
        page.wait_for_selector("#play:enabled")
        ev = page.evaluate
        wait = page.wait_for_function
        ev("game.brains.forEach(b=>b.tick=()=>{})")
        page.click("#play")
        wait("game.time>.08")
        print("captura", ev("!!document.pointerLockElement"), flush=True)
        page.mouse.move(320, 310)
        wait("game.input.turnX===0")
        page.keyboard.down("w")
        wait("game.player.speed>5")
        yaw = ev("game.input.yaw")
        page.mouse.move(405, 310, steps=4)
        wait(
            "y=>Math.abs(game.input.yaw-y)>.25&&game.player.speed>5",
            arg=yaw,
            timeout=2500,
        )
        page.keyboard.down("Shift")
        page.keyboard.down("v")
        wait("game.player.speed>8")
        yaw = ev("game.input.yaw")
        direction = ev("game.input.move().toArray()")
        page.mouse.move(485, 317, steps=4)
        wait(
            "y=>Math.abs(game.input.yaw-y)>.25&&game.player.speed>8",
            arg=yaw,
            timeout=2500,
        )
        assert ev("game.input.move().toArray()") == direction
        page.keyboard.up("v")
        page.keyboard.up("Shift")
        page.mouse.down(button="middle")
        page.mouse.up(button="middle")
        wait("game.player.cd.cast>3&&game.player.speed>0", timeout=2000)
        wait("game.player.fired", timeout=2000)
        assert ev("game.player.combo===0&&game.player.chakra<80")
        page.keyboard.up("w")
        wait("!game.player.action")
        page.keyboard.press("x")
        wait("game.player.speed>5")
        page.keyboard.press("x")
        wait("game.player.speed===0")
        ev("game.player.cd.cast=0")
        page.keyboard.press("Tab")
        wait("game.input.cursor&&!document.pointerLockElement", timeout=2500)
        page.locator(".slot").nth(4).click()
        wait("!game.input.cursor&&game.player.cd.cast>3", timeout=2500)
        assert ev('game.player.combo===0&&!game.input.down("hit")')
        page.close()
    browser.close()
