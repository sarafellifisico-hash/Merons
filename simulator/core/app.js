(()=>{
  "use strict";
  const workspaces=[
    {id:"builder",scene:"builder",mode:"build",name:"Meronic Builder",group:"Structure",original:"merons-rot-int.html"},
    {id:"magnetism-gravity",scene:"builder",mode:"magnet-gravity",name:"Magnetism & Gravity",group:"Structure",original:"merons-rot-int.html"},
    {id:"body-editor",scene:"builder",mode:"body-editor",name:"Body Editor",group:"Structure",original:"merons-rot-int.html"},
    {id:"rotating",scene:"rotating",name:"Rotating Interaction",group:"Interaction",original:"comp-rot-int.html"},
    {id:"cyclical",scene:"cyclical",name:"Cyclic Interaction",group:"Interaction",original:"comp-cyc-int.html"},
    {id:"diagrams",scene:"diagrams",name:"CI Diagrams",group:"Interaction",original:"comp-cyc-diag.html"},
    {id:"double-slit",scene:"double-slit",name:"Double Slit",group:"Experiments",original:"comp-interf-cyc.html"},
    {id:"current",scene:"current",name:"Cyclic Current",group:"Experiments",original:"comp-cyc-cur.html"}
  ];
  const $=id=>document.getElementById(id),stage=$("stage"),tabs=$("tabs"),mobile=$("mobile-workspace");
  const aliases={"compalpha-ri":"rotating","laboratory":"diagrams","magnet-gravity":"magnetism-gravity"};
  const lookup=id=>workspaces.find(w=>w.id===(aliases[id]||id))||workspaces[0];
  let active=lookup(location.hash.slice(1)),paused=false,warningTimeout,loadTimeout;
  const scenes=new Map();
  let recorder=null,stream=null,chunks=[],recStart=0,recPausedAt=0,recPausedTime=0,timer=null,recPending=false;
  let orderedGroup="";
  for(const w of workspaces){
    if(orderedGroup&&orderedGroup!==w.group){const separator=document.createElement("span");separator.className="split";separator.setAttribute("aria-hidden","true");tabs.append(separator);}
    orderedGroup=w.group;
    const b=document.createElement("button");b.type="button";b.id="tab-"+w.id;b.textContent=w.name;b.dataset.id=w.id;b.setAttribute("role","tab");b.setAttribute("aria-controls","stage");
    b.addEventListener("click",()=>activate(w.id));
    b.addEventListener("keydown",e=>{
      const i=workspaces.indexOf(w),n=workspaces.length;
      const next=e.key==="ArrowRight"?(i+1)%n:e.key==="ArrowLeft"?(i+n-1)%n:e.key==="Home"?0:e.key==="End"?n-1:-1;
      if(next>=0){e.preventDefault();activate(workspaces[next].id);$("tab-"+workspaces[next].id).focus();}
    });tabs.append(b);
    const option=new Option(w.name,w.id);mobile.add(option);
  }
  mobile.addEventListener("change",()=>activate(mobile.value));
  function post(entry,message){if(entry?.frame.contentWindow)entry.frame.contentWindow.postMessage(message,location.origin);}
  function warn(message){clearTimeout(warningTimeout);$("warning").textContent=message;$("warning").hidden=false;warningTimeout=setTimeout(()=>$("warning").hidden=true,6500);}
  function setState(text,kind){$("state-text").textContent=text;$("state-light").className="state-light "+kind;}
  function status(){
    const entry=scenes.get(active.scene);
    if(recorder?.state==="recording"){setState("Recording current selection","recording");return;}
    if(recorder?.state==="paused"){setState("Recording paused","paused");return;}
    if(!entry?.ready){setState("Loading "+active.name,"");return;}
    if(entry.issue){setState("Renderer unavailable · "+active.name,"paused");return;}
    if(paused){setState("Scene paused","paused");return;}
    setState("Ready · "+active.name,"ready");
  }
  function updateUi(push){
    for(const w of workspaces){const b=$("tab-"+w.id),selected=w.id===active.id;b.setAttribute("aria-selected",String(selected));b.tabIndex=selected?0:-1;}
    mobile.value=active.id;$("category").textContent=active.group;$("scene-title").textContent=active.name;
    $("original").href="../"+active.original;
    document.title=active.name+" — TUIDG Meronic Simulator";
    stage.setAttribute("aria-labelledby","tab-"+active.id);
    if(push&&location.hash!=="#"+active.id)history.replaceState(null,"","#"+active.id);
    status();
  }
  function syncLifecycle(){
    for(const [id,entry] of scenes){
      const isActive=id===active.scene;entry.frame.hidden=!isActive;entry.frame.setAttribute("aria-hidden",String(!isActive));entry.frame.tabIndex=isActive?0:-1;
      post(entry,{type:"TUIDG_TAB_ACTIVE",active:isActive&&!paused&&!document.hidden});
      post(entry,{type:"MERONIC_SHARED_RECORDING",active:!!recorder&&recorder.state!=="inactive"});
    }
  }
  function selectMode(entry){
    if(entry?.ready&&!entry.issue&&active.scene==="builder")post(entry,{type:"MERONIC_SELECT_MODE",mode:active.mode});
  }
  function showRendererState(entry){
    const issue=entry?.issue;
    $("renderer-notice").hidden=!issue;
    $("animation").disabled=!!issue;
    if(issue){
      $("renderer-title").textContent=issue==="webgl"?"WebGL unavailable":"Scene renderer unavailable";
      $("renderer-message").textContent=issue==="webgl"?"This browser could not initialize the 3D renderer. Use a WebGL-enabled browser, or try the 2D workspaces below.":"The scene could not initialize. Try restarting it or opening its original simulator from More.";
    }
  }
  $("open-diagrams").addEventListener("click",()=>activate("diagrams"));
  $("open-double-slit").addEventListener("click",()=>activate("double-slit"));
  function hideVeil(){clearTimeout(loadTimeout);$("veil").hidden=true;}
  function showVeil(){
    clearTimeout(loadTimeout);$("veil").hidden=false;$("veil").lastElementChild.textContent="Loading "+active.name+"…";
    const id=active.scene;
    loadTimeout=setTimeout(()=>{if(active.scene===id){$("veil").hidden=true;warn("This scene is taking longer to load. Use More → Open original simulator if its renderer is unavailable.");}},12000);
  }
  function mount(scene){
    const frame=document.createElement("iframe");
    frame.className="scene";frame.title=workspaces.find(w=>w.scene===scene).name;frame.src="./scenes/"+scene+".html?v=1.0.1";frame.allow="fullscreen";frame.setAttribute("allowfullscreen","");
    const entry={frame,ready:false};scenes.set(scene,entry);
    frame.addEventListener("load",()=>{if(scenes.get(scene)!==entry)return;post(entry,{type:"MERONIC_PING"});syncLifecycle();});
    stage.prepend(frame);return entry;
  }
  function activate(id,options={}){
    const next=lookup(id),changed=next.scene!==active.scene;
    active=next;
    if(changed)paused=false;
    let entry=scenes.get(active.scene);
    if(!entry)entry=mount(active.scene);
    showRendererState(entry);
    if(entry.ready){hideVeil();if(!options.fromChild)selectMode(entry);}else showVeil();
    syncLifecycle();updateUi(options.hash!==false);
    $("animation").textContent=paused?"Resume scene":"Pause scene";$("animation").setAttribute("aria-pressed",String(paused));
  }
  window.addEventListener("message",event=>{
    if(event.origin!==location.origin||!event.data||typeof event.data.type!=="string")return;
    const found=[...scenes.entries()].find(([,e])=>event.source===e.frame.contentWindow);
    if(!found)return;
    const [id,entry]=found,data=event.data;
    if(data.type==="MERONIC_READY"){
      entry.ready=true;entry.issue=data.issue||"";
      syncLifecycle();
      if(id===active.scene){hideVeil();showRendererState(entry);selectMode(entry);$("core-version").textContent="Geometry core "+data.core;status();}
    }else if(data.type==="MERONIC_MODE"&&id===active.scene&&id==="builder"){
      const matching=workspaces.find(w=>w.scene==="builder"&&w.mode===data.mode);
      if(matching&&matching.id!==active.id)activate(matching.id,{fromChild:true});
    }else if(data.type==="MERONIC_WARNING"&&id===active.scene)warn(data.message);
    else if(data.type==="MERONIC_SHORTCUT"&&id===active.scene)shortcut(data.key);
  });
  window.addEventListener("hashchange",()=>activate(location.hash.slice(1),{hash:false}));
  document.addEventListener("visibilitychange",syncLifecycle);
  $("animation").addEventListener("click",()=>{
    if(scenes.get(active.scene)?.issue)return;
    paused=!paused;$("animation").textContent=paused?"Resume scene":"Pause scene";$("animation").setAttribute("aria-pressed",String(paused));syncLifecycle();status();
  });
  $("restart").addEventListener("click",()=>{
    $("more").open=false;
    if(!confirm("Restart this workspace? Unsaved changes in this scene will be lost."))return;
    const entry=scenes.get(active.scene);entry?.frame.remove();scenes.delete(active.scene);paused=false;activate(active.id); 
  });
  $("release").addEventListener("click",()=>{
    $("more").open=false;const inactive=[...scenes.entries()].filter(([id])=>id!==active.scene);
    if(!inactive.length){warn("There are no inactive scenes to release.");return;}
    if(!confirm("Release "+inactive.length+" inactive scene(s)? Their unsaved scene settings will be reset."))return;
    for(const [id,e] of inactive){e.frame.remove();scenes.delete(id);}
    warn("Inactive renderer resources released.");
  });
  $("copy-link").addEventListener("click",async()=>{
    $("more").open=false;
    try{await navigator.clipboard.writeText(location.href);warn("Workspace link copied.");}catch{warn("Copy the current address from your browser.");}
  });
  $("fullscreen").addEventListener("click",async()=>{
    try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen();}catch{warn("Fullscreen is not available in this browser.");}
  });
  document.addEventListener("fullscreenchange",()=>{$("fullscreen").textContent=document.fullscreenElement?"Exit full screen":"Full screen";});
  document.addEventListener("pointerdown",e=>{if($("more").open&&!$("more").contains(e.target))$("more").open=false;});
  function mmss(ms){const n=Math.max(0,Math.floor(ms/1000));return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");}
  let lastSharedRecording=false;
  function refreshRecording(){
    const started=recorder&&recorder.state!=="inactive";const isPaused=recorder?.state==="paused";
    if(lastSharedRecording!==!!started){lastSharedRecording=!!started;for(const entry of scenes.values())post(entry,{type:"MERONIC_SHARED_RECORDING",active:!!started});}
    $("record").disabled=recPending;$("record").setAttribute("aria-pressed",String(!!started));
    $("record-label").textContent=recPending?"Choose tab…":started?(isPaused?"Resume rec.":"Pause rec."):"Record";
    $("stop").hidden=!started;$("record-timer").hidden=!started;
    if(started)$("record-timer").textContent=mmss((recPausedAt||performance.now())-recStart-recPausedTime);
    status();
  }
  function stopRecording(){if(recorder&&recorder.state!=="inactive")recorder.stop();}
  async function startOrToggleRecording(){
    if(recPending)return;
    if(recorder?.state==="recording"){
      recorder.pause();recPausedAt=performance.now();refreshRecording();return;
    }
    if(recorder?.state==="paused"){
      recorder.resume();recPausedTime+=performance.now()-recPausedAt;recPausedAt=0;refreshRecording();return;
    }
    if(!navigator.mediaDevices?.getDisplayMedia||!window.MediaRecorder){
      warn("Tab capture is unavailable here. Use the native Capture panel in Meronic Builder.");return;
    }
    recPending=true;refreshRecording();
    try{
      stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:30,max:60}},audio:false,preferCurrentTab:true});
      const supported=["video/webm;codecs=vp9","video/webm;codecs=vp8","video/mp4"].find(v=>MediaRecorder.isTypeSupported(v));
      const recording=new MediaRecorder(stream,supported?{mimeType:supported,videoBitsPerSecond:8_000_000}:{});
      recorder=recording;chunks=[];recStart=performance.now();recPausedAt=0;recPausedTime=0;
      const workspace=active.id;
      recording.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recording.onstop=()=>{
        const mime=recording.mimeType||"video/webm",ext=mime.includes("mp4")?"mp4":"webm";
        const blob=new Blob(chunks,{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="TUIDG-"+workspace+"-"+new Date().toISOString().replace(/[:.]/g,"-")+"."+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
        stream?.getTracks().forEach(t=>t.stop());stream=null;recorder=null;chunks=[];clearInterval(timer);refreshRecording();
      };
      recording.onerror=()=>{warn("Recording interrupted.");stopRecording();};
      stream.getVideoTracks()[0]?.addEventListener("ended",stopRecording,{once:true});
      recording.start(1000);timer=setInterval(refreshRecording,250);
    }catch(error){stream?.getTracks().forEach(t=>t.stop());stream=null;recorder=null;warn(error.name==="NotAllowedError"?"Recording cancelled or permission denied.":"Recording unavailable: "+error.message);}
    finally{recPending=false;refreshRecording();}
  }
  $("record").addEventListener("click",startOrToggleRecording);$("stop").addEventListener("click",stopRecording);
  function shortcut(code){if(code==="ArrowRight"){if(recorder?.state==="paused"||recorder?.state==="recording")startOrToggleRecording();else $("animation").click();}if(code==="ArrowDown"&&recorder)stopRecording();}
  document.addEventListener("keydown",e=>{
    if(e.target?.closest?.("input,textarea,select,[contenteditable=true]")||!e.ctrlKey||e.shiftKey||e.altKey||e.metaKey)return;
    if(e.code==="ArrowRight"||e.code==="ArrowDown"){e.preventDefault();shortcut(e.code);}
  });
  window.addEventListener("beforeunload",()=>stream?.getTracks().forEach(t=>t.stop()));
  activate(active.id);
})();
