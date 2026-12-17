"""Selección, límites de afinidad y contacto de las tres patadas."""

import os
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    b = w.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--no-sandbox", "--disable-webgl"]
    )
    p = b.new_page(viewport={"width": 1080, "height": 640})
    p.goto(os.getenv("GAME_URL", "http://localhost:5173/?map=valle"))
    p.wait_for_selector("#play:enabled")
    for j, arts in enumerate([[2, 1], [0], [3, 0], [4], [1, 4], [0, 2]]):
        p.locator("#lineup button").nth(j).click()
        assert p.locator("#schools button").count() == len(arts)
        assert p.evaluate("""()=>{
      const {player,fighters}=game
      if(new Set(fighters.map(f=>f.identity)).size!==6||new Set(fighters.map(f=>f.rig)).size!==6)throw Error("Duplicado")
      const selected=new Set()
      for(let id=0;id<5;id++){player.element=id;selected.add(player.element)}
      if(!player.rig.avatar.scene.getObjectByName("Style"+player.identity))throw Error("Modelo")
      return [...selected].sort()
    }""") == sorted(arts)
    p.locator("#lineup button").nth(1).click()
    out = p.evaluate("""()=>{
  document.querySelector("#play").click()
  const {input:i,step,V,player:a,fighters,brains}=game,b=fighters[1]
  brains.forEach(br=>br.tick=()=>br.f.move(new V()))
  const run=n=>{while(n-->0)step()}
  i.edges.add("Digit2");i.edges.add("Digit3");step()
  if(a.action||a.cd.cast)throw Error("Afinidad ajena")
  return [3,7,6].map(id=>{
    i.clear();i.yaw=0
    for(const [f,z] of [[a,21],[b,19.65]]){
     f.body.setTranslation(new V(0,2,z),true);f.body.setLinvel(new V(),true)
     f.cancelCombo();f.hp=100;f.hurt=f.inv=0;f.push.setScalar(0)
    }
    run(24)
    if(id===6){i.edges.add('Space');run(6)}
    if(id===7)i.held.add("KeyS")
    i.edges.add("KeyK");step();const clip=a.action
    run(36)
    return [clip,b.hp]
  })
 }""")
    print(out)
    assert out == [["strike3", 78], ["strike7", 84], ["strike6", 81]]
