const canvas = document.querySelector('#game');
if (!window.THREE) throw new Error('Three.js did not load');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x86b6cf);
scene.fog = new THREE.Fog(0x86b6cf, 90, 280);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .1, 500);

scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x4b6a3b, 2));
const sun = new THREE.DirectionalLight(0xfff1bd, 3);
sun.position.set(-40, 70, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = sun.shadow.camera.bottom = -100;
sun.shadow.camera.right = sun.shadow.camera.top = 100;
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(500, 500, 64, 64),
  new THREE.MeshStandardMaterial({ color: 0x5d8b46, roughness: .95 })
);
const pos = ground.geometry.attributes.position;
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), y = pos.getY(i);
  pos.setZ(i, Math.sin(x * .035) * 1.5 + Math.cos(y * .028) * 1.2);
}
ground.geometry.computeVertexNormals();
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const road = new THREE.Mesh(new THREE.PlaneGeometry(12, 500), new THREE.MeshStandardMaterial({ color: 0x777268, roughness: 1 }));
road.rotation.x = -Math.PI / 2; road.position.y = .12; road.receiveShadow = true; scene.add(road);

function box(w,h,d,color,x,y,z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshStandardMaterial({color, roughness:.8}));
  m.position.set(x,y,z); m.castShadow=m.receiveShadow=true; scene.add(m); return m;
}

for (let i=-180;i<180;i+=18) {
  const side = i % 36 === 0 ? -1 : 1;
  box(10, 5 + Math.random()*3, 8, 0xb0a58d, side*(35+Math.random()*20), 2.5, i);
  box(.6, 7, .6, 0x5c4029, side*(18+Math.random()*8), 3.5, i);
}

const trunkMat = new THREE.MeshStandardMaterial({color:0x66472d, roughness:1});
const leafMat = new THREE.MeshStandardMaterial({color:0x315d32, roughness:1});
for (let i=0;i<140;i++) {
  const x=(Math.random()-.5)*420, z=(Math.random()-.5)*420;
  if (Math.abs(x)<22) continue;
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.25,.5,3,7),trunkMat);
  trunk.position.set(x,1.5,z); trunk.castShadow=true; scene.add(trunk);
  const crown=new THREE.Mesh(new THREE.ConeGeometry(2.2,5,8),leafMat);
  crown.position.set(x,5,z); crown.castShadow=true; scene.add(crown);
}

function makePlayer(name, color) {
  const group=new THREE.Group();
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.55,1.2,5,8),new THREE.MeshStandardMaterial({color}));
  body.position.y=1.4; body.castShadow=true; group.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.4,12,8),new THREE.MeshStandardMaterial({color:0xd6b18a}));
  head.position.y=2.55; head.castShadow=true; group.add(head);
  scene.add(group); return group;
}

const localId = crypto.randomUUID();
const playerName = document.querySelector('#name').value.trim().slice(0,16) || 'Explorer';
const players = new Map([[localId, makePlayer('You',0x55aaff)]]);
const self = players.get(localId);
self.position.set(0,0,10);

const keys={};
addEventListener('keydown',e=>keys[e.code]=true);
addEventListener('keyup',e=>keys[e.code]=false);
let yaw=0, pitch=.25, drag=false;
addEventListener('pointerdown',()=>drag=true);
addEventListener('pointerup',()=>drag=false);
addEventListener('pointermove',e=>{ if(drag){ yaw-=e.movementX*.004; pitch=Math.max(-.15,Math.min(.65,pitch-e.movementY*.002)); }});

const channel = 'BroadcastChannel' in window ? new BroadcastChannel('chrono-world') : null;
if (channel) {
  channel.postMessage({type:'join',id:localId,name:playerName});
  channel.onmessage=e=>{
    const d=e.data;
    if(d.id===localId)return;
    if(d.type==='join'||d.type==='move'){
      if(!players.has(d.id)){ players.set(d.id,makePlayer(d.name||'Explorer',0xff6655)); }
      const p=players.get(d.id);
      if(d.x!==undefined)p.position.set(d.x,d.y,d.z);
    }
    if(d.type==='leave') { const p=players.get(d.id); if(p){scene.remove(p);players.delete(d.id);} }
  };
}

let lastBroadcast=0;
function animate(t) {
  requestAnimationFrame(animate);
  const dt=.016;
  const forward=(keys.KeyW?1:0)-(keys.KeyS?1:0);
  const right=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  if(forward||right){
    const speed=(keys.ShiftLeft?13:7)*dt;
    const angle=Math.atan2(right,forward)+yaw;
    self.position.x+=Math.sin(angle)*speed;
    self.position.z+=-Math.cos(angle)*speed;
  }
  const target=self.position.clone();
  const offset=new THREE.Vector3(Math.sin(yaw)*12,pitch*12+7,Math.cos(yaw)*12);
  camera.position.lerp(target.clone().add(offset),.08);
  camera.lookAt(target.x,target.y+1.5,target.z);

  if(channel && t-lastBroadcast>50){
    channel.postMessage({type:'move',id:localId,name:playerName,x:self.position.x,y:self.position.y,z:self.position.z}); lastBroadcast=t;
  }
  document.querySelector('#players').textContent=[...players.values()].length+' explorers';
  renderer.render(scene,camera);
}

document.querySelector('#join').addEventListener('click',()=>{
  document.querySelector('#menu').classList.add('hidden');
  document.querySelector('#hud').hidden=false;
  document.querySelector('#status').textContent=channel ? 'Open world • WASD to move • Drag to look' : 'Solo mode • WASD to move • Drag to look';
  canvas.requestPointerLock?.();
});
addEventListener('beforeunload',()=>channel?.postMessage({type:'leave',id:localId}));
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
window.chronoGameReady = true;
animate(0);
