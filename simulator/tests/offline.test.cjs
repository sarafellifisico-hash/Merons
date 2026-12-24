const test=require('node:test'),assert=require('node:assert/strict');
const O=require('../studio/offline-export.js'),T=require('../studio/timeline.js'),M=require('../studio/offline-mux.js');
test('frame timing covers every frame of the 5:40 documentary at either FPS',()=>{
 const seconds=T.duration(T.presetShots('documentary'));
 for(const fps of [24,30]){
  const p=O.framePlan(seconds,fps);assert.equal(p.total,340*fps);
  let end=0;
  for(let i=0;i<p.total;i++){const f=p.at(i);assert.equal(f.timestamp,end);assert.ok(f.duration>0);end=f.timestamp+f.duration;}
  assert.equal(end,340000000);
 }
 const p=O.framePlan(2.01,30);assert.equal(p.total,61);assert.equal(p.at(60).duration,10000);
});
test('approved narration and the 20 second silent gap are preserved, including selected shot clipping',()=>{
 const shots=T.presetShots('documentary');let seconds=0;
 const rows=shots.map(s=>{const start=seconds;seconds+=s.seconds;return {s,start,end:seconds};});
 const plan=O.narrationPlan(rows,{start:0,end:340});
 assert.equal(plan.length,32);assert.equal(plan[29].when,290);assert.equal(plan[30].when,320);assert.equal(plan[31].when,330);
 assert.deepEqual(O.narrationPlan(rows,{start:300,end:320}),[]);
 const partial=O.narrationPlan(rows,{start:295,end:305});
 assert.equal(partial.length,1);assert.equal(partial[0].offset,15);assert.equal(partial[0].duration,5);assert.equal(partial[0].when,0);
});
test('successful offline render does not depend on a media clock or requestAnimationFrame',async()=>{
 class Frame{constructor(canvas,{timestamp,duration}){this.timestamp=timestamp;this.duration=duration;}close(){}}
 class Encoder{
  constructor({output}){this.output=output;this.state='unconfigured';this.encodeQueueSize=0;}
  configure(){this.state='configured';}
  encode(frame,{keyFrame}){this.output({byteLength:4,timestamp:frame.timestamp,duration:frame.duration,type:keyFrame?'key':'delta',copyTo(b){b.set([1,2,3,4]);}},{});}
  async flush(){}close(){this.state='closed';}
 }
 global.VideoFrame=Frame;global.VideoEncoder=Encoder;
 const times=[],progress=[];
 const r=await O.render({canvas:{width:320,height:180},seconds:2,fps:24,codecs:{type:'webm',video:{codec:'vp8'},audio:null},drawFrame(t){times.push(t);},onProgress(p){progress.push(p);}});
 assert.equal(r.frames,48);assert.equal(r.blob.type,'video/webm');assert.equal(times[0],0);assert.equal(times.at(-1),47/24);assert.equal(progress.at(-1).stage,'mux');
 const signal=new AbortController();await assert.rejects(O.render({canvas:{width:320,height:180},seconds:2,fps:24,codecs:{type:'webm',video:{codec:'vp8'},audio:null},signal:signal.signal,drawFrame(t){if(t>0.1)signal.abort();}}),{name:'AbortError'});
 delete global.VideoFrame;delete global.VideoEncoder;
});
test('MP4 and WebM output headers and track structure',async()=>{
 const samples=Array.from({length:48},(_,i)=>({data:Uint8Array.from([1,2,3,4]),timestamp:Math.round(i*1e6/24),duration:Math.round((i+1)*1e6/24)-Math.round(i*1e6/24),key:i===0}));
 const video={samples,width:320,height:180,fps:24,codec:'vp8',description:Uint8Array.from([1,66,0,31,255,225,0,0,1,0,0])};
 const audio={samples:Array.from({length:100},(_,i)=>({data:Uint8Array.from([1,2]),timestamp:i*20000,duration:20000,key:true})),rate:48000,channels:2};
 const mp4=M.muxMp4(video,audio,2);assert.equal(mp4.type,'video/mp4');
 const b=Buffer.from(await mp4.arrayBuffer());for(const type of ['ftyp','moov','avcC','esds','mdat','elst','stss','stco'])assert.ok(b.includes(type));
 const webm=M.muxWebM(video,audio,2);assert.equal(webm.type,'video/webm');const w=Buffer.from(await webm.arrayBuffer());assert.equal(w.subarray(0,4).toString('hex'),'1a45dfa3');assert.ok(w.includes('A_OPUS'));assert.ok(w.includes('V_VP8'));
});
