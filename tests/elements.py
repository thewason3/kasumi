"""Prueba los cruces, los impactos, el coste y la cobertura en el motor real."""

import os
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    browser = w.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--no-sandbox", "--disable-webgl"]
    )
    p = browser.new_page(viewport={"width": 1152, "height": 648})
    p.goto(os.getenv("GAME_URL", "http://localhost:5173/?map=valle"))
    p.wait_for_selector("#play:enabled")
    p.locator("#schools button").nth(1).click()
    assert p.evaluate("game.player.element") == 1
    out = p.evaluate("""()=>{
      document.querySelector('#play').click()
      const {step,player:a,fighters,brains,input:i,world,draw}=game,b=fighters[1]
      const {clash,clearElements,arts,release}=game.spell
      const {ray,V}=game
      brains.forEach(brain=>brain.tick=()=>brain.f.move(new V()))
      const run=n=>{while(n-->0)step()}
      function reset(distance){
        clearElements()
        game.skip(0)
        i.clear();i.yaw=0;i.pitch=.2
        for(const [f,z] of [[a,21],[b,21-distance]]){
          f.body.setTranslation({x:0,y:2,z},true)
          f.body.setLinvel(new V(),true);f.hp=f.chakra=100
          f.push.setScalar(0);f.cd.cast=f.hurt=f.inv=0;f.cancelCombo()
        }
        run(26);draw(.05)
      }
      const report={matrix:arts.map((_,x)=>arts.map((_,y)=>clash(x,y))),hits:[],boost:[]}
      for(const [id,art] of arts.entries()){
        reset(id===3?4.4:7)
        a.equip([1,4,0,2,3][id]);i.edges.add("Digit1");step()
        const cost=Math.round(100-a.chakra)
        const cd=+a.cd.cast.toFixed(1)
        for(let n=0;n<75&&b.hp===100;n++)step()
        report.hits.push([a.casting,cost,cd,100-b.hp,b.hurt,b.push.length()])
        reset(id===3?4.4:7)
        a.focus=1;a.element=id;a.start("cast",b.p.sub(a.p))
        run(60)
        report.boost.push(100-b.hp)
      }
      reset(8)
      const exists=()=>!!ray(a.p,new V(0,0,-1),6)
      a.equip(2);a.element=3;a.start("cast",b.p.sub(a.p));run(46)
      report.wall=[exists()]
      b.casting=4;b.aim.copy(a.p.sub(b.p)).normalize();release(b);run(24)
      report.wall.push(exists(),a.hp)
      b.casting=2;release(b);run(15)
      report.wall.push(exists())
      reset(8)
      a.casting=3; a.aim.set(0,0,-1);release(a);run(32)
      report.expiry=[exists()];run(247);report.expiry.push(exists())
      reset(10)
      a.casting=0;b.casting=4;a.aim.set(0,0,-1);b.aim.set(0,0,1);a.empowered=b.empowered=false
      release(a);release(b);run(45);report.duel=[a.hp,b.hp]
      a.equip(0);a.element=1;return report
    }""")
    print(out)
    assert out["matrix"] == [
        [0, 1, 0, 0, -1],
        [-1, 0, 1, 0, 0],
        [0, -1, 0, 1, 0],
        [0, 0, -1, 0, 1],
        [1, 0, 0, -1, 0],
    ]
    assert [r[:4] for r in out["hits"]] == [
        [0, 30, 4, 34],
        [1, 20, 2.6, 20],
        [2, 28, 3.6, 26],
        [3, 25, 5, 18],
        [4, 24, 3.2, 24],
    ]
    assert out["hits"][2][4] > 0.45 and out["hits"][1][5] > 30
    assert out["boost"] == [48, 30, 38, 28, 36]
    assert out["wall"] == [True, True, 100, False]
    assert out["expiry"] == [True, False]
    assert out["duel"] == [76, 100]
    p.mouse.wheel(0, 120)
    p.wait_for_function("game.player.element===2", timeout=2000)
    p.keyboard.press("Tab")
    p.locator("#elements button").nth(1).click()
    p.wait_for_function("game.player.casting===1&&game.player.cd.cast>0", timeout=2000)
    browser.close()
