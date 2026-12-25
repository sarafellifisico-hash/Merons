const assert=require('node:assert/strict');
const {presets,duration,sample}=require('../studio/timeline.js');
for(const preset of Object.values(presets)){
 const shots=preset.shots,total=duration(shots);
 assert.ok(total>0);assert.equal(sample(shots,0).index,0);
 assert.equal(sample(shots,total).index,shots.length-1);
 assert.equal(sample(shots,total+10).phase,1);
 let offset=0;
 for(let i=0;i<shots.length;i++){assert.equal(sample(shots,offset).index,i);assert.equal(sample(shots,offset).phase,0);offset+=shots[i].seconds;}
}
assert.equal(sample(presets.rotating.shots,0).distance,1);
assert.equal(sample(presets.rotating.shots,40).distance,96);
assert.equal(sample(presets.builder.shots,38).count,12);
assert.equal(sample(presets.builder.shots,5).from,1);
assert.equal(sample(presets.rotating.shots,0,{zoom:2,angle:1}).zoom,2.3);
console.log('PASS: native studio shot durations, boundary sampling, camera and assembly endpoints.');
const T=require('../studio/timeline.js');
const doc=T.presetShots('documentary');
assert.equal(doc.length,33);assert.equal(T.duration(doc),340);
const original=T.presetShots('original');assert.equal(original.length,32);assert.equal(T.duration(original),320);
const narrated=doc.filter(s=>s.audio);assert.equal(narrated.length,32);
for(let i=0;i<narrated.length;i++){
 const s=narrated[i];assert.ok(Object.hasOwn(T.sceneFiles,s.scene));
 assert.equal(s.audio.offset,(i%4)*10);assert.equal(s.audio.length,10);
 assert.equal(s.audio.src,'audio/pilot-'+String(Math.floor(i/4)).padStart(2,'0')+'.mp3');
 assert.ok(s.cue.start>=0&&s.cue.end<=10&&s.cue.end>s.cue.start);
 assert.deepEqual(s.audio,original[i].audio);assert.deepEqual(s.cue,original[i].cue);
 assert.equal(T.sample(doc,i*10+.1+(i>=30?20:0)).index,i+(i>=30?1:0));
}
assert.equal(doc.at(-1).mass,303);
assert.equal(new Set(T.catalogue.map(s=>s.scene)).size,8);
assert.equal(new Set(T.presetShots('mixed2d').map(s=>s.scene)).size,3);
console.log('PASS: 5:40 documentary with 32 unchanged narration clips and one added native CI expansion shot.');

const G=require('../studio/foundations.js');
assert.equal(T.presetShots('foundations').length,Object.keys(G.modes).length);
assert.deepEqual(T.presetShots('hornCompalpha').map(s=>s.scene),['foundations','builder']);
assert.equal(doc.filter(s=>s.scene==='foundations').length,7);
for(const s of T.presetShots('foundations'))assert.ok(Object.hasOwn(G.modes,s.mode));
for(const angle of [0,.51,2.6,Math.PI,5.4]){
 const q=G.torusPoint(1,angle,Math.PI);assert.ok(Math.hypot(...q)<1e-10);
 const outer=G.torusPoint(1,angle,0);assert.ok(Math.abs(Math.hypot(...outer)-2)<1e-10);
}
for(const v of G.directions(128))assert.ok(Math.abs(Math.hypot(...v)-1)<1e-10);
for(let i=0;i<3;i++)for(let j=0;j<3;j++)assert.equal(G.AXES[i].reduce((n,x,k)=>n+x*G.AXES[j][k],0),i===j?1:0);
// Canvas interface smoke test: no WebGL, deterministic finite projected geometry.
const noop=()=>{};let calls=0;
const finite=(...args)=>{calls++;assert.ok(args.every(x=>typeof x!=='number'||Number.isFinite(x)));};
const mock={canvas:{width:1920,height:1080},save:noop,restore:noop,beginPath:noop,closePath:noop,clip:noop,stroke:noop,fill:noop,rect:finite,moveTo:finite,lineTo:finite,arc:finite,fillRect:finite,strokeText:finite,fillText:finite,createRadialGradient:()=>({addColorStop:noop}),measureText:t=>({width:t.length*14})};
for(const shot of T.presetShots('foundations'))for(const pos of [0,.25,.5,.9,.999]){
 const s=T.sample([shot],shot.seconds*pos);G.renderAt(s,mock);G.renderAt({...s,showTitles:false},mock);
}
assert.ok(calls>10000);
console.log('PASS: 8 standalone conceptual modes, unchanged pilot audio references, orthogonal axes, projected horn torus, Canvas render smoke tests.');

// Reveal starts on the last frame of the completed Metalpha without a camera
// discontinuity or geometry scaling. Each larger layer stays visible.
const prev=doc[29],exp=doc[30];
assert.equal(exp.ciExpansion,true);assert.equal(exp.transition,'cut');
assert.equal(prev.count,12);assert.equal(exp.from,12);assert.equal(exp.count,12);
for(const key of ['yaw','pitch','zoom'])assert.equal(prev[key][1],exp[key][0]);
assert.deepEqual(T.ciExpansionSample(0).opacity,[1,1,0,0,0,0]);
assert.deepEqual(T.ciExpansionSample(1).opacity,[1,1,1,1,1,1]);
let priorRadius=0,oldOpacity=[0,0,0,0,0,0];
const extent=[.464,1,12,24,48,96].map(d=>Math.sqrt(3)+2*d);
for(let i=0;i<=1000;i++){
 const r=T.ciExpansionSample(i/1000);
 const rad=extent[r.fromLayer]*(extent[r.toLayer]/extent[r.fromLayer])**r.cameraT;
 assert.ok(rad>=priorRadius-1e-8);priorRadius=rad;
 r.opacity.forEach((a,j)=>{assert.ok(a>=oldOpacity[j]-1e-9&&a>=0&&a<=1);if(j>1&&a>0)assert.equal(r.opacity[j-1],1);});oldOpacity=r.opacity;
}
assert.equal(T.sample(doc,300).surfaceOpacity,1);
assert.equal(T.sample(doc,299.99).surfaceOpacity,1);
assert.equal(T.presetShots('metalphaCI').at(-1).ciExpansion,true);
console.log('PASS: native CI expansion, continuous matched camera at assembly endpoint, monotonic zoom and visibility of all six layers, original audio preserved.');

// Meronic architecture flight — independent seek, continuous camera, canonical
// growth from one to 21 and cumulative native CI families.
const growth=T.presetShots('meronicGrowth');
assert.equal(growth.length,108);assert.equal(T.duration(growth),476);
assert.equal(growth[0].flightKind,'opening');assert.equal(growth[0].outerLayer,5);
assert.equal(growth.at(-1).mass,21);assert.equal(growth.at(-1).flightKind,'final');
for(let i=0;i<5;i++){
 const pass=growth.slice(2+i*21,2+(i+1)*21);
 assert.deepEqual(pass.map(s=>s.mass),Array.from({length:21},(_,j)=>j+1));
 assert.ok(pass.every(s=>s.growthFlight&&s.outerLayer===i+1));
 assert.equal(pass[0].flightKind,i===0?'hold':'reset');
 for(const sh of pass.slice(1)){
  assert.equal(sh.flightKind,'add');
  assert.equal(sh.transition,'cut');
  assert.equal(T.sample([sh],0).flight.dock,0);
  assert.equal(T.sample([sh],sh.seconds*.5).flight.pull,1);
  assert.deepEqual(T.sample([sh],sh.seconds).flight,{pull:0,dock:1,pan:1});
 }
}
assert.equal(growth.filter(s=>s.audio).length,28);
const fileDurations=[34.6,40,36,37.5];
growth.forEach((s,i)=>{
 if(i){const prev=growth[i-1];assert.ok(Math.abs(Math.sin(prev.yaw[1])-Math.sin(s.yaw[0]))<1e-9);assert.ok(Math.abs(Math.cos(prev.yaw[1])-Math.cos(s.yaw[0]))<1e-9);}
 if(s.audio){const n=Number(s.audio.src.at(-5));assert.ok(s.audio.offset>=0&&s.audio.offset+s.audio.length<=fileDurations[n]+1e-6);assert.ok(s.audio.length<=s.seconds&&s.cue.end<=s.seconds);}
 for(let j=0;j<=100;j++){const {pull,dock,pan}=T.growthFlightSample(j/100,s.flightKind);assert.ok([pull,dock,pan].every(x=>Number.isFinite(x)&&x>=0&&x<=1));}
});
console.log('PASS: 7:56 growth flight, 5 cumulative passes of 21 native Merons, 28 timed speech cues, continuous orbit and deterministic motion.');

// Evaluate the actual Builder's balanced growth plan, not a duplicate plan,
// using its bundled Three.js math without requiring a GPU.
const fs=require('node:fs'),THREE=require('../vendor/three-r128.js');
require('../core/meronic-core.js');
const src=fs.readFileSync(require('node:path').join(__dirname,'../scenes/builder-04.js'),'utf8');
const base=src.slice(src.indexOf('const rawVertices ='),src.indexOf('// New cuboctahedron faces'));
const nativePlan=src.slice(src.indexOf('function growthPositionKey('),src.indexOf('// === STABLE MERONIC ISOMERS'));
const native=new Function('THREE','MeronicCore',base+'\nconst MAX_MERON_COUNT=303;\n'+nativePlan+'\nreturn {basePositions,MERON_GROWTH,simulateGrowthPlan};')(THREE,globalThis.MeronicCore);
const states=native.simulateGrowthPlan(native.MERON_GROWTH.slice(0,21)),seen=new Set();
states.forEach((state,i)=>{
 if(i)assert.ok(native.MERON_GROWTH[i].p<i);
 for(const vertex of native.basePositions){const point=vertex.clone().divideScalar(110).applyQuaternion(state.quaternion).add(state.position);seen.add(point.toArray().map(x=>Math.round(x*1e5)).join(':'));}
 assert.equal(seen.size,9*(i+1)+3);
});
console.log('PASS: actual native balanced plan, docking prefixes 1–21, 192 distinct Alpha Points at Meron 21.');

// Exercise the actual film-only visibility/camera adapter with a Three.js
// scene graph while substituting only the GPU/native mesh allocation.
const prepared=src.slice(src.indexOf('  let flightCache=null;'),src.indexOf('  window.MeronicCinema = {'));
const getFlight=new Function('THREE','native','states',`
 let cinemaGrowthMode=false,cinemaFlightMode=false,currentMeronCount=1,currentInterMeronDist=0,currentMeridians=36,riRunning=false,triadSeparationAmount=0,metalphaTriadVisible=[],atStructuresVisible=true,currentDistance=Math.sqrt(3),meronGroups=[],meronParent=[];
 const LAYER_DEFS=[.464,1,12,24,48,96].map(r=>({r}));
 const universeGroup=new THREE.Group(),camera=new THREE.PerspectiveCamera(52,16/9,.1,10000);
 const controls=Array.from({length:6},(_,i)=>({dataset:{layer:String(i)},checked:true}));
 const document={querySelectorAll:()=>controls,getElementById:()=>({checked:false})};
 let builds=0;
 function buildUniverse(){
  builds++;universeGroup.clear();meronParent=native.MERON_GROWTH.slice(0,21).map(s=>s?.p??-1);
  meronGroups=states.map((state,i)=>{
   let g=new THREE.Group();g.position.copy(state.position).multiplyScalar(currentDistance);g.quaternion.copy(state.quaternion);
   g.userData.localComps=native.basePositions.map(v=>{const c=new THREE.Group();c.position.copy(v).multiplyScalar(currentDistance/110);g.add(c);return c;});
   universeGroup.add(g);return g;
  });
 }
 function updateLayerVisibility(){}
 ${prepared}
 return {sampleFlight,get groups(){return meronGroups},get builds(){return builds},controls};
`)(THREE,native,states);
const growth1=growth[2],growth2=growth[3],end1=getFlight.sampleFlight(T.sample([growth1],growth1.seconds));
const start2=getFlight.sampleFlight(T.sample([growth2],0));
assert.ok(start2.target.distanceTo(end1.target)<1e-9);
assert.ok(Math.abs(start2.radius-end1.radius)<1e-9);
assert.equal(getFlight.groups.filter(g=>g.visible).length,1);
const end2=getFlight.sampleFlight(T.sample([growth2],growth2.seconds));
assert.equal(getFlight.groups.filter(g=>g.visible).length,2);
assert.equal(getFlight.groups.filter(g=>g.visible).flatMap(g=>g.userData.localComps.filter(c=>c.visible)).length,21);
const finalPass=growth.slice(-22,-1);
const end21=getFlight.sampleFlight(T.sample([finalPass.at(-1)],finalPass.at(-1).seconds));
assert.equal(getFlight.groups.filter(g=>g.visible).length,21);
assert.equal(getFlight.groups.flatMap(g=>g.userData.localComps.filter(c=>c.visible)).length,192);
assert.ok(end21.radius>end2.radius);
assert.equal(getFlight.controls.filter(c=>c.checked).length,6);
getFlight.sampleFlight(T.sample([growth1],0));
assert.equal(getFlight.groups.filter(g=>g.visible).length,1);
assert.equal(getFlight.controls.filter(c=>c.checked).length,2);
assert.equal(getFlight.builds,1);
console.log('PASS: actual adapter with native Three.js transforms, match-cut camera continuity, deduplication, backward seek and one cached build.');
