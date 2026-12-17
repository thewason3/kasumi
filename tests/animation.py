"""Comprueba la presentación y el movimiento real del esqueleto exportado."""

import os
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    browser = w.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--no-sandbox", "--disable-webgl"]
    )
    p = browser.new_page(viewport={"width": 1152, "height": 648})
    p.goto(os.getenv("GAME_URL", "http://localhost:5173/?map=valle"))
    p.click("#combo")
    p.wait_for_function("game.player.rig.avatar.current.getClip().name==='strike3'")
    result = p.evaluate("""()=>{
      const roster=game.fighters.map(f=>f.rig.avatar)
      const a=roster[0]
      const poses={}
      for (const clip of ['idle','strike1','strike2','strike3','strike4','strike5','strike6','strike7']){
        a.update(.15,0,false,false,clip,.46,false,0,0,false)
        a.scene.updateWorldMatrix(true,true)
        poses[clip]=['HandR','HandL','FootL','FootR'].map(name=>{
          const bone=a.scene.getObjectByName(name)
          const v=bone.getWorldPosition(bone.position.clone())
          return a.scene.worldToLocal(v).toArray().map(x=>+x.toFixed(3))
        })
      }
      return {poses,styles:roster.map(a=>a.scene.getObjectByProperty('isSkinnedMesh',true).geometry.uuid),
      independent:new Set(roster.map(a=>a.scene.getObjectByName('HandL'))).size,
      count:a.clips.size}
    }""")
    print(result["poses"])
    assert (
        result["count"] == 22
        and result["independent"] == 6
        and len(set(result["styles"])) == 6
    )
    poses = result["poses"]
    for i in range(3):
        assert poses[f"strike{i+1}"][i][2] > poses["idle"][i][2] + 0.32
    assert poses["strike3"][2][1] > 0.75
    for n, joint in [(4, 0), (5, 1), (6, 3)]:
        assert poses[f"strike{n}"][joint][2] > poses["idle"][joint][2] + 0.25
    p.click("#play")
    assert p.is_hidden("#preview") and p.is_hidden("#combo")
    browser.close()
