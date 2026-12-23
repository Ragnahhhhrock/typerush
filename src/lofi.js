// Eight bars at 80 bpm, rendered once per session. Every tail wraps at the loop point.
function makeLoop(context){
 const rate=22050,beat=.75,buffer=context.createBuffer(1,24*rate,rate)
 const mix=buffer.getChannelData(0),tau=2*Math.PI
 function add(at,length,voice){
   const start=Math.round(at*beat*rate),count=Math.round(length*rate)
   for(let i=0;i<count;i++){
     const t=i/rate
     mix[(start+i)%mix.length]+=voice(t)*Math.min(1,(count-i)/240)
   }
 }
 function key(at,note,level,length){
   const w=tau*440*2**((note-69)/12)
   add(at,length,t=>{
     const phase=w*t+.034*Math.sin(tau*3.8*t)
     return level*Math.min(1,70*t)*Math.exp(-3*t/length)*
       (Math.sin(phase)+.17*Math.sin(2.002*phase)+.08*Math.sin(3*phase)*Math.exp(-8*t))
   })
 }
 const chords=[[38,53,57,60,64],[43,53,57,59,64],[36,52,55,59,62],[41,52,55,57,60],
               [38,53,57,60,64],[43,53,57,59,62],[40,50,55,59,62],[33,49,55,60,64]]
 chords.forEach(([bass,...notes],bar)=>{
   const b=bar*4
   for(const [i,n] of notes.entries()){
     key(b+.03+i*.015,n,.034,2.15)
     key(b+2.57+i*.012,n,.019,.84)
   }
   key(b,bass,.085,1.52)
   key(b+2.55,bass+7,.052,.78)
   if(bar%2)key(b+3.54,notes[2]+12,.017,1)
   for(const offset of [0,2.54]){
     add(b+offset,.28,t=>.12*Math.exp(-16*t)*Math.sin(tau*(49*t+1.65*(1-Math.exp(-42*t)))))
   }
   for(const offset of [1.025,3.025]){
     let low=0
     add(b+offset,.22,t=>{
       low+=.35*(Math.random()*2-1-low)
       return (.125*low+.03*Math.sin(tau*175*t))*Math.exp(-21*t)
     })
   }
   for(let i=0;i<8;i++){
     let previous=0
     add(b+i/2+(i%2?.06:0),.09,t=>{
       const v=Math.random()-.5,hat=(v-previous)*(i%2?.035:.018)
       previous=v
       return hat*Math.exp(-55*t)
     })
   }
 })
 return buffer
}
function createMusic(context){
 const buffer=makeLoop(context),gain=context.createGain()
 gain.gain.value=.58
 gain.connect(context.destination)
 let source=null,offset=0,started=0
 return {
   play(){
     if(source)return
     source=context.createBufferSource()
     source.buffer=buffer
     source.loop=true
     source.connect(gain)
     started=context.currentTime
     source.start(started,offset)
   },
   pause(reset=false){
     if(source){
       offset=(offset+context.currentTime-started)%buffer.duration
       source.stop()
       source.disconnect()
       source=null
     }
     if(reset)offset=0
   }
 }
}
