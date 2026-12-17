from playwright.sync_api import sync_playwright
w=sync_playwright().start()
b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
p=b.new_page(viewport={'width':960,'height':540})
p.on('console',lambda m:print(m.type,m.text[:700],flush=True) if m.type in ['error','warning'] else None)
p.on('pageerror',lambda e:print('ERROR',e,flush=True))
import os
p.goto(os.getenv('GAME_URL','http://localhost:5173/?map=valle'))
p.wait_for_selector('#play:enabled',timeout=30000)
ev=p.evaluate
p.locator("#lineup button").nth(1).click()
result=ev("""()=>{
 document.querySelector('#play').click()
 const {player:f,input:i,step,world,fighters:fs,brains,skip}=game
 brains.forEach(b=>b.tick=()=>{})
 const run=n=>{for(let j=0;j<n;j++)step()},tap=k=>{i.edges.add(k);step()},put=(f,x,y,z)=>{f.body.setTranslation({x,y,z},true);f.body.setLinvel({x:0,y:0,z:0},true)}
 const r={},enemy=fs[1]
 put(f,6,2,-7);run(22);i.yaw=-Math.PI/2;i.held.add('KeyW');i.held.add('ShiftLeft');run(31);r.wall=[f.wall,f.chakra,f.p.toArray()];i.clear()
 const tree=game.trunks.filter(t=>t.x>6&&t.z>7).sort((a,b)=>a.length()-b.length())[0]
 put(f,tree.x-3,tree.y+1,tree.z);i.held.add('KeyW');i.held.add('ShiftLeft');run(36);r.tree=[f.wall,f.chakra,f.p.y-tree.y];i.clear()
 put(f,0,2,4);i.yaw=0;skip(4);run(12);r.buff=f.buff
 put(f,0,2,21);put(enemy,0,2,19.6);run(28)
 for(let j=0;j<3;j++){tap('hit');run(23);r['hit'+j]=[f.combo,enemy.hp,enemy.p.toArray()]}
 put(enemy,0,2,14);run(30);f.start('throw',enemy.p.sub(f.p));run(37);r.kunai=enemy.hp
 f.start('cast',enemy.p.sub(f.p));run(60);r.katon=enemy.hp
 skip(104);run(60);r.zone=f.hp
 fs.slice(1).forEach(b=>b.damage(100));step();r.result=document.querySelector('h2').textContent
 return r
}""")
print(result)
assert result['wall'][1] < 100 and result['wall'][2][1] > 4
assert result['tree'][0] and result['tree'][2]>2
assert result['buff']
assert [result['hit'+str(i)][1] for i in range(3)]==[87,74,52]
assert result['kunai']==37 and result['katon']==3 and result['zone']<100
assert 'Victoria' in result['result']
assert ev("""()=>{document.querySelector('#play').click();game.step();return game.fighters.every(f=>f.hp===100&&f.body.isEnabled())}""")
print('Reinicio verificado')
result=ev("""()=>{
 const {player,brains,step,input,fighters,draw}=game
 brains.forEach(b=>b.tick=()=>{})
 const enemy=fighters[1]
 const run=n=>{for(let j=0;j<n;j++)step()}
 for(const [fighter,z] of [[player,21],[enemy,14]]){
   fighter.body.setTranslation({x:0,y:2,z},true)
   fighter.body.setLinvel({x:0,y:0,z:0},true)
 }
 run(28);draw(.08);input.edges.add('KeyT');run(15)
 input.held.add('KeyC');run(50);input.edges.add('KeyE');step();input.clear()
 run(36);draw(.02)
 return [enemy.hp,document.querySelector('.target b')?.innerText,document.querySelector('.result')?.innerText]
}""")
print(result)
assert result[0]==52 and result[1]=='♥ 52' and '−48' in result[2]
b.close()
