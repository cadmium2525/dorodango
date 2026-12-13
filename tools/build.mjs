import { build } from 'esbuild'
import { readdirSync, readFileSync, copyFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
await build({
  entryPoints:['src/main.js'], bundle:true, minify:true, outfile:'app.js', target:'es2020',
  format:'iife', legalComments:'inline', loader:{'.css':'text'},logLevel:'info'
})
for (const weight of [700,900]) copyFileSync('node_modules/@fontsource/m-plus-1p/files/m-plus-1p-japanese-'+weight+'-normal.woff2', 'assets/mplus-'+weight+'.woff2')
const libs = ['three','lucide','@fontsource/m-plus-1p']
writeFileSync('assets/NOTICE.txt', libs.map(n=>n+'\n'+readFileSync('node_modules/'+n+'/LICENSE','utf8')).join('\n\n')+'\n\nRapier 3D JS / Dimforge, Apache License 2.0\nhttps://github.com/dimforge/rapier.js\n'+readFileSync('tools/apache.txt','utf8'))
function files(directory){
  return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
    const path = join(directory,entry.name).replaceAll('\\','/')
    return entry.isDirectory()?files(path):[path]
  })
}
const assets=['index.html','app.js','styles.css','manifest.webmanifest',...files('assets')]
const hash=createHash('sha256')
for(const name of [...assets,'src/service-worker.js']) hash.update(name).update(readFileSync(name))
writeFileSync('sw.js', 'const version="'+hash.digest('hex').slice(0,16)+'", files='+JSON.stringify(assets)+';\n'+readFileSync('src/service-worker.js','utf8'))
