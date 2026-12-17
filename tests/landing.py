"""Comprueba la separación de cápsulas con la simulación a 60 Hz."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-webgl'])
    page = browser.new_page(viewport={'width':960,'height':540})
    page.goto(os.getenv('GAME_URL', 'http://localhost:5173/?map=valle'))
    page.wait_for_selector('#play:enabled')
    results = page.evaluate("""()=>{
      document.querySelector('#play').click()
      const {fighters,brains,step,input}=game
      const out=[]
      let chase=false
      for(const brain of brains)brain.tick=()=>{
        const d=brain.f.p.setScalar(0)
        if(chase&&brain.f.id===1)d.copy(fighters[0].p).sub(brain.f.p).setY(0).normalize()
        brain.f.move(d)
      }
      function drop(name,x,z,n,reverse=false,pressure=false){
        chase=pressure
        const group=fighters.slice(0,n)
        if(reverse)group.reverse()
        for(let i=0;i<3;i++){
          const f=group[i]??fighters[2]
          f.body.setTranslation(i<n?{x,y:1.56+i*2.3,z}:{x:16,y:3,z:7},true)
          f.body.setLinvel({x:0,y:0,z:0},true)
        }
        let worst=0
        for(let j=0;j<150;j++){
          step()
          if(j>90)worst=Math.max(worst,...group.map(f=>Math.abs(f.p.y-1.55)))
        }
        out.push([name,Number(worst.toFixed(3)),group.map(f=>f.p.toArray().map(v=>+v.toFixed(2)))])
      }
      drop('bot sobre jugador',-9,0,2)
      drop('jugador sobre bot',-9,0,2,true)
      drop('tres personajes',-9,0,3)
      drop('junto a la baranda',-9,1.32,2)
      drop('persecución',-9,0,2,false,true)
      return out
    }""")
    for name,error,positions in results:
        print(name,error,positions)
    assert all(error<.09 for _,error,_ in results)
    browser.close()
