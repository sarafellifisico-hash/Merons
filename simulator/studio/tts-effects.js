/* TUIDG alien voice coloration. Original local DSP, no cloning or external audio.
   Adapt the pitch to the approved narration's low register; use modest short
   comb reflections and modulation for a metallic, not unintelligible, voice. */
(function(root){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function estimatePitch(segments,rate){
 // Band-reduced normalized autocorrelation over voiced windows.
 const stride=Math.max(1,Math.round(rate/4000)),fs=rate/stride;
 const window=Math.round(fs*.055),hop=Math.round(fs*.045),lo=Math.round(fs/280),hi=Math.round(fs/55);
 const pitches=[];
 for(const segment of segments){
  const d=new Float32Array(Math.floor(segment.length/stride));let lp=0;
  for(let i=0;i<d.length;i++){
   let v=0;for(let j=0;j<stride;j++)v+=segment[i*stride+j]||0;
   v/=stride;lp+=.32*(v-lp);d[i]=lp;
  }
  for(let start=0;start+window+hi<d.length;start+=hop){
   let ms=0,mean=0;for(let j=0;j<window;j++){const v=d[start+j];mean+=v;ms+=v*v;}
   mean/=window;if(ms/window-mean*mean<.000075)continue;
   const ac=new Float32Array(hi+1);let best=0;
   for(let lag=lo;lag<=hi;lag++){
    let xx=0,yy=0,xy=0;
    for(let j=0;j<window;j++){const a=d[start+j]-mean,b=d[start+j+lag]-mean;xx+=a*a;yy+=b*b;xy+=a*b;}
    const k=xy/Math.sqrt(xx*yy+1e-15);ac[lag]=k;best=Math.max(best,k);
   }
   if(best<.64)continue;
   for(let lag=lo+1;lag<hi;lag++)if(ac[lag]>=ac[lag-1]&&ac[lag]>ac[lag+1]&&ac[lag]>=Math.max(.64,best*.86)){
    const delta=.5*(ac[lag-1]-ac[lag+1])/(ac[lag-1]-2*ac[lag]+ac[lag+1]||1);
    pitches.push(fs/(lag+clamp(delta,-.5,.5)));break;
   }
  }
 }
 if(!pitches.length)return null;pitches.sort((a,b)=>a-b);
 return pitches[Math.floor(pitches.length/2)];
}
function process(segments,rate,style='alien',intensity=100){
 if(style!=='alien'||intensity<=0)return segments;
 const amount=clamp(intensity/100,0,1.5),pitch=estimatePitch(segments,rate);
 const base= pitch ? clamp(113/pitch,.76,.92) : .86;
 // Resampling lowers pitch and formants together. The actual WAV duration is
 // recalculated so subtitles automatically remain aligned with the slower delivery.
 const speed=Math.pow(base,amount),depth=Math.min(amount,1.25);
 const tau1=1-Math.exp(-2*Math.PI*260/rate),tau2=1-Math.exp(-2*Math.PI*3300/rate),tau3=1-Math.exp(-2*Math.PI*55/rate);
 const del1=Math.max(1,Math.round(rate*.0037)),del2=Math.max(1,Math.round(rate*.0083)),del3=Math.max(1,Math.round(rate*.0167));
 let peak=0,sum=0,count=0;
 const out=segments.map(segment=>{
  const n=Math.max(1,Math.round(segment.length/speed)),y=new Float32Array(n),history=new Float32Array(del3+1);
  let low=0,mid=0,dc=0;
  const fade=Math.max(1,Math.round(rate*.004));
  for(let i=0;i<n;i++){
   let j=i*speed,k=Math.min(segment.length-1,Math.floor(j)),t=j-Math.floor(j);
   const x=(segment[k]||0)*(1-t)+(segment[Math.min(k+1,segment.length-1)]||0)*t;
   low+=tau1*(x-low);mid+=tau2*(x-mid);dc+=tau3*(x-dc);
   const body=x-dc+depth*(.28*(low-dc)-.21*(x-mid));
   const read=d=>i>=d?history[(i-d)%history.length]:0;
   const metallic=depth*(-.13*read(del1)+.19*read(del2)+.10*read(del3));
   history[i%history.length]=body;
   // A restrained amplitude modulation supplies a robotic edge while the dry
   // consonants remain intelligible. The three reflections end within 17 ms.
   const mod=1+depth*(.11*Math.sin(2*Math.PI*52*i/rate)+.045*Math.sin(2*Math.PI*104*i/rate));
   const raw=(body+metallic)*mod;
   const soft=raw/(1+.19*depth*Math.abs(raw));
   const ramp=Math.min(1,i/fade,(n-1-i)/fade);
   const v=soft*Math.max(0,ramp);
   y[i]=v;peak=Math.max(peak,Math.abs(v));sum+=v*v;count++;
  }
  return y;
 });
 // Match the modest narration loudness; normalize all clips together and avoid clipping.
 const gain=Math.min(2,.89/Math.max(.00001,peak),.115/Math.max(.00001,Math.sqrt(sum/Math.max(1,count))));
 for(const y of out)for(let i=0;i<y.length;i++)y[i]*=gain;
 return out;
}
const api={process,estimatePitch};
if(typeof module!=='undefined')module.exports=api;else root.CSAlienVoice=api;
})(typeof self!=='undefined'?self:globalThis);
