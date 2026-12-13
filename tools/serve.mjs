import http from 'node:http'
import fs from 'node:fs/promises'
const type={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',webmanifest:'application/manifest+json',webp:'image/webp',png:'image/png',mp3:'audio/mpeg',woff2:'font/woff2'}
const port=Number(process.env.PORT||4173)
http.createServer(async(req,res)=>{
  try {
    let file=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1))||'index.html'
    if(!/^(index\.html|styles\.css|app\.js|sw\.js|manifest\.webmanifest|assets\/[a-zA-Z0-9_./-]+)$/.test(file)||file.includes('..')) throw Error()
    const data=await fs.readFile(file)
    res.writeHead(200,{'content-type':type[file.split('.').pop()]||'application/octet-stream','cache-control':'no-cache'})
    res.end(data)
  } catch {res.writeHead(404);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
