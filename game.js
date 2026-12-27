// Kingdom of Ants 0.1 (game.js)
const W=30,H=40,T=32,SURF=7,DAY=600,KEY="kingdom_of_ants_01",BONUS="kingdom_of_ants_bonus";
const SP={black:{n:"Black garden ant",d:"Eggs hatch faster. Weak fighter.",c:"#1b1b1f",speed:3,atk:.8,dig:1.6,hatch:18,egg:10},
fire:{n:"Fire ant",d:"Strong fighter. Eats more. Can raise a second queen.",c:"#c43b1d",speed:3,atk:1.5,dig:1.6,hatch:30,egg:13},
carp:{n:"Carpenter ant",d:"Digs twice as fast. Moves slowly.",c:"#5a3216",speed:2.3,atk:1,dig:.8,hatch:30,egg:10}};
const FOOD={seed:[1,"#e8c766"],leaf:[2,"#7ddc5a"],sugar:[5,"#ffffff"]};
const QUEEN={x:14,y:20},STORE={x:17,y:21};
const $=id=>document.getElementById(id),cv=$("c"),g=cv.getContext("2d");
let S=null,me,ants=[],cam={x:0,y:0},follow=true,digMode=false,panel="",target=null,send=2,last=0,saveT=0,drag=null;
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const save=()=>{if(S)try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const say=t=>$("msg").textContent=t;
const sp=()=>SP[S.sp];
const rnd=n=>Math.floor(Math.random()*n);
const i=(x,y)=>y*W+x;
const near=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)<=1.5;
const ant=(x,y)=>({x,y,path:[],carry:null,job:"idle",work:0});

function newColony(kind){
  const map=Array(W*H).fill(1);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    if(y<SURF||(x>=12&&x<=18&&y>=19&&y<=22))map[i(x,y)]=0;
    else if((x<12||x>18)&&Math.random()<.08)map[i(x,y)]=2;
  }
  let bonus=0;try{bonus=+localStorage.getItem(BONUS)||0}catch(e){}
  S={sp:kind,map,food:[],store:{seed:bonus,leaf:0,sugar:0},fed:0,eggs:[],workers:0,jobs:{gather:0,feed:0,dig:0},marks:{},enemies:[],
    time:0,starve:0,dead:0,heartUsed:false,princess:false,hatch:0,step:0,over:false};
  for(let n=0;n<14;n++)addFood();
  begin();
}
function begin(){
  me=ant(15,21);ants=[];for(let n=0;n<S.workers;n++)ants.push(ant(15,20));
  follow=true;panel="";$("menu").style.display="none";$("panel").style.display="none";
  say(S.hatch<3?"You are inside an egg. Tap 3 times to hatch!":"Welcome back to your colony.");
}
function addFood(){
  const r=Math.random(),k=r<.6?"seed":r<.9?"leaf":"sugar";
  S.food.push({x:rnd(W),y:1+rnd(SURF-2),k});
}
// shortest path; "dig" lets the player tunnel through soil
function path(from,goal,dig){
  const s=i(Math.round(from.x),Math.round(from.y)),prev={[s]:-1},q=[s];
  for(let h=0;h<q.length;h++){
    const c=q[h],x=c%W,y=c/W|0;
    if(goal(x,y)){const p=[];for(let n=c;n!==s;n=prev[n])p.unshift({x:n%W,y:n/W|0});return p;}
    for(const[a,b]of[[0,-1],[1,0],[-1,0],[0,1]]){
      const X=x+a,Y=y+b,n=i(X,Y);
      if(X<0||Y<0||X>=W||Y>=H||n in prev||S.map[n]===2||(!dig&&S.map[n]===1))continue;
      prev[n]=c;q.push(n);
    }
  }
  return null;
}
const goTo=(a,t,dig)=>{const p=path(a,(x,y)=>x===t.x&&y===t.y,dig);if(p)a.path=p;return !!p;};
function move(a,dt){
  const n=a.path[0];if(!n)return true;
  if(S.map[i(n.x,n.y)]===1){a.work+=dt;if(a.work>=sp().dig){S.map[i(n.x,n.y)]=0;delete S.marks[i(n.x,n.y)];a.work=0;}return false;}
  const dx=n.x-a.x,dy=n.y-a.y,d=Math.hypot(dx,dy),s=sp().speed*dt;
  if(dx||dy)a.angle=Math.atan2(dy,dx);
  if(d<=s){a.x=n.x;a.y=n.y;a.path.shift();}else{a.x+=dx/d*s;a.y+=dy/d*s;}
  return !a.path.length;
}
function feed(kind){
  S.fed+=FOOD[kind][0];S.starve=0;
  while(S.fed>=sp().egg){S.fed-=sp().egg;S.eggs.push(sp().hatch);say("The queen laid an egg! 🥚");}
}
const takeStore=()=>{const k=["seed","leaf","sugar"].find(k=>S.store[k]>0);if(k)S.store[k]--;return k;};
function pickUp(a){
  if(a.carry)return;
  const n=S.food.findIndex(f=>near(a,f)&&Math.round(a.y)===f.y);
  if(n>=0){a.carry=S.food[n].k;S.food.splice(n,1);if(a===me&&S.step===1){S.step=2;say("Got food! Tap the queen 👑 to feed her.");}}
}
function think(a){
  if(a.job==="fight")return;
  if(a.path.length)return;
  if(a.job==="gather"){
    pickUp(a);
    if(a.carry){if(near(a,STORE)){S.store[a.carry]++;a.carry=null;}else goTo(a,STORE);}
    else{const p=path(a,(x,y)=>S.food.some(f=>f.x===x&&f.y===y));if(p)a.path=p;}
  }else if(a.job==="feed"&&!S.dead){
    if(a.carry){if(near(a,QUEEN)){feed(a.carry);a.carry=null;}else goTo(a,QUEEN);}
    else if(near(a,STORE))a.carry=takeStore()||null;else goTo(a,STORE);
  }else if(a.job==="dig"){
    const marked=(x,y)=>[[0,1],[1,0],[-1,0],[0,-1]].find(([b,c])=>x+b>=0&&x+b<W&&S.marks[i(x+b,y+c)]);
    const p=path(a,marked);
    if(p&&p.length)a.path=p;
    else if(p){const x=Math.round(a.x),y=Math.round(a.y),[b,c]=marked(x,y);a.path=[{x:x+b,y:y+c}];}
  }
}
function assign(){
  let n=0;const J=S.jobs;
  for(const job of["gather","feed","dig"])for(let k=0;k<J[job]&&n<ants.length;k++,n++)if(ants[n].job!=="fight")ants[n].job=job;
  for(;n<ants.length;n++)if(ants[n].job!=="fight")ants[n].job="idle";
}
function removeAnt(a){
  const n=ants.indexOf(a);if(n<0)return;
  ants.splice(n,1);S.workers=ants.length;
  const J=S.jobs;while(J.gather+J.feed+J.dig>ants.length)J[J.dig?"dig":J.feed?"feed":"gather"]--;
}
function queenDies(){
  if(S.sp==="fire"&&S.princess){S.princess=false;S.starve=0;say("Your second queen takes the throne!");return;}
  S.dead=.001;
  if(S.sp==="fire"||S.heartUsed)gameOver();else say("The queen died. Craft a golden heart within 3 days!");
}
function gameOver(){
  S.over=true;const days=Math.floor(S.time/DAY);
  try{localStorage.setItem(BONUS,days*2);localStorage.removeItem(KEY)}catch(e){}
  S=null;menu("Your colony has ended after "+days+" days. Next colony starts with "+days*2+" bonus seeds.");
}
function fight(dt){
  const f=target;if(!f||!f.on)return;
  const team=ants.filter(a=>a.job==="fight");if(f.me)team.push(me);
  if(!team.length){target=null;return;}
  if(!team.every(a=>!a.path.length))return;
  const power=team.length*sp().atk;f.t=(f.t||0)+dt;
  if(f.t<Math.max(2,f.need*3/power))return;
  if(power>=f.need){
    S.store.seed+=f.reward;S.enemies.splice(S.enemies.indexOf(f.e),1);say("Victory! +"+f.reward+" seeds.");
    if(power<f.need*2&&Math.random()<.5){const a=team.find(a=>a!==me);if(a)removeAnt(a);}
  }else{team.filter(a=>a!==me).forEach(removeAnt);say("Too few ants. The enemy won.");}
  ants.forEach(a=>a.job="idle");target=null;
}
function update(dt){
  if(S.hatch<3)return;
  S.time+=dt;
  if(S.dead){
    S.dead+=dt;
    if(ants.length&&Math.random()<dt/150)removeAnt(ants[ants.length-1]);
    if(S.dead>DAY*3)return gameOver();
  }else{
    S.starve+=dt;
    if(S.starve>=DAY*9){queenDies();if(!S)return;}
    S.eggs=S.eggs.map(t=>t-dt).filter(t=>{if(t>0)return true;ants.push(ant(15,20));S.workers=ants.length;say("A worker hatched! Open Colony to give it a job.");return false;});
  }
  while(S.food.length<14&&Math.random()<dt/3)addFood();
  if(S.enemies.length<2&&ants.length>=1&&Math.random()<dt/90){
    const big=ants.length>=3&&Math.random()<.4;
    S.enemies.push({x:rnd(W),y:1+rnd(SURF-2),big});
  }
  assign();
  for(const a of ants){think(a);move(a,dt);}
  move(me,dt);pickUp(me);
  if(S.step===0&&me.y<SURF){S.step=1;say("You reached the surface! Tap food to collect it.");}
  fight(dt);
}
function openPanel(name){panel=panel===name?"":name;draw_panel();}
function draw_panel(){
  const P=$("panel");P.style.display=panel?"block":"none";if(!panel||!S)return;
  if(panel==="col"){
    const J=S.jobs;
    let h=`<div>Workers ${ants.length}, idle ${ants.length-J.gather-J.feed-J.dig}. Goal: 10</div>`;
    for(const[k,n]of[["gather","Gather food"],["feed","Feed queen"],["dig","Dig"]])h+=`<div class="row"><span>${n}: ${J[k]}</span><button data-job="${k}" data-d="-1">−</button><button data-job="${k}" data-d="1">+</button></div>`;
    if(S.sp==="fire"&&!S.princess)h+=`<div class="row"><button data-act="princess">Raise second queen (40 seeds)</button></div>`;
    if(S.dead)h+=`<div class="row"><button data-act="heart">💛 Golden heart: 100 seeds, 50 leaves, 20 sugar</button></div>`;
    P.innerHTML=h;
  }else{
    const e=target.e,need=e.big?4:2,max=ants.length+1;send=Math.max(1,Math.min(send,max));
    P.innerHTML=`<div>${e.big?"Beetle":"Small spider"}: needs ${need} strength. Yours: ${(send*sp().atk).toFixed(1)}</div><div class="row"><button data-act="less">−</button><span>Send ${send} (with you)</span><button data-act="more">+</button></div><div class="row"><button data-act="attack">Attack</button><button data-act="retreat">Cancel</button></div>`;
  }
}
$("panel").onclick=ev=>{
  const b=ev.target.closest("button");if(!b)return;
  const{job,d,act}=b.dataset,J=S.jobs,s=S.store;
  if(job){const free=ants.length-J.gather-J.feed-J.dig;if(+d>0?free>0:J[job]>0)J[job]+=+d;}
  if(act==="less")send--;if(act==="more")send++;
  if(act==="retreat"){target=null;panel="";}
  if(act==="princess"){if(s.seed>=40){s.seed-=40;S.princess=true;say("A princess is ready.");}else say("You need 40 stored seeds.");}
  if(act==="heart"){
    if(s.seed>=100&&s.leaf>=50&&s.sugar>=20){s.seed-=100;s.leaf-=50;s.sugar-=20;S.dead=0;S.starve=DAY*4.5;S.heartUsed=true;say("The golden heart revived your queen! 💛");}
    else say("Not enough resources yet.");
  }
  if(act==="attack"){
    const e=target.e,spot={x:e.x,y:e.y};
    Object.assign(target,{on:true,me:true,need:e.big?4:2,reward:e.big?15:8,t:0});
    ants.slice(0,send-1).forEach(a=>{a.job="fight";goTo(a,spot);});goTo(me,spot,true);panel="";say("Attack!");
  }
  draw_panel();save();
};
$("bCol").onclick=()=>{if(S){if(target&&!target.on)target=null;openPanel("col");}};
$("bDig").onclick=()=>{digMode=!digMode;$("bDig").classList.toggle("on",digMode);say(digMode?"Drag over soil to mark it for diggers.":"Tap to move. Drag to look around.");};
$("bMe").onclick=()=>follow=true;
const tileAt=e=>({x:Math.floor((e.clientX+cam.x)/T),y:Math.floor((e.clientY+cam.y)/T)});
function mark(t){if(t.x>=0&&t.x<W&&t.y>=0&&t.y<H&&S.map[i(t.x,t.y)]===1){if(drag.value)S.marks[i(t.x,t.y)]=1;else delete S.marks[i(t.x,t.y)];}}
cv.onpointerdown=e=>{
  if(!S)return;
  if(S.hatch<3){S.hatch++;say(S.hatch<3?"Crack! Tap again.":"You hatched! Tap the grass above to dig to the surface.");return;}
  const t=tileAt(e);drag={x:e.clientX,y:e.clientY,moved:false,value:!S.marks[i(t.x,t.y)]};
  if(digMode)mark(t);
};
cv.onpointermove=e=>{
  if(!drag||!S)return;
  if(digMode)return mark(tileAt(e));
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(drag.moved||Math.hypot(dx,dy)>8){drag.moved=true;follow=false;cam.x-=dx;cam.y-=dy;drag.x=e.clientX;drag.y=e.clientY;}
};
cv.onpointerup=cv.onpointercancel=e=>{
  const d=drag;drag=null;if(!d||d.moved||digMode||!S)return;
  const t=tileAt(e);if(t.x<0||t.y<0||t.x>=W||t.y>=H)return;
  const enemy=S.enemies.find(f=>near(f,t));
  if(enemy){target={e:enemy};panel="fight";draw_panel();return;}
  if(target&&target.on){ants.forEach(a=>a.job="idle");target=null;say("You retreated.");}
  follow=true;
  const at=k=>Math.abs(t.x-k.x)<=1&&Math.abs(t.y-k.y)<1;
  if(at(QUEEN)&&near(me,QUEEN)){
    const k=me.carry||takeStore();
    if(k&&!S.dead){me.carry=null;feed(k);if(S.step===2){S.step=3;say("The queen ate! 10 food makes an egg. Collect more.");}}else say("Nothing to feed her.");
  }else if(at(STORE)&&near(me,STORE)&&me.carry){S.store[me.carry]++;me.carry=null;say("Food stored.");}
  else if(!goTo(me,at(QUEEN)?QUEEN:at(STORE)?STORE:t,true))say("You can't get through stone.");
};
function oval(x,y,rx,ry,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill();}
function drawAnt(x,y,angle,color,s,carry){
  g.save();g.translate((x+.5)*T,(y+.5)*T);g.rotate(angle||-1.57);g.scale(s,s);
  g.strokeStyle=color;g.lineWidth=2;g.beginPath();
  for(const k of[-5,0,5]){g.moveTo(k,-9);g.lineTo(0,0);g.lineTo(k,9);}g.stroke();
  oval(-8,0,7,5,color);oval(1,0,4,3,color);oval(8,0,5,4,color);
  if(carry)oval(15,0,4,4,FOOD[carry][1]);
  g.restore();
}
const text=(s,x,y,size)=>{g.font=size+"px serif";g.textAlign="center";g.textBaseline="middle";g.fillText(s,(x+.5)*T,(y+.5)*T);};
function draw(){
  if(follow){cam.x=(me.x+.5)*T-cv.width/2;cam.y=(me.y+.5)*T-cv.height/2;}
  cam.x=Math.max(0,Math.min(cam.x,W*T-cv.width));cam.y=Math.max(-190,Math.min(cam.y,H*T-cv.height+130));
  g.fillStyle="#3b2618";g.fillRect(0,0,cv.width,cv.height);
  g.save();g.translate(-cam.x,-cam.y);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const v=S.map[i(x,y)];
    g.fillStyle=y<SURF?((x+y)%2?"#6fae45":"#68a640"):v?((x*7+y*3)%5?"#8a5a34":"#825330"):"#c9a374";
    g.fillRect(x*T,y*T,T,T);
    if(v===2)oval(x*T+16,y*T+16,13,11,"#8d8f93");
    if(S.marks[i(x,y)]){g.fillStyle="#ffe45c77";g.fillRect(x*T+2,y*T+2,T-4,T-4);}
  }
  for(const f of S.food)oval((f.x+.5)*T,(f.y+.5)*T,f.k==="leaf"?9:6,5,FOOD[f.k][1]);
  text("📦",STORE.x,STORE.y,26);
  if(!S.dead){drawAnt(QUEEN.x,QUEEN.y,3.14,sp().c,1.8);text("👑",QUEEN.x,QUEEN.y-1,20);}else text("🪦",QUEEN.x,QUEEN.y,30);
  S.eggs.forEach((t,n)=>oval((12+n%6+.5)*T,(19.3+(n/6|0)%2*.4)*T,5,8,"#fff6e0"));
  for(const e of S.enemies)text(e.big?"🪲":"🕷️",e.x,e.y,e.big?36:28);
  for(const a of ants)drawAnt(a.x,a.y,a.angle,sp().c,.8,a.carry);
  if(S.hatch<3){oval((me.x+.5)*T,(me.y+.5)*T,14,19,"#fff6e0");text("⚡".repeat(S.hatch),me.x,me.y,12);}
  else{oval((me.x+.5)*T,(me.y+.5)*T,15,15,"#ffe45c66");drawAnt(me.x,me.y,me.angle,sp().c,1.1,me.carry);}
  g.restore();
}
function hud(){
  const s=S.store,hp=S.dead?0:Math.ceil(100*(1-S.starve/(DAY*9)));
  $("top").innerHTML=`Day ${1+Math.floor(S.time/DAY)} &nbsp; 🐜 ${ants.length} &nbsp; 👑 ${hp}% &nbsp; 🥚 ${S.fed}/${sp().egg}<br>Stored: seeds ${s.seed}, leaves ${s.leaf}, sugar ${s.sugar}`;
  const late=S.starve-DAY*7;
  $("warn").style.display=!S.dead&&late>=0&&late%600<60?"block":"none";
}
function menu(note){
  const m=$("menu");m.style.display="flex";
  m.innerHTML=`<h1>Kingdom of Ants</h1><div>${note||"Choose your ant"}</div>`+(read(KEY)?`<button data-k="continue">Continue colony</button>`:"")+
    Object.entries(SP).map(([k,v])=>`<button data-k="${k}">${v.n}<br><small>${v.d}</small></button>`).join("");
}
$("menu").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.k==="continue"){S=read(KEY);begin();}else newColony(b.dataset.k);
};
function resize(){cv.width=innerWidth;cv.height=innerHeight;}
addEventListener("resize",resize);addEventListener("pagehide",save);resize();
function loop(now){
  const dt=Math.min(.1,(now-last)/1000||0);last=now;
  if(S){update(dt);if(S){draw();hud();saveT+=dt;if(saveT>5){saveT=0;save();}}}
  requestAnimationFrame(loop);
}
menu();requestAnimationFrame(loop);
