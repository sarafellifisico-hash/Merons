const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../studio/editor-model.js'),T=require('../studio/timeline.js'),O=require('../studio/offline-export.js');
test('editable native camera and geometry events sample independent of rendering order',()=>{
 const s=E.sceneTemplate('builder','growth');s.seconds=12;
 s.cameraKeys=[{at:0,yaw:0,pitch:0,zoom:2,panX:0,panY:0,ease:'linear'},{at:4,yaw:1,pitch:.2,zoom:.6,panX:.1,panY:.2,ease:'linear'}];
 s.events=[{kind:'mass',at:4,value:3,duration:4},{kind:'layers',at:9,value:15,duration:0},{kind:'axes',at:10,value:false,duration:0}];
 assert.equal(T.sample([s],2).zoom,1.3);
 const join=T.sample([s],5);assert.equal(join.mass,2);assert.equal(join.arrival.progress,.5);assert.equal(join.capacity,3);assert.deepEqual(join.layers,[0,1]);
 assert.equal(T.sample([s],11).mass,3);assert.deepEqual(T.sample([s],11).layers,[0,1,2,3]);assert.equal(T.sample([s],11).axes,false);
 assert.deepEqual(T.sample([s],5),join);assert.doesNotThrow(()=>E.validate(s,()=>true));
});
test('timed narration, title and subtitle tracks are independent and clipped to export range',()=>{
 const s=E.sceneTemplate('card');s.seconds=12;s.audioClips=[{src:'audio/pilot-00.mp3',at:3,offset:2,length:4,gain:.5},{src:'audio/pilot-01.mp3',at:6,offset:0,length:4,gain:1}];s.textClips=[{kind:'title',at:1,length:2,text:'Title'},{kind:'subtitle',at:4,length:3,text:'Voice'}];
 assert.deepEqual(E.activeText(s,2),{subtitle:'',title:'Title'});assert.deepEqual(E.activeText(s,5),{subtitle:'Voice',title:undefined});
 assert.deepEqual(O.narrationPlan([{s,start:0,end:12}],{start:5,end:8}),[{src:'audio/pilot-00.mp3',offset:4,when:0,duration:2,gain:.5},{src:'audio/pilot-01.mp3',offset:0,when:1,duration:2,gain:1}]);
 assert.equal(E.shotMin(s),10);assert.doesNotThrow(()=>E.validate(s,()=>true));
});
test('pause and frequency edits integrate the same phase on forward/backward seeks',()=>{
 const s=E.sceneTemplate('cyclical');s.initial.frequency=2;s.seconds=10;s.events=[{kind:'frequency',at:2,value:4,duration:2},{kind:'motion',at:4,value:false,duration:0},{kind:'motion',at:6,value:true,duration:0}];
 assert.equal(T.sample([s],4).motionCycles,10);assert.equal(T.sample([s],5).motionCycles,10);assert.equal(T.sample([s],8).motionCycles,18);
 assert.equal(T.sample([s],3).motionCycles,6.375);
});
test('all supported editable scene templates validate and existing narration references remain reusable',()=>{
 for(const mode of ['growth','assembly','structure','compare','magnet','bodies'])assert.doesNotThrow(()=>E.validate(E.sceneTemplate('builder',mode),()=>true));
 for(const scene of ['rotating','diagrams','cyclical','current','slit','card'])assert.doesNotThrow(()=>E.validate(E.sceneTemplate(scene),()=>true));
 assert.ok(E.voiceLibrary(T.presets).length>=70);
 const s=E.sceneTemplate('builder','growth');s.events=[{kind:'mass',at:0,value:303,duration:1}];assert.throws(()=>E.validate(s,()=>true));
 s.events=[{kind:'axes',at:1,value:false,duration:2}];assert.throws(()=>E.validate(s,()=>true));
});
