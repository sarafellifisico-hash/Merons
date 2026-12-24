/* Regression tests against the formulas and reference values in the original
   Meronic Builder, RI, CI and Cyclic Current source. Run: node tests/geometry.test.cjs */
const assert=require('node:assert/strict');
require('../core/meronic-core.js');
const K=globalThis.MeronicCore;
const close=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<=eps, a+' != '+b);
assert.deepEqual(K.diameters,[.464,1,12,24,48,96]);
assert.deepEqual(K.distances,{md:1,mod:24,exd:96});
assert.deepEqual(K.families.map(x=>x.relation),['repulsion','attraction','repulsion','attraction','repulsion','attraction']);
assert.deepEqual(K.cuboctahedronVertices(),[[1,1,0],[1,-1,0],[-1,1,0],[-1,-1,0],[1,0,1],[1,0,-1],[-1,0,1],[-1,0,-1],[0,1,1],[0,1,-1],[0,-1,1],[0,-1,-1]]);
for(const order of ['builder','cyclic']){
 const v=K.cuboctahedronVertices(order);assert.equal(new Set(v.map(x=>x.join(','))).size,12);
 let edges=0;for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++)if(v[i].reduce((s,x,k)=>s+(x-v[j][k])**2,0)===2)edges++;
 assert.equal(edges,24);
}
const old=(r,u,v,up)=>{const rad=r+r*Math.cos(v),x=rad*Math.cos(u),y=rad*Math.sin(u),z=r*Math.sin(v);return up==='y'?[x,z,y]:[x,y,z]};
for(const up of ['y','z'])for(const r of [.232,.464,1,12,96,340])for(const n of [12,18,24,36]){
 const seg=44,actual=K.hornSegments(r,n,seg,up);
 assert.equal(actual.length,n*seg*6);
 let p=0;
 for(let m=0;m<n;m++)for(let k=0;k<seg;k++)for(let j of [k,k+1])for(const c of old(r,m/n*Math.PI*2,j/seg*Math.PI*2,up))close(actual[p++],Math.fround(c),0.00005);
 for(let u of [0,Math.PI/4,Math.PI])K.hornPoint(r,u,Math.PI,up).forEach(x=>close(x,0,1e-10));
}
const aligned=K.hornSegments(1,12,48,'z',K.faceAlignedAngles);assert.equal(aligned.length,12*48*6);
const indexed=K.hornIndexed(.65,24,48);assert.equal(indexed.positions.length,24*49*3);assert.equal(indexed.indices.length,24*48*2);
const nonIndexed=K.hornSegments(.65,24,48);
for(let i=0;i<indexed.indices.length;i++)for(let j=0;j<3;j++)close(indexed.positions[indexed.indices[i]*3+j],nonIndexed[i*3+j],0);
const layers=K.riLayerDefinitions(.07);assert.equal(layers.length,40);
assert.equal(layers[0].diameter,1);assert.equal(layers[7].diameter,24);assert.equal(layers[31].diameter,96);assert.equal(layers[39].diameter,680);
close(layers[0].alpha,.68);close(layers[31].alpha,.28);close(layers[39].alpha,.045);
const attr=K.hornShaderAttributes(layers,18,44);assert.equal(attr.length,40*18*44*8);
assert.deepEqual(K.riColor(1),[.24,.55,1]);K.riColor(24).forEach((v,i)=>close(v,[1,.82,.22][i]));close(K.riColor(96)[0],1);
assert.deepEqual(K.tangentCircleCenter(10,20,0,1,4,-1),[10,16]);
console.log('PASS: six CI families; distance scales; 12-vertex/24-edge Metalpha topology; general and face-aligned toroidal sampling; indexed/segment equivalence; all 40 RI layer diameters and shader attributes; palette and tangent-circle helpers.');
