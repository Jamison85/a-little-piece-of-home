// Local visual QA only. Never included in dist; no production credentials or data.
import {createServer} from "node:http";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import app from "../worker/index.js";
import {spawnSync} from "node:child_process";
const db=new DatabaseSync(":memory:");
for(const file of ["0000_family_memory_book.sql","0001_gift_welcome.sql"])db.exec(readFileSync(new URL("../drizzle/"+file,import.meta.url),"utf8").replaceAll("--> statement-breakpoint",""));
const D1={prepare(sql){return{bind(...v){const stmt=db.prepare(sql);return {async all(){return{results:stmt.all(...v)}},async first(){return stmt.get(...v)||null},async run(){return{meta:{changes:Number(stmt.run(...v).changes)}}}}}}}};
const objects=new Map();
const R2={async list(){return{objects:[],truncated:false}},async put(key,value,attrs){objects.set(key,{bytes:typeof value==="string"?new TextEncoder().encode(value):new Uint8Array(await new Response(value).arrayBuffer()),...attrs})},async head(key){const o=objects.get(key);return o?{size:o.bytes.length,httpMetadata:o.httpMetadata}:null},async get(key,opts){const o=objects.get(key);if(!o)return null;const b=opts?.range?o.bytes.slice(opts.range.offset,opts.range.offset+opts.range.length):o.bytes;return {body:b,text:async()=>new TextDecoder().decode(b)}}};
const env={OWNER_EMAIL:"preview@example.test",DB:D1,BUCKET:R2};
db.prepare("INSERT INTO members VALUES(?,?,1,?)").run("sample","Sample family member","2026-12-24T10:00:00Z");
const photo=new Uint8Array(await (await app.fetch(new Request("https://preview.test/hero.jpg"),env)).arrayBuffer());
const previewVideo=spawnSync("ffmpeg",["-hide_banner","-loglevel","error","-f","image2pipe","-i","pipe:0","-t","4","-vf","loop=loop=-1:size=1:start=0,scale=640:-2","-c:v","libx264","-pix_fmt","yuv420p","-an","-movflags","frag_keyframe+empty_moov","-f","mp4","pipe:1"],{input:photo,maxBuffer:8*1024*1024});
const fixtures=[["photo","A cozy Christmas","Example photo · local preview only","image/jpeg",photo],["note","A little hello","Example message · local preview only","text/plain","This is a sample memory for testing layout. Real family memories are not included."]];
if(previewVideo.status===0)fixtures.push(["video","A sample video","Silent H.264 preview only","video/mp4",new Uint8Array(previewVideo.stdout)]);
for(const [kind,title,cap,mime,data] of fixtures){
 const key="memories/"+kind+"/example."+ (kind==="photo"?"jpg":kind==="video"?"mp4":"txt");
 const b=typeof data==="string"?new TextEncoder().encode(data):data;
 db.prepare("INSERT INTO memories(key,kind,title,caption,creator_id,event_date,occasion,album,audience,unlock_date,created_at,content_type,size,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'ready')").run(key,kind,title,cap,"sample","2026-12-24","Christmas","Example memories","all","","2026-12-24T10:00:00Z",mime,b.length);
 objects.set(key,{bytes:b,httpMetadata:{contentType:mime}})
}
const server=createServer(async(req,res)=>{
 try{
  if(req.url==="/__phone-preview"){res.writeHead(200,{"content-type":"text/html"});res.end('<html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="background:#eee;display:flex;justify-content:center;margin:0;padding:18px"><iframe title="Phone QA at 390px" src="/send" width="390" height="844" style="border:8px solid #22332b;border-radius:24px;background:#fff"></iframe></body></html>');return}
  const h=new Headers();for(const [k,v] of Object.entries(req.headers))if(v!==undefined)h.set(k,Array.isArray(v)?v.join(", "):v);
  h.set("oai-authenticated-user-email",env.OWNER_EMAIL);
  const url="http://"+(req.headers.host||"localhost")+req.url;
  // Local fixture only: host-facing proxy may use https externally.
  if(req.method==="POST")h.delete("origin");
  let chunks=[];for await(const v of req)chunks.push(v);
  const options={method:req.method,headers:h};if(!["GET","HEAD"].includes(req.method))options.body=Buffer.concat(chunks);
  const response=await app.fetch(new Request(url,options),env);
  res.writeHead(response.status,Object.fromEntries(response.headers));if(response.body){for await(const v of response.body)res.write(v)}res.end()
 }catch(ex){res.writeHead(500);res.end(String(ex))}
});
server.listen(Number(process.env.PORT||3000),"0.0.0.0",()=>console.log("Local visual QA ready"));
