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
assert.equal(new Set(T.catalogue.map(s=>s.scene)).size,7);
assert.equal(new Set(T.presetShots('mixed2d').map(s=>s.scene)).size,3);
console.log('PASS: 5:20 narrated documentary, 32 synchronized shots, six native scene sources and title cards.');
