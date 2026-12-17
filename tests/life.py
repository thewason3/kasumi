"""Interacción con vecinos, locales y patrulla."""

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
    p.goto(url)
    p.wait_for_selector("#play:enabled")
    result = p.evaluate("""()=>{
    document.querySelector('#play').click()
    const {input:i,life,step,draw,player:f,V}=game
    const run=n=>{while(n--)step()},tap=k=>{i.edges.add('Key'+k);step()},put=(x,z)=>{f.body.setTranslation(new V(x,.92,z),true);run(4)}
    const inspect=()=>{draw(.04);return document.querySelector('#talk').textContent}
    const check=(cond,msg)=>{if(!cond)throw Error(msg+' '+inspect()+' '+f.p.toArray())}
    put(-2,29);tap('H');check(inspect().includes('caldo'),'diálogo')
    for(const [n,x,z] of [[0,3,27],[1,-3,27],[2,-9,-3],[3,9,-3]]){
      put(x,z);tap('B');run(30);check(life.room===n&&Math.abs(f.p.y+9.1)<.05,'entrada '+n)
      f.chakra=20;tap('H')
      if(n===0)check(f.chakra===100,'comida')
      if(n===1){tap('Q');run(38);check(!f.cd.throw,'armería')}
      if(n===2){
       check(inspect().includes('Puñetazo'),'inicio')
       for(const key of ['J','K','Q']){tap(key);run(50)}
       check(life.squad,'patrulla')
      }
      if(n===3)check(f.chakra===100,'hospital')
      tap('B');run(15);check(life.room===-1&&Math.abs(f.p.y-.9)<.1,'salida')
    }
    i.yaw=Math.PI;i.held.add('KeyW');run(32);i.held.clear();i.held.add('KeyD');run(122);i.held.clear();run(10);draw(.04)
    check(life.team.length===3&&life.team.every(r=>r.root.visible&&r.root.position.distanceTo(f.p)<8),'desplazamiento')
    return [f.p.toArray(),document.querySelector('#perks').textContent]
    }""")
    print(result)
    assert not errors, errors
    b.close()
