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
assert.equal(doc.length,32);assert.equal(T.duration(doc),320);
for(let i=0;i<doc.length;i++){
 const s=doc[i];assert.ok(Object.hasOwn(T.sceneFiles,s.scene));
 assert.equal(s.audio.offset,(i%4)*10);assert.equal(s.audio.length,10);
 assert.equal(s.audio.src,'audio/pilot-'+String(Math.floor(i/4)).padStart(2,'0')+'.mp3');
 assert.ok(s.cue.start>=0&&s.cue.end<=10&&s.cue.end>s.cue.start);
 assert.equal(T.sample(doc,i*10+.1).index,i);
}
assert.equal(doc.at(-1).mass,303);
assert.equal(new Set(T.catalogue.map(s=>s.scene)).size,8);
assert.equal(new Set(T.presetShots('mixed2d').map(s=>s.scene)).size,3);
console.log('PASS: 5:20 narrated documentary, 32 synchronized shots, six native scene sources and title cards.');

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
