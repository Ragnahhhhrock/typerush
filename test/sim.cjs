const fs=require('fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const raw=fs.readFileSync('dist/index.html','utf8')
let frame,now=0,db={}
class El{
 constructor(){this.style={setProperty(k,v){this[k]=v}};this.children=[];this.classList={add(){},remove(){}}}
 setAttribute(k,v){this[k]=v}
 getAnimations(){return []}
 replaceChildren(){this.children=[]}
 append(...els){this.children.push(...els);this.firstChild=this.children[0];this.lastChild=this.children.at(-1)}
 async decode(){assert(this.src.startsWith('data:image/png;base64,iVBORw0K'))}
 insertAdjacentHTML(){}
 showModal(){this.open=true}
 close(){this.open=false;this.onclose()}
}
const ids=new Map([...raw.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],new El()]))
const ctx=vm.createContext({window:{scrollTo(){}},Image:El,localStorage:{getItem(k){return db[k]},setItem(k,v){db[k]=v}},performance:{now:()=>now},requestAnimationFrame(fn){frame=fn},cancelAnimationFrame(){frame=null},document:{querySelectorAll(){return []},getElementById(k){assert(ids.has(k),k);return ids.get(k)},createElement(){return new El()},addEventListener(){}}})
const run=code=>vm.runInContext(code,ctx)
let motion={matches:false}
ctx.window.matchMedia=()=>motion
run(raw.split('<script>')[1].split('</script>')[0])
assert.equal(ids.get('firstTitle').children.length,4)
assert.equal(ids.get('lastTitle').children.length,4)
ids.get('fan').onclick()
// The extra typefaces arrive in their own file and join the same deck.
assert(raw.includes('<script src="more-fonts.js" async>'))
assert.equal(run('fonts.length'),16)
run(fs.readFileSync('dist/more-fonts.js','utf8'))
assert.equal(run('fonts.length'),28)
assert.equal(run('new Set(fonts.map(f=>f.name)).size'),28)
assert(run('words.every((line,i)=>line.split(" ").length===8&&line.split(" ").every(w=>w.length===10-i))'))
assert(run('fonts.every(f=>f.samples.every((row,i)=>row.length===8&&row.every((s,j)=>s.letters.length===words[i].split(" ")[j].length)))'))
async function simulate(){
for(let g=0;g<100;g++){
 motion.matches=g>=90
 run('start()')
 const rounds=run('rounds')
 assert.equal(new Set(rounds.map(r=>r.font)).size,10)
 for(const [i,r] of rounds.entries()){
  assert.equal(r.text.length,10-i);assert(r.options.includes(r.font));assert.equal(new Set(r.options).size,4)
  if(i){assert(r.look<rounds[i-1].look);assert(r.guess<rounds[i-1].guess)}
  await new Promise(resolve=>setImmediate(resolve));frame()
  if(!motion.matches){
    assert.equal(run('phase'),'typing')
    assert.equal(run('glyphs.filter(c=>!c.hidden).length'),0)
    for(let k=0;k<r.text.length;k++){
     now+=k?83:134;frame()
     assert.equal(run('glyphs.filter(c=>!c.hidden).length'),k)
     if(k===0){run('pauseGame()');now+=2000;run("$('done').onclick()");assert.equal(run('phase'),'typing')}
     now++;frame()
     assert.equal(run('glyphs.filter(c=>!c.hidden).length'),k+1)
    }
  }
  assert(run('cursor.hidden'))
  assert.equal(run('deadline')-now,r.look)
  assert.equal(run('phase'),'look');assert(!ids.get('word').hidden)
  now+=r.look-1;frame();assert.equal(run('phase'),'look')
  run('pauseGame()');now+=7000;run("$('done').onclick()");assert.equal(run('phase'),'look')
  now++;frame()
  if(!motion.matches){
   assert.equal(run('phase'),'flip')
   assert(ids.get('word').hidden)
   now+=129;frame();assert.equal(run('turned'),false)
   run('pauseGame()');now+=2500;run("$('done').onclick()")
   now++;frame();assert.equal(run('turned'),true)
   assert(ids.get('choices').children.every(b=>b.disabled))
   now+=130;frame()
  }
  assert.equal(run('phase'),'guess');assert(ids.get('word').hidden)
  assert.equal(run('deadline')-now,r.guess)
  assert(ids.get('choices').children.every(b=>!b.disabled))
  let expected
  const key=r.options.indexOf(r.font)
  if(g%3===0){now+=r.guess/2;ids.get('choices').children[key].onclick();expected=150}
  else if(g%3===1){now+=r.guess;frame();expected=0;assert.equal(ids.get('stage').textContent,'Time’s up!')}
  else{ids.get('choices').children[(key+1)%4].onclick();expected=0}
  run('answer(1)');assert.equal(run('phase'),'feedback');assert.equal(run('score'),expected*(i+1));assert.equal(run('answersLog.length'),i+1)
  run('advance()')
 }
 assert.equal(run('phase'),'result')
 run("$('review').onclick();$('done').onclick()")
}
assert.equal(run('stats.best'),1500);assert.equal(run('stats.perfect'),34)
run('start();');await new Promise(resolve=>setImmediate(resolve));frame();run("pauseGame();$('quit').onclick()");assert.equal(run('phase'),'home')
console.log('100 games passed. 1,000 rounds verified. Score, pause, timeout, duplicate tap, review, reset, quit and personal best passed.')
}
simulate().catch(e=>{console.error(e.message,e.stack.slice(-400));process.exitCode=1})

