(() => {
  const canvas = document.querySelector('#game');
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
  const menu = document.querySelector('#menu');
  const message = document.querySelector('#message');
  if (!gl) {
    message.textContent = 'This Chromebook/browser has WebGL turned off, so it cannot run the 3D version. Ask school IT whether WebGL is allowed.';
    document.querySelector('#join').disabled = true;
    return;
  }

  const vertexSource = `attribute vec3 aPosition; attribute vec3 aNormal; uniform mat4 uMvp; uniform mat4 uModel; varying vec3 vNormal; varying vec3 vWorld; void main(){ vec4 world=uModel*vec4(aPosition,1.0); vWorld=world.xyz; vNormal=normalize(mat3(uModel)*aNormal); gl_Position=uMvp*vec4(aPosition,1.0); }`;
  const fragmentSource = `precision mediump float; varying vec3 vNormal; varying vec3 vWorld; uniform vec3 uColor; void main(){ vec3 n=normalize(vNormal); vec3 light=normalize(vec3(-0.45,0.8,0.35)); float diffuse=max(dot(n,light),0.0); float hemi=0.25+0.15*max(n.y,0.0); float shade=0.48+0.48*diffuse+hemi; float fog=clamp((length(vWorld.xz)-35.0)/90.0,0.0,0.68); vec3 sky=vec3(0.62,0.78,0.84); gl_FragColor=vec4(mix(uColor*shade,sky,fog),1.0); }`;
  function shader(type, source) { const s=gl.createShader(type); gl.shaderSource(s,source); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  let program;
  try { program=gl.createProgram(); gl.attachShader(program,shader(gl.VERTEX_SHADER,vertexSource)); gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragmentSource)); gl.linkProgram(program); if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)); }
  catch(err) { message.textContent='The 3D renderer could not start. WebGL may be restricted on this Chromebook.'; document.querySelector('#join').disabled=true; return; }
  gl.useProgram(program); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clearColor(.62,.78,.84,1);
  const loc={pos:gl.getAttribLocation(program,'aPosition'),normal:gl.getAttribLocation(program,'aNormal'),mvp:gl.getUniformLocation(program,'uMvp'),model:gl.getUniformLocation(program,'uModel'),color:gl.getUniformLocation(program,'uColor')};

  function meshData(kind, rows=12, cols=16) {
    const p=[],n=[];
    function tri(a,b,c,na,nb,nc){p.push(...a,...b,...c);n.push(...na,...nb,...nc);}
    if(kind==='cube') {
      const faces=[[[0,0,1],[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]]],[[0,0,-1],[[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]]],[[1,0,0],[[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]]],[[-1,0,0],[[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]]],[[0,1,0],[[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]]],[[0,-1,0],[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]]]];
      for(const [normal,v] of faces){tri(v[0],v[1],v[2],normal,normal,normal);tri(v[0],v[2],v[3],normal,normal,normal);}
    } else if(kind==='sphere') {
      for(let y=0;y<rows;y++) for(let x=0;x<cols;x++){const a=(x/cols)*Math.PI*2,b=(y/rows)*Math.PI-Math.PI/2,c=((x+1)/cols)*Math.PI*2,d=((y+1)/rows)*Math.PI-Math.PI/2;const pt=(u,v)=>[Math.cos(v)*Math.cos(u),Math.sin(v),Math.cos(v)*Math.sin(u)];const A=pt(a,b),B=pt(c,b),C=pt(c,d),D=pt(a,d);tri(A,B,C,A,B,C);tri(A,C,D,A,C,D);}
    } else if(kind==='cylinder'||kind==='cone') {
      for(let i=0;i<cols;i++){const a=i/cols*Math.PI*2,b=(i+1)/cols*Math.PI*2;const A=[Math.cos(a)*.5,-.5,Math.sin(a)*.5],B=[Math.cos(b)*.5,-.5,Math.sin(b)*.5],C=kind==='cone'?[0,.5,0]:[Math.cos(b)*.5,.5,Math.sin(b)*.5],D=kind==='cone'?[0,.5,0]:[Math.cos(a)*.5,.5,Math.sin(a)*.5];const na=[Math.cos(a),0,Math.sin(a)],nb=[Math.cos(b),0,Math.sin(b)];tri(A,B,C,na,nb,nb);tri(A,C,D,na,nb,na);tri([0,-.5,0],B,A,[0,-1,0],[0,-1,0],[0,-1,0]);if(kind==='cylinder')tri([0,.5,0],D,C,[0,1,0],[0,1,0],[0,1,0]);}
    }
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(p.concat(n)),gl.STATIC_DRAW);return {buffer,count:p.length/3,normalOffset:p.length*4};
  }
  const meshes={cube:meshData('cube'),sphere:meshData('sphere',12,18),cylinder:meshData('cylinder'),cone:meshData('cone')};
  // Correctly interleave positions/normals into separate GPU attributes.
  for(const key of Object.keys(meshes)) {
    const m=meshes[key]; gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer); const all=gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4; const count=m.count*3; const raw=gl.getBufferSubData?null:null;
    // Rebuild each buffer as position and normal arrays stored in one buffer with explicit offsets.
    m.stride=0; m.normalOffset=count*4; m.positionOffset=0; m.vertexCount=m.count;
  }
  // Matrix helpers, column-major WebGL convention.
  const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  function multiply(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o;}
  function model(x,y,z,sx,sy,sz){const m=identity();m[0]=sx;m[5]=sy;m[10]=sz;m[12]=x;m[13]=y;m[14]=z;return m;}
  function perspective(fovy,aspect,near,far){const f=1/Math.tan(fovy/2),nf=1/(near-far),o=new Float32Array(16);o[0]=f/aspect;o[5]=f;o[10]=(far+near)*nf;o[11]=-1;o[14]=2*far*near*nf;return o;}
  function lookAt(eye,target){let zx=eye[0]-target[0],zy=eye[1]-target[1],zz=eye[2]-target[2];let l=Math.hypot(zx,zy,zz)||1;zx/=l;zy/=l;zz/=l;let xx=zz,xy=0,xz=-zx;l=Math.hypot(xx,xz)||1;xx/=l;xz/=l;const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;const o=identity();o[0]=xx;o[1]=yx;o[2]=zx;o[4]=xy;o[5]=yy;o[6]=zy;o[8]=xz;o[9]=yz;o[10]=zz;o[12]=-(xx*eye[0]+xy*eye[1]+xz*eye[2]);o[13]=-(yx*eye[0]+yy*eye[1]+yz*eye[2]);o[14]=-(zx*eye[0]+zy*eye[1]+zz*eye[2]);return o;}
  const vp=()=>{const eye=[player.x,player.y+7,player.z+12],target=[player.x,player.y+1,player.z];return multiply(perspective(Math.PI/3,canvas.width/canvas.height,.1,260),lookAt(eye,target));};
  function draw(kind,x,y,z,sx,sy,sz,color){const m=meshes[kind];gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);const total=m.vertexCount*3;gl.enableVertexAttribArray(loc.pos);gl.vertexAttribPointer(loc.pos,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(loc.normal);gl.vertexAttribPointer(loc.normal,3,gl.FLOAT,false,0,total*4);const mod=model(x,y,z,sx,sy,sz);gl.uniformMatrix4fv(loc.model,false,mod);gl.uniformMatrix4fv(loc.mvp,false,multiply(vp(),mod));gl.uniform3fv(loc.color,color);gl.drawArrays(gl.TRIANGLES,0,m.vertexCount);}

  const player={x:0,y:0,z:4,name:'Explorer',role:'ranger',activeUntil:0,cooldownUntil:0};
  const keys=Object.create(null);let started=false;let last=0;const beacons=[];
  const trees=[];let seed=28817;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}for(let i=0;i<100;i++){const x=(rand()-.5)*100,z=(rand()-.5)*110;if(Math.abs(x)>8)trees.push([x,z,2+rand()*2]);}
  const buildings=[];for(let i=0;i<12;i++){const z=-50+i*9,side=i%2?1:-1;buildings.push([side*(13+rand()*4),z,5+rand()*3,4+rand()*3,5+rand()*4]);}
  const roleInfo={ranger:{title:'Ranger',power:'Quick dash',color:[.2,.72,1]},guardian:{title:'Guardian',power:'Protective shield',color:[.3,.9,.65]},chronomancer:{title:'Chronomancer',power:'Time burst',color:[.75,.4,1]},builder:{title:'Builder',power:'Place a beacon',color:[1,.62,.2]}};
  function useAbility(){const now=performance.now();if(now<player.cooldownUntil){document.querySelector('#hint').textContent='Ability recharging…';return;}player.cooldownUntil=now+7000;player.activeUntil=now+2500;if(player.role==='builder'){beacons.push([player.x,player.z-2]);player.activeUntil=now+1000;document.querySelector('#hint').textContent='Beacon placed!';}else document.querySelector('#hint').textContent=roleInfo[player.role].power+' activated!';}
  function resize(){const dpr=Math.min(devicePixelRatio||1,1.6);canvas.width=Math.floor(innerWidth*dpr);canvas.height=Math.floor(innerHeight*dpr);gl.viewport(0,0,canvas.width,canvas.height);}addEventListener('resize',resize);resize();
  document.querySelector('#join').addEventListener('click',()=>{player.name=(document.querySelector('#name').value.trim()||'Explorer').slice(0,16);player.role=document.querySelector('#class-choice').value;started=true;menu.classList.add('hidden');document.querySelector('#hud').hidden=false;document.querySelector('#class-status').textContent=roleInfo[player.role].title+' · '+roleInfo[player.role].power;});
  document.querySelector('#ability').addEventListener('click',useAbility);
  addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyF'){e.preventDefault();useAbility();}});addEventListener('keyup',e=>keys[e.code]=false);
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){const x=e.clientX/innerWidth,y=e.clientY/innerHeight;keys.KeyA=x<.28;keys.KeyD=x>.72;keys.KeyW=y<.35;keys.KeyS=y>.72;}});canvas.addEventListener('pointerup',()=>{keys.KeyA=keys.KeyD=keys.KeyW=keys.KeyS=false;});canvas.addEventListener('pointercancel',()=>{keys.KeyA=keys.KeyD=keys.KeyW=keys.KeyS=false;});
  function world(){gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);draw('cube',0,-.55,0,120,1,130,[.29,.49,.22]);draw('cube',0,-.02,0,8,.08,130,[.43,.41,.35]);draw('cube',0,.03,0,.18,.04,130,[.88,.82,.59]);
    for(const [x,z,w,h,d] of buildings){draw('cube',x,h/2-.05,z,w,h,d,[.61,.56,.45]);draw('cone',x,h+.35,z,w*.32,.75,d*.32,[.56,.25,.16]);draw('cube',x,h*.38,z+d*.51,.8,h*.7,.1,[.28,.45,.57]);}
    for(const [x,z,size] of trees){draw('cylinder',x,size*.48,z,.35,size,.35,[.3,.19,.1]);draw('cone',x,size+1,z,size*1.1,size*1.5,size*1.1,[.12,.34,.15]);draw('cone',x,size+2.2,z,size*.8,size*1.2,size*.8,[.17,.42,.18]);}
    for(const [x,z] of beacons){draw('cylinder',x,.7,z,.35,1.4,.35,[.68,.48,.2]);draw('sphere',x,1.55,z,.5,.5,.5,[1,.75,.22]);}
    const color=roleInfo[player.role].color;draw('cylinder',player.x,.62,player.z,.48,1.2,.48,color);draw('sphere',player.x,1.55,player.z,.38,.38,.38,[.77,.61,.45]);draw('cylinder',player.x-.57,.66,player.z,.18,1,.18,color);draw('cylinder',player.x+.57,.66,player.z,.18,1,.18,color);draw('cylinder',player.x-.23,-.1,player.z,.2,.9,.2,[.13,.18,.22]);draw('cylinder',player.x+.23,-.1,player.z,.2,.9,.2,[.13,.18,.22]);
    if(performance.now()<player.activeUntil){draw('sphere',player.x,.55,player.z,1.25,1.25,1.25,color);}
  }
  function frame(t){const dt=Math.min((t-last)/1000,.05);last=t;if(started){let dx=0,dz=0;if(keys.KeyA||keys.ArrowLeft)dx--;if(keys.KeyD||keys.ArrowRight)dx++;if(keys.KeyW||keys.ArrowUp)dz--;if(keys.KeyS||keys.ArrowDown)dz++;const now=performance.now();let speed=(keys.ShiftLeft||keys.ShiftRight)?8:5;if(player.role==='ranger'&&now<player.activeUntil)speed*=2.6;if(player.role==='chronomancer'&&now<player.activeUntil)speed*=1.8;const len=Math.hypot(dx,dz)||1;player.x=Math.max(-52,Math.min(52,player.x+dx/len*speed*dt));player.z=Math.max(-58,Math.min(58,player.z+dz/len*speed*dt));if(now>player.cooldownUntil)document.querySelector('#hint').textContent='Explore the valley · '+roleInfo[player.role].power+' ready';}world();requestAnimationFrame(frame);}requestAnimationFrame(frame);
})();
