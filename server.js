const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const MAX=+process.env.MAX||60;
const server=http.createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(path.join(__dirname,'index.html')).pipe(r)});
const wss=new WebSocketServer({server,maxPayload:1024});
const rooms=new Map();let next=1;
const clean=(s,n)=>String(s||'').replace(/[<>\x00-\x1f]/g,'').trim().slice(0,n);
const num=(v,lim)=>Number.isFinite(v)?Math.max(-lim,Math.min(lim,v)):0;
wss.on('connection',ws=>{let count=0,lastChat=0;
const reset=setInterval(()=>count=0,1000);
ws.on('message',raw=>{if(++count>30)return ws.close();let m;try{m=JSON.parse(raw)}catch{return}if(!m)return;
if(m.t==='join'&&!ws.room){const code=clean(m.room,8).toUpperCase()||'PUBLIC',set=rooms.get(code)||new Set();
if(set.size>=MAX)return ws.send('{"t":"full"}');rooms.set(code,set);set.add(ws);ws.room=code;
ws.state={id:next++,n:clean(m.n,16)||'Player',x:4,y:0,z:0,r:0,c:0x121216,v:-1};return ws.send(JSON.stringify({t:'ok',room:code}))}
if(!ws.room)return;const s=ws.state;
if(m.t==='s')Object.assign(s,{x:num(m.x,6000),y:num(m.y,20),z:num(m.z,8000),r:num(m.r,1e4),c:num(m.c,0xffffff),v:num(m.v,0xffffff)});
if(m.t==='chat'&&Date.now()-lastChat>800){lastChat=Date.now();const out=JSON.stringify({t:'chat',n:s.n,m:clean(m.m,100)});rooms.get(ws.room).forEach(o=>o.send(out))}});
ws.on('error',()=>{});
ws.on('close',()=>{clearInterval(reset);const set=rooms.get(ws.room);if(set){set.delete(ws);if(!set.size)rooms.delete(ws.room)}})});
// 10 updates a second; each player only receives players within 250 units
setInterval(()=>{for(const set of rooms.values())for(const a of set)a.send(JSON.stringify({t:'world',p:[...set].filter(b=>b!==a&&Math.hypot(a.state.x-b.state.x,a.state.z-b.state.z)<250).map(b=>b.state)}))},100);
server.listen(process.env.PORT||3000,()=>console.log('SIN WORLD on http://localhost:'+(process.env.PORT||3000)));
