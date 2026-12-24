/* Minimal ISO BMFF and WebM multiplexers for deterministic WebCodecs output.
 * Encoded payloads remain separate Blob parts (no giant concatenation).
 * No captureStream, recorder, external service or media synthesis. */
(function(root){
'use strict';
const te=new TextEncoder();
const U8=(...x)=>Uint8Array.from(x);
const str=s=>te.encode(s);
function cat(...parts){const out=new Uint8Array(parts.reduce((n,p)=>n+p.byteLength,0));let i=0;for(const p of parts){out.set(p,i);i+=p.byteLength;}return out;}
const zeros=n=>new Uint8Array(n);
function n16(n){return U8(n>>>8,n);}
function n24(n){return U8(n>>>16,n>>>8,n);}
function n32(n){return U8(n>>>24,n>>>16,n>>>8,n);}
function f64(n){const b=new Uint8Array(8);new DataView(b.buffer).setFloat64(0,n);return b;}
const box=(type,...parts)=>cat(n32(8+parts.reduce((n,b)=>n+b.byteLength,0)),str(type),...parts);
const full=(type,version,flags,...parts)=>box(type,U8(version),n24(flags),...parts);
const matrix=()=>cat(n32(0x10000),n32(0),n32(0),n32(0),n32(0x10000),n32(0),n32(0),n32(0),n32(0x40000000));
const sum=a=>a.reduce((n,x)=>n+x,0);
function runs(values){const r=[];for(const v of values){if(r.length&&r.at(-1)[1]===v)r.at(-1)[0]++;else r.push([1,v]);}return r;}
function table(type,values,version=0){const rows=runs(values);return full(type,version,0,n32(rows.length),...rows.map(([n,v])=>cat(n32(n),n32(v))));}
function desc(tag,...parts){const size=sum(parts.map(x=>x.byteLength));let p=size&127,n=size>>>7,bytes=[p];while(n){bytes.unshift((n&127)|128);n>>>=7;}return cat(U8(tag,...bytes),...parts);}
function avcEntry(video){
 if(!video.description?.byteLength)throw Error('H.264 encoder did not supply AVC configuration.');
 return box('avc1',zeros(6),n16(1),zeros(16),n16(video.width),n16(video.height),n32(0x00480000),n32(0x00480000),zeros(4),n16(1),zeros(32),n16(24),n16(0xffff),box('avcC',video.description));
}
function aacEntry(audio){
 const asc=audio.description?.byteLength?audio.description:U8(0x11,0x90);
 const es=desc(3,n16(2),U8(0),desc(4,U8(0x40,0x15),zeros(3),n32(128000),n32(128000),desc(5,asc)),desc(6,U8(2)));
 return box('mp4a',zeros(6),n16(1),zeros(8),n16(audio.channels),n16(16),zeros(4),n32(audio.rate*65536),full('esds',0,0,es));
}
function mp4Track(track,id,offset,movieDuration){
 const video=id===1,samples=track.samples,timescale=track.timescale,mediaDuration=sum(track.durations),dts=[];let d=0;
 track.durations.forEach(x=>{dts.push(d);d+=x;});
 const comp=video?samples.map((s,i)=>Math.round(s.timestamp*timescale/1e6)-dts[i]):null;
 const width=video?track.width:0,height=video?track.height:0;
 const tkhd=full('tkhd',0,7,n32(0),n32(0),n32(id),n32(0),n32(movieDuration),zeros(8),n16(0),n16(0),n16(video?0:0x100),n16(0),matrix(),n32(width*65536),n32(height*65536));
 const mdhd=full('mdhd',0,0,n32(0),n32(0),n32(timescale),n32(mediaDuration),n16(0x55c4),n16(0));
 const handler=full('hdlr',0,0,n32(0),str(video?'vide':'soun'),zeros(12),str(video?'VideoHandler\0':'SoundHandler\0'));
 const stsd=full('stsd',0,0,n32(1),video?avcEntry(track):aacEntry(track));
 const stts=table('stts',track.durations);
 const ctts=comp&&comp.some(x=>x!==0)?table('ctts',comp,comp.some(x=>x<0)?1:0):zeros(0);
 const stsc=full('stsc',0,0,n32(1),n32(1),n32(samples.length),n32(1));
 const stsz=full('stsz',0,0,n32(0),n32(samples.length),...samples.map(s=>n32(s.data.byteLength)));
 const stco=full('stco',0,0,n32(1),n32(offset));
 const keys=video?samples.flatMap((s,i)=>s.key?[n32(i+1)]:[]):[];
 const stss=video?full('stss',0,0,n32(keys.length),...keys):zeros(0);
 const stbl=box('stbl',stsd,stts,ctts,stsc,stsz,stco,stss);
 const header=video?full('vmhd',0,1,n16(0),zeros(6)):full('smhd',0,0,zeros(4));
 const dinf=box('dinf',full('dref',0,0,n32(1),full('url ',0,1)));
 const mdia=box('mdia',mdhd,handler,box('minf',header,dinf,stbl));
 // AAC can include priming and trailing padding. Use an edit to place the
 // first audible sample at timeline zero and trim precisely to the film.
 let edts=zeros(0);
 if(!video){
  const first=Math.round(samples[0].timestamp*timescale/1e6);
  const trim=Math.max(0,-first),delay=Math.max(0,Math.round(first*90000/timescale));
  const rows=[];
  if(delay)rows.push(cat(n32(delay),n32(-1),n16(1),n16(0)));
  rows.push(cat(n32(Math.max(0,movieDuration-delay)),n32(trim),n16(1),n16(0)));
  edts=box('edts',full('elst',0,0,n32(rows.length),...rows));
 }
 return box('trak',tkhd,edts,mdia);
}
function muxMp4(video,audio,seconds){
 if(!video.samples.length||!video.samples[0].key)throw Error('No complete H.264 video.');
 const movDur=Math.round(seconds*90000),ftyp=box('ftyp',str('isom'),n32(512),str('isomiso2avc1mp41'));
 const mvhd=full('mvhd',0,0,n32(0),n32(0),n32(90000),n32(movDur),n32(0x10000),n16(0x100),zeros(10),matrix(),zeros(24),n32(audio?3:2));
 // The video clock is rational at 24/30 fps, including the last frame.
 const v={...video,timescale:90000,durations:video.samples.map((s,i)=>(i===video.samples.length-1?movDur:Math.round((i+1)*90000/video.fps))-Math.round(i*90000/video.fps))};
 // Fixed AAC-LC access units. Encoders report timestamps at 1024-sample intervals.
 const a=audio?{...audio,timescale:audio.rate,durations:audio.samples.map((s,i)=>{
   const next=audio.samples[i+1];return next?Math.max(1,Math.round((next.timestamp-s.timestamp)*audio.rate/1e6)):1024;
 })}:null;
 if(a&&!a.samples.length)throw Error('No AAC narration track was encoded.');
 const vBytes=sum(v.samples.map(x=>x.data.byteLength)),aBytes=a?sum(a.samples.map(x=>x.data.byteLength)):0;
 if(vBytes+aBytes>1500e6)throw Error('Encoded film exceeds the browser export limit. Choose a lower resolution or export shorter ranges.');
 const makeMoov=(vOffset,aOffset)=>box('moov',mvhd,mp4Track(v,1,vOffset,movDur),...(a?[mp4Track(a,2,aOffset,movDur)]:[]));
 let moov=makeMoov(0,0);const start=ftyp.byteLength+moov.byteLength+8;
 moov=makeMoov(start,start+vBytes);
 return new Blob([ftyp,moov,n32(8+vBytes+aBytes),str('mdat'),...v.samples.map(s=>s.data),...(a?a.samples.map(s=>s.data):[])],{type:'video/mp4'});
}
// EBML / WebM fallback for browsers without MP4 encoders.
function id(hex){return Uint8Array.from(hex.match(/../g).map(x=>parseInt(x,16)));}
function uint(v){if(!Number.isSafeInteger(v)||v<0)throw Error('Invalid EBML integer.');const out=[];do{out.unshift(v%256);v=Math.floor(v/256);}while(v);return U8(...out);}
function vint(n){for(let len=1;len<=8;len++){if(n<2**(7*len)-1){const out=new Uint8Array(len);for(let i=len-1;i>=0;i--){out[i]=n%256;n=Math.floor(n/256);}out[0]|=1<<(8-len);return out;}}throw Error('WebM exceeds container limit.');}
const el=(tag,...p)=>cat(id(tag),vint(sum(p.map(x=>x.byteLength))),...p);
const eInt=(tag,n)=>el(tag,uint(n)),eStr=(tag,s)=>el(tag,str(s));
function opusHead(audio){
 if(audio.description?.byteLength>=19&&new TextDecoder().decode(audio.description.subarray(0,8))==='OpusHead')return audio.description;
 // Opus mapping family 0 (mono/stereo), standard 312-sample encoder lookahead.
 const h=new Uint8Array(19);h.set(str('OpusHead'));h[8]=1;h[9]=audio.channels;const dv=new DataView(h.buffer);dv.setUint16(10,312,true);dv.setUint32(12,audio.rate,true);return h;
}
function block(track,rel,key,data,discardNs=0){
 const h=cat(U8(track===1?0x81:0x82),n16(rel),U8(discardNs>0?0:key?128:0));
 if(discardNs>0){
  // Positive signed EBML integer: append a leading zero when the sign bit is set.
  let padding=uint(discardNs);if(padding[0]&128)padding=cat(U8(0),padding);
  const blockHeader=cat(id('a1'),vint(h.byteLength+data.byteLength)),discard=el('75a2',padding);
  return [id('a0'),vint(blockHeader.byteLength+h.byteLength+data.byteLength+discard.byteLength),blockHeader,h,data,discard];
 }
 return [id('a3'),vint(h.byteLength+data.byteLength),h,data];
}
function opusPacketUs(packet){
 const toc=packet[0],cfg=toc>>>3,code=toc&3;
 const perFrame=cfg>=16?2500*(2**(cfg&3)):cfg>=12?10000*(2**(cfg&1)):[10000,20000,40000,60000][cfg&3];
 const frames=code===0?1:code===3?(packet[1]&63):2;
 return frames*perFrame;
}
function muxWebM(video,audio,seconds){
 if(!video.samples.length||!video.samples[0].key)throw Error('No complete WebM video.');
 const ebml=el('1a45dfa3',eInt('4286',1),eInt('42f7',1),eInt('42f2',4),eInt('42f3',8),eStr('4282','webm'),eInt('4287',4),eInt('4285',2));
 const info=el('1549a966',eInt('2ad7b1',1000000),el('4489',f64(seconds*1000)),eStr('4d80','TUIDG Studio'),eStr('5741','TUIDG Studio'));
 const v=el('ae',eInt('d7',1),eInt('73c5',1),eInt('83',1),eInt('9c',0),eStr('86',video.codec.startsWith('vp09')?'V_VP9':'V_VP8'),eInt('23e383',Math.round(1e9/video.fps)),el('e0',eInt('b0',video.width),eInt('ba',video.height)));
 let a=zeros(0),delay=0,shift=0;
 if(audio){
  if(!audio.samples.length)throw Error('No Opus narration track was encoded.');
  const head=opusHead(audio);delay=Math.round(new DataView(head.buffer,head.byteOffset,head.byteLength).getUint16(10,true)*1e9/48000);
  // Store the first Opus packet at time zero; CodecDelay describes the pre-skip.
  shift=-audio.samples[0].timestamp;
  a=el('ae',eInt('d7',2),eInt('73c5',2),eInt('83',2),eInt('9c',0),eStr('86','A_OPUS'),el('63a2',head),eInt('56aa',delay),eInt('56bb',80000000),el('e1',el('b5',f64(audio.rate)),eInt('9f',audio.channels)));
 }
 const tracks=el('1654ae6b',v,a),packets=video.samples.map(s=>({s,track:1,ms:Math.round(s.timestamp/1000)}));
 if(audio){
  const audioSamples=audio.samples;
  // Opus packets are 20 ms in this exporter (including the padded final
  // packet). The final BlockGroup trims padding after the exact film duration.
  const packetDuration=audioSamples.reduce((n,s)=>n+(opusPacketUs(s.data)||s.duration||20000),0);
  const discardNs=Math.max(0,Math.round(packetDuration*1000-delay-seconds*1e9));
  audioSamples.forEach((s,i)=>packets.push({s,track:2,ms:Math.round((s.timestamp+shift)/1000),discardNs:i===audioSamples.length-1?discardNs:0}));
 }
 // WebM SimpleBlocks require presentation order; no B frames are requested.
 packets.sort((x,y)=>x.ms-y.ms||x.track-y.track);
 let base=null,parts=[],clusters=[],cue=[],offset=info.byteLength+tracks.byteLength,hasKey=false;
 function close(){
  if(base===null)return;
  const t=eInt('e7',base),size=t.byteLength+sum(parts.map(x=>x.byteLength)),header=cat(id('1f43b675'),vint(size));
  if(hasKey)cue.push(el('bb',eInt('b3',base),el('b7',eInt('f7',1),eInt('f1',offset))));
  clusters.push(header,t,...parts);offset+=header.byteLength+size;parts=[];hasKey=false;base=null;
 }
 for(const p of packets){
  if(base===null||p.ms-base>15000||(p.track===1&&p.s.key&&p.ms>base)) {close();base=Math.max(0,p.ms);}
  if(p.track===1&&p.s.key&&p.ms===base)hasKey=true;
  parts.push(...block(p.track,p.ms-base,p.track===2||p.s.key,p.s.data,p.discardNs||0));
 }
 close();
 const cues=el('1c53bb6b',...cue),size=offset+cues.byteLength;
 if(size>1500e6)throw Error('Encoded film exceeds the browser export limit.');
 return new Blob([ebml,id('18538067'),vint(size),info,tracks,...clusters,cues],{type:'video/webm'});
}
const api={muxMp4,muxWebM};
if(typeof module!=='undefined')module.exports=api;else root.StudioMux=api;
})(typeof window!=='undefined'?window:globalThis);
