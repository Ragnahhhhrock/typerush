import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import worker from '../dist/_worker.js'
const sql=new DatabaseSync(':memory:')
class Query{
 constructor(q){this.q=q;this.params=[]}
 bind(...p){this.params=p;return this}
 first(){return sql.prepare(this.q).get(...this.params)}
 all(){return {results:sql.prepare(this.q).all(...this.params)}}
 run(){return {meta:sql.prepare(this.q).run(...this.params)}}
}
const env={SCORES:{prepare:q=>new Query(q),batch:async qs=>qs.map(q=>q.run())}}
const origin='https://typerush.30products30days.com'
async function request(path='scores',data,expected=200){
 let res=await worker.fetch(new Request(origin+'/api/'+path,data?{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)}:{}),env)
 assert.equal(res.status,expected);return res.json()
}
assert.deepEqual(await request(),{scores:[]})
for(let i=0;i<14;i++){
 let {id,slots}=await request('start',{})
 let payload={id,initials:'AB',moves:slots.map(n=>[n,100+i*100])}
 await request('scores',payload,400)
 sql.prepare('UPDATE runs SET started=started-60000').run()
 await request('scores',{...payload,initials:'<i>'},400)
 let {scores}=await request('scores',payload)
 assert.equal(scores.length,Math.min(i+1,10))
 assert.equal(scores[0].correct,10)
 assert.deepEqual(scores.map(a=>a.score),scores.map(a=>a.score).sort((a,b)=>b-a))
 await request('scores',payload,409)
}
console.log('Leaderboard passed: score calculations, order, top ten, duplicate protection, initials and game time validation.')


