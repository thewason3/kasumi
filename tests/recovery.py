"""Comprueba caídas rápidas, ascenso al árbol y paso por el pórtico."""

import os
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    b = w.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--no-sandbox", "--disable-webgl"]
    )
    p = b.new_page(viewport={"width": 1024, "height": 600})
    p.goto(os.getenv("GAME_URL", "http://localhost:5173/?map=valle"))
    p.wait_for_selector("#play:enabled")
    result = p.evaluate("""
      () => {
        document.querySelector("#play").click();
        const { player: f, step, V, input: i, brains, skip } = game;
        brains.forEach((b) => (b.tick = () => {}));
        const run = (n) => {
          while (n-- > 0) step();
        };
        const data = [];
        for (let j = 0; j < 160; j++) {
          const x = 18 * Math.sin(j * 2.37),
            z = 28 * Math.sin(j * 0.51);
          i.clear();
          i.yaw = j;
          skip(0);
          f.body.setTranslation(new V(x, 24, z), true);
          f.body.setLinvel(new V(), true);
          run(116);
          const start = f.p;
          i.held.add("KeyW");
          run(15);
          if (
            f.p.distanceTo(start) < 0.5 ||
            (!f.ground && Math.abs(f.body.linvel().y) < 0.02)
          ) {
            const a = f.p;
            i.clear();
            i.held.add("KeyS");
            run(16);
            data.push([
              j,
              start.toArray().map((x) => +x.toFixed(2)),
              +a.distanceTo(start).toFixed(2),
              +f.p.distanceTo(a).toFixed(2),
              f.ground,
            ]);
          }
        }

        const climb = (x, y, z, yaw, n) => {
          i.clear();
          i.yaw = yaw;
          skip(0);
          f.travel.cancel();
          f.chakra = 100;
          f.body.setTranslation(new V(x, y, z), true);
          f.body.setLinvel(new V(), true);
          step();
          i.held.add("ShiftLeft");
          i.held.add("KeyW");
          run(n);
        };
        climb(6.068, 2.42, -26.451, Math.atan2(0.904, 2.385), 112);
        i.clear();
        run(60);
        const top = f.ground && f.onTree && f.p.y > 13;
        i.edges.add("Space");
        run(8);
        const jump = f.p.y > 14.6 && !f.ground;
        climb(3, 2, 14, 0, 165);
        const gate = f.ground && f.p.y < 3 && !f.wall;
        return { data, top, jump, gate };
      }
    """)
    print(result)
    assert not result["data"], result
    assert result["top"] and result["jump"] and result["gate"], result
