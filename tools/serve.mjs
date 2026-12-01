import {createServer} from "node:http";
import {lstat,readFile} from "node:fs/promises";
import {resolve,extname,sep,dirname,basename} from "node:path";
import {fileURLToPath} from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const types={".html":"text/html; charset=utf-8",".mjs":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8"};
export function contentType(file){
  if(basename(file)==="LICENSE")return "text/plain; charset=utf-8";
  return types[extname(file)]||"application/octet-stream";
}
export function safeServePath(url){
  const pathname=decodeURIComponent(new URL(url,"http://localhost").pathname).replace(/\\/g,"/");
  const safe=pathname==="/"?"index.html":pathname.replace(/^\/+/,"");
  if(!safe||safe.includes("\0"))return null;
  if(safe.split("/").some(x=>!x||x==="."||x===".."||x.startsWith(".")||x==="node_modules"||x==="test"||x==="tools"||x==="bin"))return null;
  if(safe!=="index.html"&&safe!=="styles.css"&&safe!=="LICENSE"&&!safe.startsWith("src/"))return null;
  const target=resolve(root,safe);
  if(target!==root&&!target.startsWith(root+sep))return null;
  return target;
}
export function resolvePort(raw=process.env.PORT){
  if(raw===undefined||raw===null||String(raw).trim()==="")return 4173;
  const text=String(raw).trim();
  if(!/^\d+$/.test(text))throw new Error("Invalid PORT: "+text+" (expected integer 1-65535)");
  const port=Number(text);
  if(!Number.isInteger(port)||port<1||port>65535)throw new Error("Invalid PORT: "+text+" (expected integer 1-65535)");
  return port;
}
const server=createServer(async(req,res)=>{
  try{
    if(req.method!=="GET" && req.method!=="HEAD"){res.writeHead(405);res.end();return;}
    const target=safeServePath(req.url);
    if(!target){res.writeHead(404);res.end("Not Found");return;}
    const info=await lstat(target);
    if(info.isSymbolicLink()||!info.isFile()){res.writeHead(404);res.end("Not Found");return;}
    const data=await readFile(target);
    res.writeHead(200,{"Content-Type":contentType(target),
      "Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
    if(req.method==="HEAD")res.end();else res.end(data);
  }catch{res.writeHead(404);res.end("Not Found");}
});
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const port=resolvePort();
  server.listen(port,"127.0.0.1",()=>console.log("Dev Workbench: http://127.0.0.1:"+port));
}
