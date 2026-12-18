import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.md':'text/plain'};
createServer(async(req,res)=>{
 let path=new URL(req.url,'http://localhost').pathname;
 if(path.endsWith('/'))path+='index.html';
 if(!/^\/(?:design\/(?:brand\/)?|original\/)?[a-z0-9.-]+$/i.test(path)||!types[extname(path)])return res.writeHead(404).end();
 try{const body=await readFile(new URL('.'+path,import.meta.url));res.writeHead(200,{'Content-Type':types[extname(path)],'Cache-Control':'no-store'}).end(body)}
 catch{res.writeHead(404).end()}
}).listen(4257,'127.0.0.1');
