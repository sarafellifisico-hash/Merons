/* TUIDG shared geometric kernel. Coordinate conventions are explicit:
 * R is the generator radius, not the labelled CI diameter; both torus radii
 * are equal (horn torus). Scene-local unit conversions are retained.
 * All functions are renderer-independent and usable by 2D, Three.js and GLSL. */
(function (global) {
  "use strict";
  const TAU = Math.PI * 2;
  const families = Object.freeze([
    Object.freeze({id:"CiM", en:"IMC", name:"Intrameronic", diameter:.464, color:0xffffff, relation:"repulsion"}),
    Object.freeze({id:"CM", en:"MC", name:"Meronic", diameter:1, color:0x1761ff, relation:"attraction"}),
    Object.freeze({id:"CiMo", en:"IMoC", name:"Intramolecular", diameter:12, color:0x00ff30, relation:"repulsion"}),
    Object.freeze({id:"CMo", en:"MoC", name:"Molecular", diameter:24, color:0xffff00, relation:"attraction"}),
    Object.freeze({id:"CiEx", en:"IExC", name:"Intraexomolecular", diameter:48, color:0xff7800, relation:"repulsion"}),
    Object.freeze({id:"CEx", en:"ExC", name:"Exomolecular", diameter:96, color:0xff0000, relation:"attraction"})
  ]);
  const diameters = Object.freeze(families.map(f => f.diameter));
  const distances = Object.freeze({md:diameters[1], mod:diameters[3], exd:diameters[5]});
  // Preserve the calibrated display palettes of the source renderers. The
  // physical family/color association is shared, while tonal values can vary.
  const palettes = Object.freeze({
    builder:Object.freeze(families.map(f=>f.color)),
    riCommon:Object.freeze([[.24,.55,1],[1,.82,.22],[1,.25,.36]].map(Object.freeze)),
    riIntra:Object.freeze([[1,1,1],[.24,.9,.42],[1,.5,.1]].map(Object.freeze))
  });
  const faceAlignedAngles = Object.freeze((()=>{
    const gap=Math.acos(1/3), step=(Math.PI-gap)/4;
    const half=[0,gap/2,gap,gap+step,gap+2*step,gap+3*step];
    return half.concat(half.map(a=>a+Math.PI));
  })());
  function hornRadial(R, v) {return R*(1+Math.cos(v));}
  function hornPoint(R,u,v,up="z") {
    const radial=hornRadial(R,v), axial=R*Math.sin(v);
    return up==="y" ? [radial*Math.cos(u),axial,radial*Math.sin(u)]
                    : [radial*Math.cos(u),radial*Math.sin(u),axial];
  }
  function hornSegments(R,count,segments,up="z",angles=null) {
    const data=new Float32Array(count*segments*6);
    let i=0;
    for(let m=0;m<count;m++){
      const u=angles?angles[m]:m/count*TAU;
      let prev=hornPoint(R,u,0,up);
      for(let k=1;k<=segments;k++){
        const next=hornPoint(R,u,k/segments*TAU,up);
        data.set(prev,i);data.set(next,i+3);i+=6;prev=next;
      }
    }
    return data;
  }
  function hornIndexed(R,count,segments,up="z"){
    const positions=new Float32Array(count*(segments+1)*3);
    const Index=count*(segments+1)>65535?Uint32Array:Uint16Array;
    const indices=new Index(count*segments*2);
    let p=0,i=0;
    for(let m=0;m<count;m++){
      const u=m/count*TAU, base=m*(segments+1);
      for(let j=0;j<=segments;j++){
        positions.set(hornPoint(R,u,j/segments*TAU,up),p);p+=3;
        if(j<segments){indices[i++]=base+j;indices[i++]=base+j+1;}
      }
    }
    return {positions,indices};
  }
  function hornShaderAttributes(layers,count,segments){
    const data=new Float32Array(layers.length*count*segments*8);
    let i=0;
    for(const layer of layers) for(let m=0;m<count;m++){
      const u=m/count*TAU;
      for(let k=0;k<segments;k++){
        data.set([layer.radius,u,k/segments*TAU,layer.alpha,layer.radius,u,(k+1)/segments*TAU,layer.alpha],i);
        i+=8;
      }
    }
    return data;
  }
  // Same expression as hornPoint, supplied to the raw WebGL shader.
  const hornGLSLY=["  vec3 p = vec3(","    layerRadius * (1.0 + cos(v)) * cos(u),","    layerRadius * sin(v),","    layerRadius * (1.0 + cos(v)) * sin(u)","  );"].join("\n");
  function riLayerDefinitions(worldPerDm){
    const values=[];
    for(let i=0;i<8;i++)values.push(distances.md+(distances.mod-distances.md)*i/7);
    for(let i=1;i<=24;i++)values.push(distances.mod+(distances.exd-distances.mod)*i/24);
    values.push(120,150,190,240,310,400,520,680);
    return values.map(diameter=>{
      const ref=Object.values(distances).some(d=>Math.abs(d-diameter)<.001);
      const opacity=diameter<=distances.exd?
        .58-.40*Math.pow((diameter-distances.md)/(distances.exd-distances.md),.72):
        .16-.115*Math.max(0,Math.min(1,(diameter-distances.exd)/(680-distances.exd)));
      return {diameter,radius:diameter*worldPerDm*.5,alpha:Math.min(.70,opacity+(ref?.10:0))};
    });
  }
  function riColor(distance,intra=false){
    const colors=intra?palettes.riIntra:palettes.riCommon;
    const low=distance<=distances.mod, a=colors[low?0:1], b=colors[low?1:2];
    const t=low?(distance-distances.md)/(distances.mod-distances.md):(distance-distances.mod)/(distances.exd-distances.mod);
    return a.map((v,i)=>v+(b[i]-v)*t);
  }
  // Builder indices must remain fixed because triad/face IDs use this exact order.
  function cuboctahedronVertices(order="builder"){
    if(order==="builder")return [[1,1,0],[1,-1,0],[-1,1,0],[-1,-1,0],[1,0,1],[1,0,-1],[-1,0,1],[-1,0,-1],[0,1,1],[0,1,-1],[0,-1,1],[0,-1,-1]];
    const result=[];
    for(const a of [-1,1])for(const b of [-1,1])result.push([a,b,0],[a,0,b],[0,a,b]);
    return result;
  }
  function tangentCircleCenter(x,y,ux,uy,radius,direction){
    return [x+direction*ux*radius,y+direction*uy*radius];
  }
  global.MeronicCore=Object.freeze({version:"1.0.1",TAU,families,diameters,distances,palettes,faceAlignedAngles,
    hornPoint,hornRadial,hornSegments,hornIndexed,hornShaderAttributes,hornGLSLY,riLayerDefinitions,riColor,cuboctahedronVertices,tangentCircleCenter});
  // Scene diagnostics start before the original engine scripts. This is a
  // status signal only; it does not change or replace the existing renderer.
  if(typeof document!=="undefined"&&/\/scenes\//.test(location.pathname)){
    global.__MERONIC_SCENE_DIAGNOSTIC__="";
    global.addEventListener("error",event=>{
      const message=String(event.message||"");
      if(/webgl|gl_context/i.test(message))global.__MERONIC_SCENE_DIAGNOSTIC__="webgl";
      else if(message&&global.__MERONIC_SCENE_DIAGNOSTIC__!=="webgl")global.__MERONIC_SCENE_DIAGNOSTIC__="runtime";
      else if(event.target?.tagName==="SCRIPT"&&/\/(scenes|vendor)\//.test(event.target.src)&&!global.__MERONIC_SCENE_DIAGNOSTIC__)global.__MERONIC_SCENE_DIAGNOSTIC__="dependency";
    },true);
  }
})(globalThis);
