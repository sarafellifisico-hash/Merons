// Camera directions and conceptual scene presets. All Compalpha geometry is rendered by the original scene.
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
const sceneFiles={card:null,foundations:null,rotating:'rotating.html',builder:'builder.html',diagrams:'diagrams.html',cyclical:'cyclical.html',current:'current.html',slit:'double-slit.html'};
const sceneNames={card:'Title card',foundations:'Geometric Foundations',rotating:'Rotating Interaction',builder:'Meronic Builder',diagrams:'CI Diagrams',cyclical:'Cyclical Interaction',current:'Cyclic Current',slit:'Double Slit'};
const camera=(yaw=[-.5,.5],pitch=[.24,.32],zoom=[1.12,1.12])=>({yaw,pitch,zoom});
const make=(scene,name,caption,rest={})=>({scene,name,caption,seconds:10,transition:'fade',...rest});
const card=(name,caption)=>make('card',name,caption);
const foundation=(mode,name,caption,yaw=[.65,1.02],pitch=[.32,.40],zoom=[1.1,1.04])=>
 make('foundations',name,caption,{mode,...camera(yaw,pitch,zoom)});
const foundations=[
 foundation('space','Space','Absolute emptiness · the void',[.66,1.02],[.30,.43],[.86,1.25]),
 foundation('infinite','Infinite and eternal','No intrinsic size · no boundary',[.65,.91],[.28,.43],[.9,1.38]),
 foundation('multi','Multidirectional space','Infinitely many directions from a reference point',[.55,1.05],[.30,.42],[1.09,1.14]),
 foundation('tri','Three perpendicular directions','One orthogonal reference frame',[.69,.98],[.35,.42],[1.1,1.10]),
 foundation('hexa','Directions and orientations','A point as a spatial reference',[.76,.99],[.33,.42],[1.12,1.10]),
 foundation('relations','Geometric relationships','Points, lines, planes and circles',[.63,1.15],[.45,.54],[1.12,1.12]),
 foundation('forms','Immaterial geometric forms','Size, position and orientation are properties of the form',[.58,1.04],[.30,.48],[1.16,1.09]),
 foundation('horn','Horn torus','R = r · the generating circle',[.65,1.02],[.27,.42],[1.12,1.10])
];
const gf=(mode,overrides={})=>({...foundations.find(s=>s.mode===mode),...overrides});
const ca=(name,caption,from=1,count=1,layers=[0,1],other={})=>make('builder',name,caption,{...camera(),from,count,layers,...other});
const ri=(name,caption,mode,distance,other={})=>make('rotating',name,caption,{...camera(),mode,distance:[distance,distance],...other});
const mass=(name,caption,n)=>make('builder',name,caption,{...camera([-.7,.8],[.35,.25],[1.12,1]),mass:n});
// A single continuous shot reveals fixed-size native CI layers; none of the
// Compalphas or circle radii is animated. The camera retreats logarithmically.
const expansionNames=[
 'CiM · Intrameronic (white) — D = 0.464',
 'CM · Meronic (blue) — D = 1',
 'CiMo · Intramolecular (green) — D = 12',
 'CMo · Molecular (yellow) — D = 24',
 'CiEx · Intraexomolecular (orange) — D = 48',
 'CEx · Exomolecular (red) — D = 96'
];
const ease01=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
function ciExpansionSample(p){
 const progress=Math.min(1,Math.max(0,p));
 // Hold the close view, then four gradual retreats, then hold the overview.
 const q=Math.min(4,Math.max(0,(progress-.05)/.90*4));
 const stage=Math.min(3,Math.floor(q)),t=q-stage;
 const next=stage+2;
 const opacity=Array.from({length:6},(_,i)=>i<next?1:i===next?ease01((t-.27)/.68):0);
 return {fromLayer:next-1,toLayer:next,cameraT:ease01(t),opacity,
  activeLayer:q===0?1:next};
}
const expansion=(yaw=.50,pitch=.32,zoom=1.12)=>ca(
 'Metalpha · CI domains','Six Interaction Circle families · increasing scale',
 12,12,[0,1,2,3,4,5],{seconds:20,transition:'cut',ciExpansion:true,completeSurface:true,
 ...camera([yaw,yaw+.42],[pitch,pitch+.05],[zoom,zoom])}
);
const pilot=[
 card('TUIDG','Theory of the Universe of Immaterial and Dimensionless Geometry'),
 gf('space',{name:'The Universe as Immaterial Geometry',caption:'An introduction to the Meronic Model'}),
 gf('space'),
 gf('infinite'),
 gf('multi'),
 gf('hexa'),
 gf('forms'),
 ca('The Alpha Component','Compalpha · Cα'),
 gf('horn'),
 ca('Interaction Circles','Circular meridians · Pα',1,1,[0,1,2],{axes:false}),
 ca('Alpha Point and Alpha Plane','Pα · equatorial geometry',1,1,[0,1]),
 ca('Alpha Axis','Eα · directed perpendicular vector'),
 ri('Apparent rotation','The dotted Common Interaction Circle','attraction',1),
 ri('Rotating Interaction','Relative orientation of Alpha Axes','attraction',1),
 ri('Six CI families','White · blue · green · yellow · orange · red','attraction',24),
 ri('Relative geometric scales','Meronic → molecular → exomolecular','attraction',1,{distance:[1,96],zoom:[1.25,1.2]}),
 ri('CiM · Intrameronic Circles','White · discordant rotation · repulsive role','repulsion',1),
 ri('CM · Meronic Circles','Blue · concordant rotation · attractive role','attraction',1),
 ri('CiMo · Intramolecular Circles','Green · repulsive role','repulsion',24),
 ri('CMo · Molecular Circles','Yellow · attractive role','attraction',24),
 ri('CiEx · Intraexomolecular Circles','Orange · repulsive role','repulsion',96),
 ri('CEx · Exomolecular Circles','Red · attractive role','attraction',96),
 ri('Two connected Compalphas','Alpha Points and coplanar tangent axes','attraction',1),
 ri('Common and intermediate circles','CCI and two intermediate circles','attraction',1,{yaw:[.08,-.15],pitch:[.08,.20],zoom:[.78,.92]}),
 ri('Concordant apparent rotation','Opposed Alpha Axes · attraction','attraction',1),
 ri('Discordant apparent rotation','Aligned Alpha Axes · repulsion','repulsion',1),
 ri('Geometric equilibrium','Common circle + intermediate circles','attraction',1),
 ri('Geometric domains','Relative interaction intensity depends on separation','attraction',1,{distance:[1,24]}),
 ca('Alpha Triad','Three Compalphas · first Triad',2,3),
 ca('Meron Metalpha','Four Triads · twelve Compalphas',3,12,[0,1],{zoom:[1.2,1.12]}),
 mass('From Metalpha to larger Merons','Balanced cuboctahedral construction',21),
 mass('Meronic Cuboctahedral Network','Méron 303 · the same formation rule',303)
];
const pilotCues=[{"start":0.65,"end":10,"text":"T. U. I. D. G. stands for the Theory of the Universe of Immaterial and Dimensionless Geometry. The universe as immaterial geometry."},{"start":0.7,"end":8.9,"text":"In this exploration of the Meronic Model, we begin with space itself, then discover the geometry of the Compalpha."},{"start":0.4,"end":9.4,"text":"Within TUIDG, space is defined as absolute emptiness: not a material substance, but the void itself, without a boundary or an intrinsic structural size."},{"start":0,"end":9.1,"text":"It is considered infinite and eternal, without a beginning, an end, or a temporal structure of its own. Geometric forms exist within it."},{"start":0.4,"end":9.5,"text":"From a single point, infinitely many directions are possible. Yet no more than three mutually perpendicular directions can be established in three dimensional space."},{"start":0,"end":9,"text":"Each axis has two opposite orientations. Three perpendicular axes therefore define six reference senses, without placing a boundary on space itself."},{"start":0.4,"end":9.7,"text":"Geometric forms are described through relationships between points. They may have different sizes, positions, and orientations. Their existence does not, within this model, make space material."},{"start":0.25,"end":9,"text":"Among these possible geometric forms, the Meronic Model identifies one fundamental component: the Alpha Component, abbreviated as Compalpha."},{"start":0.4,"end":9.65,"text":"Imagine a generating circle whose radius is equal to its distance from the axis. Rotating this circle around that axis produces a horn torus."},{"start":0.15,"end":9.1,"text":"The Compalpha is represented by infinitely many such circular meridians, in endlessly varying sizes, sharing one common point. It has no defined outer boundary."},{"start":0.4,"end":9.7,"text":"Every Interaction Circle passes through the same central point: the Alpha Point. The Alpha Plane is the equatorial plane, which contains this point and divides the geometry symmetrically."},{"start":0.3,"end":9.1,"text":"Perpendicular to that plane, through the Alpha Point, lies a directed geometric vector, the Alpha Axis."},{"start":0.4,"end":10,"text":"The Alpha Axis indicates the sense of apparent rotation of the Interaction Circles. Moving dots trace this sense along the geometry, rather than the motion of a material substance."},{"start":0.5,"end":9,"text":"In the Meronic Model, it is the relative sense of this apparent rotation that determines the nature of a Rotating Interaction."},{"start":0.4,"end":9.65,"text":"For illustration, the Meronic Model distinguishes six families of Interaction Circles. These range from the smallest intrameronic circles to the much larger exomolecular circles."},{"start":0.1,"end":9.1,"text":"Here the meronic diameter is normalized to one. As the camera retreats, the relative scales become visible. The full geometry has no outer limit."},{"start":0.4,"end":9.6,"text":"Intrameronic Circles, shown in white, rotate discordantly in their repulsive role. This limits the approach of Alpha Points within a meronic bond."},{"start":0.4,"end":9.1,"text":"Meronic Circles, shown in blue, rotate concordantly in their attractive role. Their geometric interaction binds Compalphas together within Merons."},{"start":0.4,"end":9.6,"text":"Intramolecular Circles, shown in green, provide the repulsive component of molecular interactions through discordant apparent rotation."},{"start":0.4,"end":9.1,"text":"Molecular Circles, shown in yellow, provide attraction through concordant apparent rotation, linking Merons into molecular structures according to the model."},{"start":0.4,"end":9.6,"text":"Intraexomolecular Circles, shown in orange, provide repulsion at the exomolecular scale through discordant apparent rotation."},{"start":0.4,"end":9.1,"text":"Exomolecular Circles, shown in red, provide attraction at greater distances. The Meronic Model proposes this mechanism in its description of magnetism and gravity."},{"start":0.4,"end":9.65,"text":"Consider two connected Compalphas. In the configuration shown, their Alpha Points are opposite ends of a diameter, and their Alpha Axes are coplanar tangents."},{"start":0.1,"end":9.3,"text":"This determines one Common Interaction Circle. Two coplanar intermediate circles, belonging respectively to each Compalpha, have half the diameter of that common circle."},{"start":0.4,"end":9.65,"text":"When the Alpha Axes point in opposite senses, the apparent rotations agree along the common circle. Their geometric interaction is attractive."},{"start":0.4,"end":9.3,"text":"When the axes point in the same sense, the apparent rotations disagree along the common circle. Their geometric interaction is repulsive."},{"start":0.4,"end":9.8,"text":"In an equilibrium configuration, the common circle establishes attraction while the intermediate circles establish repulsion. Equal intensities maintain a constant Alpha Point separation."},{"start":0.2,"end":9.3,"text":"In the model, force is interpreted as the imposition of these geometric domains, and interaction intensity depends on separation, rather than on a material mediator."},{"start":0.4,"end":9.6,"text":"Three Compalphas form an Alpha Triad. Four Alpha Triads, with twelve Compalphas altogether, assemble into a cuboctahedron with twelve vertices."},{"start":0.1,"end":9.2,"text":"This is the Metalpha Meron, identified in the model with hydrogen. It is the fundamental building block for the formation of larger Merons."},{"start":0.4,"end":9.65,"text":"By adding Metalphas through four tetrahedral directions, the Meronic Builder generates successively larger structures. The centers follow a diamond network with subdivided edges."},{"start":0.2,"end":9.2,"text":"This is the Meronic Cuboctahedral Network. From one to three hundred and three Metalphas, the same geometric rule can continue. The universe as immaterial geometry."}];
pilot.forEach((shot,i)=>{
 const cue=pilotCues[i];
 shot.audio={src:'audio/pilot-'+String(Math.floor(i/4)).padStart(2,'0')+'.mp3',offset:(i%4)*10,length:10};
 shot.cue={start:cue.start,end:cue.end,text:cue.text};
});
// Retain the earlier 32-shot cut as well as the new extended documentary.
const originalPilot=JSON.parse(JSON.stringify(pilot));
const assembled=pilot[29];
assembled.completeSurface=true;
const reveal=expansion(assembled.yaw[1],assembled.pitch[1],assembled.zoom[1]);
pilot.splice(30,0,reveal);
// Also attach the same reusable shot to the standalone guided build.
const lastBuild=presets.builder.shots.at(-1);
lastBuild.completeSurface=true;
lastBuild.layers=[0,1];
const buildReveal=expansion(lastBuild.yaw[1],lastBuild.pitch[1],lastBuild.zoom[1]);
presets.builder.shots.push(buildReveal);
presets.metalphaCI={name:'Metalpha · Formation and CI expansion',opening:'A Metalpha and its six CI families',
 shots:[{...lastBuild,scene:'builder',transition:'cut'},buildReveal]};
const slit=make('slit','Double Slit','Two paths · point 2 · geometric interpretation',{...camera([2.2,2.65],[.38,.42]),mode:'2'});
const tube=make('cyclical','Cyclical Interaction in a medium','Alpha Axis oscillation · native laboratory scene',{...camera([-.63,.35],[.38,.30]),amplitude:12,frequency:.6});
const generator=make('current','Cyclic Current','Native generator · alternating current',{...camera([.43,.9],[.32,.22]),mode:'ac',rpm:36});
presets.documentary={name:'Documentary · Compalpha (5:40)',opening:'The Compalpha',shots:pilot};
presets.original={name:'Documentary · previous cut (5:20)',opening:'The Compalpha',shots:originalPilot};
presets.foundations={name:'Geometric Foundations · 8 scenes',opening:'Space and geometry',shots:foundations};
presets.hornCompalpha={name:'From horn torus to Compalpha',opening:'R = r — the Alpha Component',shots:[gf('horn'),ca('Compalpha','Cα · native Meronic geometry',1,1,[0,1,2],{axes:false})]};
presets.mixed2d={name:'Multi-scene 2D demonstration',opening:'Cyclical Interaction and Interference',shots:[card('TUIDG','The Universe as Immaterial Geometry'),...presets.diagrams.shots.map(s=>({...s,scene:'diagrams',transition:'fade'})),slit,{...slit,name:'All three screen points',mode:'all'}]};
presets.cyclical={name:'Cyclical Interaction laboratory',opening:'Cyclical Interaction',shots:[tube,{...tube,name:'Increased amplitude',amplitude:20}]};
presets.current={name:'Cyclic Current',opening:'Cyclic Current',shots:[generator,{...generator,name:'Direct cyclic current',mode:'dc+'}]};
presets.slit={name:'Double Slit',opening:'Double Slit',shots:[slit,{...slit,name:'All three screen points',mode:'all'}]};
const presetOrder=['documentary','metalphaCI','original','foundations','hornCompalpha','mixed2d','rotating','builder','diagrams','cyclical','current','slit'];
function presetShots(id){return presets[id].shots.map(s=>JSON.parse(JSON.stringify({...s,scene:s.scene||id,transition:s.transition||'cut'})));}
const catalogue=[card('Opening title','The Universe as Immaterial Geometry'),...foundations,...presetShots('rotating'),...presetShots('builder'),mass('Meron 21','Cuboctahedral construction',21),mass('Meron 303','Meronic Cuboctahedral Network',303),...presetShots('diagrams'),tube,generator,slit];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const duration=shots=>shots.reduce((sum,s)=>sum+s.seconds,0);
function sample(shots,t,adjust={zoom:1,angle:0}){
 t=clamp(t,0,duration(shots));let offset=0,index=0;
 while(index<shots.length-1&&t>=offset+shots[index].seconds){offset+=shots[index].seconds;index++;}
 const shot=shots[index],local=t-offset,p=clamp(local/shot.seconds,0,1),ease=p*p*(3-2*p);
 const result={...shot,index,local,time:t,phase:clamp(p/.55,0,1)};
 for(const key of ['yaw','pitch','zoom','distance'])if(Array.isArray(shot[key]))result[key]=lerp(...shot[key],ease);
 if(shot.ciExpansion){
  result.reveal=ciExpansionSample(p);
  result.caption=result.reveal.activeLayer===1?'CiM · CM — intrameronic and meronic circles':expansionNames[result.reveal.activeLayer];
 }
 if(shot.completeSurface)result.surfaceOpacity=shot.ciExpansion?1:ease01((p-.57)/.30);
 if(result.yaw!==undefined)result.yaw+=adjust.angle||0;
 if(result.zoom!==undefined)result.zoom*=adjust.zoom||1;
 return result;
}
const api={presets,presetOrder,presetShots,sceneNames,sceneFiles,catalogue,duration,sample,ciExpansionSample};
if(typeof module!=='undefined')module.exports=api;else root.StudioTimeline=api;
})(typeof window!=='undefined'?window:globalThis);
