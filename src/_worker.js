// Type Rush • Cloudflare Pages advanced-mode Worker. D1 binding: SCORES.
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
const send=(data,status=200)=>Response.json(data,{status,headers})
const ttl=3600000
const schema=[
 'CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, started INTEGER NOT NULL, slots TEXT NOT NULL)',
 'CREATE INDEX IF NOT EXISTS by_start ON runs(started)',
 'CREATE TABLE IF NOT EXISTS scores (id TEXT PRIMARY KEY, initials TEXT NOT NULL, score INTEGER NOT NULL, correct INTEGER NOT NULL, created INTEGER NOT NULL)',
 'CREATE INDEX IF NOT EXISTS ranking ON scores(score DESC,correct DESC,created ASC)',
 'CREATE TABLE IF NOT EXISTS totals (id INTEGER PRIMARY KEY, correct INTEGER NOT NULL)',
 'INSERT OR IGNORE INTO totals SELECT 1,COALESCE(SUM(correct),0) FROM scores',
 'CREATE TABLE IF NOT EXISTS counted (id TEXT PRIMARY KEY REFERENCES runs(id) ON DELETE CASCADE, correct INTEGER NOT NULL)'
]
let init
async function handle(request,env){
 const url=new URL(request.url), path=url.pathname
 // Pages would otherwise serve the game as a fallback for this retired page.
 if(/^\/design-system(?:\.html)?\/*$/i.test(path)){
   return new Response('404 - Page not found',{status:404,headers:{...headers,'Content-Type':'text/plain; charset=utf-8','X-Robots-Tag':'noindex'}})
 }
 if(!path.startsWith('/api/'))return env.ASSETS.fetch(request)
 const db=env.SCORES
 if(!db)return send({error:'Leaderboard offline'},503)
 if(!['/api/scores','/api/start','/api/guesses'].includes(path))return send({error:'Unknown endpoint'},404)
 if(request.method!=='GET' && request.method!=='POST')return send({error:'Method not allowed'},405)
 if(request.method==='POST' && (request.headers.get('Origin')!==url.origin || request.headers.get('Content-Type')!=='application/json'))return send({error:'Expected game submission'},403)
 if(!init)init=db.batch(schema.map(sql=>db.prepare(sql))).catch(e=>{init=null;throw e})
 await init
 const total=async()=>send(await db.prepare('SELECT correct FROM totals WHERE id=1').first())
 if(path==='/api/guesses'&&request.method==='GET')return total()
 const top=async()=>send({scores:(await db.prepare('SELECT initials,score,correct,created FROM scores ORDER BY score DESC,correct DESC,created LIMIT 10').all()).results})
 if(request.method==='GET')return path==='/api/scores'?top():send({error:'POST required'},405)
 const now=Date.now()
 if(Number(request.headers.get('Content-Length'))>2048)return send({error:'Too large'},413)
 if(path==='/api/start'){
   const id=crypto.randomUUID()
   const slots=Array.from(crypto.getRandomValues(new Uint8Array(10)),x=>x%4)
   await db.batch([
     db.prepare('DELETE FROM runs WHERE started < ?').bind(now-ttl),
     db.prepare('INSERT INTO runs VALUES(?,?,?)').bind(id,now,slots.join(''))
   ])
   return send({id,slots})
 }
 const body=await request.json().catch(()=>null)
 const partial=path==='/api/guesses'
 if(!body||typeof body.id!=='string'||body.id.length!==36||!Array.isArray(body.moves)||body.moves.length<1||body.moves.length>10)return send({error:'Check game'},400)
 if(!partial&&(typeof body.initials!=='string'||!/^[A-Z0-9]{1,3}$/.test(body.initials)||body.moves.length!==10))return send({error:'Check initials and game'},400)
 const run=await db.prepare('SELECT * FROM runs WHERE id=?').bind(body.id).first()
 if(!run||now-run.started>ttl)return send({error:'Game expired or already posted'},409)
 let score=0,correct=0,elapsed=0
 for(const [n,move] of body.moves.entries()){
  const limit=8400-n*600
  if(!Array.isArray(move)||move.length!==2)return send({error:'Invalid round'},400)
  const [choice,ms]=move
  if(!Number.isInteger(choice)||choice< -1||choice>3||!Number.isInteger(ms)||ms<0||ms>limit||((choice<0)!==(ms===limit)))return send({error:'Invalid answer'},400)
  elapsed+=3200-n*280+ms
  if(choice===Number(run.slots[n])){correct++;score+=100+Math.ceil(100*(limit-ms)/limit)}
 }
 if(now-run.started+1800<elapsed)return send({error:'Game timing invalid'},400)
 // Count only the increase for each run. D1 executes a batch atomically,
 // so a retry, late round or leaderboard post cannot double count a guess.
 const tally=[
   db.prepare('UPDATE totals SET correct=correct+MAX(0,?-COALESCE((SELECT correct FROM counted WHERE id=?),0)) WHERE id=1 AND EXISTS(SELECT 1 FROM runs WHERE id=?)').bind(correct,body.id,body.id),
   db.prepare('INSERT INTO counted SELECT id,? FROM runs WHERE id=? ON CONFLICT(id) DO UPDATE SET correct=MAX(counted.correct,excluded.correct)').bind(correct,body.id)
 ]
 if(partial){
   await db.batch(tally)
   return total()
 }
 const [,,saved]=await db.batch([
   ...tally,
   db.prepare('INSERT OR IGNORE INTO scores(id,initials,score,correct,created) SELECT id,?,?,?,? FROM runs WHERE id=?').bind(body.initials,score,correct,now,body.id),
   db.prepare('DELETE FROM runs WHERE id=?').bind(body.id),
   db.prepare('DELETE FROM scores WHERE id IN (SELECT id FROM scores ORDER BY score DESC,correct DESC,created ASC LIMIT -1 OFFSET 100)')
 ])
 if(!saved.meta.changes)return send({error:'Already posted'},409)
 return top()
}
export default {async fetch(request,env){
 try{return await handle(request,env)}catch{return send({error:'Scores unavailable'},503)}
}}

