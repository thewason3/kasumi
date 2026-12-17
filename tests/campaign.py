"""Campaña, reintentos, economía y restauración en Vite."""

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

    def play():
        p.wait_for_selector("#play:enabled")
        p.evaluate("""()=>{
            document.querySelector('#play').click()
            const {life,player:f,input:i,V,step,draw}=game
            const c=life.campaign,s=c.save
            const run=n=>{while(n--)step()}
            const tap=k=>{i.edges.add('Key'+k);step()}
            const put=(x,z)=>{f.body.setTranslation(new V(x,.92,z),true);f.body.setLinvel(new V(),true);run(4)}
            const visit=(x,z)=>{put(x,z);tap('L');run(2)}
            const check=(b,t)=>{if(!b)throw Error(t+JSON.stringify(s))}
            Object.assign(window,{c,f,s,put,run,tap,visit,check})
            run(8)
        }""")

    play()
    p.evaluate("""()=>{
      check(c.actors[1].body.scene.getObjectByName('AnbuFace'),'ANBU')
      visit(1.6,30);visit(-2,21)
      check(s.step===1,'primer paquete')
    }""")
    p.reload()
    play()
    result = p.evaluate("""()=>{
      check(s.step===1,'recuperar')
      visit(3,3);visit(8,-2);visit(1.6,30);tap('L')
      check(s.xp===80&&s.coins===120&&f.power===1.15,'pago')
      put(9,-3);tap('B');run(5);tap('L');tap('B');run(10)
      check(s.coins===85&&s.potions===2,'comprar')
      f.hp=20;tap('O');check(f.hp===70&&s.potions===1,'tónico')
      visit(-1.8,38);put(-2,48);run(16)
      check(c.enemy,'emboscada');f.damage(200);run(6);check(f.hp===100&&s.step===0&&!c.enemy,'derrota')
      const duel=(x,z)=>{
        f.hp=100;put(x,z+2);run(40);const e=c.enemy
        check(e&&e.hp>0,"combate "+[x,z,f.hp,f.p.toArray()])
        e.inv=0;e.damage(400,f);run(3)
      }
      duel(-2,47);duel(2,44);visit(-1.8,38)
      visit(-5.9,1.5);duel(-23,18);visit(-28,18)
      check(s.step===2,'rescate');put(9,-3);run(20);visit(-5.9,1.5)
      visit(-2.8,-14);duel(-27,-6);visit(-2.8,-14)
      visit(0,-16);duel(0,-5);duel(0,-10);visit(0,-16)
      check(s.wins===5&&s.xp===950&&f.power===1.6,'ascensos')
      game.draw(.03)
      return [s,f.power]
    }""")
    print(result, flush=True)
    p.reload()
    p.wait_for_selector("#play:enabled")
    with p.expect_download() as dl:
        p.click("#download")
    p.evaluate("localStorage.clear()")
    p.on("dialog", lambda d: d.accept())
    with p.expect_navigation():
        p.locator("#restore").set_input_files(dl.value.path())
    play()
    assert p.evaluate("s.wins===5 && f.power===1.6")
    assert not errors, errors
    b.close()
