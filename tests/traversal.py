"""Ejercita el río, el rebote y el traslado entre cilindros reales del valle."""

import os
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    b = w.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--no-sandbox", "--disable-webgl"]
    )
    p = b.new_page(viewport={"width": 1024, "height": 600})
    p.goto(os.getenv("GAME_URL", "http://localhost:5173/?map=valle"))
    p.wait_for_selector("#play:enabled")
    result = p.evaluate("""()=>{
      document.querySelector('#play').click()
      const {step,draw,brains,player:f,input:i,V}=game
      brains.forEach(b=>b.tick=()=>{})
      const run=n=>{while(n-->0)step()}
      const put=(x,y,z,yaw=0)=>{
        i.clear();i.yaw=yaw;f.body.setTranslation({x,y,z},true);f.body.setLinvel(new V(),true)
        f.chakra=100;f.travel.cancel();run(1);i.held.add('ShiftLeft');i.held.add('KeyW')
      }
      const result={}
      const clip=()=>{draw(.06);return f.rig.avatar.current.getClip().name}
      put(-11.7,-.34,-9);run(32)
      result.water=[f.travel.water,f.p.y,f.chakra,clip()]
      f.chakra=.4;run(28)
      result.exhausted=[f.travel.wading,f.speed,f.p.y]
      put(-11.7,.92,-9,Math.PI/2);run(52)
      result.bank=[f.travel.water,f.ground,f.p.x,game.ray(f.p,new V(0,-1,0),2)?.timeOfImpact]
      put(6,2,-7,-Math.PI/2);run(20)
      result.climb=f.wall;i.edges.add('Space');step()
      result.spring=[f.travel.flying,clip()];run(16);result.wallExit=f.p.x
      put(6.068,5.413,-26.451,Math.atan2(.904,2.385));run(5)
      i.edges.add('Space');step();run(2)
      result.leap=clip()
      for(let k=0;k<54&&!f.travel.attached;k++)step()
      result.hop=[f.travel.attached,f.wall,f.p.z]
      return result
    }""")
    print(result)
    assert (
        result["water"][0]
        and abs(result["water"][1] - 0.92) < 0.08
        and result["water"][2] < 95
        and result["water"][3] == "waterRun"
    )
    assert (
        result["exhausted"][0]
        and result["exhausted"][1] < 4
        and result["exhausted"][2] < 0.7
    )
    assert (
        not result["bank"][0]
        and result["bank"][1]
        and result["bank"][2] < -18
        and abs(result["bank"][3] - 0.9) < 0.2
    )
    assert (
        result["climb"]
        and result["spring"] == [True, "bound"]
        and result["wallExit"] < 4.5
    )
    assert (
        result["leap"] == "bound"
        and result["hop"][:2] == [True, True]
        and result["hop"][2] > -22
    )
    b.close()
