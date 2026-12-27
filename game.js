(() => {
  'use strict';
  const canvas = document.querySelector('#world'), ctx = canvas.getContext('2d');
  const $ = (s) => document.querySelector(s);
  const state = { world: 84, tile: 44, player: {x: 40*44, y: 41*44, face: 0, hp:100, mana:60, xp:0, level:1, gold:12}, inventory:{wood:2, stone:1, fiber:1, herb:0, crystal:0, hide:0, potion:1}, day:1, time:8*60, activeTab:'journal', modal:null, selected:'blade', villagersBuilt:0, questStep:0, kills:0, toastTimer:0, lastSave:Date.now(), sound:true, moving:false, attackAt:0, spellAt:0, flash:0, keys:{}, joy:{x:0,y:0}, cam:{x:0,y:0}, particles:[], hitTarget:null };
  const types = ['tree','tree','tree','rock','herb','fiber','crystal'];
  const resources = [], enemies = [], villagers = [];
  const names = ['Elder Rowan','Mira Fen','Tobin Reed','Sister Aveline'];
  const npcRoles = ['Village keeper','Apothecary','Woodwright','Wayfarer'];
  const npcColors = ['#d3a573','#94be9c','#c17b62','#829ebc'];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const hash=(x,y)=>{let n=Math.sin(x*127.1+y*311.7+42.7)*43758.5453;return n-Math.floor(n)};
  const rand=(n)=>hash(n,17);
  const player=state.player;
  function biome(tx,ty){
    const dx=tx-40,dy=ty-41,r=Math.hypot(dx,dy);
    if(r<9)return 'meadow';
    if((tx<17&&ty<26)||(tx>66&&ty<18))return 'heath';
    if(tx>65&&ty>56)return 'ashen';
    if((tx>18&&tx<28&&ty>15&&ty<28)||(tx>56&&tx<67&&ty>28&&ty<41))return 'water';
    return 'forest';
  }
  function pathAt(tx,ty){
    const road=Math.abs(ty-(41+Math.sin((tx-39)*.19)*2.1))<1.15 && tx>28&&tx<53;
    const north=Math.abs(tx-40)<1.15&&ty>29&&ty<40;
    const east=Math.abs(ty-41)<1.2&&tx>=40&&tx<59;
    return road||north||east;
  }
  function generate(){
    for(let y=0;y<state.world;y++)for(let x=0;x<state.world;x++){
      const b=biome(x,y), h=hash(x,y), isPath=pathAt(x,y);
      if(b==='water')continue;
      if((x<2||y<2||x>state.world-3||y>state.world-3)&&h<.65)continue;
      const nearTown=Math.hypot(x-40,y-41)<8;
      if(!nearTown&&h<(b==='forest'?.17:.09)){
        let kind=types[Math.floor(hash(x+9,y-12)*types.length)];
        if(b==='heath'&&kind==='tree')kind='fiber';
        if(b==='ashen'&&kind==='herb')kind='crystal';
        resources.push({x:(x+.5)*44,y:(y+.5)*44,type:kind,hp:1,seed:h,alive:true});
      }
    }
    const starts=[['slime',33,34],['slime',49,44],['wolf',55,31],['slime',37,25],['wolf',28,54],['wisp',68,46],['slime',17,39],['wolf',58,62],['wisp',72,70]];
    starts.forEach(([kind,x,y],i)=>enemies.push({kind,x:(x+.5)*44,y:(y+.5)*44,hp:kind==='wolf'?44:kind==='wisp'?34:28,max:kind==='wolf'?44:kind==='wisp'?34:28,alive:true,seed:i,hit:0,respawn:0}));
    names.forEach((name,i)=>villagers.push({name,role:npcRoles[i],color:npcColors[i],x:(38+i*1.35)*44,y:(39+(i%2)*2)*44,homeX:(38+i*1.35)*44,homeY:(39+(i%2)*2)*44,phase:0}));
  }
  generate();
  const houses=[{x:36.4,y:38.2,w:2.1,h:1.55,roof:'#6d4a3e',wall:'#c8ac83',name:'Hearthhall'},{x:43.7,y:37.5,w:1.8,h:1.45,roof:'#597063',wall:'#c2b08b',name:'Apothecary'},{x:44.3,y:44.1,w:2,h:1.5,roof:'#775347',wall:'#c1a17a',name:'Woodwright'}];
  let W=800,H=600,dpr=1;
  function resize(){const r=canvas.getBoundingClientRect();W=r.width;H=r.height;dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
  new ResizeObserver(resize).observe(canvas); resize();
  function screen(x,y){return{x:x-state.cam.x+W/2,y:y-state.cam.y+H/2}}
  function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
  function rounded(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
  function drawGround(tx,ty,x,y){
    const b=biome(tx,ty), n=hash(tx,ty);
    let colors=b==='meadow'?['#627a50','#688154','#5e754d','#70845a']:b==='forest'?['#4d6748','#536d4b','#58724d','#4b6446']:b==='heath'?['#78805a','#727d56','#808561','#737957']:['#554e47','#5d5147','#62564a','#514a43'];
    ctx.fillStyle=colors[Math.floor(n*colors.length)];ctx.fillRect(x,y,44.5,44.5);
    if(pathAt(tx,ty)){ctx.fillStyle='#9b8964';ctx.fillRect(x,y,44.5,44.5);ctx.fillStyle='#a79772';for(let i=0;i<4;i++){let px=x+hash(tx+i,ty)*38+3,py=y+hash(tx,ty+i+7)*38+3;ellipse(px,py,2.4,1.3,'#b3a17a')}}
    if(n>.59){let px=x+hash(tx+8,ty)*38+3,py=y+hash(tx,ty+3)*38+3;const fleck=b==='ashen'?'#9a735c':b==='heath'?'#b4a46c':'#8ba16b';ellipse(px,py,1.2,2,fleck);ellipse(px+2,py-2,1.2,2,fleck)}
    if(!pathAt(tx,ty)&&n>.79){let px=x+hash(tx+3,ty)*40+2,py=y+hash(tx,ty+5)*40+2;ellipse(px,py,1.5,1.5,b==='meadow'?'#d7c27f':'#bd9b86')}
  }
  function drawWater(tx,ty,x,y,t){
    const wave=Math.sin(t*.0018+tx*.8+ty*.4);
    ctx.fillStyle='#456b70';ctx.fillRect(x,y,45,45);ctx.fillStyle='#527b7c';ctx.globalAlpha=.5;ctx.fillRect(x+4+(wave+1)*4,y+12,14,2);ctx.fillRect(x+24-(wave+1)*3,y+31,11,1.5);ctx.globalAlpha=1;
    if(biome(tx-1,ty)!=='water'||biome(tx+1,ty)!=='water'||biome(tx,ty-1)!=='water'||biome(tx,ty+1)!=='water'){ctx.strokeStyle='#8caa84';ctx.globalAlpha=.55;ctx.lineWidth=2;ctx.strokeRect(x+1,y+1,43,43);ctx.globalAlpha=1}
  }
  function drawTree(x,y,scale=1){
    ellipse(x+4,y+23,15*scale,5*scale,'#1b2b1f55');rounded(x-2*scale,y-3*scale,7*scale,24*scale,3,'#765c3f');
    ellipse(x,y-8*scale,18*scale,15*scale,'#314a36');ellipse(x-9*scale,y-4*scale,12*scale,12*scale,'#3f5b3e');ellipse(x+9*scale,y-3*scale,12*scale,13*scale,'#496642');ellipse(x-2*scale,y-15*scale,11*scale,10*scale,'#5e754a');
    ellipse(x-7*scale,y-9*scale,3*scale,2*scale,'#78905a');ellipse(x+7*scale,y-4*scale,3*scale,2*scale,'#678251');
  }
  function drawRock(x,y,scale=1){ellipse(x,y+5,13*scale,5*scale,'#23303455');ctx.fillStyle='#777b70';ctx.beginPath();ctx.moveTo(x-12*scale,y+3*scale);ctx.lineTo(x-8*scale,y-7*scale);ctx.lineTo(x,y-12*scale);ctx.lineTo(x+10*scale,y-8*scale);ctx.lineTo(x+13*scale,y+3*scale);ctx.closePath();ctx.fill();ctx.strokeStyle='#99988a';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-5*scale,y-3*scale);ctx.lineTo(x,y-8*scale);ctx.stroke()}
  function drawResource(r,t){const p=screen(r.x,r.y);if(p.x< -40||p.y< -50||p.x>W+40||p.y>H+40)return;ctx.save();if(!r.alive){if(r.type==='tree'||r.type==='rock')ellipse(p.x,p.y+5,8,3,'#5c54404d');ctx.restore();return}
    if(r.type==='tree')drawTree(p.x,p.y,1+((r.seed||0)-.5)*.24);else if(r.type==='rock')drawRock(p.x,p.y,.9);
    else if(r.type==='herb'){ellipse(p.x,p.y+3,8,3,'#23352855');for(let i=0;i<5;i++){let a=i*1.25;ctx.strokeStyle='#8eaa67';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x,p.y+5);ctx.quadraticCurveTo(p.x+Math.cos(a)*4,p.y,p.x+Math.cos(a)*8,p.y-Math.abs(Math.sin(a))*9-3);ctx.stroke()}ellipse(p.x+3,p.y-4,2.4,2.4,'#c6c56e')}
    else if(r.type==='fiber'){ellipse(p.x,p.y+4,8,3,'#2431235c');for(let i=0;i<3;i++){ctx.strokeStyle=['#a88961','#c3a26b','#8e9b60'][i];ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x+i*4-4,p.y+5);ctx.quadraticCurveTo(p.x+i*3-5,p.y-1,p.x+i*3-1,p.y-11);ctx.stroke()}}
    else {ellipse(p.x,p.y+4,9,3,'#202e3255');ctx.shadowColor='#69d1d6';ctx.shadowBlur=12;ellipse(p.x,p.y,5,7,'#5a9ca0');ctx.shadowBlur=0;ellipse(p.x-1,p.y-2,1.5,2,'#b2eaD3')}
    ctx.restore();}
  function drawHouse(h){const p=screen(h.x*44,h.y*44),w=h.w*44,z=h.h*44;ellipse(p.x+w*.5,p.y+z+4,w*.62,8,'#202b274d');ctx.fillStyle=h.wall;ctx.fillRect(p.x+3,p.y+z*.44,w-6,z*.57);ctx.fillStyle='#9f8c6b';ctx.fillRect(p.x+6,p.y+z*.47,w-12,z*.48);ctx.fillStyle='#4b3b32';ctx.beginPath();ctx.moveTo(p.x-5,p.y+z*.49);ctx.lineTo(p.x+w*.5,p.y);ctx.lineTo(p.x+w+5,p.y+z*.49);ctx.closePath();ctx.fill();ctx.fillStyle=h.roof;ctx.beginPath();ctx.moveTo(p.x-4,p.y+z*.46);ctx.lineTo(p.x+w*.5,p.y-5);ctx.lineTo(p.x+w+4,p.y+z*.46);ctx.lineTo(p.x+w*.5,p.y+z*.65);ctx.closePath();ctx.fill();ctx.strokeStyle='#ffffff20';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(p.x+w*.5,p.y-3);ctx.lineTo(p.x+w*.5,p.y+z*.62);ctx.stroke();ctx.fillStyle='#443a30';ctx.fillRect(p.x+w*.43,p.y+z*.67,w*.17,z*.33);ctx.fillStyle='#e2cf9a';ctx.fillRect(p.x+w*.14,p.y+z*.57,w*.16,z*.14);ctx.fillRect(p.x+w*.7,p.y+z*.57,w*.16,z*.14)}
  function drawEnemy(e,t){if(!e.alive)return;const p=screen(e.x,e.y),pulse=Math.sin(t*.005+e.seed)*2;ellipse(p.x,p.y+10,13,5,'#18241e77');if(e.kind==='slime'){ellipse(p.x,p.y+pulse,12,10,'#537e68');ellipse(p.x-3,p.y-2+pulse,4,3,'#79a978');ellipse(p.x-4,p.y+pulse,1.4,2,'#f3e8c5');ellipse(p.x+4,p.y+pulse,1.4,2,'#f3e8c5');ellipse(p.x-4,p.y+pulse,0.7,1.1,'#29332d');ellipse(p.x+4,p.y+pulse,0.7,1.1,'#29332d')}
    else if(e.kind==='wolf'){ctx.fillStyle='#746a5d';ctx.beginPath();ctx.ellipse(p.x,p.y,15,8,0,0,6.3);ctx.fill();ctx.beginPath();ctx.moveTo(p.x-9,p.y-5);ctx.lineTo(p.x-13,p.y-15);ctx.lineTo(p.x-3,p.y-9);ctx.fill();ctx.beginPath();ctx.moveTo(p.x+7,p.y-5);ctx.lineTo(p.x+12,p.y-14);ctx.lineTo(p.x+13,p.y-5);ctx.fill();ellipse(p.x+7,p.y-2,1.4,1.4,'#db986f')}
    else{ctx.shadowColor='#92d7d3';ctx.shadowBlur=15;ellipse(p.x,p.y,9,12,'#719ca0');ctx.shadowBlur=0;ellipse(p.x-3,p.y-2,2,2,'#e1dbb6');ellipse(p.x+3,p.y-2,2,2,'#e1dbb6')}
    if(e.hp<e.max){rounded(p.x-13,p.y-20,26,3,2,'#20302b');rounded(p.x-13,p.y-20,26*e.hp/e.max,3,2,'#e18470')}}
  function npcSpot(v,t){const hour=(state.time/60)%24;let target={x:v.homeX,y:v.homeY};if(hour>=8&&hour<17){let i=names.indexOf(v.name);target={x:(39+i*.9+Math.sin(t*.00015+i)*1.5)*44,y:(40+Math.cos(t*.00013+i)*1.4)*44}}else if(hour>=17&&hour<20)target={x:(40+Math.sin(t*.0003+names.indexOf(v.name))*3)*44,y:(42+Math.cos(t*.0002+names.indexOf(v.name))*2)*44};const d=dist(v,target);if(d>4){v.x+=(target.x-v.x)*.012;v.y+=(target.y-v.y)*.012}}
  function drawNpc(v,t){npcSpot(v,t);const p=screen(v.x,v.y);ellipse(p.x,p.y+9,9,4,'#18231c66');ctx.fillStyle=v.color;ctx.beginPath();ctx.ellipse(p.x,p.y,6,9,0,0,7);ctx.fill();ellipse(p.x,p.y-8,5.5,5.7,'#d7b08a');ctx.fillStyle='#51473d';ctx.beginPath();ctx.arc(p.x,p.y-10,5.5,Math.PI,0);ctx.fill();if(dist(player,v)<94){ctx.fillStyle='#f0e5c4';ctx.font='600 9px DM Sans';ctx.textAlign='center';ctx.fillText(v.name,p.x,p.y-20);ctx.textAlign='left'}}
  function drawPlayer(t){const p=screen(player.x,player.y),bob=state.moving?Math.sin(t*.018)*1.7:Math.sin(t*.003)*.6;ellipse(p.x,p.y+10,10,5,'#17221d88');ctx.save();ctx.translate(p.x,p.y+bob);ctx.fillStyle='#b78458';ctx.beginPath();ctx.ellipse(0,0,7,9,0,0,7);ctx.fill();ctx.fillStyle='#557d70';ctx.beginPath();ctx.ellipse(-1,2,7,6,0,0,7);ctx.fill();ctx.fillStyle='#e1bb91';ellipse(0,-8,5.5,6,'#dfba91');ctx.fillStyle='#503e32';ctx.beginPath();ctx.arc(0,-10,5.8,Math.PI,0);ctx.fill();ctx.strokeStyle='#d2c19a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(6,1);ctx.lineTo(9,-8);ctx.stroke();ctx.fillStyle='#e6d69d';ctx.fillRect(8,-11,2,7);ctx.restore();}
  let lastTime=performance.now(),frame=0;
  function render(now){const dt=Math.min(.05,(now-lastTime)/1000);lastTime=now;frame=now;update(dt,now);ctx.clearRect(0,0,W,H);const left=Math.floor((state.cam.x-W/2)/44)-1,right=Math.ceil((state.cam.x+W/2)/44)+1,top=Math.floor((state.cam.y-H/2)/44)-1,bottom=Math.ceil((state.cam.y+H/2)/44)+1;
    for(let ty=top;ty<=bottom;ty++)for(let tx=left;tx<=right;tx++){if(tx<0||ty<0||tx>=state.world||ty>=state.world)continue;const p=screen(tx*44,ty*44);if(biome(tx,ty)==='water')drawWater(tx,ty,p.x,p.y,now);else drawGround(tx,ty,p.x,p.y)}
    // mossy shore lights and town plaza
    const bonfire=screen(40.2*44,42*44);ellipse(bonfire.x,bonfire.y+3,15,7,'#18241b88');ctx.fillStyle='#544338';ctx.beginPath();ctx.moveTo(bonfire.x-8,bonfire.y+3);ctx.lineTo(bonfire.x,bonfire.y-8);ctx.lineTo(bonfire.x+9,bonfire.y+3);ctx.fill();ctx.shadowColor='#ffc778';ctx.shadowBlur=14;ellipse(bonfire.x,bonfire.y-5,4,7,'#edac68');ctx.shadowBlur=0;
    houses.forEach(drawHouse);resources.forEach(r=>drawResource(r,now));villagers.forEach(v=>drawNpc(v,now));enemies.forEach(e=>drawEnemy(e,now));drawPlayer(now);
    for(let i=state.particles.length-1;i>=0;i--){let p=state.particles[i];p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.life<=0){state.particles.splice(i,1);continue}const q=screen(p.x,p.y);ctx.globalAlpha=clamp(p.life,0,1);ctx.fillStyle=p.color;ellipse(q.x,q.y,2.2,2.2,p.color);ctx.globalAlpha=1}
    // soft ambient dusk
    const hour=(state.time/60)%24, night=hour<5||hour>19; if(night){ctx.fillStyle='#17213b38';ctx.fillRect(0,0,W,H)}
    requestAnimationFrame(render);
  }
  function update(dt,now){
    const k=state.keys;let mx=(k.ArrowRight||k.d?1:0)-(k.ArrowLeft||k.a?1:0)+state.joy.x,my=(k.ArrowDown||k.s?1:0)-(k.ArrowUp||k.w?1:0)+state.joy.y;const mag=Math.hypot(mx,my);if(mag>1){mx/=mag;my/=mag}state.moving=mag>.08;
    if(state.moving){const speed=145*(k.Shift?1.35:1);player.x=clamp(player.x+mx*speed*dt,60,state.world*44-60);player.y=clamp(player.y+my*speed*dt,60,state.world*44-60);if(Math.abs(mx)>Math.abs(my))player.face=mx>0?0:Math.PI;else player.face=my>0?Math.PI/2:-Math.PI/2;}
    state.cam.x+=(player.x-state.cam.x)*Math.min(1,dt*7);state.cam.y+=(player.y-state.cam.y)*Math.min(1,dt*7);
    enemies.forEach(e=>{if(!e.alive){if(e.respawn>0){e.respawn-=dt;if(e.respawn<=0){e.alive=true;e.hp=e.max}}return}const d=dist(e,player),speed=e.kind==='wolf'?62:e.kind==='wisp'?37:28;if(d<205&&d>21){e.x+=(player.x-e.x)/d*speed*dt;e.y+=(player.y-e.y)/d*speed*dt}if(d<30&&now-e.hit>1200){e.hit=now;damagePlayer(e.kind==='wolf'?12:8)}});
    state.time+=dt*2.7;if(state.time>=1440){state.time-=1440;state.day++}updateHUD();
  }
  function toast(text){const el=$('#toast');el.textContent=text;el.classList.add('show');clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>el.classList.remove('show'),2100)}
  function popParticles(x,y,color,n=8){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,s=20+Math.random()*65;state.particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-18,life:.45+Math.random()*.45,color})}}
  function xp(amount){player.xp+=amount;while(player.xp>=player.level*40){player.xp-=player.level*40;player.level++;player.hp=100;player.mana=60;toast(`Level ${player.level}! You feel stronger.`)}updateHUD()}
  function damagePlayer(amount){player.hp=Math.max(0,player.hp-amount);$('#damage-flash').classList.add('show');setTimeout(()=>$('#damage-flash').classList.remove('show'),150);if(player.hp<=0){player.hp=100;player.mana=Math.max(15,player.mana);player.x=(40)*44;player.y=41*44;toast('You wake by the Hearthhall. Your coins are safe.')}}
  function attack(spell=false){const now=performance.now();if(spell){if(now-state.spellAt<500)return;if(player.mana<12){toast('Not enough essence');return}player.mana-=12;state.spellAt=now}else{if(now-state.attackAt<400)return;state.attackAt=now}
    let target=null,best=spell?180:66;for(const e of enemies){if(!e.alive)continue;let d=dist(player,e);if(d<best){best=d;target=e}}
    if(target){const dmg=spell?24:18;target.hp-=dmg;target.hit=now;popParticles(target.x,target.y,spell?'#8ddbd4':'#e9cd8c',spell?12:7);if(target.hp<=0){target.alive=false;target.respawn=34;state.kills++;player.gold+=target.kind==='wolf'?5:3;const loot=target.kind==='wolf'?'hide':'crystal';state.inventory[loot]=(state.inventory[loot]||0)+(target.kind==='wisp'?2:1);xp(target.kind==='wolf'?22:14);toast(`${target.kind==='wolf'?'Duskwolf':'Glimmerling'} defeated · +${loot} · +${target.kind==='wolf'?22:14} XP`);questUpdate()}else if(spell){state.particles.push({x:player.x,y:player.y,vx:0,vy:0,life:.25,color:'#a9e4dc'})}}
    else if(!spell){popParticles(player.x+Math.cos(player.face)*18,player.y+Math.sin(player.face)*18,'#e4ce9c',3)}updateHUD();}
  function interact(){
    let nearest=null,best=70;for(const r of resources){if(!r.alive)continue;const d=dist(player,r);if(d<best){nearest=r;best=d}}
    let npc=null,nd=93;for(const v of villagers){const d=dist(player,v);if(d<nd){npc=v;nd=d}}
    if(nearest&&(!npc||best<nd-12)){nearest.alive=false;let qty=nearest.type==='tree'?2:1;const item=nearest.type==='tree'?'wood':nearest.type==='rock'?'stone':nearest.type==='herb'?'herb':nearest.type==='fiber'?'fiber':'crystal';state.inventory[item]=(state.inventory[item]||0)+qty;popParticles(nearest.x,nearest.y,item==='crystal'?'#9ae2d4':'#d7c78c',8);toast(`Gathered ${qty} ${item}`);xp(3);questUpdate();renderPanel();save();return}
    if(npc){talkTo(npc);return}
    for(const h of houses){const hx=h.x*44+44,hy=h.y*44+40;if(Math.hypot(player.x-hx,player.y-hy)<100){toast(`${h.name} · A cozy place for the village`);return}}
    const e=enemies.find(e=>e.alive&&dist(player,e)<115);if(e){toast(`${e.kind==='wolf'?'Duskwolf':'Glimmerling'} · Ready your weapon!`);return}
    toast('Nothing nearby to gather. Wander beyond the glade.');
  }
  function questUpdate(){if(state.questStep===0&&state.inventory.wood>=4&&state.inventory.fiber>=3){state.questStep=1;toast('Quest updated: bring the supplies to Elder Rowan!')}if(state.questStep===2&&state.kills>=3){state.questStep=3;toast('The vale is safer. Return to Elder Rowan.')}renderPanel()}
  function talkTo(v){const elder=v.name==='Elder Rowan';let title=v.name,message='',actions=[];
    if(elder&&state.questStep===0){message='The old trails are waking, and the lanterns have gone dim. Could you gather a few branches and sun-fiber from the glade? The vale needs a steady hand.';actions=[{text:'I’ll gather what you need',fn:()=>{closeModal();toast('Quest accepted · The First Spark')}}]}
    else if(elder&&state.questStep===1){message='A fine bundle! There’s an old altar east of the village, over the stream. Clear the glade of three lurking creatures, then we can light the beacon.';actions=[{text:'I’ll protect the vale',fn:()=>{state.questStep=2;closeModal();toast('Quest updated · Keep the Vale')}}]}
    else if(elder&&state.questStep===3){message='The beacon shines again. The valley remembers its courage. Take this, Wayfarer—you’ve earned a place here.';actions=[{text:'Claim reward · 35 coins, 45 XP',fn:()=>{state.questStep=4;player.gold+=35;xp(45);closeModal();toast('Quest complete · The First Spark')}}]}
    else if(elder&&state.questStep===4){message='A village is more than roofs and walls. Build a home for the folk who will find their way here, and Emberwild will grow around you.';actions=[{text:'I’ll build our home',fn:()=>{closeModal();openTab('village')}}]}
    else if(v.name==='Mira Fen'){message='The little blue herbs keep best in a tonic. I can brew one for you if you bring 2 sunleaf and 1 crystal. Mind your essence out there.';actions=[{text:'Brew a tonic · 2 herb + 1 crystal',fn:()=>{if((state.inventory.herb||0)>=2&&(state.inventory.crystal||0)>=1){state.inventory.herb-=2;state.inventory.crystal--;state.inventory.potion=(state.inventory.potion||0)+1;closeModal();toast('Mira brewed a healing tonic')}else{closeModal();toast('You need 2 sunleaf and 1 crystal')}}}]}
    else if(v.name==='Tobin Reed'){message='A stout blade turns the odds in a fight. I’ll temper one from the things the forest leaves behind.';actions=[{text:'Temper blade · 4 wood + 3 stone',fn:()=>{if(state.inventory.wood>=4&&state.inventory.stone>=3){state.inventory.wood-=4;state.inventory.stone-=3;player.weapon=1;closeModal();toast('Hearthforged blade · attacks deal more damage')}else{closeModal();toast('You need 4 wood and 3 stone')}}}]}
    else{const hour=(state.time/60)%24;message=hour>18||hour<6?'The road is softer under moonlight. Best to stay near the hearth after dark.':'There are old ruins in the eastern wilds. Blue crystals glow where the stream bends.';actions=[{text:'Thanks for the advice',fn:closeModal}]}
    openModal(title,message,actions,'Villager · '+v.role);
  }
  function questContent(){
    const quests=[
      {name:'The First Spark',tag:'MAIN QUEST',desc:'Help Elder Rowan relight the beacon and bring hope back to Whispering Vale.',reward:'35 coins · 45 XP',step:state.questStep<1?0:state.questStep<4?1:2},
      {name:'A Home Among the Trees',tag:'VILLAGE',desc:'Gather materials and build a little more room for the people finding their way home.',reward:'Village grows',step:state.villagersBuilt?1:0}
    ];
    const q=quests[0];let goal=q.step===0?{label:'Gather wood',count:Math.min(4,state.inventory.wood||0),max:4,second:'Gather sun-fiber',c2:Math.min(3,state.inventory.fiber||0),m2:3}:q.step===1&&state.questStep===1?{label:'Return to Elder Rowan',count:0,max:1}:q.step===1?{label:'Defeat creatures',count:Math.min(3,state.kills),max:3,second:'Protect the villagers',c2:Math.min(3,state.kills),m2:3}:{label:'Beacon relit',count:1,max:1};
    return `<div class="section-eyebrow">ACTIVE QUESTS <span style="color:#c3a86b">· ${state.questStep<4?'1':'0'}</span></div><article class="quest-card"><div class="quest-top"><span class="quest-tag">${q.tag}</span><span class="quest-reward">${q.reward}</span></div><h3>${q.name}</h3><p>${q.desc}</p><div class="quest-progress"><div class="quest-progress-label"><span>${goal.label}</span><b>${goal.count}/${goal.max}</b></div><div class="quest-track"><i style="width:${goal.count/goal.max*100}%"></i></div></div>${goal.second?`<div class="mini-objectives"><div class="objective ${(goal.count>=goal.max)?'done':''}"><span class="check">${goal.count>=goal.max?'✓':''}</span>${goal.label} <span style="margin-left:auto">${goal.count}/${goal.max}</span></div><div class="objective ${goal.c2>=goal.m2?'done':''}"><span class="check">${goal.c2>=goal.m2?'✓':''}</span>${goal.second}<span style="margin-left:auto">${goal.c2}/${goal.m2}</span></div></div>`:''}</article>
      <div class="section-eyebrow" style="margin-top:17px">THE PEOPLE</div>${villagers.map((v,i)=>{const hour=(state.time/60)%24;const inside=hour<7||hour>21;return `<div class="npc-card"><div class="npc-avatar" style="color:${v.color}">${['♙','✿','⚒','☼'][i]}</div><div class="npc-copy"><b>${v.name}</b><span>${v.role}</span></div><span class="npc-state">${inside?'At home':hour<12?'Working':'Out'}</span></div>`}).join('')}`;
  }
  function packContent(){
    const items=[['wood','🪵','Timber'],['stone','◈','Stone'],['fiber','♧','Sun-fiber'],['herb','✿','Sunleaf'],['crystal','✧','Glimmer'],['hide','◉','Duskhhide'],['potion','⚗','Tonic'],['gold','●','Coins']];
    return `<div class="section-eyebrow">YOUR PACK <span style="color:#c3a86b">· ${Object.values(state.inventory).reduce((a,b)=>a+b,0)} / 30</span></div><div class="inventory-grid">${items.map(([key,icon,label])=>`<div class="item-cell"><span class="item-count">${key==='gold'?player.gold:(state.inventory[key]||0)}</span><div class="item-icon">${icon}</div><div class="item-name">${label}</div></div>`).join('')}</div><div class="divider"></div><div class="section-eyebrow">FIELD CRAFTING</div>${recipe('potion','⚗','Healing tonic','Restore 45 vitality','herb:2,crystal:1')}${recipe('blade','⚔','Hearthforged blade','Stronger close attacks','wood:4,stone:3')}${recipe('staff','✧','Glimmer staff','A boost to arcane power','wood:3,crystal:2')}</div>`;
  }
  function recipe(id,icon,name,desc,cost){const pieces=cost.split(',').map(p=>p.split(':'));const ok=pieces.every(([key,n])=>(state.inventory[key]||0)>=Number(n));const display=pieces.map(([k,n])=>`${n} ${k}`).join(' · ');return `<div class="recipe"><div class="recipe-icon">${icon}</div><div class="recipe-copy"><b>${name}</b><small>${desc} · ${display}</small></div><button class="craft-btn" data-craft="${id}" ${ok?'':'disabled'}>Craft</button></div>`}
  function villageContent(){const cottages=state.villagersBuilt;return `<div class="section-eyebrow">WHISPERING VALE</div><article class="quest-card"><div class="quest-top"><span class="quest-tag">YOUR SETTLEMENT</span><span class="quest-reward">${4+cottages} souls</span></div><h3>A place to call home</h3><p>Build a shelter to welcome a new villager. More homes mean more helpers and a brighter future for the vale.</p><div class="statline"><span>Homes restored</span><b>${3+cottages} / 8</b></div><div class="statline"><span>Villagers</span><b>${4+cottages}</b></div><div class="statline"><span>Village spirit</span><b>${Math.min(100,42+cottages*12)}%</b></div></article><div class="section-eyebrow" style="margin-top:16px">BUILD SOMETHING LOVELY</div><div class="recipe"><div class="recipe-icon">⌂</div><div class="recipe-copy"><b>Meadow cottage</b><small>5 wood · 4 stone</small></div><button class="build-btn" data-build="cottage" ${state.inventory.wood>=5&&state.inventory.stone>=4?'':'disabled'}>Build</button></div><div class="recipe"><div class="recipe-icon">♨</div><div class="recipe-copy"><b>Hearth &amp; well</b><small>3 wood · 5 stone</small></div><button class="build-btn" data-build="well" ${state.inventory.wood>=3&&state.inventory.stone>=5?'':'disabled'}>Build</button></div><div class="divider"></div><p style="font-size:9px;line-height:1.55;color:#91a096">Homes are built near the village green. Gather materials in the wilds, or trade with the folk you meet.</p>`}
  function renderPanel(){const el=$('#panel-content');if(!el)return;el.innerHTML=state.activeTab==='journal'?questContent():state.activeTab==='pack'?packContent():villageContent();el.querySelectorAll('[data-craft]').forEach(b=>b.onclick=()=>craft(b.dataset.craft));el.querySelectorAll('[data-build]').forEach(b=>b.onclick=()=>build(b.dataset.build))}
  function openTab(tab){state.activeTab=tab;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));renderPanel()}
  function craft(id){const costs=id==='potion'?{herb:2,crystal:1}:id==='blade'?{wood:4,stone:3}:{wood:3,crystal:2};if(Object.entries(costs).some(([k,n])=>(state.inventory[k]||0)<n)){toast('Gather the materials first');return}for(const [k,n] of Object.entries(costs))state.inventory[k]-=n;if(id==='potion')state.inventory.potion=(state.inventory.potion||0)+1;else if(id==='blade'){player.weapon=1;toast('Hearthforged blade · close attacks are stronger')}else{player.staff=1;toast('Glimmer staff · arcane bolts are stronger')}if(id==='potion')toast('Healing tonic crafted');renderPanel();save()}
  function build(kind){const cost=kind==='cottage'?{wood:5,stone:4}:{wood:3,stone:5};if(Object.entries(cost).some(([k,n])=>(state.inventory[k]||0)<n)){toast('You need more materials');return}Object.entries(cost).forEach(([k,n])=>state.inventory[k]-=n);if(kind==='cottage'){state.villagersBuilt++;let x=(46.8+(state.villagersBuilt%2)*2)*44,y=(39+Math.floor(state.villagersBuilt/2)*2.1)*44;houses.push({x:x/44,y:y/44,w:1.8,h:1.4,roof:'#6b5342',wall:'#c0ab82',name:'Meadow cottage'});villagers.push({name:['Pip Alder','Lena Moss','Bram Willow'][state.villagersBuilt%3],role:'New neighbor',color:'#b8a47a',x,y,homeX:x,homeY:y,phase:0})}toast(kind==='cottage'?'A new cottage stands by the green!':'A warm hearth & well now serve the village');renderPanel();updateHUD();save()}
  function openModal(title,message,actions=[],kicker='EMBERWILD'){const box=$('#modal-card');box.innerHTML=`<div class="modal-emblem">✦</div><div class="section-eyebrow">${kicker}</div><h2>${title}</h2><p>${message}</p><div class="modal-actions">${actions.map((a,i)=>`<button data-modal-action="${i}" class="${i===0?'':'secondary'}">${a.text}</button>`).join('')}<button class="secondary" data-close>Leave</button></div>`;box.querySelectorAll('[data-modal-action]').forEach((b,i)=>b.onclick=actions[i].fn);box.querySelector('[data-close]').onclick=closeModal;$('#modal-backdrop').classList.add('open');state.modal=true}
  function closeModal(){$('#modal-backdrop').classList.remove('open');state.modal=null}
  function updateHUD(){const hp=player.hp/100*100,mana=player.mana/60*100;$('#hp-bar').style.width=hp+'%';$('#mana-bar').style.width=mana+'%';$('#hp-text').textContent=`${Math.ceil(player.hp)} / 100`;$('#mana-text').textContent=`${Math.ceil(player.mana)} / 60`;$('#level').textContent=player.level;$('#xp').textContent=player.xp;$('#xp-next').textContent=player.level*40;$('#xp-bar').style.width=(player.xp/(player.level*40)*100)+'%';const h=Math.floor(state.time/60),m=Math.floor(state.time%60);$('#daytime').textContent=`Day ${state.day} · ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;const zone=biome(Math.floor(player.x/44),Math.floor(player.y/44));$('#location').textContent=zone==='meadow'?(Math.hypot(player.x/44-40,player.y/44-41)<8?'Mosslight Glade':'Whispering Vale'):zone==='forest'?'Elderwood':zone==='heath'?'Sundown Heath':zone==='ashen'?'Ashen Reach':'Moonwell Stream';$('#coords').textContent=`N ${String(Math.floor(player.y/44)).padStart(2,'0')} · E ${String(Math.floor(player.x/44)).padStart(2,'0')}`;$('#villager-count').textContent=`${villagers.length} villagers nearby`;
    const near=resources.some(r=>r.alive&&dist(player,r)<70),npc=villagers.some(v=>dist(player,v)<92),enemy=enemies.some(e=>e.alive&&dist(player,e)<100);$('#context-hint').textContent=near?'Gather nearby resource':npc?'Speak with a villager':enemy?'A creature is close':'Explore the vale';}
  function save(){try{const data={player,inventory:state.inventory,day:state.day,time:state.time,questStep:state.questStep,kills:state.kills,villagersBuilt:state.villagersBuilt};localStorage.setItem('emberwild-save',JSON.stringify(data));state.lastSave=Date.now();$('#save-status').textContent='✦ Saved'}catch{}}
  function load(){try{const d=JSON.parse(localStorage.getItem('emberwild-save')||'null');if(!d)return;Object.assign(player,d.player||{});Object.assign(state.inventory,d.inventory||{});for(const k of ['day','time','questStep','kills','villagersBuilt'])if(d[k]!==undefined)state[k]=d[k];if(state.villagersBuilt){for(let i=0;i<state.villagersBuilt;i++){const x=(46.8+((i+1)%2)*2)*44,y=(39+Math.floor((i+1)/2)*2.1)*44;houses.push({x:x/44,y:y/44,w:1.8,h:1.4,roof:'#6b5342',wall:'#c0ab82',name:'Meadow cottage'});villagers.push({name:['Pip Alder','Lena Moss','Bram Willow'][i%3],role:'New neighbor',color:'#b8a47a',x,y,homeX:x,homeY:y,phase:0})}}}catch{}}
  function usePotion(){if(!(state.inventory.potion>0)){toast('No healing tonics in your pack');return}if(player.hp>=100){toast('Your vitality is already full');return}state.inventory.potion--;player.hp=Math.min(100,player.hp+45);toast('Healing tonic · +45 vitality');updateHUD();renderPanel();save()}
  document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>openTab(b.dataset.tab)));
  document.querySelectorAll('.quick-slot').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.quick-slot').forEach(x=>x.classList.remove('active'));b.classList.add('active');state.selected=b.dataset.slot;if(state.selected==='potion')usePotion()}));
  document.addEventListener('keydown',e=>{const key=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(key))e.preventDefault();if(e.repeat)return;state.keys[key===' '?' ':key]=true;if(key==='e')interact();if(key===' '||key==='space')attack(false);if(key==='f')attack(true);if(key==='1')attack(false);if(key==='2')attack(true);if(key==='3')usePotion();if(key==='escape')closeModal();if(key==='tab'){e.preventDefault();openTab(state.activeTab==='journal'?'pack':'journal')}});
  document.addEventListener('keyup',e=>{const key=e.key.toLowerCase();state.keys[key===' '?' ':key]=false});
  document.querySelectorAll('[data-action]').forEach(b=>{const action=b.dataset.action,run=()=>action==='attack'?attack(false):action==='spell'?attack(true):interact();b.addEventListener('pointerdown',e=>{e.preventDefault();run();b.setPointerCapture?.(e.pointerId)})});
  const joy=$('#joystick'),stick=$('#joy-stick');let joyPointer=null;joy.addEventListener('pointerdown',e=>{e.preventDefault();joyPointer=e.pointerId;joy.setPointerCapture(e.pointerId);moveJoy(e)});joy.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)moveJoy(e)});function moveJoy(e){const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,max=32,l=Math.hypot(dx,dy),scale=l>max?max/l:1;state.joy.x=dx*scale/max;state.joy.y=dy*scale/max;stick.style.transform=`translate(${dx*scale}px,${dy*scale}px)`}function endJoy(e){if(e.pointerId!==joyPointer)return;joyPointer=null;state.joy.x=0;state.joy.y=0;stick.style.transform='translate(0,0)'}joy.addEventListener('pointerup',endJoy);joy.addEventListener('pointercancel',endJoy);
  $('#sound-toggle').addEventListener('click',()=>{state.sound=!state.sound;$('#sound-toggle').textContent=state.sound?'♫':'♪';toast(state.sound?'Sound enabled':'Sound muted')});
  window.addEventListener('beforeunload',save);setInterval(()=>{if(Date.now()-state.lastSave>12000){save();$('#save-status').textContent='✦ Saved'}} ,12000);
  load();renderPanel();updateHUD();requestAnimationFrame(render);
})();
