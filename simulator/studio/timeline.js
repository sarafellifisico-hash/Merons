// Camera directions only. All Compalpha geometry is rendered by the original scene.
(function(root){
const presets={
 rotating:{name:'Rotating Interaction',file:'rotating.html',opening:'The Compalpha — Rotating Interaction',shots:[
  {name:'Meronic interaction · CM',seconds:7,mode:'attraction',distance:[1,1],yaw:[-.48,.32],pitch:[.25,.42],zoom:[1.15,.86],caption:'Concordant apparent rotation — attraction'},
  {name:'Discordant rotation · repulsion',seconds:7,mode:'repulsion',distance:[1,1],yaw:[.32,-.45],pitch:[.42,.28],zoom:[.86,.89],caption:'Discordant apparent rotation — repulsion'},
  {name:'From meronic to molecular distance',seconds:9,mode:'attraction',distance:[1,24],yaw:[-.45,.38],pitch:[.28,.35],zoom:[1.15,1.22],caption:'Molecular interaction · CMo'},
  {name:'From molecular to exomolecular distance',seconds:10,mode:'attraction',distance:[24,96],yaw:[.38,-.60],pitch:[.35,.30],zoom:[1.22,1.22],caption:'Exomolecular interaction · CEx'},
  {name:'Exomolecular geometry',seconds:7,mode:'attraction',distance:[96,96],yaw:[-.60,.45],pitch:[.30,.5],zoom:[1.22,1.12],caption:'Common Interaction Circle — geometric relationship'}
 ]},
 builder:{name:'Build a Metalpha',file:'builder.html',opening:'From Compalpha to Metalpha',shots:[
  {name:'One Compalpha',seconds:5,from:1,count:1,caption:'The Alpha component'},
  {name:'Two Compalphas',seconds:6,from:1,count:2,caption:'Two Alpha axes · 90°'},
  {name:'First Alpha Triad',seconds:6,from:2,count:3,caption:'Three Compalphas · one Alpha Triad'},
  {name:'Two Alpha Triads',seconds:6,from:3,count:6,caption:'Six Compalphas'},
  {name:'Three Alpha Triads',seconds:6,from:6,count:9,caption:'Nine Compalphas'},
  {name:'Meron Metalpha',seconds:9,from:9,count:12,caption:'Four Alpha Triads · twelve Compalphas'}
 ].map((s,i)=>({...s,yaw:[-.75+i*.34,-.41+i*.34],pitch:[.26,.26],zoom:[1.16,1.16]}))},
 diagrams:{name:'Cyclical Interaction',file:'diagrams.html',opening:'Cyclical Interaction',shots:[
  {name:'Alpha axes in oscillation',seconds:8,mode:'compalphas',amplitude:20,frequency:.6,caption:'Equal angular displacement · opposite directions'},
  {name:'Magnetic analogy',seconds:8,mode:'magnets',amplitude:20,frequency:.6,caption:'A magnetic analogy of the geometric model'},
  {name:'Oscillating Alpha Triad',seconds:8,mode:'triad',amplitude:20,frequency:.6,caption:'Three interacting Compalphas'}
 ]}
};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const duration=shots=>shots.reduce((sum,s)=>sum+s.seconds,0);
function sample(shots,t,adjust={zoom:1,angle:0}){
 t=clamp(t,0,duration(shots));let offset=0,index=0;
 while(index<shots.length-1&&t>=offset+shots[index].seconds){offset+=shots[index].seconds;index++;}
 const shot=shots[index],local=t-offset,p=clamp(local/shot.seconds,0,1),ease=p*p*(3-2*p);
 const result={...shot,index,local,time:t,phase:clamp(p/.55,0,1)};
 for(const key of ['yaw','pitch','zoom','distance'])if(Array.isArray(shot[key]))result[key]=lerp(...shot[key],ease);
 if(result.yaw!==undefined)result.yaw+=adjust.angle||0;
 if(result.zoom!==undefined)result.zoom*=adjust.zoom||1;
 return result;
}
const api={presets,duration,sample};
if(typeof module!=='undefined')module.exports=api;else root.StudioTimeline=api;
})(typeof window!=='undefined'?window:globalThis);
