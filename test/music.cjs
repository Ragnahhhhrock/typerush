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
