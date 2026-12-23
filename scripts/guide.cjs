const fs=require('fs')
const {art,fonts}=require('../src/rush.json')
const base='dist/', css=fs.readFileSync(base+'type-rush.css','utf8')
const palette={yellow:'Page background',ink:'Text and outlines',paper:'Cards and panels',lilac:'Memorise timer',coral:'Missed round',mint:'Correct choice',error:'Incorrect choice',focus:'Keyboard focus'}
const swatches=Object.entries(palette).map(([key,meaning])=>{
 const hex=css.split('--'+key+':')[1].slice(0,7)
 return '<section><button title="Copy '+hex+'" aria-label="Copy '+key+' colour" style="background:'+hex+'" data-hex="'+hex+'"></button><b>'+key+'</b><code>'+hex.toUpperCase()+'</code><small>'+meaning+'</small></section>'
}).join('')
function word(m){
 return '<span style="display:block;position:relative;aspect-ratio:'+m.w+'/'+m.h+'">'+m.letters.map(([x,y,w,h,url])=>'<img alt="" style="position:absolute;left:'+100*x/m.w+'%;top:'+100*y/m.h+'%;width:'+100*w/m.w+'%;height:'+100*h/m.h+'%" src="'+url+'">').join('')+'</span>'
}
let preview=fs.readFileSync(base+'Type-Rush-Open-Graph.png').toString('base64')
let template=fs.readFileSync('src/system.html','utf8')
const picks=[5,0,1,6].map((n,i)=>'<button class="tr-button tr-option" data-state="'+(['idle','idle','hit','miss'][i])+'"><img alt="" src="'+fonts[n].example+'">'+(['','','✓ ','× '][i])+fonts[n].name+'</button>').join('')
for(const [k,v] of Object.entries({TOKENS:css,PALETTE:swatches,FIRST:word(art.title),LAST:word(art.font),PICKS:picks,PREVIEW:preview}))template=template.replaceAll('@'+k+'@',()=>v)
fs.mkdirSync('local',{recursive:true})
fs.writeFileSync('local/design-system.html',template)


