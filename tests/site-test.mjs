import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import app from "../worker/index.js";
const db=new DatabaseSync(":memory:");
for(const sql of ["0000_family_memory_book.sql","0001_gift_welcome.sql"])db.exec(readFileSync(new URL("../drizzle/"+sql,import.meta.url),"utf8").replaceAll("--> statement-breakpoint",""));
const D1={prepare(sql){return{bind(...v){const stmt=db.prepare(sql);return {async all(){return {results:stmt.all(...v)}},async first(){return stmt.get(...v)||null},async run(){return {meta:{changes:Number(stmt.run(...v).changes)}}}}}}}};
const objects=new Map();
const R2={
 async list({prefix}){return{objects:[...objects].filter(([k])=>k.startsWith(prefix)).map(([key,o])=>({key,size:o.bytes.length,uploaded:o.uploaded,customMetadata:o.customMetadata,httpMetadata:o.httpMetadata})),truncated:false}},
 async put(key,value,attrs){let bytes=typeof value==="string"?new TextEncoder().encode(value):new Uint8Array(await new Response(value).arrayBuffer());objects.set(key,{bytes,uploaded:new Date(),...attrs})},
 async head(key){const o=objects.get(key);return o?{size:o.bytes.length,httpMetadata:o.httpMetadata,customMetadata:o.customMetadata,uploaded:o.uploaded}:null},
 async get(key,opts){const o=objects.get(key);if(!o)return null;const bytes=opts?.range?o.bytes.slice(opts.range.offset,opts.range.offset+opts.range.length):o.bytes;return {body:bytes,text:async()=>new TextDecoder().decode(bytes)}}
};
const base="https://local.test",env={OWNER_EMAIL:"owner@example.test",DB:D1,BUCKET:R2};
const O={"oai-authenticated-user-email":"owner@example.test"};
function req(path,who=O,options={}){return app.fetch(new Request(base+path,{...options,headers:{...who,...(options.headers||{})}}),env)}
function form(x){const f=new FormData();for(const [k,v] of Object.entries(x))f.set(k,v);return f}
function post(path,who,data){return req(path,who,{method:"POST",body:form(data)})}
async function body(path,who=O){const r=await req(path,who);assert.equal(r.status,200,path);return r.text()}
function findCode(html){const m=html.match(/<div class="code">([A-Z2-9-]+)<\/div>/);assert.ok(m,"invite code");return m[1]}
async function makeMember(name,scope="full",id){const r=await post("/invite",O,id?{member_id:id,scope}:{name,scope});assert.equal(r.status,200);return findCode(await r.text())}
async function join(code){const r=await post("/join",{}, {code});assert.equal(r.status,303);return {cookie:r.headers.get("set-cookie").split(";")[0]}}
async function send(who,x){const r=await post("/send",who,x);assert.equal(r.status,303,await r.clone().text());return db.prepare("SELECT * FROM memories ORDER BY created_at DESC LIMIT 1").get()}
const fields={kind:"note",title:"Hello",caption:"A note",event_date:"2026-12-24",occasion:"Christmas",album:"December",audience:"all",unlock_date:"",body:"Love you!"};
// Existing storage remains visible.
await R2.put("items/note/old.txt","A memory from old version",{httpMetadata:{contentType:"text/plain"},customMetadata:{title:"Old memory",date:"2023-12-25T12:00:00Z"}});
for(const path of ["/","/new","/book","/favorites","/send","/family","/manage","/notifications"]){assert.match(await body(path),/A Little Piece of Home/)}
assert.match(await body("/book"),/Old memory/);
assert.match(await body("/memory?key="+encodeURIComponent("items/note/old.txt")),/A memory from old version/);
assert.doesNotMatch(await body("/",{}),/Old memory|Jamo &amp; Tad/);
// Single-use links and same-profile viewing devices.
assert.match(await body("/family"),/Both devices can be connected at the same time/);
assert.match(await body("/family"),/First device \(add another anytime\)/);
const momCode=await makeMember("Mom");
assert.match(await body("/family"),/Invite phone \/ tablet/);
assert.match(await body("/family"),/Pair Echo Show/);
const mom=await join(momCode);
assert.equal((await post("/join",{}, {code:momCode})).status,200); // expired/used response does not set cookie
const momId=db.prepare("SELECT id FROM members WHERE name=?").get("Mom").id;
const show=await join(await makeMember("", "display",momId));
const sister=await join(await makeMember("Sister"));
const sisId=db.prepare("SELECT id FROM members WHERE name=?").get("Sister").id;
assert.equal((await req("/",show)).headers.get("location"),"/display");
assert.match(await body("/display",show),/Mom/);
assert.doesNotMatch(await body("/display",show),/Share a memory/);
assert.match(await body("/display",show),/Open your gift/);
assert.match(await body("/display/welcome",show),/A little piece of home, for all of us/);
assert.match(await body("/display/welcome",show),/We miss you, too/);
assert.match(await body("/family"),/Alexa, open Silk/);
assert.equal((await post("/display/open-gift",show,{})).headers.get("location"),"/display");
assert.doesNotMatch(await body("/display",show),/Open your gift/);
assert.match(await body("/display",show),/See what’s new|Explore the memory book/);
assert.match(await body("/gift-settings"),/Welcome title/);
assert.match(await body("/echo-preview"),/1280 × 800/);
// Forest & Ember is the active family theme, with self-hosted type and simple landmarks.
const fontResp=await req("/family-fonts.css",{});
assert.equal(fontResp.status,200);
assert.match(fontResp.headers.get("content-type"),/text\/css/);
const familyFonts=await fontResp.text();
for(const label of ["Playfair Display","DM Sans","Caveat"])assert.ok(familyFonts.includes('font-family:"'+label+'"'),label);
for(const route of ["/","/new","/book","/favorites","/send","/send?kind=photo","/send?kind=video","/send?kind=note","/family","/manage","/notifications","/gift-settings","/display","/display/book","/display/new","/display/favorites","/display/welcome","/echo-preview"]){
  const markup=await body(route);
  assert.match(markup,/href="\/family-fonts\.css"/,route);
  assert.match(markup,/id="main"/,route);
  assert.match(markup,/#852f36/,route);
}
assert.match(await body("/display"),/class="display-scene"/);
assert.match(await body("/"),/href="\/display">Echo view/);
assert.match(await body("/"),/href="\/family">Family/);

const studio=await body("/design-studio");
for(const name of ["Modern Gallery","Golden Hour","Afterglow","Family in Bloom"])assert.ok(studio.includes(name));
assert.match(await body("/design-studio?concept=afterglow"),/Closer than the miles/);
for(const label of ["Forest &amp; Ember","Juniper &amp; Garnet","Olive &amp; Hearth"])assert.match(await body("/design-studio?concept=afterglow"),new RegExp(label));
assert.match(await body("/design-studio?concept=afterglow&palette=juniper"),/Juniper &amp; Garnet/);
assert.match(await body("/design-studio?concept=afterglow&palette=forest&font=cormorant"),/Cormorant Garamond \+ DM Sans/);
assert.match(await body("/design-studio?concept=afterglow&palette=forest&font=lora"),/Caveat handwritten signature/);
assert.match(await body("/design-studio?licenses=1"),/SIL OPEN FONT LICENSE/);
assert.equal((await req("/design-studio",show)).status,404);
assert.equal((await req("/echo-preview",show)).status,404);
assert.equal((await post("/gift-settings",show,{greeting_title:"Hacked"})).status,403);
assert.equal((await post("/gift-settings",O,{greeting_title:"For our family",greeting_body:"Always close",signature:"Jamo & Tad"})).status,303);
assert.match(await body("/display/welcome",show),/For our family/);
assert.equal((await post("/send",show,fields)).status,403);
assert.equal((await req("/family",sister)).status,404);
assert.equal((await post("/invite",sister,{name:"Intruder",scope:"full"})).status,403);
// Private surprise: only intended recipient, sender, owner; even guessed URL is denied.
const direct=await send(sister,{...fields,title:"A private surprise",audience:momId,album:"Secret album",body:"Private message!"});
assert.match(await body("/new",show),/A private surprise/);
assert.match(await body("/display/new",show),/A private surprise/);

assert.match(await body("/new",mom),/A private surprise/);
const third=await join(await makeMember("Third"));
assert.doesNotMatch(await body("/book",third),/A private surprise|Secret album/);
assert.doesNotMatch(await body("/display/book",third),/A private surprise|Secret album/);
assert.equal((await req("/display/memory?key="+encodeURIComponent(direct.key),third)).status,404);
assert.match(await body("/display/memory?key="+encodeURIComponent(direct.key),show),/Private message!/);
assert.doesNotMatch(await body("/send",third),/Secret album/);
assert.equal((await req("/memory?key="+encodeURIComponent(direct.key),third)).status,404);
assert.equal((await req("/media?key="+encodeURIComponent(direct.key),third)).status,404);
assert.match(await body("/memory?key="+encodeURIComponent(direct.key),mom),/Private message!/);
assert.match(await body("/memory?key="+encodeURIComponent(direct.key),O),/Private message!/);
// Family display and phone share seen/favorite state.
assert.match((await post("/state",show,{key:direct.key,action:"seen",display:"1",from:"new"})).headers.get("location"),/^\/display\/memory/);
assert.doesNotMatch(await body("/new",mom),/A private surprise/);
assert.equal((await post("/state",mom,{key:direct.key,action:"favorite"})).status,303);
assert.match(await body("/favorites",show),/A private surprise/);
assert.match(await body("/display/favorites",show),/A private surprise/);
assert.equal((await post("/state",show,{key:direct.key,action:"heart"})).status,303);
assert.match(await body("/manage",sister),/♥ 1/);
// Newly shared photos and video with secure range streaming.
const videoForm=form({...fields,kind:"video",title:"Family movie"});
videoForm.set("file",new Blob([new Uint8Array([1,2,3,4,5,6])],{type:"video/mp4"}),"test.mp4");
assert.equal((await req("/send",sister,{method:"POST",body:videoForm})).status,303);
const video=db.prepare("SELECT * FROM memories WHERE title='Family movie'").get();
const vidPath="/media?key="+encodeURIComponent(video.key);
let r=await req(vidPath,show,{headers:{range:"bytes=2-4"}});
assert.equal(r.status,206);assert.equal(r.headers.get("content-range"),"bytes 2-4/6");assert.deepEqual([...new Uint8Array(await r.arrayBuffer())],[3,4,5]);
r=await req(vidPath,show,{method:"HEAD"});assert.equal(r.status,200);assert.equal(r.headers.get("content-length"),"6");
assert.equal((await req(vidPath,{},{})).status,403);
assert.equal((await req(vidPath,show,{headers:{range:"bytes=99-100"}})).status,416);
const photoForm=form({...fields,kind:"photo",title:"Family photograph"});
photoForm.set("file",new Blob([new Uint8Array([255,216,255,217])],{type:"image/jpeg"}),"test.jpg");
assert.equal((await req("/send",mom,{method:"POST",body:photoForm})).status,303);
assert.match(await body("/book?type=photo",sister),/Family photograph/);
assert.match(await body("/display/book?type=photo",show),/Family photograph/);
assert.match(await body("/display/memory?key="+encodeURIComponent(video.key),show),/<video id="mainMedia" controls playsinline preload="metadata"/);
assert.match(await body("/send",mom),/Choose|Photo/);
assert.match(await body("/send?kind=photo",mom),/filePreview/);
assert.match(await body("/send?kind=video",mom),/H.264/);
assert.match(await body("/send?kind=note",mom),/Your message/);
const quick=await post("/send",mom,{kind:"note",quick:"1",body:"A quick hello"});
assert.equal(quick.status,303);
assert.match(await body(quick.headers.get("location"),mom),/A little love, delivered/);
assert.equal((await post("/gift-settings",O,{greeting_title:"Gift",greeting_body:"Welcome",signature:"Love",video_key:video.key})).status,400); // no selecting another contributor's greeting
const ownVid=form({...fields,kind:"video",title:"Welcome greeting"});
ownVid.set("file",new Blob([new Uint8Array([1,2,3])],{type:"video/mp4"}),"gift.mp4");
assert.equal((await req("/send",O,{method:"POST",body:ownVid})).status,303);
const giftVid=db.prepare("SELECT key FROM memories WHERE title='Welcome greeting'").get().key;
assert.equal((await post("/gift-settings",O,{greeting_title:"Gift",greeting_body:"Welcome",signature:"Love",video_key:giftVid})).status,303);
assert.match((await body("/display/welcome",show)).split("</style>")[1],/<video id="giftVideo" class="gift-video"/);
assert.equal((await post("/visibility",O,{key:giftVid,action:"hide"})).status,303);
assert.doesNotMatch((await body("/display/welcome",show)).split("</style>")[1],/<video id="giftVideo" class="gift-video"/);

// The new album cover prefers the latest authorized photo after the gift is opened.
// Private photos cannot be revealed by either home page or their media URL.
const privatePhoto=form({...fields,kind:"photo",title:"A photograph for one person",audience:momId});
privatePhoto.set("file",new Blob([new Uint8Array([255,216,255,217])],{type:"image/jpeg"}),"private.jpg");
assert.equal((await req("/send",sister,{method:"POST",body:privatePhoto})).status,303);
const privateKey=db.prepare("SELECT key FROM memories WHERE title=?").get("A photograph for one person").key;
const echoCover=(await body("/display",show)).split("</style>")[1];
assert.match(echoCover,/<figure class="album-art">/);
assert.match(echoCover,/A photograph for one person/);
assert.match(echoCover,/display-shortcuts/);
const phoneCover=(await body("/",mom)).split("</style>")[1];
assert.match(phoneCover,/<figure class="album-art">/);
assert.match(phoneCover,/A photograph for one person/);
assert.doesNotMatch((await body("/display",third)).split("</style>")[1],/A photograph for one person/);
assert.doesNotMatch((await body("/",third)).split("</style>")[1],/A photograph for one person/);
assert.equal((await req("/media?key="+encodeURIComponent(privateKey),third)).status,404);
assert.doesNotMatch((await body("/",{})).split("</style>")[1],/A photograph for one person/);
assert.match(await body("/display",show),/max-height:228px/);
assert.match(await body("/display",show),/prefers-reduced-motion:reduce/);

// Future capsule remains hidden from recipients and direct URLs.
const capsule=await send(sister,{...fields,title:"Future surprise",unlock_date:"2099-01-01",audience:momId});
assert.doesNotMatch(await body("/new",mom),/Future surprise/);
assert.equal((await req("/memory?key="+encodeURIComponent(capsule.key),mom)).status,404);
assert.match(await body("/manage?filter=scheduled",sister),/Future surprise/);
assert.match(await body("/memory?key="+encodeURIComponent(capsule.key)+"&manage=1",sister),/Love you!/);
// Edit and hide, restore instead of permanently deleting.
assert.equal((await post("/edit",sister,{...fields,key:direct.key,title:"Updated private surprise",audience:momId})).status,303);
assert.match(await body("/favorites",mom),/Updated private surprise/);
assert.equal((await post("/visibility",sister,{key:direct.key,action:"hide"})).status,303);
assert.doesNotMatch(await body("/book",mom),/Updated private surprise/);
assert.ok(objects.has(direct.key));
assert.equal((await post("/visibility",sister,{key:direct.key,action:"restore"})).status,303);
assert.match(await body("/book",mom),/Updated private surprise/);
assert.match(await body("/book?year=2026&occasion=Christmas&type=video",mom),/Family movie/);
assert.doesNotMatch(await body("/book?year=2026&occasion=Christmas&type=video",mom),/Updated private surprise/);
// Revocation and protected catalog.
assert.equal((await post("/revoke",O,{member_id:sisId})).status,303);
assert.match(await body("/",sister),/Come on in/);
r=await req("/export",O);assert.equal(r.status,200);const exported=await r.json();assert.ok(exported.memories.find(x=>x.title==="Old memory"));assert.ok(exported.memories.find(x=>x.title==="Future surprise"));
assert.equal((await req("/export",mom)).status,404);
assert.equal((await req("/state",mom,{method:"POST",body:form({key:direct.key,action:"seen"}),headers:{origin:"https://other.test"}})).status,403);
console.log("PASS: owner-only preview routes, legacy imports, one-use invitations, shared Echo/phone profile, contributor permissions, directed privacy, future capsules, favorites, hearts, seen state, video range streaming, editing, hiding and restoration, filters, revocation and catalog export.");
