"""Prueba la cámara, la entrada de ratón y las colisiones en Vite."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox','--disable-webgl'])
    page = browser.new_page(viewport={'width':1152,'height':648})
    page.on('pageerror',lambda e:print('ERROR',e))
    run = page.evaluate
    url = os.getenv('GAME_URL','http://localhost:5173/?map=valle')
    # Simula un navegador que deniega la captura del puntero.
    page.add_init_script("HTMLCanvasElement.prototype.requestPointerLock=()=>Promise.reject(new Error('denied'))")
    page.goto(url)
    page.wait_for_selector('#play:enabled')
    run('game.brains.forEach(b=>b.tick=()=>{})')
    page.locator('#sensitivity').press('ArrowRight')
    assert run('Math.abs(game.input.sensitivity-.00441)<1e-6')
    page.click('#play')
    page.mouse.move(320,330)
    page.wait_for_function('game.input.turnX===0')
    yaw=run('game.input.yaw')
    page.mouse.move(480,330,steps=6)
    page.wait_for_function('initial=>Math.abs(game.input.yaw-initial)>.33',arg=yaw,timeout=2500)
    print('Giro, radianes',run('game.input.yaw')-yaw)
    run("""()=>{
      const {player,input,fighters,step}=game
      input.clear();input.yaw=0;input.pitch=.25
      for(const [f,x,z] of [[player,0,21],[fighters[1],1.2,16.6]]){
        f.body.setTranslation({x,y:2,z},true); f.body.setLinvel({x:0,y:0,z:0},true)
      }
      for(let n=0;n<20;n++)step()
    }""")
    page.mouse.down()
    page.wait_for_function("game.fighters[1].hp===52",timeout=4000)
    page.mouse.up()
    report=run("""()=>[game.player.combo,game.player.p.z,game.player.cd.throw,game.fighters[1].hp]""")
    print('Clic mantenido',report)
    assert report[0]==3 and report[1]<18 and report[2:]==[0,52]
    page.wait_for_function("!game.player.action")
    run("""()=>{
      const {player,fighters,input,step}=game
      input.yaw=-Math.PI/2
      for(const [f,x] of [[player,6.4],[fighters[1],9.6]]){
        f.body.setTranslation({x,y:2,z:-6},true);f.body.setLinvel({x:0,y:0,z:0},true)
        f.push.setScalar(0)
      }
      for(let n=0;n<15;n++)step()
    }""")
    page.keyboard.press('j')
    page.wait_for_function("game.player.action.startsWith('strike')")
    page.wait_for_function("!game.player.action")
    assert run("game.fighters[1].hp===52&&game.player.p.x<7")
    print('Muro verificado')
    page.reload()
    page.wait_for_selector('#play:enabled')
    counts=run("""()=>{
      document.querySelector('#play').click()
      const {fighters,step}=game
      const count={golpes:0,kunai:0,katon:0}
      for(const f of fighters){
        const original=f.damage.bind(f)
        f.damage=(a,from,force,label)=>{
          const prev=f.hp
          original(a,from,force,label)
          if(from&&f.hp<prev){
            if(label==='Kunai')count.kunai++
            else if(label.startsWith('Katon'))count.katon++
            else count.golpes++
          }
        }
      }
      for(let n=0;n<600;n++)step()
      return count
    }""")
    print('Impactos de bots en 10 segundos',counts)
    assert counts['golpes']>counts['kunai']
    browser.close()
