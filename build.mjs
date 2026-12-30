import {build} from 'esbuild'
import {readFileSync, writeFileSync, mkdirSync, cpSync} from 'node:fs'
await build({entryPoints:['src/main.js'],outfile:'assets/journey.js',format:'iife',bundle:true,minify:true,target:['es2020'],legalComments:'none'})
mkdirSync('dist',{recursive:true})
for(const file of ['assets','index.html','style.css']) cpSync(file,'dist/'+file,{recursive:true})
if(process.argv.includes('--standalone')){
  const read=f=>readFileSync(f,'utf8')
  const mime={svg:'image/svg+xml',woff2:'font/woff2',webp:'image/webp',png:'image/png',jpg:'image/jpeg',mp4:'video/mp4'}
  const url=file=>'data:'+mime[file.split('.').pop()]+';base64,'+readFileSync(file).toString('base64')
  const inline=s=>s.replace(/assets\/[\w\-./]+\.(?:svg|woff2|webp|jpg|mp4|png)/g,url)
  const js=read('assets/journey.js').replace(/<\/script/gi,'<\\/script')
  const licenses=['three-LICENSE.txt','fonts/manrope-OFL.txt','fonts/newsreader-OFL.txt','fonts/seal-OFL.txt'].map(f=>read('assets/'+f)).join('\n')
  const html=inline(read('index.html')).replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+inline(read('style.css'))+'</style>').replace('<script src="assets/journey.js"></script>',()=>'<script>'+js+'</script>\n<!--\n'+licenses+'\n-->')
  writeFileSync('Ken-Li-Portfolio.html',html)
}
