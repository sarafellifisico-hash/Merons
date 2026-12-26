/* Free 3D scene adapter. Geometry uses the native TUIDG kernel and the Builder's
   canonical orientations/docking plan. No simulator is mutated. */
(function(root){
'use strict';
const M=root.StudioFreeModel,N=root.StudioFreeNative,C=root.MeronicCore,T=root.THREE;
let renderer,world,camera,ambient,directional,grid,entries=new Map(),last=null;
const v=(...x)=>new T.Vector3(...x),q=(...x)=>new T.Quaternion(...x);
const vertices=C.cuboctahedronVertices().map(a=>v(...a).normalize());
const quats=vertices.map(()=>q());
for(const tri of N.triads){const center=tri.reduce((p,i)=>p.add(vertices[i]),v()).divideScalar(3);for(const i of tri)quats[i].setFromUnitVectors(v(0,0,1),center.clone().normalize().cross(vertices[i].clone().sub(center).normalize()).normalize());}
const foundation=i=>[0xffffff,0x8a2be2,0x1761ff,0x00ff30,0xffff00,0xff7800][i===0?0:i<5?1:i<21?2:i<69?3:i<153?4:5];
const opacity=[.95,.65,.12,.075,.045,.035];
const makeBuffer=(values,colors)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(values,3));if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));return g;};
const line=(values,color)=>new T.LineSegments(makeBuffer(values),new T.LineBasicMaterial({color,transparent:true,depthWrite:false}));
function setup(){
 if(renderer)return;
 renderer=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true});
 renderer.setPixelRatio(1);renderer.outputEncoding=T.sRGBEncoding;
 world=new T.Scene();camera=new T.PerspectiveCamera(36,16/9,.001,30000);
 ambient=new T.AmbientLight(0xffffff,1);directional=new T.DirectionalLight(0xffffff,1);directional.position.set(5,8,6);
 world.add(ambient,directional);
 grid=new T.GridHelper(100,100,0x55778b,0x273c50);grid.material.transparent=true;grid.material.opacity=.45;world.add(grid);
}
function dispose(obj){obj.traverse(x=>{x.geometry?.dispose();if(x.material){for(const m of Array.isArray(x.material)?x.material:[x.material])m.dispose();}});}
function addSegment(arr,a,b){arr.push(...a.toArray(),...b.toArray());}
function nativeObject(o,g){
 const mass=o.type==='meron'?o.mass:1,units=N.growth.slice(0,mass),alphas=[],seen=new Set(),edges=[],faces=[],colors=[],axis=[],points=[];
 const addAlpha=(p,orientation)=>{
  const key=p.toArray().map(x=>Math.round(x*1e5)).join(',');
  if(seen.has(key))return;seen.add(key);alphas.push({p,q:orientation});points.push(...p.toArray());
  const a=v(0,0,-1).applyQuaternion(orientation).add(p),b=v(0,0,1.15).applyQuaternion(orientation).add(p);
  addSegment(axis,a,b);
  for(let j=0;j<4;j++){const angle=j*Math.PI/2,c=v(.10*Math.cos(angle),.10*Math.sin(angle),.86).applyQuaternion(orientation).add(p);addSegment(axis,b,c);}
 };
 if(o.type==='compalpha')addAlpha(v(),q());
 else for(let m=0;m<units.length;m++){
  const [x,y,z,qx,qy,qz,qw]=units[m],p=v(x,y,z),rot=q(qx,qy,qz,qw).normalize();
  const tri=o.type==='triad'?N.triads[0]:null;
  const center=tri?tri.reduce((a,i)=>a.add(vertices[i]),v()).divideScalar(3):v();
  const vs=vertices.map(a=>a.clone().sub(center).applyQuaternion(rot).add(p));
  for(const i of tri||vertices.map((_,i)=>i))addAlpha(vs[i],rot.clone().multiply(quats[i]));
  if(tri){for(let i=0;i<3;i++)addSegment(edges,vs[tri[i]],vs[tri[(i+1)%3]]);continue;}
  const rgb=new T.Color(foundation(m));
  for(const ids of N.faces){
   for(const i of ids.length===4?[0,1,2,0,2,3]:[0,1,2]){faces.push(...vs[ids[i]].toArray());colors.push(rgb.r,rgb.g,rgb.b);}
  }
  for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)if(vertices[i].distanceTo(vertices[j])<1.01)addSegment(edges,vs[i],vs[j]);
 }
 const e={g,alphas,ci:[],native:true};
 e.points=new T.Points(makeBuffer(points),new T.PointsMaterial({color:0xffffff,size:.09,transparent:true,depthWrite:false}));
 e.axes=line(axis,0xff3030);e.edges=line(edges,0xb7c7d8);
 const fg=makeBuffer(faces,colors);fg.computeVertexNormals();
 e.faces=new T.Mesh(fg,new T.MeshStandardMaterial({vertexColors:true,color:0xffffff,side:T.DoubleSide,transparent:true,opacity:.35,depthWrite:false,roughness:.62}));
 g.add(e.faces,e.edges,e.axes,e.points);return e;
}
function ciGeometry(entry,o,i){
 if(entry.ci[i])return entry.ci[i];
 const m=o.meridians,angles=m===12&&o.type!=='compalpha'?C.faceAlignedAngles:null,raw=C.hornSegments(C.diameters[i],m,40,'z',angles);
 const data=new Float32Array(raw.length*entry.alphas.length),scratch=v();let n=0;
 for(const a of entry.alphas)for(let j=0;j<raw.length;j+=3){scratch.set(raw[j],raw[j+1],raw[j+2]).applyQuaternion(a.q).add(a.p);data[n++]=scratch.x;data[n++]=scratch.y;data[n++]=scratch.z;}
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(data,3));
 const mesh=new T.LineSegments(geom,new T.LineBasicMaterial({color:C.families[i].color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 entry.g.add(mesh);entry.ci[i]=mesh;return mesh;
}
function primitive(o,g){
 let geometry;
 switch(o.type){
 case 'sphere':geometry=new T.SphereGeometry(1,32,24);break;
 case 'cube':case 'plate':geometry=new T.BoxGeometry(2,2,2);break;
 case 'cylinder':geometry=new T.CylinderGeometry(1,1,2,32);break;
 case 'cone':geometry=new T.ConeGeometry(1,2,32);break;
 case 'plane':geometry=new T.PlaneGeometry(2,2);break;
 case 'torus':geometry=new T.TorusGeometry(.7,.3,24,48);break;
 case 'point':geometry=new T.SphereGeometry(.09,16,12);break;
 case 'arrow':{
  const shaft=new T.Mesh(new T.CylinderGeometry(.035,.035,1.55,12),new T.MeshStandardMaterial({color:0xffffff,transparent:true}));
  const head=new T.Mesh(new T.ConeGeometry(.16,.45,18),shaft.material.clone());shaft.position.y=-.225;head.position.y=.775;g.add(shaft,head);
  return {g,solid:[shaft,head]};
 }
 }
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0xffffff,roughness:.55,metalness:.12,transparent:true,side:T.DoubleSide}));
 g.add(mesh);return {g,solid:[mesh]};
}
function sync(s){
 const f=s.free,active=new Set(f.objects.map(o=>o.id));
 // Guard the CPU/GPU buffer size before building any large CI mesh.
 let segments=0;for(const o of f.objects){const a=M.stateAt(o,s.local);if(!a.visible||a.opacity===0||!M.ciAvailable(o))continue;const count=o.type==='meron'?9*o.mass+3:o.type==='metalpha'?12:o.type==='triad'?3:1;
 for(let i=0;i<6;i++)if((a.layers&(1<<i))&&a.ciOpacity*a.ciLevels[i]>0)segments+=count*o.meridians*40;}
 if(segments>6000000)throw Error('A cena excede o limite de CI simultâneos. Reduza as famílias, os meridianos ou os Mérons visíveis.');
 for(const [id,e] of entries)if(!active.has(id)){world.remove(e.g);dispose(e.g);entries.delete(id);}
 for(const o of f.objects){
  const signature=[o.type,o.mass,o.meridians].join(':');let e=entries.get(o.id);
  if(e&&e.signature!==signature){world.remove(e.g);dispose(e.g);entries.delete(o.id);e=null;}
  if(!e){const g=new T.Group();e=M.meronic(o.type)?nativeObject(o,g):primitive(o,g);e.signature=signature;entries.set(o.id,e);world.add(g);}
  const a=M.stateAt(o,s.local),g=e.g;g.position.fromArray(a.position);g.rotation.set(...a.rotation.map(T.MathUtils.degToRad));g.scale.fromArray(a.scale);g.visible=a.visible&&a.opacity>0;
  if(e.native){
   e.points.material.opacity=a.opacity;e.axes.visible=a.axes;e.axes.material.opacity=a.opacity;e.edges.visible=a.edges;e.edges.material.opacity=a.opacity*.82;e.faces.visible=a.faces;e.faces.material.color.set(a.color);e.faces.material.opacity=a.opacity*.38;
   for(let i=0;i<6;i++){
    const visible=M.ciAvailable(o)&&!!(a.layers&(1<<i))&&a.ciOpacity*a.ciLevels[i]>0;
    if(visible&&g.visible){const mesh=ciGeometry(e,o,i);mesh.visible=true;mesh.material.opacity=opacity[i]*a.opacity*a.ciOpacity*a.ciLevels[i];}
    else if(e.ci[i]){e.g.remove(e.ci[i]);dispose(e.ci[i]);e.ci[i]=null;}
   }
  }else for(const mesh of e.solid){mesh.material.color.set(a.color);mesh.material.opacity=a.opacity;mesh.material.depthWrite=a.opacity>=.999;mesh.visible=true;}
 }
 world.background=new T.Color(f.background);ambient.intensity=f.ambient;directional.intensity=f.light;grid.visible=f.grid;
 const target=v(...f.target),yaw=s.yaw??.6,pitch=s.pitch??.3,dist=Math.max(.005,f.distance*(s.zoom??1));
 const offset=v(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
 const right=v(Math.cos(yaw),0,-Math.sin(yaw));const up=offset.clone().cross(right).normalize();
 target.addScaledVector(right,(s.panX||0)*dist*.65).addScaledVector(up,(s.panY||0)*dist*.65);
 camera.position.copy(target).addScaledVector(offset,dist);camera.near=Math.max(.0001,dist/10000);camera.far=Math.max(30000,dist*4);camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
 last={s,dist,right,up};
}
function renderAt(s,ctx){
 setup();const w=ctx.canvas.width,h=ctx.canvas.height;
 if(renderer.domElement.width!==w||renderer.domElement.height!==h){renderer.setSize(w,h,false);camera.aspect=w/h;}
 sync(s);renderer.render(world,camera);ctx.drawImage(renderer.domElement,0,0,w,h);
}
function project(id){
 if(!last||!entries.has(id))return null;const e=entries.get(id);if(!e.g.visible)return null;
 const p=e.g.getWorldPosition(v()).project(camera);return p.z>=-1&&p.z<=1?{x:(p.x+1)/2,y:(1-p.y)/2,z:p.z}:null;
}
function pick(x,y,aspect=1){
 if(!last)return null;let best=null,score=Infinity;
 for(const o of last.s.free.objects){const p=project(o.id);if(!p)continue;const d=Math.hypot((p.x-x)*aspect,p.y-y);if(d<score&&d<.12){best=o.id;score=d;}}
 return best;
}
function dragDelta(dx,dy,axis){
 if(!last)return [0,0,0];const factor=2*last.dist*Math.tan(T.MathUtils.degToRad(camera.fov/2));
 if(axis==='free')return last.right.clone().multiplyScalar(dx*factor*camera.aspect).addScaledVector(last.up,-dy*factor).toArray();
 const direction=axis==='x'?v(1,0,0):axis==='y'?v(0,1,0):v(0,0,1);
 const right=last.right.dot(direction),up=last.up.dot(direction),den=right*right+up*up;
 return direction.multiplyScalar(den>.02?(dx*camera.aspect*right-dy*up)*factor/den:0).toArray();
}
function fit(f,time){
 let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const o of f.objects){const s=M.stateAt(o,time);if(!s.visible||s.opacity===0)continue;const r=M.extent(o,s);for(let i=0;i<3;i++){min[i]=Math.min(min[i],s.position[i]-r);max[i]=Math.max(max[i],s.position[i]+r);}}
 if(!Number.isFinite(min[0]))return {target:[0,0,0],distance:12};
 const target=min.map((x,i)=>T.MathUtils.clamp((x+max[i])/2,-2000,2000)),radius=Math.hypot(...max.map((x,i)=>(x-min[i])/2));
 return {target,distance:T.MathUtils.clamp(radius/Math.sin(Math.PI/10)*1.12,.05,5000)};
}
function release(){if(world)for(const e of entries.values()){world.remove(e.g);dispose(e.g);}entries.clear();last=null;}
root.StudioFreeRenderer={renderAt,project,pick,dragDelta,fit,release};
})(window);
