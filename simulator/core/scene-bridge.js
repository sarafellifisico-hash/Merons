/* Each established renderer runs in its own browsing context. The bridge
   provides a common lifecycle and direct workspace navigation without
   changing the scene's experimental equations or camera controls. */
(()=>{
  "use strict";
  const embedded=window.parent!==window;
  if(!embedded)return;
  const scene=document.body.dataset.tuidgSimulator||location.pathname.split('/').pop().replace('.html','');
  const send=(type,payload={})=>parent.postMessage({type,scene,...payload},location.origin);
  let ready=false;
  let renderIssue="";
  let lastMode="";
  function selectedBuilderMode(){
    const selected=document.querySelector('[data-builder-mode][aria-pressed="true"]');
    return selected?.dataset.builderMode||"build";
  }
  function reportMode(){
    if(scene!=="builder")return;
    const mode=selectedBuilderMode();
    if(mode===lastMode)return;
    lastMode=mode;
    send("MERONIC_MODE",{mode});
  }
  function selectBuilderMode(mode){
    if(scene!=="builder"||!["build","magnet-gravity","body-editor"].includes(mode))return;
    const button=document.querySelector('[data-builder-mode="'+mode+'"]');
    if(button){if(mode!==selectedBuilderMode())button.click();reportMode();}
    else send("MERONIC_WARNING",{message:"The selected workspace is not yet available."});
  }
  window.addEventListener("message",event=>{
    if(event.source!==parent||event.origin!==location.origin)return;
    const data=event.data;
    if(!data||typeof data.type!=="string")return;
    if(data.type==="MERONIC_SHARED_RECORDING")window.__MERONIC_SHARED_RECORDING__=!!data.active;
    if(data.type==="MERONIC_SELECT_MODE")selectBuilderMode(data.mode);
    if(data.type==="MERONIC_PING"&&ready)send("MERONIC_READY",{core:MeronicCore.version,issue:renderIssue});
  });
  document.addEventListener("keydown",event=>{
    const t=event.target;
    if(t?.closest?.("input,textarea,select,[contenteditable=true]"))return;
    if(!event.ctrlKey||event.altKey||event.metaKey||event.shiftKey)return;
    if(event.code==="ArrowRight"||event.code==="ArrowDown"){
      // The Builder's existing native high-resolution recording shortcuts
      // have priority while its own recording is active.
      const nativeStatus=document.querySelector("#recordStatus");
      if(scene==="builder"&&!window.__MERONIC_SHARED_RECORDING__)return;
      if(nativeStatus?.classList.contains("recording")&&!window.__MERONIC_SHARED_RECORDING__)return;
      event.preventDefault();event.stopImmediatePropagation();
      send("MERONIC_SHORTCUT",{key:event.code});
    }
  },true);
  function loaded(){
    ready=true;
    renderIssue=window.__MERONIC_SCENE_DIAGNOSTIC__||"";
    if(document.querySelector("#fallback.visible"))renderIssue="webgl";
    // Some foreign libraries report only a generic script error. Detect
    // the absent 3D renderer without requesting a new WebGL context.
    if(["builder","current"].includes(scene)&&!document.querySelector("canvas"))renderIssue=renderIssue||"renderer";
    if(scene==="builder"){
      lastMode=selectedBuilderMode();
      const nav=document.querySelector(".builder-mode-switch");
      if(nav)new MutationObserver(reportMode).observe(nav,{subtree:true,attributes:true,attributeFilter:["aria-pressed"],childList:true});
    }
    send("MERONIC_READY",{core:MeronicCore.version,issue:renderIssue});
  }
  if(document.readyState==="complete")loaded();else addEventListener("load",loaded,{once:true});
})();
