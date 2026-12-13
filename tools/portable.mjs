// The distributable HTML contains the exact same application, local fonts, art, music and licenses.
import './build.mjs'
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
const read = name=>readFileSync(name,'utf8')
const types = {webp:'image/webp',png:'image/png',woff2:'font/woff2',mp3:'audio/mpeg'}
const embed = path=>'data:'+types[path.split('.').pop()]+';base64,'+readFileSync(path).toString('base64')
const embedded={}
for (const [dir,ext] of [['audio','mp3'],['art','webp']]){
  for(const file of readdirSync('assets/'+dir)){
    if(!file.endsWith('.'+ext)||['hero.webp','vertical.webp','park.webp','stadium.webp'].includes(file))continue
    embedded[file.split('.')[0]]=embed('assets/'+dir+'/'+file)
  }
}
const js='window.dangoAssets='+JSON.stringify(embedded)+';\n'+read('app.js')
const css=read('styles.css').replace(/url\((assets\/[^)]+)\)/g,(_,file)=>'url('+embed(file)+')')
const html=read('index.html').replace(/<link rel="(manifest|icon)"[^>]+>/g,'')
  .replace('<link rel="stylesheet" href="./styles.css">',()=>'<style>'+css+'</style>')
  .replace('<script src="./app.js" defer></script>',()=>'<script>'+js.replaceAll(/<\/script/gi,'<\\/script')+'</script>')
  .replace('</body>',()=>'<template id="licenses">'+read('assets/NOTICE.txt').replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template></body>')
mkdirSync('artifacts',{recursive:true})
writeFileSync('artifacts/泥団子バトラー.html',html)
