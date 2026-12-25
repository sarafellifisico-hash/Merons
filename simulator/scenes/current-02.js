
    import * as THREE from 'three';
    import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
    const cinemaMode=new URLSearchParams(location.search).has("cinema");
    const host=document.querySelector('#scene'),scene=new THREE.Scene();scene.background=new THREE.Color(0x030609);scene.fog=new THREE.FogExp2(0x030609,.018);
    // Overview frames the cutaway housing and centered instrument panel.
    const INITIAL_VIEW={position:[10.5,7.2,22.8],target:[0,-1.6,.4]};
    const camera=new THREE.PerspectiveCamera(40,innerWidth/innerHeight,.1,100);
    camera.position.fromArray(INITIAL_VIEW.position);
    const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(cinemaMode?1:Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;host.append(renderer.domElement);
    const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.target.fromArray(INITIAL_VIEW.target);controls.minDistance=8;controls.maxDistance=48;
    function restoreOverview(){
      // Flush pending orbit motion before applying the shared initial pose.
      const damping=controls.enableDamping;controls.enableDamping=false;controls.update();
      camera.position.fromArray(INITIAL_VIEW.position);controls.target.fromArray(INITIAL_VIEW.target);
      camera.up.set(0,1,0);controls.update();controls.enableDamping=damping;
    }
    restoreOverview();
    scene.add(new THREE.HemisphereLight(0xb8ddff,0x080b0f,1.8));const key=new THREE.DirectionalLight(0xffffff,3.4);key.position.set(5,10,8);scene.add(key);const fill=new THREE.PointLight(0x327dff,18,22);fill.position.set(-7,-3,-5);scene.add(fill);
    const copper=new THREE.MeshStandardMaterial({color:0xd96d20,metalness:.82,roughness:.2,emissive:0x4b1502,emissiveIntensity:.38});
    // Straight copper runs; only the return around the shaft bends upward.
    const coilHalfWidth=2.24;
    const coilPath=new THREE.CurvePath();
    coilPath.add(new THREE.LineCurve3(new THREE.Vector3(5.8,0,coilHalfWidth),new THREE.Vector3(-5.45,0,coilHalfWidth)));
    coilPath.add(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5.45,0,coilHalfWidth),new THREE.Vector3(-5.78,0,2.1),
      new THREE.Vector3(-5.92,.16,1.08),new THREE.Vector3(-5.96,.52,.45),
      new THREE.Vector3(-5.96,.56,0),new THREE.Vector3(-5.96,.52,-.45),
      new THREE.Vector3(-5.92,.16,-1.08),new THREE.Vector3(-5.78,0,-2.1),
      new THREE.Vector3(-5.45,0,-coilHalfWidth)
    ],false,'centripetal'));
    coilPath.add(new THREE.LineCurve3(new THREE.Vector3(-5.45,0,-coilHalfWidth),new THREE.Vector3(5.8,0,-coilHalfWidth)));
    const loop=new THREE.Mesh(new THREE.TubeGeometry(coilPath,360,.13,12,false),copper);loop.castShadow=true;scene.add(loop);
    // Twelve Compalphas on each of the two long, stationary copper runs.
    const compalphas=[];
    const whiteLine=new THREE.LineBasicMaterial({color:0xf4f7ff,transparent:true,opacity:.9});
    const blueLine=new THREE.LineBasicMaterial({color:0x247cff,transparent:true,opacity:.48,blending:THREE.AdditiveBlending,depthWrite:false});
    const axisMat=new THREE.LineBasicMaterial({color:0xff4747,transparent:true,opacity:.98});
    // Shared indexed geometry: exactly the same 24 meridians and 48 segments each.
    // One draw per layer instead of one per meridian; all 24 Ca reuse these buffers.
    const meridianGeometryCache=new Map();
    function meridianLayer(radius,material,count=24){
      const key=radius+':'+count;
      let geometry=meridianGeometryCache.get(key);
      if(!geometry){
        const {positions,indices}=MeronicCore.hornIndexed(radius,count,48,"z");
        geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(new THREE.BufferAttribute(indices,1));
        meridianGeometryCache.set(key,geometry);
      }
      return new THREE.LineSegments(geometry,material);
    }
    const alphaAxisGeometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,-.82),new THREE.Vector3(0,0,.73)]);
    const alphaTipGeometry=new THREE.ConeGeometry(.105,.25,18);
    const alphaTipMaterial=new THREE.MeshBasicMaterial({color:0xff6969});
    function createCompalpha(x,z,index,row){const group=new THREE.Group();group.position.set(x,0,z);group.add(meridianLayer(.13,whiteLine,24),meridianLayer(.65,blueLine,24));
      const axis=new THREE.Line(alphaAxisGeometry,axisMat);group.add(axis);
      const tip=new THREE.Mesh(alphaTipGeometry,alphaTipMaterial);tip.rotation.x=Math.PI/2;tip.position.z=.78;group.add(tip);
      const alpha=((index*137.508+row*43.7+17)%360)*Math.PI/180;group.rotation.y=alpha;scene.add(group);compalphas.push({group,initial:alpha,current:alpha,row});
    }
    for(const row of [-1,1])for(let i=0;i<12;i++)createCompalpha(-4.95+i*(9.9/11),row*coilHalfWidth,i,row);
    // Two opposed magnet bars are mounted to the central shaft, not to the housing.
    const magnets=new THREE.Group();scene.add(magnets);const labels=[];
    const redMat=new THREE.MeshStandardMaterial({color:0xe5353f,metalness:.48,roughness:.24,emissive:0x390307,emissiveIntensity:.35});
    const blueMat=new THREE.MeshStandardMaterial({color:0x1676d2,metalness:.5,roughness:.24,emissive:0x021a38,emissiveIntensity:.4});
    function sprite(text,color){const c=document.createElement('canvas');c.width=128;c.height=128;const q=c.getContext('2d');q.fillStyle=color;q.font='bold 76px Arial';q.textAlign='center';q.textBaseline='middle';q.fillText(text,64,68);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthTest:false}));s.scale.set(.72,.72,.72);labels.push(s);return s}
    function addMagnet(side){const y=side*1.1,th=.38;const north=new THREE.Mesh(new THREE.BoxGeometry(9.8,th,.76),redMat);const south=new THREE.Mesh(new THREE.BoxGeometry(9.8,th,.76),blueMat);
      // Mesma orientação polar global nas duas barras: entre elas, N fica diante de S.
      north.position.set(0,y+th/2,0);south.position.set(0,y-th/2,0);north.castShadow=south.castShadow=true;magnets.add(north,south);
      const n=sprite('N','#ffe4e4'),s=sprite('S','#e1f2ff');n.position.set(0,y+.24,.43);s.position.set(0,y-.24,.43);magnets.add(n,s)}addMagnet(1);addMagnet(-1);
    // Flux arrows belong to the rotor and turn together with the magnets.
    const fieldLines=new THREE.Group();fieldLines.name='Soft red flux arrows fixed to the magnets';magnets.add(fieldLines);
    const fluxCanvas=document.createElement('canvas');fluxCanvas.width=128;fluxCanvas.height=512;
    const fq=fluxCanvas.getContext('2d');
    function fluxSilhouette(){fq.beginPath();fq.moveTo(64,24);fq.lineTo(111,112);fq.lineTo(76,104);fq.lineTo(76,478);fq.lineTo(52,478);fq.lineTo(52,104);fq.lineTo(17,112);fq.closePath()}
    // A blurred halo surrounding a softer, legible arrow. No opaque outline.
    fq.save();fq.filter='blur(12px)';fq.fillStyle='rgba(255,45,45,0.48)';fluxSilhouette();fq.fill();fq.restore();
    fq.save();fq.filter='blur(2px)';
    const fluxGradient=fq.createLinearGradient(0,24,0,478);fluxGradient.addColorStop(0,'rgba(255,65,65,.94)');fluxGradient.addColorStop(.65,'rgba(255,45,45,.78)');fluxGradient.addColorStop(1,'rgba(255,45,45,.22)');
    fq.fillStyle=fluxGradient;fluxSilhouette();fq.fill();fq.restore();
    const fluxTexture=new THREE.CanvasTexture(fluxCanvas);fluxTexture.colorSpace=THREE.SRGBColorSpace;
    // Opacity controls the overall transparency of the red arrows.
    const fieldMat=new THREE.MeshBasicMaterial({map:fluxTexture,transparent:true,opacity:.66,depthWrite:false,side:THREE.DoubleSide});
    const fluxGeometry=new THREE.PlaneGeometry(.42,1.55),fluxArrows=[];
    for(let i=0;i<12;i++){
      const arrow=new THREE.Mesh(fluxGeometry,fieldMat);
      arrow.position.set(-4.95+i*9.9/11,0,.49);fieldLines.add(arrow);fluxArrows.push(arrow);
    }
    const fluxCameraLocal=new THREE.Vector3();
    function faceFluxArrows(){
      if(!fieldLines.visible)return;
      magnets.updateWorldMatrix(true,false);fluxCameraLocal.copy(camera.position);magnets.worldToLocal(fluxCameraLocal);
      // Billboard in rotor coordinates without changing the flux direction.
      for(const arrow of fluxArrows)arrow.rotation.y=Math.atan2(fluxCameraLocal.x-arrow.position.x,fluxCameraLocal.z-arrow.position.z);
    }
    // Align the shell and both end covers with a roughly 100-degree upper-front cut.
    const mechanics=new THREE.Group();mechanics.name='Cutaway finned stator housing';scene.add(mechanics);
    const rotorHardware=new THREE.Group();rotorHardware.name='Shaft and magnet carriers';magnets.add(rotorHardware);
    const ghost=new THREE.MeshStandardMaterial({color:0xb9e5ee,metalness:.22,roughness:.25,transparent:true,opacity:.12,depthWrite:false,side:THREE.DoubleSide});
    const frameMat=new THREE.MeshStandardMaterial({color:0x83bbd0,metalness:.58,roughness:.3,transparent:true,opacity:.52,depthWrite:false});
    const statorEdge=frameMat.clone();statorEdge.color.setHex(0xb5d9c9);
    const contactMat=new THREE.MeshStandardMaterial({color:0xc1d3df,metalness:.9,roughness:.22});
    const darkMat=new THREE.MeshStandardMaterial({color:0x13232e,metalness:.5,roughness:.36});
    function box(w,h,d,x,y,z,mat,parent=mechanics){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m}
    function rod(a,b,r,mat,parent=mechanics){a=new THREE.Vector3(...a);b=new THREE.Vector3(...b);const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,a.distanceTo(b),24),mat);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.sub(a).normalize());parent.add(m);return m}
    function ring(x,r,t,mat,parent=mechanics){const m=new THREE.Mesh(new THREE.TorusGeometry(r,t,12,80),mat);m.rotation.y=Math.PI/2;m.position.x=x;parent.add(m);return m}
    const housingStart=100*Math.PI/180,housingSweep=260*Math.PI/180,housingRadius=2.94;
    const finMaterial=new THREE.MeshStandardMaterial({color:0xc6e1e8,metalness:.5,roughness:.28,transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide});
    const footMaterial=new THREE.MeshStandardMaterial({color:0xa4b9c6,metalness:.58,roughness:.31,transparent:true,opacity:.62,side:THREE.DoubleSide});
    const boreMaterial=new THREE.MeshBasicMaterial({color:0x172731,side:THREE.DoubleSide});
    const coverGlass=new THREE.MeshStandardMaterial({color:0xc9e9f0,metalness:.12,roughness:.17,transparent:true,opacity:.14,depthWrite:false,side:THREE.DoubleSide});
    const coverRib=new THREE.MeshStandardMaterial({color:0xd6f0f6,metalness:.38,roughness:.2,transparent:true,opacity:.52,depthWrite:false,side:THREE.DoubleSide});
    const coverRim=new THREE.MeshStandardMaterial({color:0xc8eaf2,metalness:.44,roughness:.2,transparent:true,opacity:.58,depthWrite:false,side:THREE.DoubleSide});
    const shell=new THREE.Mesh(new THREE.CylinderGeometry(housingRadius,housingRadius,12.45,120,1,true,housingStart,housingSweep),ghost);
    shell.rotation.z=Math.PI/2;mechanics.add(shell);
    function housingArc(x,r,t,mat){
      const geometry=new THREE.TorusGeometry(r,t,12,120,housingSweep);
      geometry.rotateZ(housingStart);
      const arc=new THREE.Mesh(geometry,mat);arc.rotation.y=-Math.PI/2;arc.position.x=x;mechanics.add(arc);
    }
    function coverBand(x,inner,outer,mat=coverGlass,start=housingStart,sweep=housingSweep){
      const part=new THREE.Mesh(new THREE.RingGeometry(inner,outer,120,1,start,sweep),mat);
      part.rotation.y=-Math.PI/2;part.position.x=x;mechanics.add(part);
    }
    function coverSpoke(x,angle,inner,outer,radius=0.055,mat=coverRib){
      const y=Math.sin(angle),z=Math.cos(angle);
      rod([x,inner*y,inner*z],[x,outer*y,outer*z],radius,mat);
    }
    for(const x of [-6.22,6.22]){
      // A cast transparent end cap: thick rim, framed ventilation panels and a
      // raised bearing hub. The sector missing from each cap matches the shell.
      const direction=Math.sign(x),faceX=x+direction*.17;
      coverBand(faceX,.91,2.83);
      coverBand(faceX,.32,.91,coverGlass,0,Math.PI*2);
      housingArc(x,3.01,.12,coverRim);
      housingArc(faceX,2.84,.065,coverRib);
      housingArc(faceX,1.10,.055,coverRib);
      housingArc(x-direction*.10,2.84,.045,coverRib);
      ring(faceX,.76,.095,coverRim);
      ring(faceX,.35,.07,coverRim);
      ring(x-direction*.08,.76,.045,coverRib);
      for(const degrees of [135,225,315]){
        const angle=degrees*Math.PI/180;
        coverSpoke(faceX,angle,.88,2.84,.09,coverRim);
      }
      // Five fine, parallel cooling ribs per surviving quadrant. Their ends
      // stop short of the concentric inner and outer frames.
      for(const degrees of [135,225,315]){
        const angle=degrees*Math.PI/180;
        const radialY=Math.sin(angle),radialZ=Math.cos(angle);
        const tangentY=Math.cos(angle),tangentZ=-Math.sin(angle);
        for(let i=-2;i<=2;i++){
          const offset=i*.22;
          rod([faceX+direction*.025,radialY*1.32+tangentY*offset,radialZ*1.32+tangentZ*offset],
              [faceX+direction*.025,radialY*2.55+tangentY*offset,radialZ*2.55+tangentZ*offset],.037,coverRib);
        }
      }
      // Clear mounting ears with visible circular bolt holes, like the cast
      // cover in the reference, follow the remaining rim of the cutaway.
      for(const degrees of [125,190,275,345]){
        const angle=degrees*Math.PI/180,y=3.13*Math.sin(angle),z=3.13*Math.cos(angle);
        const ear=new THREE.Mesh(new THREE.BoxGeometry(.34,.48,.48),coverRim);
        ear.rotation.x=Math.PI/2-angle;ear.position.set(x,y,z);mechanics.add(ear);
        const boss=new THREE.Mesh(new THREE.CylinderGeometry(.14,.14,.39,24),coverRib);
        boss.rotation.z=Math.PI/2;boss.position.set(x,y,z);mechanics.add(boss);
        const bore=new THREE.Mesh(new THREE.CircleGeometry(.075,24),boreMaterial);
        bore.rotation.y=Math.PI/2;bore.position.set(x+direction*.205,y,z);mechanics.add(bore);
        const eyelet=new THREE.Mesh(new THREE.TorusGeometry(.082,.017,8,24),coverRim);
        eyelet.rotation.y=Math.PI/2;eyelet.position.set(x+direction*.207,y,z);mechanics.add(eyelet);
      }
      for(const angle of [housingStart,housingStart+housingSweep]){
        const y=Math.sin(angle),z=Math.cos(angle);
        rod([faceX,.85*y,.85*z],[faceX,3.02*y,3.02*z],.07,coverRim);
        rod([x,y*3.01,z*3.01],[faceX,y*3.01,z*3.01],.08,coverRim);
      }
    }
    for(const angle of [housingStart,housingStart+housingSweep]){
      const y=housingRadius*Math.sin(angle),z=housingRadius*Math.cos(angle);
      rod([-6.22,y,z],[6.22,y,z],.065,statorEdge);
    }
    // Long radial cooling fins and two cast mounting rails follow the extrusion.
    for(let i=0;i<31;i++){
      const angle=housingStart+.15+(housingSweep-.30)*i/30;
      const radius=housingRadius+.22;
      const fin=new THREE.Mesh(new THREE.BoxGeometry(12.25,.50,.075),finMaterial);
      fin.rotation.x=Math.PI/2-angle;
      fin.position.set(0,radius*Math.sin(angle),radius*Math.cos(angle));
      mechanics.add(fin);
    }
    for(const side of [-1,1]){
      box(11.8,.18,1.12,0,-4.82,side*2.92,footMaterial);
      for(const x of [-4.9,4.9]){
        const gusset=new THREE.Shape();
        gusset.moveTo(-side*1.55,-2.49);
        gusset.lineTo(-side*3.43,-4.73);
        gusset.lineTo(-side*2.38,-4.73);
        gusset.lineTo(-side*1.35,-2.76);
        gusset.closePath();
        const web=new THREE.Mesh(new THREE.ExtrudeGeometry(gusset,{depth:.36,bevelEnabled:false}),footMaterial);
        web.rotation.y=Math.PI/2;web.position.x=x-.18;mechanics.add(web);
        const screw=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.07,20),contactMat);
        screw.position.set(x,-4.69,side*2.92);mechanics.add(screw);
      }
    }
    // The complete central axle and its three pairs of radial magnet carriers rotate together.
    rod([-8.15,0,0],[7.28,0,0],.27,contactMat,rotorHardware);
    rod([-5.1,0,0],[5.1,0,0],.44,darkMat,rotorHardware);
    for(const x of [-4.25,0,4.25]){
      ring(x,.45,.105,frameMat,rotorHardware);
      for(const side of [-1,1]){
        rod([x,0,0],[x,side*1.05,0],.12,frameMat,rotorHardware);
        box(.38,.11,.58,x,side*.88,0,frameMat,rotorHardware);
      }
    }
    for(const x of [-7.05,6.85])ring(x,.34,.13,frameMat,rotorHardware);
    // Fixed insulating saddles keep both sides of the winding outside the rotor.
    for(const x of [-4.8,0,4.8])for(const side of [-1,1]){
      box(.25,.3,.38,x,0,side*2.41,statorEdge);
    }
    document.querySelector('#housing').onchange=e=>{mechanics.visible=e.target.checked};
    // The same brushed, perforated optical breadboard used by Cyclical Interaction.
    const bench=new THREE.Group();bench.name='Fixed bench and bearing supports';scene.add(bench);
    const baseMaterial=new THREE.MeshStandardMaterial({color:0x111a22,metalness:.28,roughness:.69});
    const steelMaterial=new THREE.MeshStandardMaterial({color:0xabb8c1,metalness:.82,roughness:.31});
    const supportMaterial=new THREE.MeshStandardMaterial({color:0x647988,metalness:.72,roughness:.31});
    const rubberMaterial=new THREE.MeshStandardMaterial({color:0x0a0d11,metalness:.02,roughness:.84});
    box(23.6,.82,13,0,-5.49,0,baseMaterial,bench);
    box(23.8,.16,13.2,0,-5.0,0,steelMaterial,bench);
    const boardCanvas=document.createElement('canvas');boardCanvas.width=2048;boardCanvas.height=1140;
    const boardCtx=boardCanvas.getContext('2d');
    const boardFill=boardCtx.createLinearGradient(0,0,0,1140);
    boardFill.addColorStop(0,'#aab7c1');boardFill.addColorStop(.54,'#d6e0e5');boardFill.addColorStop(1,'#94a2ac');
    boardCtx.fillStyle=boardFill;boardCtx.fillRect(0,0,2048,1140);
    for(let y=0;y<1140;y+=3){
      const shade=154+Math.round(17*Math.sin(y*.19)+9*Math.sin(y*.047));
      boardCtx.strokeStyle=`rgba(${shade},${shade+7},${shade+13},.09)`;
      boardCtx.beginPath();boardCtx.moveTo(0,y);boardCtx.lineTo(2048,y);boardCtx.stroke();
    }
    for(let y=37;y<1120;y+=48)for(let x=38;x<2020;x+=48){
      boardCtx.fillStyle='#f3f6f5';boardCtx.beginPath();boardCtx.arc(x-1,y-1,9.5,0,Math.PI*2);boardCtx.fill();
      boardCtx.fillStyle='#49525a';boardCtx.beginPath();boardCtx.arc(x,y,8.3,0,Math.PI*2);boardCtx.fill();
      boardCtx.fillStyle='#1c252b';boardCtx.beginPath();boardCtx.arc(x+.5,y+.5,5.1,0,Math.PI*2);boardCtx.fill();
      boardCtx.strokeStyle='#c7d3db';boardCtx.lineWidth=1.5;boardCtx.beginPath();boardCtx.arc(x,y,8.4,Math.PI*.06,Math.PI*.84);boardCtx.stroke();
    }
    const boardTexture=new THREE.CanvasTexture(boardCanvas);
    boardTexture.colorSpace=THREE.SRGBColorSpace;
    boardTexture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const boardSurface=new THREE.Mesh(new THREE.PlaneGeometry(23.74,13.14),new THREE.MeshStandardMaterial({map:boardTexture,metalness:.54,roughness:.38}));
    boardSurface.rotation.x=-Math.PI/2;boardSurface.position.y=-4.908;boardSurface.receiveShadow=true;bench.add(boardSurface);
    box(23.65,.32,.12,0,-5.28,6.51,steelMaterial,bench);
    box(23.8,.035,.035,0,-4.901,6.61,contactMat,bench);
    for(const x of [-10.4,10.4])for(const z of [-5.45,5.45]){
      const foot=new THREE.Mesh(new THREE.CylinderGeometry(.30,.34,.35,24),rubberMaterial);
      foot.position.set(x,-6.04,z);bench.add(foot);
    }
    // The end-cover hubs support the shaft; the housing rails fasten the motor to the bench.
    // Two output contacts pass through fixed insulating blocks near the right end ring.
    for(const z of [-coilHalfWidth,coilHalfWidth]){
      rod([5.8,0,z],[6.5,0,z],.11,copper,scene);
      box(.42,.52,.54,6.48,0,z,darkMat,mechanics);
      rod([6.52,0,z],[7.22,0,z],.11,contactMat,scene);
    }
    const redWire=new THREE.MeshStandardMaterial({color:0xf43e4e,roughness:.48});
    const blueWire=new THREE.MeshStandardMaterial({color:0x258cff,roughness:.48});
    // Straight orthogonal runs; only the immediate 90-degree elbow is rounded.
    function wire(points,mat){
      const pts=points.map(p=>new THREE.Vector3(...p)),path=new THREE.CurvePath();let start=pts[0];
      for(let i=1;i<pts.length-1;i++){
        const p=pts[i],before=pts[i-1],after=pts[i+1];
        const r=Math.min(.14,p.distanceTo(before)*.25,p.distanceTo(after)*.25);
        const entry=p.clone().add(before.clone().sub(p).normalize().multiplyScalar(r));
        const leave=p.clone().add(after.clone().sub(p).normalize().multiplyScalar(r));
        path.add(new THREE.LineCurve3(start,entry));path.add(new THREE.QuadraticBezierCurve3(entry,p,leave));start=leave;
      }
      path.add(new THREE.LineCurve3(start,pts[pts.length-1]));
      const mesh=new THREE.Mesh(new THREE.TubeGeometry(path,180,.065,12,false),mat);scene.add(mesh);
    }
    // Route the red lead behind the blue one without crossing their horizontal runs.
    for(const sign of [-1,1]){
      const mat=sign>0?redWire:blueWire,z=sign*coilHalfWidth;
      const routeX=sign>0?7.78:8.2,routeZ=sign>0?4.59:5.05;
      wire([[7.22,0,z],[routeX,0,z],[routeX,-4.7,z],[routeX,-4.7,routeZ],[0,-4.7,routeZ]],mat);
      rod([0,-4.7,routeZ],[0,-4.48,routeZ],.08,contactMat,scene);
    }
    box(5.2,.15,1.9,0,-4.82,4.82,darkMat,bench);
    rod([0,-4.74,4.82],[0,-4.36,4.82],.22,contactMat,bench);
    // LED and voltmeter share one lower cabinet centered ahead of the rotor.
    const meterSwivel=new THREE.Group();meterSwivel.position.set(0,-4.42,4.82);scene.add(meterSwivel);
    box(5.0,2.10,.58,0,1.13,0,darkMat,meterSwivel);
    box(4.88,1.98,.055,0,1.13,.32,supportMaterial,meterSwivel);
    box(3.02,1.72,.09,.69,1.14,.38,contactMat,meterSwivel);
    const lampBezel=new THREE.Mesh(new THREE.CylinderGeometry(.45,.45,.12,40),contactMat);
    lampBezel.rotation.x=Math.PI/2;lampBezel.position.set(-1.74,1.15,.39);meterSwivel.add(lampBezel);
    const glassMat=new THREE.MeshStandardMaterial({color:0x254b38,emissive:0x55ff9b,emissiveIntensity:0,transparent:true,opacity:.85,roughness:.22});
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(.33,32,24),glassMat);bulb.scale.set(1,1,.72);bulb.position.set(-1.74,1.15,.57);meterSwivel.add(bulb);
    const glow=new THREE.PointLight(0x65ffad,0,4);glow.position.copy(bulb.position);meterSwivel.add(glow);
    const haloCanvas=document.createElement('canvas');haloCanvas.width=haloCanvas.height=128;
    const hc=haloCanvas.getContext('2d'),gradient=hc.createRadialGradient(64,64,0,64,64,64);gradient.addColorStop(0,'rgba(150,255,196,.9)');gradient.addColorStop(.25,'rgba(65,255,140,.4)');gradient.addColorStop(1,'rgba(65,255,140,0)');hc.fillStyle=gradient;hc.fillRect(0,0,128,128);
    const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(haloCanvas),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));halo.position.copy(bulb.position);halo.scale.set(1.6,1.6,1);meterSwivel.add(halo);
    const meterAngle=document.querySelector('#meterAngle'),meterAngleValue=document.querySelector('#meterAngleValue');
    function orientMeter(){meterSwivel.rotation.y=THREE.MathUtils.degToRad(+meterAngle.value);meterAngleValue.textContent=meterAngle.value+'°'}
    const meterAuto=document.querySelector('#meterAuto');
    function updateMeterFacing(){
      if(!meterAuto.checked)return;
      const dx=camera.position.x-meterSwivel.position.x,dz=camera.position.z-meterSwivel.position.z;
      if(Math.hypot(dx,dz)>.001)meterSwivel.rotation.y=Math.atan2(dx,dz);
      const degrees=Math.round(THREE.MathUtils.radToDeg(meterSwivel.rotation.y));if(meterAngle.value!==String(degrees)){meterAngle.value=degrees;meterAngleValue.textContent=degrees+'°'}
    }
    meterAuto.onchange=()=>{meterAngle.disabled=meterAuto.checked;if(meterAuto.checked)updateMeterFacing()};
    meterAngle.oninput=orientMeter;orientMeter();meterAuto.onchange();
    const meterCanvas=document.createElement('canvas');meterCanvas.width=640;meterCanvas.height=360;
    const meterContext=meterCanvas.getContext('2d'),meterTexture=new THREE.CanvasTexture(meterCanvas);
    const meter=new THREE.Mesh(new THREE.PlaneGeometry(2.75,1.55),new THREE.MeshBasicMaterial({map:meterTexture}));meter.position.set(.69,1.14,.431);meterSwivel.add(meter);
    let lastMeterText='',outputVoltage=0,outputPulse=0;
    function drawMeter(voltage){const text=(voltage<-.005?'−':voltage>.005?'+':'')+Math.abs(voltage).toFixed(2),key=text+mode.value;
      if(key===lastMeterText)return;lastMeterText=key;const q=meterContext;
      q.fillStyle='#101f2b';q.fillRect(0,0,640,360);q.strokeStyle='#52717c';q.lineWidth=8;q.strokeRect(4,4,632,352);
      q.textAlign='center';q.fillStyle='#a9bac5';q.font='24px sans-serif';q.fillText('OUTPUT VOLTMETER · '+(mode.value==='ac'?'AC':'DC'),320,53);
      q.fillStyle='#63ffc2';q.font='bold 92px monospace';q.fillText(text+' V',320,170);
      q.fillStyle='#223a43';q.fillRect(55,215,530,17);q.fillStyle='#63ffc2';q.fillRect(320,215,Math.min(Math.abs(voltage)/12,1)*265,17);if(voltage<0){q.fillStyle='#223a43';q.fillRect(320,215,265,17);q.fillStyle='#55baff';q.fillRect(320-Math.min(Math.abs(voltage)/12,1)*265,215,Math.min(Math.abs(voltage)/12,1)*265,17)}
      q.fillStyle='#92abb7';q.font='21px sans-serif';q.fillText('−12              0              +12',320,265);q.font='22px sans-serif';q.fillText('Illustrative scale · synchronized pulses',320,319);meterTexture.needsUpdate=true;
    }
    let running=false,rpm=36,maxAmplitude=Math.PI/4,inductionDegrees=16,last=performance.now(),microView=false;const speed=document.querySelector('#speed'),rpmOut=document.querySelector('#rpm'),toggle=document.querySelector('#toggle'),mode=document.querySelector('#mode'),amplitude=document.querySelector('#amplitude'),ampValue=document.querySelector('#ampValue');
    speed.oninput=()=>{rpm=+speed.value;rpmOut.textContent=rpm+' rpm'};amplitude.oninput=()=>{maxAmplitude=THREE.MathUtils.degToRad(+amplitude.value);ampValue.textContent=amplitude.value+'°'};
    const inductionWindow=document.querySelector('#inductionWindow'),windowValue=document.querySelector('#windowValue');
    inductionWindow.oninput=()=>{inductionDegrees=+inductionWindow.value;windowValue.textContent=inductionDegrees+'° (±'+(inductionDegrees/2)+'°)'};
    toggle.onclick=()=>{running=!running;toggle.textContent=running?'Pause':'Start'};document.querySelector('#labels').onchange=e=>labels.forEach(v=>v.visible=e.target.checked);
    const fieldButton=document.querySelector('#field');fieldButton.onclick=()=>{fieldLines.visible=!fieldLines.visible;fieldButton.classList.toggle('active',fieldLines.visible);fieldButton.textContent=fieldLines.visible?'Hide flux':'Show flux'};
    const microButton=document.querySelector('#micro');microButton.onclick=()=>{microView=!microView;microButton.classList.toggle('active',microView);microButton.textContent=microView?'Overview':'Microscopic view';if(microView){controls.target.set(.45,0,coilHalfWidth);camera.position.set(2.8,1.5,4.7)}else{restoreOverview()}};
    document.querySelector('#reset').onclick=()=>{microView=false;microButton.classList.remove('active');microButton.textContent='Microscopic view';restoreOverview()};
    function shortestTurn(from,to){return Math.atan2(Math.sin(to-from),Math.cos(to-from))}
    function inductionEnvelope(phase,totalDegrees){
      // Peaks at 90° and 270°. acos(abs(sin)) gives the nearest angular separation.
      const distance=Math.acos(Math.min(1,Math.abs(Math.sin(phase))));
      const half=totalDegrees*Math.PI/360,edge=half*.2;
      if(distance>=half)return 0;
      if(distance<=half-edge)return 1;
      const t=(half-distance)/edge;return t*t*(3-2*t);
    }
    function animate(now){if(!cinemaMode)requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;if(running){magnets.rotation.x+=rpm*Math.PI*2/60*dt}
      // Geometric visualization rule: a narrow window around each passage through XZ.
      // No longitudinal lag: both long bars pass all twelve positions at the same angle.
      const phase=magnets.rotation.x,carrier=Math.sin(phase);
      const pulse=running&&rpm>0?inductionEnvelope(phase,inductionDegrees):0;
      for(const c of compalphas){let flux;
        if(mode.value==='ac')flux=c.row>0?(carrier>=0?0:Math.PI):(carrier>=0?Math.PI:0);else flux=mode.value==='dc+'?0:Math.PI;
        let allowed=THREE.MathUtils.clamp(shortestTurn(c.initial,flux),-maxAmplitude,maxAmplitude);if(mode.value==='dc+')allowed=Math.abs(allowed);if(mode.value==='dc-')allowed=-Math.abs(allowed);
        // Direct angular response: no damping tail outside the induction window.
        c.current=c.initial+allowed*pulse;c.group.rotation.y=c.current;
      }
      // LED and illustrative voltage use exactly the same angular envelope as the Ca.
      outputPulse=running&&rpm>0?pulse*(rpm/120)*(maxAmplitude/(Math.PI/2)):0;
      outputVoltage=12*outputPulse*(mode.value==='ac'?Math.sign(carrier):mode.value==='dc+'?1:-1);
      const brightness=Math.min(1,outputPulse*2.8);
      glassMat.emissiveIntensity=brightness*4;glow.intensity=brightness*8;halo.material.opacity=brightness*.8;
      drawMeter(outputVoltage);
      controls.update();updateMeterFacing();faceFluxArrows();renderer.render(scene,camera)}
    if(cinemaMode){
      const target=new THREE.Vector3().fromArray(INITIAL_VIEW.target),distance=camera.position.distanceTo(target);
      controls.enableDamping=false;
      window.MeronicCinema={renderAt(shot,out){
        const w=out.canvas.width,h=out.canvas.height;
        if(renderer.domElement.width!==w||renderer.domElement.height!==h){renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}
        const r=distance*shot.zoom,p=shot.pitch,y=shot.yaw;
        controls.target.copy(target);camera.position.set(r*Math.cos(p)*Math.sin(y),r*Math.sin(p),r*Math.cos(p)*Math.cos(y)).add(target);
        camera.lookAt(target);if(shot.panX||shot.panY){const shift=new THREE.Vector3(shot.panX||0,shot.panY||0,0).multiplyScalar(r*.7).applyQuaternion(camera.quaternion);camera.position.add(shift);controls.target.add(shift);}
        running=shot.motion!==false;mode.value=shot.mode;rpm=shot.rpm??36;maxAmplitude=(shot.amplitude??45)*Math.PI/180;
        magnets.rotation.x=(shot.motionCycles??(shot.time*rpm/60))*Math.PI*2;
        const now=performance.now();last=now;animate(now);out.drawImage(renderer.domElement,0,0,w,h);
      }};
    }else requestAnimationFrame(animate);
    addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
  