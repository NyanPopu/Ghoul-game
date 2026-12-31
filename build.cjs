const fs=require('fs'),read=p=>fs.readFileSync(p,'utf8'),strip=require('module').stripTypeScriptTypes
let imports={}
for(let p of [...fs.readdirSync('src').filter(x=>x.endsWith('.ts')).map(x=>'src/'+x),'test/sim.ts']){
let s=strip(read(p)).replace(/import '.\/style.css';/g,'').replace(/'(\.\.?\/(?:src\/)?\w+)'/g,"'$1.mjs'")
fs.writeFileSync(p.replace('.ts','.mjs'),s)
if(p.startsWith('src/')) imports['game/'+p.slice(4,-3)+'.mjs']='data:text/javascript;base64,'+Buffer.from(s.replace(/from '\.\//g,"from 'game/")).toString('base64')
}
fs.writeFileSync('Ghoul-game.html',read('dev.html').replace(/<script.*<\/script>/,()=>'<style>'+read('src/style.css')+'</style><script type="importmap">'+JSON.stringify({imports})+'</script><script type="module">import "game/main.mjs"</script>'))
