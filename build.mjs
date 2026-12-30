import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync, mkdirSync, cpSync} from 'node:fs'
await build({entryPoints:['src/main.js'],outfile:'assets/journey.js',format:'iife',bundle:true,minify:true,target:['es2020'],legalComments:'none'})
// GitHub Pages serves the repository root. Update asset URLs when their contents change.
const read = file => readFileSync(file, 'utf8')
const source = read('index.html')
const page = source.replace(/(style\.css|assets\/journey\.js)(?:\?v=[a-f0-9]+)?(?=")/g, (_,file) => {
  const hash = createHash('sha256').update(read(file)).digest('hex').slice(0,12)
  return file + '?v=' + hash
})
if (source !== page) writeFileSync('index.html',page)
mkdirSync('dist',{recursive:true})
for(const file of ['assets','index.html','style.css']) cpSync(file,'dist/'+file,{recursive:true})
if(process.argv.includes('--standalone')){
  const mime={svg:'image/svg+xml',woff2:'font/woff2',webp:'image/webp',gif:'image/gif',png:'image/png',jpg:'image/jpeg',mp4:'video/mp4'}
  const url=file=>'data:'+mime[file.split('.').pop()]+';base64,'+readFileSync(file).toString('base64')
  const inline=s=>s.replace(/(?<!\/)assets\/[\w\-./]+\.(?:svg|woff2|webp|gif|jpg|mp4|png)/g,url)
  const js=read('assets/journey.js').replace(/<\/script/gi,'<\\/script')
  const licenses=['three-LICENSE.txt','fonts/manrope-OFL.txt','fonts/newsreader-OFL.txt','fonts/seal-OFL.txt'].map(f=>read('assets/'+f)).join('\n')
  const html=inline(page).replace(/<link rel="stylesheet" href="style\.css\?v=[a-f0-9]+">/,()=>'<style>'+inline(read('style.css'))+'</style>').replace(/<script src="assets\/journey\.js\?v=[a-f0-9]+"><\/script>/,()=>'<script>'+js+'</script>\n<!--\n'+licenses+'\n-->')
  writeFileSync('Ken-Li-Portfolio.html',html)
}
