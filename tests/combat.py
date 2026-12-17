"""Escenarios de combate en tiempo de simulación fijo, sin depender de los FPS."""

import os
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    b = w.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--no-sandbox", "--disable-webgl"]
    )
    p = b.new_page(viewport={"width": 1152, "height": 648})
    p.goto(os.getenv("GAME_URL", "http://localhost:5173/?map=valle"))
    p.wait_for_selector("#play:enabled")
    report = p.evaluate("""()=>{
      document.querySelector('#play').click()
      const {player:a, fighters,brains,input:i,step,view}=game,b=fighters[1]
      const zero=a.p.setScalar(0)
      for(const brain of brains)brain.tick=()=>brain.f.move(zero.clone())
      function run(n){while(n-->0)step()}
      function reset(){
        i.clear();i.yaw=0
        for(const [f,z] of [[a,21],[b,20]]){
          f.cancelCombo()
          f.hurt=f.inv=f.parry=f.parryCooldown=f.defending=f.cd.dash=0
          f.counter=undefined; f.guarding=false; f.hp=100
          f.body.setTranslation({x:0,y:2,z},true)
          f.body.setLinvel(zero,true)
          f.push.setScalar(0)
        }
        run(24)
      }
      reset()
      const out={hits:[]}
      i.held.add('hit')
      for(let k=0;k<160;k++){
        const hp=b.hp;step()
        if(b.hp<hp)out.hits.push([a.combo,b.hp,a.p.y,b.p.y])
        if(out.hits.length===6)break
      }
      reset()
      b.strike(a,a.p.sub(b.p));run(4);i.held.add('guard');run(18)
      out.parry=[a.hp,b.hp]
      reset()
      i.held.add('guard');run(20);b.strike(a,a.p.sub(b.p));run(12)
      out.block=a.hp
      reset()
      i.yaw=Math.PI;i.held.add('guard');b.strike(a,a.p.sub(b.p));run(10)
      out.back=a.hp
      reset()
      b.strike(a,a.p.sub(b.p));run(4)
      i.held.add('KeyD');i.edges.add('KeyF');run(14)
      out.dodge=[a.hp,a.p.x]
      reset()
      i.held.add('hit');run(3);i.edges.add('KeyF');i.held.add('KeyA');run(9)
      out.cancel=[b.hp,a.p.x]
      reset()
      for(let j=0;j<30;j++)view.update(a.p,i,1/60,0,true)
      out.aim=view.camera.getWorldDirection(zero.clone()).dot(i.forward())
      return out
    }""")
    print(report)
    assert [h[1] for h in report["hits"]] == [87, 74, 52, 43, 32, 13]
    assert report["hits"][5][2] > report["hits"][0][2] + 0.7
    assert report["parry"] == [100, 87]
    assert report["block"] == 97 and report["back"] == 87
    assert report["dodge"][0] == 100 and report["dodge"][1] > 3
    assert report["cancel"][0] == 100 and report["cancel"][1] < -3
    assert report["aim"] > 0.999
    b.close()
