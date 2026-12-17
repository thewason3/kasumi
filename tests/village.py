"""Prueba de integración de la aldea bajo Vite."""

import os
from playwright.sync_api import sync_playwright

url = os.getenv("GAME_URL", "http://localhost:5173").split("?")[0]
with sync_playwright() as w:
    b = w.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--no-sandbox", "--disable-webgl"]
    )
    p = b.new_page(viewport={"width": 960, "height": 540})
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.add_init_script(
        """const raf=requestAnimationFrame;window.requestAnimationFrame=f=>{if(f.name!=='frame')return raf(f)}"""
    )
    for suffix in ["", "?modo=combate"]:
        p.goto(url + suffix)
        p.wait_for_selector("#play:enabled")
        p.evaluate(
            "document.querySelectorAll('#lineup button')[3].click();document.querySelector('#play').click()"
        )
        if suffix:
            result = p.evaluate(
                """()=>{for(let i=0;i<360;i++)game.step();game.draw(.02);return game.fighters.map(f=>f.p.toArray())}"""
            )
            print("Combate", result)
            assert len(result) == 6 and all(0.7 < t[1] < 30 for t in result)
            continue
        result = p.evaluate("""()=>{
 const {step,player:f,input:i,draw,skip,fighters}=game
 const run=n=>{for(let j=0;j<n;j++)step()}
 const walk=(x,z)=>{
 i.held.add('KeyW')
 for(let j=0;j<620;j++){
 const d=f.p;if(Math.hypot(x-d.x,z-d.z)<.15)break
 i.yaw=Math.atan2(d.x-x,d.z-z);step()
 }
 i.clear();run(10);draw(.03)
 if(Math.hypot(f.p.x-x,f.p.z-z)>1)throw Error('Obstáculo '+[x,z]+' '+f.p.toArray())
 }
 skip(500);run(30)
 i.edges.add('KeyM');step();i.edges.add('KeyN');step();draw(.03)
 const plan=!document.querySelector('#plan').hidden&&document.querySelector('#mission').textContent.includes("Consejo")
 i.edges.add('KeyM');step()
 for(const [x,z] of [[0,40],[3,27],[-3,27],[0,0],[0,-16],[0,-3],[-9,-3],[-9,0],[-27,0],[-27,-7],[-27,0],[9,0],[9,-3],[0,0],[0,9]])walk(x,z)
 i.yaw=-Math.PI/2;i.held.add('ShiftLeft');i.held.add('KeyW')
 let climb=false
 for(let j=0;j<160;j++){step();climb||=f.wall;if(f.p.x>8.5)break}
 i.clear();run(75)
 const roof=f.p.toArray()
 walk(0,9);run(60)
 return {plan,roof,climb,end:f.p.toArray(),hp:f.hp,count:fighters.filter(f=>f.hp).length,stats:document.querySelector('#stats').textContent}
 }""")
        print(result, flush=True)
        assert result["plan"] and "8 / 8" in result["stats"] and result["count"] == 1
        assert (
            result["climb"]
            and result["roof"][1] > 6
            and 0.8 < result["end"][1] < 1
            and result["hp"] == 100
        )
    assert not errors, errors
    b.close()
