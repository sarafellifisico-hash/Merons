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
