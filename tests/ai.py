"""Decisiones en escenarios reproducibles y partidas con los cinco rivales."""

import os
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    b = w.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--no-sandbox", "--disable-webgl"]
    )
    p = b.new_page(viewport={"width": 1024, "height": 600})
    p.add_init_script(
        "let seed=22; Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)"
    )
    p.goto(os.getenv("GAME_URL", "http://localhost:5173/?map=valle"))
    p.wait_for_selector("#play:enabled")
    report = p.evaluate("""()=>{
    document.querySelector('#play').click()
    const {world,V,player,fighters,brains}=game,report={}
    const place=(f,z)=>{f.body.setTranslation(new V(0,2,z),true);f.body.setLinvel(new V(),true)}
    function isolate(id,range){
      for(const e of fighters.slice(1))place(e, -22-e.id*3)
      const brain=brains[id-1]
      place(brain.f,20)
      place(player,20+range)
      player.cancelCombo()
      player.fired=false
      player.dir.set(0,0,-1)
      world.step()
      return brain
    }
    let bot=isolate(3,1.25)
    player.action="strike1"
    bot.tick(0,54)
    report.immediate=bot.state
    for(let k=1;k<7;k++)bot.tick(k/60,54)
    report.guard=bot.f.guarding
    bot=isolate(4,7)
    player.action="cast"
    for(let k=0;k<9;k++)bot.tick(k/60,54)
    report.dodge=bot.f.cd.dash>0
    bot=isolate(1,13);bot.f.chakra=10;bot.tick(0,54)
    report.recover=[bot.state,bot.f.chakra]
    bot=isolate(2,9);bot.tick(0,54,new V(0,2,5))
    report.seek=bot.state
    bot.tick(.1,16)
    report.escape=[bot.state,bot.f.body.linvel().z]
    return report
    }""")
    print(report)
    assert report["immediate"] != "guard" and report["guard"] and report["dodge"]
    assert report["recover"][0] == "recover" and report["recover"][1] > 10
    assert (
        report["seek"] == "seek"
        and report["escape"][0] == "escape"
        and report["escape"][1] < 0
    )
    p.reload()
    p.wait_for_selector("#play:enabled")
    for n in range(2):
        match = p.evaluate(
            """n=>{
          document.querySelector('#play').click()
          const {step,brains,fighters,input}=game
          if(n)input.held.add('hit')
          let states=new Set()
          for(let j=0;j<9200;j++){
            step()
            for(const b of brains)states.add(b.state)
            if(!fighters.every(f=>Number.isFinite(f.p.y)&&f.chakra>=0))throw Error("Estado inválido")
            if(!document.querySelector('#menu').hidden)break
          }
          return [game.time,document.querySelector('#title').textContent,[...states]]
        }""",
            n,
        )
        print(match)
        assert 0 < match[0] < 153 and ("Victoria" in match[1] or "Derrota" in match[1])
        assert "attack" in match[2] and "flank" in match[2]
    b.close()
