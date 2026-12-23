const assert=require('node:assert/strict')
const makeLoop=new Function(require('node:fs').readFileSync('src/lofi.js','utf8')+'\nreturn makeLoop')()
let samples
const buffer=makeLoop({createBuffer:(channels,n,rate)=>({duration:n/rate,getChannelData:()=>samples=new Float32Array(n)})})
assert.equal(buffer.duration,24)
let peak=0
for(let i=0;i<samples.length;i+=22050){
 const chunk=samples.subarray(i,i+22050)
 assert(chunk.some(v=>Math.abs(v)>.02))
 for(const v of chunk)peak=Math.max(peak,Math.abs(v))
}
assert(peak<1)
console.log('Music passed. 24 seconds of audio, peak',peak.toFixed(3))

// Exercise the game's real handlers with a browser that starts suspended.
const setup=require('node:fs').readFileSync('test/sim.cjs','utf8').split('async function simulate')[0]
const {ctx,ids,run}=new Function('require',setup+'\nreturn {ctx,ids,run}')(require)
const listeners={}
ctx.document.addEventListener=(event,fn)=>listeners[event]=fn
let audio,events=[],timers=new Map()
const param=()=>({setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}})
const node=()=>({connect(){},disconnect(){},stop(){},frequency:param(),gain:param(),Q:param(),
 start(){events.push(this.loop?'music':this.buffer?.duration===1/48000?'prime':'effect')}})
ctx.window.navigator={audioSession:{type:'auto'}}
ctx.setTimeout=(fn,ms)=>{timers.set(ms,fn);return ms}
ctx.clearTimeout=ms=>timers.delete(ms)
ctx.window.AudioContext=class {
 constructor(){audio=this;this.state='suspended';this.sampleRate=48000;this.currentTime=0}
 resume(){events.push('resume');return Promise.resolve()}
 suspend(){this.state='suspended';return Promise.resolve()}
 close(){this.state='closed';return Promise.resolve()}
 createBuffer(n,size,rate){const a=new Float32Array(size);return {duration:size/rate,getChannelData:()=>a}}
 createBufferSource(){return node()}
 createGain(){return node()}
 createBiquadFilter(){return node()}
 createOscillator(){return node()}
}
const running=()=>{audio.state='running';audio.onstatechange()}
run('sound.start()')
assert.equal(ctx.window.navigator.audioSession.type,'playback')
assert.deepEqual(events.slice(0,2),['resume','prime'])
running()
assert.equal(events.filter(k=>k==='effect').length,7)
assert.equal(events.filter(k=>k==='music').length,1)
audio.state='interrupted'
run('sound.play("key");sound.unlock()')
running()
assert.equal(events.filter(k=>k==='effect').length,9)
run('sound.pause()')
assert.equal(ctx.window.navigator.audioSession.type,'auto')
assert.equal(audio.state,'suspended')
ids.get('testSound').onclick()
running()
assert(timers.has(3000))
timers.get(3000)()
assert.equal(ctx.window.navigator.audioSession.type,'auto')
run('sound.resume()')
assert.equal(ctx.window.navigator.audioSession.type,'playback')
run('sound.stop()')
assert.equal(ctx.window.navigator.audioSession.type,'auto')
console.log('Audio startup, queued effects, interruption, pause, test playback and resume passed.')
