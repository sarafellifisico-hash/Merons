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
