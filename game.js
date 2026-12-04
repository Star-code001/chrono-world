const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const world = { width: 2400, height: 2400 };
const player = { x: 1200, y: 1200, r: 18, speed: 210, name: 'Explorer' };
const keys = Object.create(null);
let last = 0, running = false;
window.startChronoWorld = function () {
  const message = document.querySelector('#play-message');
  if (!ctx) { message.textContent = 'This browser could not start the game canvas. Try reloading or ask your school administrator whether browser games are allowed.'; return; }
  player.name = (document.querySelector('#name').value.trim() || 'Explorer').slice(0, 16);
  running = true; document.querySelector('#menu').classList.add('hidden'); document.querySelector('#hud').hidden = false;
};
function resize() { const dpr=Math.min(devicePixelRatio||1,2); canvas.width=innerWidth*dpr; canvas.height=innerHeight*dpr; canvas.style.width=innerWidth+'px'; canvas.style.height=innerHeight+'px'; ctx.setTransform(dpr,0,0,dpr,0,0); }
let seed=918273; function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
const trees=Array.from({length:420},()=>({x:random()*world.width,y:random()*world.height,s:12+random()*20}));
const rocks=Array.from({length:130},()=>({x:random()*world.width,y:random()*world.height,s:8+random()*18}));
function draw(){const vw=innerWidth,vh=innerHeight,cx=player.x-vw/2,cy=player.y-vh/2;ctx.fillStyle='#87ae66';ctx.fillRect(0,0,vw,vh);ctx.save();ctx.translate(-cx,-cy);ctx.fillStyle='#6f8f55';for(let x=0;x<world.width;x+=80)for(let y=0;y<world.height;y+=80)if((x/80+y/80)%2===0)ctx.fillRect(x,y,80,80);ctx.fillStyle='#9b9278';ctx.fillRect(world.width/2-75,0,150,world.height);ctx.fillStyle='#bbb28f';ctx.fillRect(world.width/2-62,0,124,world.height);ctx.strokeStyle='rgba(255,255,255,.55)';ctx.setLineDash([20,28]);ctx.beginPath();ctx.moveTo(world.width/2,0);ctx.lineTo(world.width/2,world.height);ctx.stroke();ctx.setLineDash([]);for(const r of rocks){ctx.fillStyle='#77786f';ctx.beginPath();ctx.ellipse(r.x,r.y,r.s,r.s*.7,0,0,Math.PI*2);ctx.fill();}for(const t of trees){ctx.fillStyle='#5a3d25';ctx.fillRect(t.x-4,t.y-2,8,t.s);ctx.fillStyle='#315e33';ctx.beginPath();ctx.arc(t.x,t.y-t.s*.35,t.s,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#55aaff';ctx.beginPath();ctx.arc(player.x,player.y,player.r,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#e9f5ff';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#d3b58d';ctx.beginPath();ctx.arc(player.x,player.y-25,11,0,Math.PI*2);ctx.fill();ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold 16px system-ui';ctx.strokeStyle='black';ctx.lineWidth=3;ctx.strokeText(player.name,player.x,player.y-43);ctx.fillText(player.name,player.x,player.y-43);ctx.restore();}
function update(dt){let dx=0,dy=0;if(keys.KeyA||keys.ArrowLeft)dx--;if(keys.KeyD||keys.ArrowRight)dx++;if(keys.KeyW||keys.ArrowUp)dy--;if(keys.KeyS||keys.ArrowDown)dy++;if(dx&&dy){dx*=Math.SQRT1_2;dy*=Math.SQRT1_2;}const speed=player.speed*((keys.ShiftLeft||keys.ShiftRight)?1.7:1);player.x=Math.max(player.r,Math.min(world.width-player.r,player.x+dx*speed*dt));player.y=Math.max(player.r,Math.min(world.height-player.r,player.y+dy*speed*dt));}
function loop(time){const dt=Math.min((time-last)/1000,.05);last=time;if(running)update(dt);draw();requestAnimationFrame(loop);}
addEventListener('keydown',e=>{keys[e.code]=true;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();});addEventListener('keyup',e=>keys[e.code]=false);addEventListener('resize',resize);canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;keys.KeyD=x>innerWidth*.75;keys.KeyA=x<innerWidth*.25;keys.KeyS=y>innerHeight*.75;keys.KeyW=y<innerHeight*.25;}});canvas.addEventListener('pointerup',()=>{keys.KeyD=keys.KeyA=keys.KeyS=keys.KeyW=false;});canvas.addEventListener('pointercancel',()=>{keys.KeyD=keys.KeyA=keys.KeyS=keys.KeyW=false;});resize();requestAnimationFrame(loop);
