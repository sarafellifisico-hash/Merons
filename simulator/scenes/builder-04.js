
const OrbitControls = THREE.OrbitControls;
const cinemaMode = new URLSearchParams(location.search).has("cinema");
let cinemaGrowthMode = false;
let cinemaFlightMode = false;

const wrap = document.getElementById('canvas-wrap');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020208);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 10000); // Increased far clipping plane
camera.position.set(8, -7, 6);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(cinemaMode ? 1 : Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputEncoding = THREE.sRGBEncoding;
wrap.appendChild(renderer.domElement);

// Screen-space title cards are rendered by WebGL so they are present in both
// the live preview and the recording-only canvas.
const cinematicOverlayScene = new THREE.Scene();
const cinematicOverlayCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
cinematicOverlayCamera.position.z = 1;
const cinematicTitleCanvas = document.createElement('canvas');
cinematicTitleCanvas.width = 1600;
cinematicTitleCanvas.height = 200;
const cinematicTitleContext = cinematicTitleCanvas.getContext('2d');
const cinematicTitleTexture = new THREE.CanvasTexture(cinematicTitleCanvas);
cinematicTitleTexture.encoding = THREE.sRGBEncoding;
cinematicTitleTexture.generateMipmaps = false;
cinematicTitleTexture.minFilter = THREE.LinearFilter;
cinematicTitleTexture.magFilter = THREE.LinearFilter;
const cinematicTitleSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: cinematicTitleTexture,
  transparent: true,
  depthTest: false,
  depthWrite: false,
  toneMapped: false
}));
cinematicTitleSprite.visible = false;
cinematicTitleSprite.renderOrder = 10000;
cinematicOverlayScene.add(cinematicTitleSprite);
let currentCinematicTitle = '';

function roundedCanvasRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width * .5, height * .5);
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
}

function setCinematicTitle(title = '') {
  const cleanTitle = String(title || '').trim();
  if (cleanTitle === currentCinematicTitle) return;
  currentCinematicTitle = cleanTitle;
  cinematicTitleContext.clearRect(0, 0, cinematicTitleCanvas.width, cinematicTitleCanvas.height);
  cinematicTitleSprite.visible = Boolean(cleanTitle);
  if (!cleanTitle) {
    cinematicTitleTexture.needsUpdate = true;
    return;
  }
  if(cleanTitle.length>100){
    const ctx=cinematicTitleContext,width=cinematicTitleCanvas.width;
    ctx.font='600 28px "Instrument Sans", Arial, sans-serif';
    const lines=[];let line='';
    cleanTitle.split(/\s+/).forEach(word=>{const next=line?line+' '+word:word;if(ctx.measureText(next).width>820&&line){lines.push(line);line=word;}else line=next;});if(line)lines.push(line);
    const lineHeight=33,height=lines.length*lineHeight+24,y=10;
    roundedCanvasRect(ctx,(width-870)/2,y,870,height,16);
    ctx.fillStyle='rgba(8,20,34,.94)';ctx.fill();ctx.strokeStyle='rgba(132,204,229,.55)';ctx.lineWidth=1.2;ctx.stroke();
    ctx.fillStyle='#eef8ff';ctx.textAlign='center';ctx.textBaseline='middle';
    lines.forEach((text,i)=>ctx.fillText(text,width/2,y+12+lineHeight*(i+.5)));
    cinematicTitleTexture.needsUpdate=true;return;
  }
  // === CAIXAS MENORES E PROPORCIONAIS - Ajuste solicitado ===
  let fontSize = 38;
  cinematicTitleContext.font = `800 ${fontSize}px "Instrument Sans", Arial, sans-serif`;
  while (fontSize > 20 && cinematicTitleContext.measureText(cleanTitle).width > 760) {
    fontSize -= 1;
    cinematicTitleContext.font = `800 ${fontSize}px "Instrument Sans", Arial, sans-serif`;
  }
  const textWidth = cinematicTitleContext.measureText(cleanTitle).width;
  const boxWidth = Math.min(860, textWidth + 44);
  const boxX = (cinematicTitleCanvas.width - boxWidth) * .5;
  const boxY = 66;
  const boxHeight = 52;
  const gradient = cinematicTitleContext.createLinearGradient(boxX, boxY, boxX + boxWidth, boxY);
  gradient.addColorStop(0, 'rgba(5, 12, 19, .91)');
  gradient.addColorStop(.5, 'rgba(12, 26, 42, .94)');
  gradient.addColorStop(1, 'rgba(5, 12, 19, .91)');
  roundedCanvasRect(cinematicTitleContext, boxX, boxY, boxWidth, boxHeight, 16);
  cinematicTitleContext.fillStyle = gradient;
  cinematicTitleContext.fill();
  cinematicTitleContext.strokeStyle = 'rgba(132, 204, 229, .28)';
  cinematicTitleContext.lineWidth = 1.2;
  cinematicTitleContext.stroke();
  cinematicTitleContext.textAlign = 'center';
  cinematicTitleContext.textBaseline = 'middle';
  cinematicTitleContext.shadowColor = 'rgba(0, 0, 0, .75)';
  cinematicTitleContext.shadowBlur = 8;
  cinematicTitleContext.fillStyle = '#eef8ff';
  cinematicTitleContext.fillText(cleanTitle, cinematicTitleCanvas.width * .5, boxY + boxHeight * .5 + 1);
  cinematicTitleContext.shadowBlur = 0;
  cinematicTitleTexture.needsUpdate = true;
}

function renderCinematicOverlay(targetRenderer, width, height) {
  if (!cinematicTitleSprite.visible) return;
  const aspect = Math.max(0.1, width / Math.max(1, height));
  const spriteWidth = 0.88;
  const spriteHeight = spriteWidth * aspect * cinematicTitleCanvas.height / cinematicTitleCanvas.width;
  cinematicTitleSprite.scale.set(spriteWidth, spriteHeight, 1);
  // Caixa menor e melhor posicionada - topo com margem segura
  cinematicTitleSprite.position.set(0, .84 - spriteHeight * .5, 0);
  const previousAutoClear = targetRenderer.autoClear;
  targetRenderer.autoClear = false;
  targetRenderer.clearDepth();
  targetRenderer.render(cinematicOverlayScene, cinematicOverlayCamera);
  targetRenderer.autoClear = previousAutoClear;
}

function renderSceneWithCinematicOverlay(targetRenderer, viewCamera, width, height) {
  syncAuxCIWidths(targetRenderer, viewCamera);
  targetRenderer.render(scene, viewCamera);
  renderCinematicOverlay(targetRenderer, width, height);
}

const startRecordingBtn = document.getElementById('startRecording');
const startFacebookRecordingBtn = document.getElementById('startFacebookRecording');
const stopRecordingBtn = document.getElementById('stopRecording');
const recordStatus = document.getElementById('recordStatus');
const recordStatusText = document.getElementById('recordStatusText');
const recordTimer = document.getElementById('recordTimer');
const RECORDING_PROFILES = Object.freeze({
  master: Object.freeze({
    key: 'master',
    label: 'Master 16:9',
    fileLabel: 'master-16x9',
    width: 2560,
    height: 1440,
    fps: 30,
    videoBitsPerSecond: 60000000,
    videoKeyFrameIntervalDuration: 1000,
    previewFps: 10,
    ciLineWidth: 1.35,
    ciOpacityBoost: [1.00, 1.00, 1.08, 1.10, 1.12, 1.15],
    cameraDistanceMultiplier: 1,
    mimeTypes: [
      'video/webm;codecs=vp9',
      'video/mp4;codecs=avc1.640028',
      'video/mp4;codecs=avc1.4D4028',
      'video/mp4;codecs=avc1.42E01E',
      'video/webm;codecs=vp8',
      'video/webm'
    ]
  }),
  facebook: Object.freeze({
    key: 'facebook',
    label: 'Facebook Reel 9:16',
    fileLabel: 'facebook-reel-9x16',
    width: 1080,
    height: 1920,
    fps: 30,
    videoBitsPerSecond: 30000000,
    videoKeyFrameIntervalDuration: 1000,
    previewFps: 10,
    ciLineWidth: 1.75,
    ciOpacityBoost: [1.00, 1.02, 1.12, 1.18, 1.24, 1.30],
    // Preserve a useful square central composition while leaving vertical
    // breathing room for the Facebook interface and captions.
    cameraDistanceMultiplier: 1.75,
    mimeTypes: [
      'video/mp4;codecs=avc1.640028',
      'video/mp4;codecs=avc1.4D4028',
      'video/mp4;codecs=avc1.42E01E',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ]
  })
});
let mediaRecorder = null;
let recordedChunks = [];
let recordingTimerId = null;
let recordingStartedAt = 0;
let recordingPausedAt=0,recordingPausedDuration=0;
let activeRecordingProfile = null;
let recordingCanvas = null;
let recordingRenderer = null;
let recordingCamera = null;
let recordingStream = null;
let lastRecordingFrameTime = 0;
let lastRecordingPreviewTime = 0;
let recordingWideLinesSupported = true;

function createConfiguredMediaRecorder(stream, profile) {
  const createRecorder = mimeType => {
    const options = {
      videoBitsPerSecond: profile.videoBitsPerSecond,
      videoKeyFrameIntervalDuration: profile.videoKeyFrameIntervalDuration
    };
    if (mimeType) options.mimeType = mimeType;
    try {
      return new MediaRecorder(stream, options);
    } catch (_) {
      // Older MediaRecorder implementations may reject the keyframe hint.
      delete options.videoKeyFrameIntervalDuration;
      try { return new MediaRecorder(stream, options); }
      catch (_) { return null; }
    }
  };

  for (const mimeType of profile.mimeTypes) {
    if (!MediaRecorder.isTypeSupported(mimeType)) continue;
    const recorder = createRecorder(mimeType);
    if (recorder) {
      return {
        recorder,
        mimeType
      };
    }
  }
  const fallbackRecorder = createRecorder('');
  if (!fallbackRecorder) throw new Error('No compatible video encoder was found.');
  return {
    recorder: fallbackRecorder,
    mimeType: ''
  };
}

function formatRecordingTime(milliseconds) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function updateRecordingTimer() {
  recordTimer.textContent = formatRecordingTime((recordingPausedAt||performance.now()) - recordingStartedAt - recordingPausedDuration);
}

function setRecordingUi(isRecording) {
  startRecordingBtn.disabled = isRecording;
  startFacebookRecordingBtn.disabled = isRecording;
  stopRecordingBtn.disabled = !isRecording;
  document.getElementById('pauseRecording').disabled=!isRecording;
  document.getElementById('pauseRecording').textContent='Ⅱ Pause recording';
  recordStatus.classList.toggle('recording', isRecording);
  recordStatusText.textContent = isRecording && activeRecordingProfile
    ? `Recording ${activeRecordingProfile.label}`
    : 'Ready to record';
}

function downloadRecording(blob, mimeType, profile) {
  const extension = mimeType.includes('mp4') ? 'mp4' : 'webm';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `meronic-builder-${profile.fileLabel}-${stamp}.${extension}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function cleanupRecordingRenderer() {
  if (recordingStream) recordingStream.getTracks().forEach(track => track.stop());
  recordingStream = null;
  releaseRecordingWideCIMeshes();
  if (recordingRenderer) {
    recordingRenderer.dispose();
    if (recordingRenderer.forceContextLoss) recordingRenderer.forceContextLoss();
  }
  recordingRenderer = null;
  recordingCamera = null;
  recordingCanvas = null;
  activeRecordingProfile = null;
  lastRecordingFrameTime = 0;
  lastRecordingPreviewTime = 0;
  recordingWideLinesSupported = true;
}

function createRecordingRenderer(profile) {
  cleanupRecordingRenderer();
  recordingCanvas = document.createElement('canvas');
  recordingCanvas.width = profile.width;
  recordingCanvas.height = profile.height;
  recordingRenderer = new THREE.WebGLRenderer({
    canvas: recordingCanvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  });
  recordingRenderer.setPixelRatio(1);
  recordingRenderer.setSize(profile.width, profile.height, false);
  recordingRenderer.outputEncoding = renderer.outputEncoding;
  recordingRenderer.toneMapping = renderer.toneMapping;
  recordingRenderer.toneMappingExposure = renderer.toneMappingExposure;
  recordingWideLinesSupported = recordingRenderer.capabilities.isWebGL2 ||
    recordingRenderer.extensions.has('ANGLE_instanced_arrays');
  recordingCamera = camera.clone();
  recordingCamera.aspect = profile.width / profile.height;
  recordingCamera.updateProjectionMatrix();
}

function beginMediaRecording(profileKey = 'master') {
  const profile = RECORDING_PROFILES[profileKey] || RECORDING_PROFILES.master;
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
    recordStatusText.textContent = 'Recording is not supported by this browser';
    return false;
  }

  try {
    createRecordingRenderer(profile);
    activeRecordingProfile = profile;
    // Warm the dedicated WebGL context before encoding begins so shader
    // compilation cannot blur or stall the first recorded transition.
    renderRecordingFrame(performance.now(), true);
    recordingStream = recordingCanvas.captureStream(profile.fps);
    recordedChunks = [];
    const configuredRecorder = createConfiguredMediaRecorder(recordingStream, profile);
    const recorder = configuredRecorder.recorder;
    const mimeType = configuredRecorder.mimeType;
    mediaRecorder = recorder;

    recorder.addEventListener('dataavailable', event => {
      if (event.data && event.data.size > 0) recordedChunks.push(event.data);
    });

    recorder.addEventListener('stop', () => {
      clearInterval(recordingTimerId);
      recordingTimerId = null;
      const finishedProfile = activeRecordingProfile || profile;
      const actualMimeType = recorder.mimeType || mimeType || 'video/webm';
      const blob = new Blob(recordedChunks, { type: actualMimeType });
      if (mediaRecorder === recorder) mediaRecorder = null;
      recordedChunks = [];
      cleanupRecordingRenderer();
      setRecordingUi(false);
      recordStatusText.textContent = blob.size > 0
        ? `${finishedProfile.label} saved`
        : 'No video data was generated';
      if (blob.size > 0) downloadRecording(blob, actualMimeType, finishedProfile);
    });

    recorder.addEventListener('error', event => {
      clearInterval(recordingTimerId);
      recordingTimerId = null;
      if (mediaRecorder === recorder) mediaRecorder = null;
      cleanupRecordingRenderer();
      setRecordingUi(false);
      const message = `Recording error: ${event.error?.message || 'unknown error'}`;
      recordStatusText.textContent = message;
      cancelScriptPlayback(message);
    });

    recorder.addEventListener('pause',()=>{recordingPausedAt=performance.now();document.getElementById('pauseRecording').textContent='▶ Resume recording';recordStatusText.textContent='Recording paused';recordStatus.classList.remove('recording');updateRecordingTimer();});
    recorder.addEventListener('resume',()=>{recordingPausedDuration+=performance.now()-recordingPausedAt;recordingPausedAt=0;document.getElementById('pauseRecording').textContent='Ⅱ Pause recording';recordStatusText.textContent='Recording '+profile.label;recordStatus.classList.add('recording');});
    recordingPausedAt=0;recordingPausedDuration=0;
    recorder.start(1000);
    recordingStartedAt = performance.now();
    recordTimer.textContent = '00:00';
    recordingTimerId = setInterval(updateRecordingTimer, 250);
    setRecordingUi(true);
    return true;
  } catch (error) {
    mediaRecorder = null;
    cleanupRecordingRenderer();
    setRecordingUi(false);
    recordStatusText.textContent = `Could not start: ${error.message}`;
    return false;
  }
}

startRecordingBtn.addEventListener('click', () => beginMediaRecording('master'));
startFacebookRecordingBtn.addEventListener('click', () => beginMediaRecording('facebook'));

stopRecordingBtn.addEventListener('click', () => {
  cancelScriptPlayback('Recording stopped.');
  if (mediaRecorder && ['recording','paused'].includes(mediaRecorder.state)) {
    stopRecordingBtn.disabled = true;
    recordStatusText.textContent = 'Finishing video';
    mediaRecorder.stop();
  }
});

// Recorder shortcuts are independent of animation and camera controls.
function toggleRecordingPause(){
  if(!mediaRecorder){beginMediaRecording(document.getElementById('keyboardRecordingProfile').value);return;}
  if(mediaRecorder.state==='recording')mediaRecorder.pause();else if(mediaRecorder.state==='paused')mediaRecorder.resume();
}
document.getElementById('pauseRecording').onclick=toggleRecordingPause;
const defaultRecordingKeys={toggle:{code:'ArrowRight',ctrl:true,alt:false,shift:false,meta:false},stop:{code:'ArrowDown',ctrl:true,alt:false,shift:false,meta:false}};
let recordingKeys=JSON.parse(JSON.stringify(defaultRecordingKeys)),recordKeyCapture=null;
try{const saved=JSON.parse(localStorage.getItem('meronicRecordingKeysV1'));if(saved&&['toggle','stop'].every(k=>saved[k]&&typeof saved[k].code==='string'))recordingKeys=saved;}catch(_){}
function recordingKeyLabel(key){return [key.ctrl?'Ctrl':null,key.alt?'Alt':null,key.shift?'Shift':null,key.meta?'Meta':null,({ArrowRight:'→',ArrowDown:'↓',ArrowLeft:'←',ArrowUp:'↑'})[key.code]||key.code.replace(/^Key/,'')].filter(Boolean).join(' + ');}
function refreshRecordingKeys(){document.getElementById('recordToggleKey').textContent=recordingKeyLabel(recordingKeys.toggle)+' · Start / pause / resume';document.getElementById('recordStopKey').textContent=recordingKeyLabel(recordingKeys.stop)+' · Finish';}
function matchesRecordingKey(e,key){return e.code===key.code&&e.ctrlKey===!!key.ctrl&&e.altKey===!!key.alt&&e.shiftKey===!!key.shift&&e.metaKey===!!key.meta;}
[['recordToggleKey','toggle'],['recordStopKey','stop']].forEach(([id,action])=>document.getElementById(id).onclick=()=>{recordKeyCapture=action;document.getElementById('recordKeysHint').textContent='Press the new shortcut; Esc cancels.';});
document.getElementById('recordKeysReset').onclick=()=>{recordingKeys=JSON.parse(JSON.stringify(defaultRecordingKeys));recordKeyCapture=null;try{localStorage.removeItem('meronicRecordingKeysV1');}catch(_){}refreshRecordingKeys();document.getElementById('recordKeysHint').textContent='Default shortcuts restored.';};
document.addEventListener('keydown',e=>{
  if(window.__MERONIC_SHARED_RECORDING__ && !recordKeyCapture && e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && ['ArrowRight','ArrowDown'].includes(e.code))return;
  if(recordKeyCapture){e.preventDefault();e.stopImmediatePropagation();if(e.code==='Escape'){recordKeyCapture=null;document.getElementById('recordKeysHint').textContent='Shortcut change canceled.';return;}if(/^(Control|Shift|Alt|Meta)/.test(e.code)||e.repeat)return;
    const key={code:e.code,ctrl:e.ctrlKey,alt:e.altKey,shift:e.shiftKey,meta:e.metaKey},other=recordKeyCapture==='toggle'?'stop':'toggle';
    if(matchesRecordingKey(e,recordingKeys[other])){document.getElementById('recordKeysHint').textContent='This shortcut is already assigned. Choose another.';return;}
    recordingKeys[recordKeyCapture]=key;recordKeyCapture=null;try{localStorage.setItem('meronicRecordingKeysV1',JSON.stringify(recordingKeys));}catch(_){}refreshRecordingKeys();document.getElementById('recordKeysHint').textContent='Shortcut saved in this browser.';return;
  }
  if(e.target.closest?.('input,textarea,select,[contenteditable="true"]'))return;
  const toggle=matchesRecordingKey(e,recordingKeys.toggle),stop=matchesRecordingKey(e,recordingKeys.stop);if(!toggle&&!stop)return;
  e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
  if(toggle)toggleRecordingPause();else stopRecordingBtn.click();
},true);
refreshRecordingKeys();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 1.5;
controls.maxDistance = 8000;

function syncRecordingCamera(profile) {
  if (!recordingCamera) return;
  recordingCamera.position.copy(camera.position);
  recordingCamera.quaternion.copy(camera.quaternion);
  recordingCamera.scale.copy(camera.scale);
  recordingCamera.up.copy(camera.up);
  recordingCamera.near = camera.near;
  recordingCamera.far = camera.far;
  recordingCamera.fov = camera.fov;
  recordingCamera.zoom = camera.zoom;
  recordingCamera.focus = camera.focus;
  recordingCamera.filmGauge = camera.filmGauge;
  recordingCamera.filmOffset = camera.filmOffset;
  recordingCamera.layers.mask = camera.layers.mask;
  recordingCamera.aspect = profile.width / profile.height;

  if (profile.cameraDistanceMultiplier !== 1 && controls) {
    const offset = camera.position.clone().sub(controls.target);
    recordingCamera.position.copy(controls.target).addScaledVector(
      offset,
      profile.cameraDistanceMultiplier
    );
  }

  recordingCamera.updateProjectionMatrix();
  recordingCamera.updateMatrixWorld(true);
}

function renderRecordingFrame(now = performance.now(), force = false) {
  const profile = activeRecordingProfile;
  if (!profile || !recordingRenderer || !recordingCamera) return;
  const frameInterval = 1000 / profile.fps;
  if (!force && now - lastRecordingFrameTime < frameInterval - 1) return;
  lastRecordingFrameTime = now;
  if(document.body.classList.contains('comparison-mode')){syncComparisonCameraState();renderComparisonWorkspace(recordingRenderer,true);renderCinematicOverlay(recordingRenderer,profile.width,profile.height);return;}
  if (recordingWideLinesSupported) ensureRecordingWideCIMeshes();
  syncRecordingCamera(profile);

  const visibilityState = [];
  if (recordingWideLinesSupported) recordingCIPairs.forEach(({ sourceLine, wideLine, layerIndex }) => {
    if (!sourceLine.parent || !wideLine.parent) return;
    const energyLine = sourceLine.userData.energyLine;
    visibilityState.push([sourceLine, wideLine, energyLine, sourceLine.visible, wideLine.visible, energyLine ? energyLine.visible : true]);
    const uniforms = wideLine.material.uniforms;
    const sourceOpacity = sourceLine.material.transparent ? sourceLine.material.opacity : 1;
    uniforms.lineColor.value.copy(sourceLine.material.color).convertSRGBToLinear();
    uniforms.lineOpacity.value = Math.min(
      1,
      sourceOpacity * profile.ciOpacityBoost[layerIndex]
    );
    uniforms.resolution.value.set(profile.width, profile.height);
    uniforms.lineWidth.value = globalCIWidthUniform.value * (sourceLine.userData.lightFilament
      ? FILAMENT_CI_LINE_WIDTH * CI_WIDTH_SCALE[layerIndex] * Math.min(profile.width, profile.height) / 1080
      : profile.ciLineWidth * CI_WIDTH_SCALE[layerIndex]);
    uniforms.nearPlane.value = recordingCamera.near;
    wideLine.visible = energyLine ? energyLine.visible : sourceLine.visible;
    sourceLine.visible = false;
    if (energyLine) energyLine.visible = false;
  });

  try {
    renderSceneWithCinematicOverlay(
      recordingRenderer,
      recordingCamera,
      profile.width,
      profile.height
    );
  } finally {
    visibilityState.forEach(([sourceLine, wideLine, energyLine, sourceVisible, wideVisible, energyVisible]) => {
      sourceLine.visible = sourceVisible;
      wideLine.visible = wideVisible;
      if (energyLine) energyLine.visible = energyVisible;
    });
  }
}

scene.add(new THREE.AmbientLight(0xffffff, 0.35));
const universeGroup = new THREE.Group();
scene.add(universeGroup);

// A separate centimetre-scale scene with shared geometry for 48 Compalphas.
const magnetGravity = {
  active:false, root:new THREE.Group(), bodies:[], axes:[], built:false,
  shape:'cylinder', gap:12, sizeA:2, sizeB:1.2, duration:3,
  mode:'diffuse', frame:'reference', bodyOpacity:1, ciOpacity:0.1,
  cameraRotating:true, lastOrbitTime:null,
  ciMaterial:null, transition:null, savedView:null
};
magnetGravity.root.visible=false;
scene.add(magnetGravity.root);

function magnetGravityMeridianGeometry() {
  const vertices=[], fades=[], scales=[];
  for (let layer=1;layer<=12;layer++) {
    // A horn torus like the Builder's original CI: its outer diameter is 4R.
    // Start at D1 and double the spacing: D1, D3, ... D23 cm.
    const radius=(2*layer-1)/4;
    const fade=Math.pow(0.85,layer-1);
    for (let meridian=0;meridian<24;meridian++) {
      const angle=meridian*Math.PI/12, c=Math.cos(angle), s=Math.sin(angle);
      for (let part=0;part<24;part++) for (const step of [part,part+1]) {
        const v=step*Math.PI/12;
        vertices.push(...MeronicCore.hornPoint(radius,angle,v,"y"));
        fades.push(fade);
        scales.push(THREE.MathUtils.lerp(CI_WIDTH_SCALE[0],CI_WIDTH_SCALE[5],(layer-1)/11));
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  const ribbon=getEnergyCIGeometry(geometry);
  const count=ribbon.instanceCount;
  ribbon.setAttribute('ciFade',new THREE.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>fades[i*2]),1));
  ribbon.setAttribute('ciScale',new THREE.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>scales[i*2]),1));
  geometry.dispose();
  return ribbon;
}

function magnetGravityLabel(letter,color) {
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=96;
  const ctx=canvas.getContext('2d');
  ctx.beginPath();
  ctx.moveTo(34,9);ctx.lineTo(222,9);ctx.quadraticCurveTo(246,9,246,33);
  ctx.lineTo(246,63);ctx.quadraticCurveTo(246,87,222,87);
  ctx.lineTo(34,87);ctx.quadraticCurveTo(10,87,10,63);
  ctx.lineTo(10,33);ctx.quadraticCurveTo(10,9,34,9);ctx.closePath();
  ctx.fillStyle='rgba(2,12,26,0.91)';ctx.fill();
  ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke();
  ctx.font='700 47px "Instrument Sans", sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#ffffff';ctx.fillText('Body '+letter,128,50);
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
    map:new THREE.CanvasTexture(canvas),transparent:true,depthTest:false
  }));
  sprite.renderOrder=14;
  sprite.scale.set(2.5,0.94,1);
  return sprite;
}

function buildMagnetGravity() {
  if (magnetGravity.built) return;
  magnetGravity.built=true;
  const ciGeometry=magnetGravityMeridianGeometry();
  // One shared material keeps all 12 layer alpha values independent of the slider.
  magnetGravity.ciMaterial=makeAuxCIMaterial(0xffffff,magnetGravity.ciOpacity,1,'magnet');
  const axisGeometry=new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0,-1,0),new THREE.Vector3(0,0.94,0)
  ]);
  const axisMaterial=new THREE.LineBasicMaterial({
    color:0xff3636,transparent:true,depthTest:false,depthWrite:false
  });
  const tipGeometry=new THREE.ConeGeometry(0.055,0.15,10);
  const tipMaterial=new THREE.MeshBasicMaterial({
    color:0xff3636,transparent:true,depthTest:false,depthWrite:false
  });
  const pointGeometry=new THREE.SphereGeometry(0.037,10,8);
  const pointMaterial=new THREE.MeshBasicMaterial({
    color:0xff4949,transparent:true,depthTest:false,depthWrite:false
  });
  const cylinderGeometry=new THREE.CylinderGeometry(0.5,0.5,2,48);
  const sphereGeometry=new THREE.SphereGeometry(1,32,20);
  for (let bodyIndex=0;bodyIndex<2;bodyIndex++) {
    const bodyGroup=new THREE.Group();
    magnetGravity.root.add(bodyGroup);
    const shellMaterial=new THREE.MeshBasicMaterial({
      color:bodyIndex===0?0x238eb4:0x586fbc,
      transparent:true,opacity:magnetGravity.bodyOpacity,
      side:THREE.DoubleSide,depthWrite:false,depthTest:false
    });
    const edgeMaterial=new THREE.LineBasicMaterial({
      color:bodyIndex===0?0x62dcff:0xa2b8ff,transparent:true,
      opacity:Math.min(1,magnetGravity.bodyOpacity*1.5),
      depthWrite:false,depthTest:false
    });
    const makeShell=geometry=>{
      const shell=new THREE.Group();
      const surface=new THREE.Mesh(geometry,shellMaterial);
      surface.renderOrder=10;shell.add(surface);
      const edges=new THREE.LineSegments(new THREE.EdgesGeometry(geometry,24),edgeMaterial);
      edges.renderOrder=11;shell.add(edges);
      bodyGroup.add(shell);
      return shell;
    };
    const cylinder=makeShell(cylinderGeometry),sphere=makeShell(sphereGeometry);
    const label=magnetGravityLabel(bodyIndex===0?'A':'B',
      bodyIndex===0?'#95e9ff':'#b8c7ff');
    bodyGroup.add(label);
    const axes=[];
    for (let level=0;level<4;level++) for (let slot=0;slot<6;slot++) {
      const ca=new THREE.Group();
      ca.add(makeAuxCIMesh(ciGeometry,magnetGravity.ciMaterial));
      const axisLine=new THREE.Line(axisGeometry,axisMaterial);
      axisLine.renderOrder=12;ca.add(axisLine);
      const tip=new THREE.Mesh(tipGeometry,tipMaterial);
      tip.position.y=0.94;tip.renderOrder=13;ca.add(tip);
      const point=new THREE.Mesh(pointGeometry,pointMaterial);
      point.renderOrder=13;ca.add(point);
      bodyGroup.add(ca);
      axes.push({ca,level,slot,from:new THREE.Quaternion(),to:new THREE.Quaternion()});
    }
    magnetGravity.axes.push(...axes);
    magnetGravity.bodies.push({group:bodyGroup,cylinder,sphere,label,axes,
      shellMaterial,edgeMaterial});
  }
  randomizeMagnetGravity(true);
  positionMagnetGravity();
}

function randomMagnetGravityQuaternion() {
  const y=2*Math.random()-1, angle=2*Math.PI*Math.random(), r=Math.sqrt(1-y*y);
  return new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0,1,0),new THREE.Vector3(r*Math.cos(angle),y,r*Math.sin(angle))
  );
}

function updateMagnetGravityStatus(message) {
  document.getElementById('mgStatus').textContent=message;
  for (const [id,selected] of [
    ['mgDiffuse',magnetGravity.mode==='diffuse'],
    ['mgAlign',magnetGravity.mode==='aligned']
  ]) {
    const button=document.getElementById(id);
    button.classList.toggle('active',selected);
    button.setAttribute('aria-pressed',String(selected));
  }
}

function randomizeMagnetGravity(immediate=false) {
  if (!magnetGravity.built) return;
  magnetGravity.axes.forEach(axis=>{
    axis.from.copy(axis.ca.quaternion);
    axis.to.copy(randomMagnetGravityQuaternion());
    if (immediate) axis.ca.quaternion.copy(axis.to);
  });
  magnetGravity.mode='diffuse';
  magnetGravity.transition=immediate?null:{
    start:performance.now(),duration:magnetGravity.duration*1000
  };
  updateMagnetGravityStatus(immediate?'CMD · diffuse Eα orientations':
    'Transition to CMD · diffuse Eα orientations');
}

function transitionMagnetGravity(mode) {
  if (!magnetGravity.built) buildMagnetGravity();
  if (mode==='diffuse') { randomizeMagnetGravity();return; }
  magnetGravity.axes.forEach((axis,index)=>{
    axis.from.copy(axis.ca.quaternion);
    axis.to.setFromUnitVectors(new THREE.Vector3(0,1,0),
      new THREE.Vector3(0,index<24?1:-1,0));
  });
  magnetGravity.mode='aligned';
  magnetGravity.transition={
    start:performance.now(),duration:magnetGravity.duration*1000
  };
  updateMagnetGravityStatus('Transition to CMC · Eα A ↑ · Eα B ↓');
}

function positionMagnetGravity() {
  if (!magnetGravity.built) return;
  const sphereMode=magnetGravity.shape==='sphere';
  const diameters=sphereMode?[magnetGravity.sizeA,magnetGravity.sizeB]:[1,1];
  const centerDistance=(diameters[0]+diameters[1])/2+magnetGravity.gap;
  magnetGravity.bodies.forEach((body,index)=>{
    body.group.position.x=(index===0?-1:1)*centerDistance/2;
    body.cylinder.visible=!sphereMode;body.sphere.visible=sphereMode;
    const radius=diameters[index]/2;
    body.sphere.scale.setScalar(radius);
    body.label.position.y=(sphereMode?radius:1)+1.35;
    body.axes.forEach(axis=>{
      const angle=axis.slot*Math.PI/3+(axis.level%2)*Math.PI/6;
      const y=sphereMode?(axis.level-1.5)*radius*0.43:
        (axis.level-1.5)*0.49;
      const radial=sphereMode?
        Math.sqrt(Math.max(0,radius*radius-y*y))*0.55:0.33;
      axis.ca.position.set(radial*Math.cos(angle),y,radial*Math.sin(angle));
    });
  });
}

function fitMagnetGravityCamera() {
  if (!magnetGravity.active) return;
  const diameters=magnetGravity.shape==='sphere'?
    [magnetGravity.sizeA,magnetGravity.sizeB]:[1,1];
  const separation=(diameters[0]+diameters[1])/2+magnetGravity.gap;
  const fieldView=magnetGravity.frame!=='bodies';
  // Full CI reach fits D23; the reference view matches the supplied screenshot.
  const fieldRadius=11.5;
  const maxRadius=Math.max(...diameters)/2;
  const paHorizontal=magnetGravity.shape==='sphere'?maxRadius*0.55:0.33;
  const paVertical=magnetGravity.shape==='sphere'?maxRadius*0.645:0.735;
  const halfWidth=separation/2+(fieldView?fieldRadius+paHorizontal+0.25:
    maxRadius+0.3);
  const halfHeight=fieldView?fieldRadius+paVertical+separation/2+0.25:
    Math.max(1,maxRadius)+1.8;
  const vertical=THREE.MathUtils.degToRad(camera.fov)/2;
  const horizontal=Math.atan(Math.tan(vertical)*window.innerWidth/window.innerHeight);
  const distance=magnetGravity.frame==='reference'?
    Math.max(26.5, (separation/2+maxRadius+0.6)/Math.tan(horizontal)*1.12,
      (Math.max(1,maxRadius)+1.8)/Math.tan(vertical)*1.12):
    Math.max(halfWidth/Math.tan(horizontal),
      halfHeight/Math.tan(vertical))*1.22;
  const direction=camera.position.clone().sub(controls.target);
  if (direction.lengthSq()<1e-6) direction.set(0,-1,0.4);
  controls.target.set(0,0,0);
  camera.position.copy(direction.normalize().multiplyScalar(distance));
  camera.lookAt(controls.target);controls.update();
}

function updateMagnetGravityFrame(now) {
  if (!magnetGravity.active || !magnetGravity.transition) return;
  const transition=magnetGravity.transition;
  const t=Math.min(1,(now-transition.start)/transition.duration);
  const eased=t*t*(3-2*t);
  magnetGravity.axes.forEach(axis=>
    axis.ca.quaternion.copy(axis.from).slerp(axis.to,eased));
  if (t===1) {
    magnetGravity.transition=null;
    updateMagnetGravityStatus(magnetGravity.mode==='aligned'?
      'CMC · Eα A ↑ · Eα B ↓ · 24 Ca per body':
      'CMD · diffuse Eα orientations · 24 Ca per body');
  }
}

function syncMagnetGravityCameraRotation() {
  const button=document.getElementById('mgCameraRotation');
  button.textContent=magnetGravity.cameraRotating?'Stop camera rotation':'Play camera rotation';
  button.classList.toggle('active',magnetGravity.cameraRotating);
  button.setAttribute('aria-pressed',String(magnetGravity.cameraRotating));
  if (magnetGravity.active) controls.autoRotate=magnetGravity.cameraRotating;
}

function setMagnetGravityMode(active) {
  if (active===magnetGravity.active) return;
  if (active) {
    cancelScriptPlayback();
    if (comparisonMode) exitComparisonMode();
    stopOpeningCameraSequence();
    buildMagnetGravity();
    magnetGravity.savedView={
      position:camera.position.clone(),target:controls.target.clone(),zoom:camera.zoom,
      view:camera.view?.enabled?{...camera.view}:null,
      minDistance:controls.minDistance,maxDistance:controls.maxDistance,
      autoRotate:controls.autoRotate,autoRotateSpeed:controls.autoRotateSpeed,
      controlsEnabled:controls.enabled,universeVisible:universeGroup.visible
    };
    magnetGravity.active=true;
    document.body.classList.add('magnet-gravity-active');
    universeGroup.visible=false;magnetGravity.root.visible=true;
    controls.enabled=true;controls.minDistance=1;controls.maxDistance=100;
    camera.clearViewOffset();camera.zoom=1;camera.updateProjectionMatrix();
    camera.position.set(0.8,2,10);controls.target.set(0,0,0);
    fitMagnetGravityCamera();
    magnetGravity.cameraRotating=true;
    magnetGravity.lastOrbitTime=performance.now();
    controls.autoRotateSpeed=1.2;
    syncMagnetGravityCameraRotation();
    randomizeMagnetGravity(true);
    transitionMagnetGravity('aligned');
  } else {
    magnetGravity.active=false;magnetGravity.transition=null;
    magnetGravity.lastOrbitTime=null;
    document.body.classList.remove('magnet-gravity-active');
    magnetGravity.root.visible=false;
    const saved=magnetGravity.savedView;
    if (!saved) return;
    universeGroup.visible=saved.universeVisible;
    controls.minDistance=saved.minDistance;controls.maxDistance=saved.maxDistance;
    controls.autoRotate=saved.autoRotate;
    controls.autoRotateSpeed=saved.autoRotateSpeed;
    controls.enabled=saved.controlsEnabled;
    camera.position.copy(saved.position);controls.target.copy(saved.target);
    camera.zoom=saved.zoom;
    if (saved.view) camera.setViewOffset(saved.view.fullWidth,saved.view.fullHeight,
      saved.view.offsetX,saved.view.offsetY,saved.view.width,saved.view.height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();controls.update();
    magnetGravity.savedView=null;
  }
}

document.querySelectorAll('[data-mg-shape]').forEach(button=>
  button.addEventListener('click',()=>{
    magnetGravity.shape=button.dataset.mgShape;
    document.querySelectorAll('[data-mg-shape]').forEach(choice=>{
      const selected=choice===button;choice.classList.toggle('active',selected);
      choice.setAttribute('aria-pressed',String(selected));
    });
    document.getElementById('mgSphereSizes').hidden=magnetGravity.shape!=='sphere';
    positionMagnetGravity();fitMagnetGravityCamera();
  })
);
document.querySelectorAll('[data-mg-frame]').forEach(button=>
  button.addEventListener('click',()=>{
    magnetGravity.frame=button.dataset.mgFrame;
    document.querySelectorAll('[data-mg-frame]').forEach(choice=>{
      const selected=choice===button;choice.classList.toggle('active',selected);
      choice.setAttribute('aria-pressed',String(selected));
    });
    fitMagnetGravityCamera();
  })
);
document.getElementById('mgDiffuse').addEventListener('click',
  ()=>transitionMagnetGravity('diffuse'));
document.getElementById('mgAlign').addEventListener('click',
  ()=>transitionMagnetGravity('aligned'));
document.getElementById('mgCameraRotation').addEventListener('click',()=>{
  magnetGravity.cameraRotating=!magnetGravity.cameraRotating;
  syncMagnetGravityCameraRotation();
});
document.getElementById('mgBodyOpacity').addEventListener('input',event=>{
  magnetGravity.bodyOpacity=Number(event.target.value)/100;
  document.getElementById('mgBodyOpacityVal').textContent=
    Math.round(magnetGravity.bodyOpacity*100)+'%';
  magnetGravity.bodies.forEach(body=>{
    body.shellMaterial.opacity=magnetGravity.bodyOpacity;
    body.edgeMaterial.opacity=Math.min(1,magnetGravity.bodyOpacity*1.5);
  });
});
document.getElementById('mgCIOpacity').addEventListener('input',event=>{
  magnetGravity.ciOpacity=Number(event.target.value)/100;
  document.getElementById('mgCIOpacityVal').textContent=
    (magnetGravity.ciOpacity*100).toFixed(1)+'%';
  if (magnetGravity.ciMaterial)
    magnetGravity.ciMaterial.uniforms.globalOpacity.value=magnetGravity.ciOpacity;
});
for (const [id,key,suffix,digits,reframe] of [
  ['mgGap','gap',' cm',2,true],['mgDuration','duration',' s',1,false],
  ['mgSizeA','sizeA',' cm',1,true],['mgSizeB','sizeB',' cm',1,true]
]) {
  const input=document.getElementById(id);
  input.addEventListener('input',()=>{
    const previousDuration=magnetGravity.duration;
    magnetGravity[key]=Number(input.value);
    document.getElementById(id+'Val').textContent=
      magnetGravity[key].toFixed(digits)+suffix;
    if (key==='duration' && magnetGravity.transition) {
      const progress=Math.min(1,(performance.now()-magnetGravity.transition.start)/
        (previousDuration*1000));
      magnetGravity.transition.duration=magnetGravity.duration*1000;
      magnetGravity.transition.start=performance.now()-
        progress*magnetGravity.transition.duration;
    }
    if (reframe) {positionMagnetGravity();fitMagnetGravityCamera();}
  });
}


const rawVertices = MeronicCore.cuboctahedronVertices("builder");
const basePositions = rawVertices.map(v => new THREE.Vector3(...v).normalize().multiplyScalar(110));

const triades = [
  { name:'A', indices:[0,4,8], color: 0xff6b6b },
  { name:'B', indices:[1,5,11], color: 0x6bff8a },
  { name:'C', indices:[2,9,7], color: 0x6bafff },
  { name:'D', indices:[3,6,10], color: 0xffe06b }
];

// New cuboctahedron faces (8 triangles + 6 approximate squares) - FIXED
const cuboFaces = [
  // Triângulos - 8 faces completas
  {indices: [0,4,8], color: 0xff6b6b, opacity: 0.22}, // A
  {indices: [0,5,9], color: 0x88aaff, opacity: 0.22},
  {indices: [1,4,10], color: 0x88aaff, opacity: 0.22},
  {indices: [1,5,11], color: 0x6bff8a, opacity: 0.22}, // B
  {indices: [2,6,8], color: 0x88aaff, opacity: 0.22},
  {indices: [2,7,9], color: 0x6bafff, opacity: 0.22}, // C (fixed from [2,9,7])
  {indices: [3,6,10], color: 0xffe06b, opacity: 0.22}, // D
  {indices: [3,7,11], color: 0x88aaff, opacity: 0.22},

  // Quadrados aproximados (divididos em 2 triângulos cada) - 6 faces completas
  {indices: [0,4,1,5], color: 0x99bbff, opacity: 0.22, isQuad: true},
  {indices: [0,9,2,8], color: 0x99bbff, opacity: 0.22, isQuad: true},
  {indices: [1,10,3,11], color: 0x99bbff, opacity: 0.22, isQuad: true},
  {indices: [2,7,3,6], color: 0x99bbff, opacity: 0.22, isQuad: true},
  {indices: [4,8,6,10], color: 0x99bbff, opacity: 0.22, isQuad: true},
  {indices: [5,11,7,9], color: 0x99bbff, opacity: 0.22, isQuad: true},
];

// Single source of truth for the six conceptual IC diameters.
const IC_DIAMETERS = MeronicCore.diameters.slice();
// The meridian generator uses its parameter as both the torus major radius
// and tube radius.  In this established TUIDG representation the historical
// visual parameter is the IC diameter itself (it is not a conventional sphere
// radius).  Halving it makes every IC appear 50% too small relative to the
// cuboctahedron, even though the numeric labels remain correct.
const IC_GEOMETRY_RADII = IC_DIAMETERS.slice();
const IC_OPACITIES = [.95, .65, .12, .075, .045, .035];
// Vivid display-space CI palette; convert to linear RGB for the ribbon shaders.
const LAYER_DEFS = MeronicCore.palettes.builder
  .map((cor, i) => ({r: IC_GEOMETRY_RADII[i], diameter: IC_DIAMETERS[i], cor, opacidade: IC_OPACITIES[i]}));
const formatICDiameter = value => Number.isInteger(value) ? String(value) : String(value).replace('.', ',');
const icSizeLabel = i => `D ${formatICDiameter(IC_DIAMETERS[i])}`;

const PAIR_MODES = {
  meronic: {title:'Meronic distance', gap:IC_DIAMETERS[1], layer:1, force:'Strong force', common:'Meronic', intra:'Intrameronic'},
  molecular: {title:'Molecular distance', gap:IC_DIAMETERS[3], layer:3, force:'Electrostatic / electromagnetic forces', common:'Molecular', intra:'Intramolecular'},
  exomolecular: {title:'Exomolecular distance', gap:IC_DIAMETERS[5], layer:5, force:'Gravitational force', common:'Exomolecular', intra:'Intraexomolecular'}
};
let pairMode=null, pairRestoreState=null;
const PAIR_RADII=LAYER_DEFS.map(ld=>ld.r);
const PAIR_OPACITIES=IC_OPACITIES;
const IC_NAMES=['IMC','MC','IMoC','MoC','IExC','ExC'];
function activeLayerDefs(){return LAYER_DEFS}

const COMP_TO_TRIAD = new Map();
triades.forEach((triad, triadIndex) => {
  triad.indices.forEach(compIndex => COMP_TO_TRIAD.set(compIndex, triadIndex));
});
const MERONIC_TRIAD_SEPARATION_DISTANCE = IC_DIAMETERS[1];
const MOLECULAR_TRIAD_SEPARATION_DISTANCE = IC_DIAMETERS[3];
const TRIAD_SEPARATION_DISTANCE = IC_DIAMETERS[5];
const INTRA_COMMON_RATIO = 2 * Math.sqrt(3) - 3;

const RI_DISTANCE_COLORS = {
  md:  { intra: 0xffffff, common: 0x006dff },
  mod: { intra: 0x00e676, common: 0xffe04a },
  exd: { intra: 0xff9a2e, common: 0xff0000 }
};

let compalphas = [], meronGroups = [], edgeLines = [], triadeLines = [], faceMeshes = [];
let lightweightFaceMeshes = [];
let lightweightSharedResources = null;
const lightweightFaceMaterials = new Map();
let currentMeridians = 36;
let currentDistance = 1.7320508075688772;
let currentMeronCount = 1;
let currentInterMeronDist = 0;
let meridianResolution = 48; // New variable for meridian resolution
// polarity removed
let meronParent = [], meronParentTri = [];
let rotateSpeed = 0.0015;
let forceATPresentation=false;
let metalphaTriadVisible = [true, true, true, true];
let triadsSeparated = false;
let triadSeparationAmount = 0;
let triadSeparationAnimation = null;
let riRunning = false;
let riAnimatedCircles = [];
let fiveMeronRIDistanceMode = false;
let fiveMeronRIDistanceAnimation = null;
let fiveMeronMetalphasVisible = true;
let fiveMeronRIDistanceStage = 'md';
let meronModeRestoreCount = 1;
// Generalized Build distance presentation; independent of the original Forces demo.
let buildInteractionActive=false,buildInteractionStage='md',buildInteractionProgress=0;
let buildInteractionAuto=false,buildInteractionDirection=-1,buildInteractionTransition=null,buildInteractionNextAt=0;
let buildInteractionStructures=true,buildInteractionScene=null,buildInteractionSaved=null;
let buildInteractionTab='build';

// === DANÇA DO CUBOCTAEDRO - IC 30-40° ===
let danceEnabled = true;
let danceAmpDeg = 60;
let danceFreq = 20;
let danceMode = 3; // 0=1plano X,1=tetra,2=3planos rotativo,3=quadrupolo
let danceTime = 0;

function getDanceParity(index){
  // basePositions index 0..11 as in original
  // Z0 plane (z=0): 0:(1,1,0) +1, 1:(-1,1,0) -1, 2:(1,-1,0) -1, 3:(-1,-1,0) +1  => sign(x*y)
  // Y0 plane (y=0): 4:(1,0,1) +1,5:(1,0,-1) -1,6:(-1,0,1) -1,7:(-1,0,-1) +1 => sign(x*z)
  // X0 plane (x=0): 8:(0,1,1)+1,9:(0,1,-1)-1,10:(0,-1,1)-1,11:(0,-1,-1)+1 => sign(y*z)
  const raw = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[1,0,-1],[-1,0,1],[-1,0,-1],[0,1,1],[0,1,-1],[0,-1,1],[0,-1,-1]][index];
  const x=raw[0],y=raw[1],z=raw[2];
  if(z===0) return Math.sign(x*y)||1;
  if(y===0) return Math.sign(x*z)||1;
  return Math.sign(y*z)||1;
}

function computeDanceFactor(index, time){
  if(!danceEnabled) return 0;
  const t = time * danceFreq;
  const s0 = Math.sin(t);
  const s1 = Math.sin(t + 2*Math.PI/3);
  const s2 = Math.sin(t + 4*Math.PI/3);
  // amplitude factor with tan divergence at 120°
  let ampNorm = danceAmpDeg / 120; // 0..1
  // tan divergence: tan(ampNorm * PI/2 *0.95) to avoid exact infinity, scale
  let tanFactor = Math.tan(ampNorm * Math.PI/2 * 0.95);
  // for 34°, tanFactor ~ 0.45, for 40° ~0.56, for 115° ~ ~9
  let s=0;
  if(danceMode===0){
    // 1 Plano X - só Z0 dança, outros parados (mas para visualizar empurra, fazemos pushers com metade)
    // Z0: 0,3 +1 ; 1,2 -1
    if(index===0 || index===3) s = s0;
    else if(index===1 || index===2) s = -s0;
    else {
      // pushers: indices 4-11 empurram Z0 - movem oposto com 0.5 amplitude para simular empurra
      // mapeamento da descrição: Ca8(7)+Ca10(9)+Ca7(6)+Ca9(8) empurram Ca3(2)
      // Ca6(5)+Ca12(11)+Ca5(4)+Ca11(10) empurram Ca2(1)
      // Ca6(5)+Ca10(9)+Ca5(4)+Ca9(8) puxam Ca1(0)
      // Ca8(7)+Ca12(11)+Ca7(6)+Ca11(10) puxam Ca4(3)
      // simplificação: pushers se movem oposto ao alvo com 0.5
      if([6,7,8,9].includes(index)) s = (index===2? -0.5*s0 : 0); // will be handled via groups below - for simplicity keep 0.5 opposite logic via groups
      // vamos implementar lógica exata dos 8 empurrando 4:
      // Se Ca3(2) está indo para fora (s0 negative? actually 2 has -s0), seus pushers 6,7,8,9 vão para dentro
      // Então s_pushers = - s_target *0.5
      // Implementamos abaixo com lookup
      const targetMap = {2:[6,7,8,9], 1:[4,5,10,11], 0:[4,5,8,9], 3:[6,7,10,11]};
      // encontrar se index é pusher de algum target
      let pushFactor=0;
      for(const [tgt, pushers] of Object.entries(targetMap)){
        const tgtIdx=parseInt(tgt);
        let tgtS=0;
        if(tgtIdx===0 || tgtIdx===3) tgtS=s0;
        else if(tgtIdx===1 || tgtIdx===2) tgtS=-s0;
        if(pushers.includes(index)){
          pushFactor += -tgtS*0.5;
        }
      }
      s = pushFactor/1; // média dos empurrões se pertencer a múltiplos
    }
  } else if(danceMode===1){
    // Tetra A+D vs B+C
    // A=[0,4,8], D=[3,6,10] => grupo1
    // B=[1,5,11], C=[2,9,7] => grupo2
    const g1=[0,4,8,3,6,10];
    const g2=[1,5,11,2,9,7];
    if(g1.includes(index)) s=s0;
    else s=-s0;
  } else if(danceMode===2){
    // 3 Planos Rotativo - cada plano com fase 120°
    if([0,1,2,3].includes(index)){
      const parity = getDanceParity(index);
      s = parity * s0;
    } else if([4,5,6,7].includes(index)){
      const parity = getDanceParity(index);
      s = parity * s1;
    } else {
      const parity = getDanceParity(index);
      s = parity * s2;
    }
  } else if(danceMode===3){
    // Quadrupolo: s = (x*y + x*z + y*z)/3
    const raw = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[1,0,-1],[-1,0,1],[-1,0,-1],[0,1,1],[0,1,-1],[0,-1,1],[0,-1,-1]][index];
    const x=raw[0],y=raw[1],z=raw[2];
    const q = (x*y + x*z + y*z)/3;
    s = q * s0;
  }
  return tanFactor * 0.18 * s; // 0.18 escala radial
}

// Compact tabbed control panel
const panel = document.getElementById('panel');
const panelBody = panel.querySelector('.panel-inner');
const panelTabs = [...panel.querySelectorAll('[data-panel-tab]')];
const panelPanes = [...panel.querySelectorAll('[data-panel-pane]')];
let activeBuilderMode = 'build';
let lastMeronicMode = 'build';
let lastForceControlsKey = '';

function syncForceControls(force = false) {
  const key = [
    ...metalphaTriadVisible, triadsSeparated, riRunning,
    fiveMeronRIDistanceMode, fiveMeronRIDistanceStage,
    fiveMeronMetalphasVisible, currentMeronCount
  ].join('|');
  if (!force && key === lastForceControlsKey) return;
  lastForceControlsKey = key;

  document.querySelectorAll('.triad-toggle').forEach(button => {
    const index = Number(button.dataset.triad);
    const visible = metalphaTriadVisible[index] !== false;
    button.textContent = (visible ? 'Hide' : 'Show') + ' AT ' + (index + 1);
    button.classList.toggle('off', !visible);
    button.setAttribute('aria-pressed', String(visible));
  });
  ['separateTriadsBtn', 'toggleFiveMetalphasBtn'].forEach(command => {
    const button = document.getElementById(command);
    const labels = {
      separateTriadsBtn: triadsSeparated ? 'Join AT to Md' : 'Separate AT to Exd',
      runRIBtn: riRunning ? 'Stop Rotating Interaction' : 'Run Rotating Interaction',
      toggleFiveMetalphasBtn: fiveMeronMetalphasVisible ? 'Hide Metalpha Structures' : 'Show Metalpha Structures'
    };
    button.textContent = labels[command];
    button.disabled = command === 'toggleFiveMetalphasBtn' && !(fiveMeronRIDistanceMode && currentMeronCount === 5);
    const pressed = command === 'separateTriadsBtn' ? triadsSeparated
      : command === 'runRIBtn' ? riRunning
      : command === 'toggleFiveMetalphasBtn' && fiveMeronMetalphasVisible;
    button.classList.toggle('active', pressed);
    button.classList.toggle('off', command === 'toggleFiveMetalphasBtn' && !fiveMeronMetalphasVisible);
    button.setAttribute('aria-pressed', String(pressed));
  });
}

function activatePanelTab(tabName) {
  // Compare is a workspace, not a second scene which stays open over Build.
  // DOM state is used here because the initial Build tab is activated before
  // the comparison scene has been initialized.
  const comparing=document.body.classList.contains('comparison-mode');
  if(tabName==='compare'&&!comparing){enterComparisonMode();return;}
  if(comparing&&!['compare','view','capture'].includes(tabName))exitComparisonMode();
  if(!['forces','view','capture','compare'].includes(tabName)&&fiveMeronRIDistanceMode)returnToMeronMode();
  if (tabName !== 'compalpha-lab' && tabName !== 'capture') window.compalphaLab?.leave();
  if (tabName !== 'metalpha-assembly' && tabName !== 'capture') window.metalphaAssembly?.leave();
  if (tabName !== 'body-editor' && window.meronicBodyEditor?.active) window.meronicBodyEditor.leave();
  if (tabName === 'metalpha-assembly') window.metalphaAssembly?.enter();
  if (tabName === 'compalpha-lab') window.compalphaLab?.enter();
  if(tabName==='body-editor')activeBuilderMode='body-editor';
  else if(tabName==='magnet-gravity')activeBuilderMode='magnet-gravity';
  else {activeBuilderMode='build';lastMeronicMode='build';}
  document.getElementById('sharedMeronCard').hidden=!['build','compare'].includes(tabName);
  const localDistances=['build','forces'].includes(tabName);
  document.getElementById('localDistanceControls').hidden=!localDistances;
  document.body.classList.toggle('has-local-distances',localDistances);
  panelTabs.forEach(tab => {
    const selected = tab.dataset.panelTab === tabName;
    tab.classList.toggle('active', selected);
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  });
  panelPanes.forEach(pane => {
    const selected = pane.dataset.panelPane === tabName;
    pane.classList.toggle('active', selected);
    pane.hidden = !selected;
  });
  const modeSubtitle={
    build:'From the Metalpha Meron to Meron 303',
    'metalpha-assembly':'Build a Metalpha · Compalpha by Compalpha',
    'compalpha-lab':'Compalpha Assembly Lab · Free organization',
    forces:'From Meronic Interaction to Exomolecular Interaction.',
    compare:'Compare compact Meronic structures',
    interaction:'Cuboctahedral interaction and rotation',
    view:'Scene appearance and camera',
    capture:'Record the current scene',
    'magnet-gravity':'From Magnetic Field to Gravitational Field.',
    'body-editor':'Intensities of Exomolecular Interaction.'
  };
  const headingMode=(tabName==='compalpha-lab'||(tabName==='capture'&&window.compalphaLab?.active))?'compalpha-lab':
    (tabName==='metalpha-assembly'||(tabName==='capture'&&window.metalphaAssembly?.active))?'metalpha-assembly':
    (document.body.classList.contains('comparison-mode')?'compare':tabName);
  panel.querySelector('.panel-subtitle').textContent=modeSubtitle[headingMode]||modeSubtitle.build;
  panel.querySelector('.panel-tabs').hidden=['magnet-gravity','body-editor'].includes(tabName);
  panelBody.scrollTop = 0;
  // View and Capture are tools for the current workspace, not new scenes.
  if(!['view','capture'].includes(tabName))buildInteractionTab=tabName;
  else if(tabName==='view'&&['metalpha-assembly','compalpha-lab'].includes(buildInteractionTab))buildInteractionTab='build';
  document.body.classList.toggle('builder-forces-active', buildInteractionTab==='forces'&&!document.body.classList.contains('comparison-mode'));
  document.querySelectorAll('[data-builder-mode]').forEach(button => {
    const selected = button.dataset.builderMode === activeBuilderMode;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  if(tabName==='forces'&&buildInteractionActive)disableBuildInteraction(true);
  syncBuildInteractionUI();
  if (tabName === 'forces') syncForceControls(true);
  queueMicrotask(() => setMagnetGravityMode(tabName === 'magnet-gravity'));
}

document.querySelectorAll('[data-builder-mode]').forEach(button => {
  button.addEventListener('click', () => {
    const mode = button.dataset.builderMode;
    if (mode === 'build') {
      if(document.body.classList.contains('comparison-mode'))exitComparisonMode();
      window.compalphaLab?.leave();
      window.metalphaAssembly?.leave();
      if (magnetGravity.active) setMagnetGravityMode(false);
      returnToMeronMode();
      activeBuilderMode = lastMeronicMode = 'build';
      activatePanelTab('build');
    } else if (mode === 'forces') {
      activeBuilderMode = lastMeronicMode = 'forces';
      activatePanelTab('forces');
    } else {
      activeBuilderMode = 'magnet-gravity';
      if (magnetGravity.active) {
        activatePanelTab('magnet-gravity');
        transitionMagnetGravity('aligned');
      } else activatePanelTab('magnet-gravity');
    }
  });
});
panelTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => activatePanelTab(tab.dataset.panelTab));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let nextIndex = index;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + panelTabs.length) % panelTabs.length;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % panelTabs.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = panelTabs.length - 1;
    panelTabs[nextIndex].focus();
    activatePanelTab(panelTabs[nextIndex].dataset.panelTab);
  });
});

activatePanelTab('build');

document.getElementById('toggleBtn').addEventListener('click', () => {
  const btn = document.getElementById('toggleBtn');
  window.revealControlPanel?.();
  panel.classList.toggle('minimized');
  document.body.classList.toggle('pair-panel-minimized',panel.classList.contains('minimized'));
  const minimized = panel.classList.contains('minimized');
  btn.textContent = minimized ? '+' : '−';
  btn.setAttribute('aria-expanded', String(!minimized));
  btn.setAttribute('aria-label', minimized ? 'Open control panel' : 'Minimize control panel');
  btn.title = minimized ? 'Open control panel' : 'Minimize control panel';
});

window.__meronicMainPanelReady = true;

let faceOpacityValue = 0.5;
function updateFaceOpacity(val){
  faceOpacityValue = parseFloat(val);
  document.getElementById('faceOpacityVal').textContent = faceOpacityValue.toFixed(2);
  faceMeshes.forEach(mesh => {
    if(mesh.material){
      mesh.material.opacity = faceOpacityValue;
      mesh.material.transparent = true;
    }
  });
  lightweightFaceMaterials.forEach(material => {
    material.opacity = faceOpacityValue;
    material.transparent = true;
  });
}

const MAX_MERON_COUNT = 303;
const MERON_RADICALS = [
  'met','et','prop','but','pent','hex','hept','oct','non','dec',
  'undec','dodec','tridec','tetradec','pentadec','hexadec','heptadec','octadec','nonadec','eicos',
  'heneicos','docos','tricos','tetracos','pentacos','hexacos','heptacos','octacos','nonacos','triacont',
  'hentriacont','dotriacont','tritriacont','tetratriacont','pentatriacont','hexatriacont','heptatriacont','octatriacont','nonatriacont','tetracont',
  'hentetracont','dotetracont','tritetracont','tetratetracont','pentatetracont','hexatetracont','heptatetracont','octatetracont','nonatetracont','pentacont',
  'henpentacont','dopentacont','tripentacont','tetrapentacont','pentapentacont','hexapentacont','heptapentacont','octapentacont','nonapentacont','hexacont',
  'henhexacont','dohexacont','trihexacont','tetrahexacont','pentahexacont','hexahexacont','heptahexacont','octahexacont','nonahexacont'
];

function updateMeronInfo(n){
  const compalphas = 9*n + 3;
  const radical = MERON_RADICALS[n-1];
  const meronName = radical
    ? radical.charAt(0).toUpperCase() + radical.slice(1) + 'alpha'
    : String(n);
  const info = `Meron ${meronName} (${compalphas} Ca) – Mass ${n}`;
  document.getElementById('meronInfo').textContent = info;
  document.getElementById('meronCountVal').textContent = `${n} ${n===1?'Meron':'Merons'}`;
}


const alphaLabelMaterialCache = new Map();
const meridianGeometryCache = new Map();
let sharedCompalphaResources = null;
let recordingWideGeometryCache = new WeakMap();
let recordingWideMaterialCache = [];
let recordingCIPairs = [];
// Compalpha CI — linhas de energia (difusas, um pouco mais grossas).
// A linha fina original (LineSegments, 1px) continua existindo como fonte
// geométrica / de cor / opacidade, mas fica oculta: o que se vê é a fita
// difusa abaixo. Nenhum outro elemento (arestas do Méron, tríades, faces,
// eixo, RI, etc.) usa este material.
const ENERGY_CI_LINE_WIDTH = 2.6; // largura original em px CSS
// Experimental light filament: only the lone Metalpha at 12 meridians.
// Its luminous core is narrow; a wider Gaussian falloff creates the soft aura.
const FILAMENT_CI_LINE_WIDTH = 28.0;
// Screen-space width decreases monotonically from ExC to IMC. Preserve
// the glow/core profile and avoid making the innermost circles subpixel.
const CI_WIDTH_SCALE = Object.freeze([.32, .44, .62, .75, .88, 1.0]);
// Shared visual multiplier; never changes geometric radii or distances.
const CI_WIDTH_MIN=.8, CI_WIDTH_MAX=1.4;
const globalCIWidthUniform={value:CI_WIDTH_MIN};
const auxCIResolution={value:new THREE.Vector2(1,1)}, auxCIPixelRatio={value:1}, auxCINearPlane={value:.1};
const globalCIWidthInput=document.getElementById('globalCIWidth'), globalCIWidthValue=document.getElementById('globalCIWidthValue');
function setGlobalCIWidth(value){
  globalCIWidthUniform.value=THREE.MathUtils.clamp(Number.isFinite(value)?value:CI_WIDTH_MIN,CI_WIDTH_MIN,CI_WIDTH_MAX);
  globalCIWidthInput.value=String(globalCIWidthUniform.value);
  const formatted=globalCIWidthUniform.value.toFixed(2);
  globalCIWidthValue.textContent=formatted+'×';
  globalCIWidthInput.setAttribute('aria-valuetext',formatted+' times');
}
globalCIWidthInput.addEventListener('input',()=>setGlobalCIWidth(Number(globalCIWidthInput.value)));
setGlobalCIWidth(CI_WIDTH_MIN);
function ciWidthScaleForDiameter(d){
  if(!Number.isFinite(d)||d<=IC_DIAMETERS[0])return CI_WIDTH_SCALE[0];
  for(let i=1;i<IC_DIAMETERS.length;i++)if(d<=IC_DIAMETERS[i]){
    const t=Math.log(d/IC_DIAMETERS[i-1])/Math.log(IC_DIAMETERS[i]/IC_DIAMETERS[i-1]);
    return THREE.MathUtils.lerp(CI_WIDTH_SCALE[i-1],CI_WIDTH_SCALE[i],t);
  }
  return CI_WIDTH_SCALE[5];
}
// Screen-space ribbons for auxiliary modes, rather than native fixed-width WebGL lines.
function makeAuxCIMaterial(color,opacity,widthScale,mode='body'){
  return new THREE.ShaderMaterial({
    defines:mode==='lab'?{LAB_CI:1}:mode==='magnet'?{MAGNET_CI:1}:{},
    uniforms:{
      lineColor:{value:new THREE.Color(color).convertSRGBToLinear()},globalOpacity:{value:opacity},
      layerWidthScale:{value:widthScale},baseWidth:{value:ENERGY_CI_LINE_WIDTH},
      ciThickness:globalCIWidthUniform,resolution:auxCIResolution,pixelRatio:auxCIPixelRatio,nearPlane:auxCINearPlane
    },
    vertexShader:`
      uniform vec2 resolution;
      uniform float nearPlane,ciThickness,pixelRatio,baseWidth,layerWidthScale;
      attribute vec3 instanceStart,instanceEnd;
      #ifdef LAB_CI
        attribute vec3 labOrigin,labAxis;
      #endif
      #ifdef MAGNET_CI
        attribute float ciFade,ciScale;
      #endif
      varying float vAcross,vFade,vDiscard;
      void main(){
        vec3 a=instanceStart,b=instanceEnd;
        #ifdef LAB_CI
          vec3 z=normalize(labAxis);
          vec3 x=normalize(cross(abs(z.z)<0.9?vec3(0.,0.,1.):vec3(0.,1.,0.),z));
          vec3 y=cross(z,x);
          mat3 basis=mat3(x,y,z);
          a=labOrigin+basis*a; b=labOrigin+basis*b;
        #endif
        float width=baseWidth*layerWidthScale*ciThickness*pixelRatio;
        vFade=1.0;
        #ifdef MAGNET_CI
          width*=ciScale; vFade=ciFade;
        #endif
        vec4 av=modelViewMatrix*vec4(a,1.),bv=modelViewMatrix*vec4(b,1.);
        vDiscard=0.;
        bool ab=av.z>-nearPlane,bb=bv.z>-nearPlane;
        if(ab&&bb){vDiscard=1.;av=vec4(0.,0.,-nearPlane,1.);bv=av;}
        else if(ab){av=mix(av,bv,clamp((-nearPlane-av.z)/(bv.z-av.z),0.,1.));}
        else if(bb){bv=mix(bv,av,clamp((-nearPlane-bv.z)/(av.z-bv.z),0.,1.));}
        vec4 ac=projectionMatrix*av,bc=projectionMatrix*bv;
        vec2 an=ac.xy/ac.w,bn=bc.xy/bc.w;
        vec2 delta=(bn-an)*resolution,direction=delta/max(length(delta),0.0001);
        vec2 normal=vec2(-direction.y,direction.x);
        bool useEnd=position.y>0.5;
        vec4 clip=useEnd?bc:ac;vec2 ndc=useEnd?bn:an;
        ndc+=(normal*position.x+direction*(useEnd?.25:-.25))*width/resolution;
        clip.xy=ndc*clip.w;vAcross=position.x;gl_Position=clip;
      }`,
    fragmentShader:`
      uniform vec3 lineColor;uniform float globalOpacity;
      varying float vAcross,vFade,vDiscard;
      void main(){
        if(vDiscard>0.5)discard;
        float coverage=1.-smoothstep(.35,1.,abs(vAcross));
        gl_FragColor=vec4(lineColor,globalOpacity*vFade*coverage);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`,
    transparent:true,depthWrite:false,depthTest:mode!=='magnet'
  });
}
function makeAuxCIMesh(geometry,material){
  const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;mesh.raycast=()=>{};return mesh;
}
function syncAuxCIWidths(targetRenderer,viewCamera){
  targetRenderer.getDrawingBufferSize(auxCIResolution.value);
  auxCIResolution.value.x=Math.max(1,auxCIResolution.value.x);
  auxCIResolution.value.y=Math.max(1,auxCIResolution.value.y);
  auxCIPixelRatio.value=targetRenderer.getPixelRatio();auxCINearPlane.value=viewCamera.near;
}
function useMetalphaLightFilament(meronIndex, meridianCount) {
  return meronIndex === 0 && currentMeronCount === 1 && !pairMode && meridianCount === 12;
}
let energyCIGeometryCache = new WeakMap();
let energyCIMaterialCache = [];
let energyCIPairs = [];

function makeAlphaLabel(text) {
  let material = alphaLabelMaterialCache.get(text);
  if (material) {
    const cachedSprite = new THREE.Sprite(material);
    cachedSprite.scale.set(4, 2, 1);
    cachedSprite.name = 'alphaLabel';
    return cachedSprite;
  }

  const baseW = 256, baseH = 128;
  const dpr = 3;
  const canvas = document.createElement('canvas');
  canvas.width = baseW * dpr;
  canvas.height = baseH * dpr;

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, baseW, baseH);
  ctx.font = '600 14px "Instrument Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFF00';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillText(text, baseW/2, baseH/2 - 16);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  alphaLabelMaterialCache.set(text, material);
  const spr = new THREE.Sprite(material);
  spr.scale.set(4, 2, 1);
  spr.name = 'alphaLabel';
  return spr;
}

// Six meridian planes, each with two opposed circles. Two planes coincide
// with the triangular faces incident to a cuboctahedral vertex. Split the
// acute arc in two and the remaining half-turn in four equal intervals.
const FACE_ALIGNED_MERIDIAN_ANGLES = MeronicCore.faceAlignedAngles;
function getMeridianGeometry(meridianCount, layerIndex, layerDef, faceAligned = false) {
  const aligned = faceAligned && meridianCount === 12;
  const key = `${meridianCount}:${meridianResolution}:${layerIndex}:${layerDef.r}${aligned ? ':face-aligned' : ''}`;
  if (meridianGeometryCache.has(key)) return meridianGeometryCache.get(key);

  const positions = MeronicCore.hornSegments(layerDef.r,meridianCount,meridianResolution,"z",aligned?FACE_ALIGNED_MERIDIAN_ANGLES:null);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeBoundingSphere();
  meridianGeometryCache.set(key, geometry);
  return geometry;
}

// Native WebGL lines are effectively limited to one physical pixel in most
// browsers.  The recorder therefore uses instanced screen-space ribbons while
// the interactive view keeps the established lightweight line rendering.
function getRecordingWideGeometry(sourceGeometry) {
  const cached = recordingWideGeometryCache.get(sourceGeometry);
  if (cached) return cached;

  const source = sourceGeometry.getAttribute('position');
  const segmentCount = Math.floor(source.count / 2);
  const starts = new Float32Array(segmentCount * 3);
  const ends = new Float32Array(segmentCount * 3);

  for (let segment = 0; segment < segmentCount; segment++) {
    const sourceIndex = segment * 2;
    const targetIndex = segment * 3;
    starts[targetIndex] = source.getX(sourceIndex);
    starts[targetIndex + 1] = source.getY(sourceIndex);
    starts[targetIndex + 2] = source.getZ(sourceIndex);
    ends[targetIndex] = source.getX(sourceIndex + 1);
    ends[targetIndex + 1] = source.getY(sourceIndex + 1);
    ends[targetIndex + 2] = source.getZ(sourceIndex + 1);
  }

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex([0, 2, 1, 2, 3, 1]);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -1, 0, 0,
     1, 0, 0,
    -1, 1, 0,
     1, 1, 0
  ], 3));
  geometry.setAttribute('instanceStart', new THREE.InstancedBufferAttribute(starts, 3));
  geometry.setAttribute('instanceEnd', new THREE.InstancedBufferAttribute(ends, 3));
  geometry.instanceCount = segmentCount;
  recordingWideGeometryCache.set(sourceGeometry, geometry);
  return geometry;
}

function getRecordingWideMaterial(layerIndex, lightFilament = false) {
  const cacheIndex = layerIndex + (lightFilament ? LAYER_DEFS.length : 0);
  if (recordingWideMaterialCache[cacheIndex]) return recordingWideMaterialCache[cacheIndex];

  const material = new THREE.ShaderMaterial({
    uniforms: {
      lineColor: { value: new THREE.Color(LAYER_DEFS[layerIndex].cor).convertSRGBToLinear() },
      lineOpacity: { value: LAYER_DEFS[layerIndex].opacidade },
      resolution: { value: new THREE.Vector2(1920, 1080) },
      lineWidth: { value: (lightFilament ? FILAMENT_CI_LINE_WIDTH : 2) * CI_WIDTH_SCALE[layerIndex] * globalCIWidthUniform.value },
      filamentProfile: { value: lightFilament ? 1.0 : 0.0 },
      nearPlane: { value: 0.1 }
    },
    vertexShader: `
      uniform vec2 resolution;
      uniform float lineWidth;
      uniform float filamentProfile;
      uniform float nearPlane;
      attribute vec3 instanceStart;
      attribute vec3 instanceEnd;
      varying float vAcross;
      varying float vDiscard;

      void main() {
        vec4 startView = modelViewMatrix * vec4(instanceStart, 1.0);
        vec4 endView = modelViewMatrix * vec4(instanceEnd, 1.0);
        bool startBehind = startView.z > -nearPlane;
        bool endBehind = endView.z > -nearPlane;
        vDiscard = 0.0;

        if (startBehind && endBehind) {
          vDiscard = 1.0;
          startView = vec4(0.0, 0.0, -nearPlane, 1.0);
          endView = startView;
        } else if (startBehind) {
          float t = (-nearPlane - startView.z) / (endView.z - startView.z);
          startView = mix(startView, endView, clamp(t, 0.0, 1.0));
        } else if (endBehind) {
          float t = (-nearPlane - endView.z) / (startView.z - endView.z);
          endView = mix(endView, startView, clamp(t, 0.0, 1.0));
        }

        vec4 startClip = projectionMatrix * startView;
        vec4 endClip = projectionMatrix * endView;
        vec2 startNdc = startClip.xy / startClip.w;
        vec2 endNdc = endClip.xy / endClip.w;
        vec2 directionPixels = (endNdc - startNdc) * resolution;
        float directionLength = max(length(directionPixels), 0.0001);
        vec2 direction = directionPixels / directionLength;
        vec2 normal = vec2(-direction.y, direction.x);

        bool useEnd = position.y > 0.5;
        vec4 clipPoint = useEnd ? endClip : startClip;
        vec2 pointNdc = useEnd ? endNdc : startNdc;
        float endpointDirection = useEnd ? 1.0 : -1.0;
        // Keep wide translucent halos from piling up at adjacent segment ends.
        float capLength = lineWidth * mix(1.0, 0.115, filamentProfile);
        pointNdc += direction * endpointDirection * capLength / resolution;
        pointNdc += normal * position.x * lineWidth / resolution;
        clipPoint.xy = pointNdc * clipPoint.w;

        vAcross = position.x;
        gl_Position = clipPoint;
      }
    `,
    fragmentShader: `
      uniform vec3 lineColor;
      uniform float lineOpacity;
      uniform float filamentProfile;
      varying float vAcross;
      varying float vDiscard;

      void main() {
        if (vDiscard > 0.5) discard;
        // Mesma queda difusa das linhas de energia da vista interativa:
        // núcleo brilhante + halo suave, indo a zero na borda (sem corte seco).
        float d = abs(vAcross);
        if (filamentProfile > 0.5) {
          // Bright colored core with two soft falloffs. Keep the layer hue
          // and inherited opacity; avoid additive blending at the Alpha Point.
          float coreLight = exp(-d * d * 48.0);
          float innerGlow = exp(-d * d * 11.0);
          float outerGlow = exp(-d * d * 3.0);
          float feather = 1.0 - smoothstep(0.70, 1.0, d);
          float filamentAlpha = lineOpacity * feather *
            (2.15 * coreLight + 0.60 * innerGlow + 0.29 * outerGlow);
          // Lift the strongest RGB channel without desaturating the CI hue.
          float colorPeak = max(max(lineColor.r, lineColor.g), max(lineColor.b, 0.001));
          vec3 vividCore = mix(lineColor / colorPeak, vec3(1.0), 0.008);
          vec3 filamentColor = mix(lineColor, vividCore, coreLight);
          gl_FragColor = vec4(filamentColor, clamp(filamentAlpha, 0.0, 1.0));
        } else {
          float halo = pow(max(0.0, 1.0 - d * d), 1.7);
          float core = exp(-d * d * 9.0);
          float energyAlpha = halo * 0.85 + core * 0.45;
          if (energyAlpha <= 0.001) discard;
          // Keep vivid hue; glow is carried by alpha instead of mixing in white.
          gl_FragColor = vec4(lineColor, lineOpacity * energyAlpha);
        }
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false
  });

  recordingWideMaterialCache[cacheIndex] = material;
  return material;
}

// Geometria da fita de energia: mesmos segmentos do LineSegments original,
// convertidos em quads instanciados em espaço de tela (como a versão de
// gravação, mas com cache próprio para não ser descartada por ela).
function getEnergyCIGeometry(sourceGeometry) {
  const cached = energyCIGeometryCache.get(sourceGeometry);
  if (cached) return cached;

  const source = sourceGeometry.getAttribute('position');
  const segmentCount = Math.floor(source.count / 2);
  const starts = new Float32Array(segmentCount * 3);
  const ends = new Float32Array(segmentCount * 3);

  for (let segment = 0; segment < segmentCount; segment++) {
    const sourceIndex = segment * 2;
    const targetIndex = segment * 3;
    starts[targetIndex] = source.getX(sourceIndex);
    starts[targetIndex + 1] = source.getY(sourceIndex);
    starts[targetIndex + 2] = source.getZ(sourceIndex);
    ends[targetIndex] = source.getX(sourceIndex + 1);
    ends[targetIndex + 1] = source.getY(sourceIndex + 1);
    ends[targetIndex + 2] = source.getZ(sourceIndex + 1);
  }

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex([0, 2, 1, 2, 3, 1]);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -1, 0, 0,
     1, 0, 0,
    -1, 1, 0,
     1, 1, 0
  ], 3));
  geometry.setAttribute('instanceStart', new THREE.InstancedBufferAttribute(starts, 3));
  geometry.setAttribute('instanceEnd', new THREE.InstancedBufferAttribute(ends, 3));
  geometry.instanceCount = segmentCount;
  energyCIGeometryCache.set(sourceGeometry, geometry);
  return geometry;
}

function getEnergyCIMaterial(layerIndex, lightFilament = false) {
  const cacheIndex = layerIndex + (lightFilament ? LAYER_DEFS.length : 0);
  if (energyCIMaterialCache[cacheIndex]) return energyCIMaterialCache[cacheIndex];

  const material = new THREE.ShaderMaterial({
    uniforms: {
      lineColor: { value: new THREE.Color(LAYER_DEFS[layerIndex].cor).convertSRGBToLinear() },
      lineOpacity: { value: LAYER_DEFS[layerIndex].opacidade },
      resolution: { value: new THREE.Vector2(1920, 1080) },
      lineWidth: { value: (lightFilament ? FILAMENT_CI_LINE_WIDTH : ENERGY_CI_LINE_WIDTH) * CI_WIDTH_SCALE[layerIndex] * globalCIWidthUniform.value },
      filamentProfile: { value: lightFilament ? 1.0 : 0.0 },
      nearPlane: { value: 0.1 }
    },
    vertexShader: `
      uniform vec2 resolution;
      uniform float lineWidth;
      uniform float filamentProfile;
      uniform float nearPlane;
      attribute vec3 instanceStart;
      attribute vec3 instanceEnd;
      varying float vAcross;
      varying float vDiscard;

      void main() {
        vec4 startView = modelViewMatrix * vec4(instanceStart, 1.0);
        vec4 endView = modelViewMatrix * vec4(instanceEnd, 1.0);
        bool startBehind = startView.z > -nearPlane;
        bool endBehind = endView.z > -nearPlane;
        vDiscard = 0.0;

        if (startBehind && endBehind) {
          vDiscard = 1.0;
          startView = vec4(0.0, 0.0, -nearPlane, 1.0);
          endView = startView;
        } else if (startBehind) {
          float t = (-nearPlane - startView.z) / (endView.z - startView.z);
          startView = mix(startView, endView, clamp(t, 0.0, 1.0));
        } else if (endBehind) {
          float t = (-nearPlane - endView.z) / (startView.z - endView.z);
          endView = mix(endView, startView, clamp(t, 0.0, 1.0));
        }

        vec4 startClip = projectionMatrix * startView;
        vec4 endClip = projectionMatrix * endView;
        vec2 startNdc = startClip.xy / startClip.w;
        vec2 endNdc = endClip.xy / endClip.w;
        vec2 directionPixels = (endNdc - startNdc) * resolution;
        float directionLength = max(length(directionPixels), 0.0001);
        vec2 direction = directionPixels / directionLength;
        vec2 normal = vec2(-direction.y, direction.x);

        bool useEnd = position.y > 0.5;
        vec4 clipPoint = useEnd ? endClip : startClip;
        vec2 pointNdc = useEnd ? endNdc : startNdc;
        float endpointDirection = useEnd ? 1.0 : -1.0;
        // Keep wide translucent halos from piling up at adjacent segment ends.
        float capLength = lineWidth * mix(1.0, 0.115, filamentProfile);
        pointNdc += direction * endpointDirection * capLength / resolution;
        pointNdc += normal * position.x * lineWidth / resolution;
        clipPoint.xy = pointNdc * clipPoint.w;

        vAcross = position.x;
        gl_Position = clipPoint;
      }
    `,
    fragmentShader: `
      uniform vec3 lineColor;
      uniform float lineOpacity;
      uniform float filamentProfile;
      varying float vAcross;
      varying float vDiscard;

      void main() {
        if (vDiscard > 0.5) discard;
        float d = abs(vAcross);
        if (filamentProfile > 0.5) {
          // Bright colored core with two soft falloffs. Keep the layer hue
          // and inherited opacity; avoid additive blending at the Alpha Point.
          float coreLight = exp(-d * d * 48.0);
          float innerGlow = exp(-d * d * 11.0);
          float outerGlow = exp(-d * d * 3.0);
          float feather = 1.0 - smoothstep(0.70, 1.0, d);
          float filamentAlpha = lineOpacity * feather *
            (2.15 * coreLight + 0.60 * innerGlow + 0.29 * outerGlow);
          // Lift the strongest RGB channel without desaturating the CI hue.
          float colorPeak = max(max(lineColor.r, lineColor.g), max(lineColor.b, 0.001));
          vec3 vividCore = mix(lineColor / colorPeak, vec3(1.0), 0.008);
          vec3 filamentColor = mix(lineColor, vividCore, coreLight);
          gl_FragColor = vec4(filamentColor, clamp(filamentAlpha, 0.0, 1.0));
        } else {
          float halo = pow(max(0.0, 1.0 - d * d), 1.7);
          float core = exp(-d * d * 9.0);
          float energyAlpha = halo * 0.85 + core * 0.45;
          if (energyAlpha <= 0.001) discard;
          // Keep vivid hue; glow is carried by alpha instead of mixing in white.
          gl_FragColor = vec4(lineColor, lineOpacity * energyAlpha);
        }
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false
  });

  energyCIMaterialCache[cacheIndex] = material;
  return material;
}

function createEnergyCIMesh(sourceLine, layerIndex) {
  if (sourceLine.userData.energyLine) return sourceLine.userData.energyLine;
  const energyLine = new THREE.Mesh(
    getEnergyCIGeometry(sourceLine.geometry),
    getEnergyCIMaterial(layerIndex, sourceLine.userData.lightFilament === true)
  );
  energyLine.name = 'energyCI';
  energyLine.visible = true;
  energyLine.frustumCulled = false;
  energyLine.renderOrder = sourceLine.renderOrder;
  sourceLine.userData.energyLine = energyLine;
  energyCIPairs.push({ sourceLine, energyLine, layerIndex });
  return energyLine;
}

function syncEnergyCILines() {
  if (!energyCIMaterialCache.length) return;
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const pixelRatio = renderer.getPixelRatio();
  const layerMaterials = sharedCompalphaResources ? sharedCompalphaResources.layerMaterials : null;
  energyCIMaterialCache.forEach((material, cacheIndex) => {
    if (!material) return;
    const layerIndex = cacheIndex % LAYER_DEFS.length;
    const uniforms = material.uniforms;
    uniforms.resolution.value.set(Math.max(1, size.x), Math.max(1, size.y));
    uniforms.lineWidth.value = (uniforms.filamentProfile.value > 0.5
      ? FILAMENT_CI_LINE_WIDTH : ENERGY_CI_LINE_WIDTH) * CI_WIDTH_SCALE[layerIndex] * pixelRatio * globalCIWidthUniform.value;
    const srcMat = layerMaterials && layerMaterials[layerIndex];
    if (srcMat) {
      uniforms.lineColor.value.copy(srcMat.color).convertSRGBToLinear();
      uniforms.lineOpacity.value = srcMat.transparent ? srcMat.opacity : 1;
    }
    uniforms.nearPlane.value = camera.near;
  });
}

function createRecordingWideCIMesh(sourceLine, layerIndex) {
  if (sourceLine.userData.recordingWideLine) return sourceLine.userData.recordingWideLine;
  const wideLine = new THREE.Mesh(
    getRecordingWideGeometry(sourceLine.geometry),
    getRecordingWideMaterial(layerIndex, sourceLine.userData.lightFilament === true)
  );
  wideLine.name = 'recordingWideCI';
  wideLine.visible = false;
  wideLine.frustumCulled = false;
  wideLine.renderOrder = sourceLine.renderOrder;
  sourceLine.userData.recordingWideLine = wideLine;
  recordingCIPairs.push({ sourceLine, wideLine, layerIndex });
  return wideLine;
}

function ensureRecordingWideCIMeshes() {
  const visibleRoot=window.compalphaLab?.active?window.compalphaLab.root:window.metalphaAssembly?.active?window.metalphaAssembly.root:universeGroup;
  visibleRoot.traverse(object => {
    if (object.name !== 'ciMeridians' || object.userData.recordingWideLine || !object.parent) return;
    object.parent.add(createRecordingWideCIMesh(object, object.userData.ciLayerIndex));
  });
}

function releaseRecordingWideCIMeshes() {
  if (!recordingCIPairs.length && !recordingWideMaterialCache.length) return;
  const geometries = new Set();
  const materials = new Set();
  recordingCIPairs.forEach(({ sourceLine, wideLine }) => {
    if (wideLine.parent) wideLine.parent.remove(wideLine);
    if (wideLine.geometry) geometries.add(wideLine.geometry);
    if (wideLine.material) materials.add(wideLine.material);
    delete sourceLine.userData.recordingWideLine;
  });
  // A guided alignment toggle can leave an alternate ribbon in the cache.
  meridianGeometryCache.forEach(source => {
    const cached = recordingWideGeometryCache.get(source);
    if (cached) geometries.add(cached);
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  recordingWideGeometryCache = new WeakMap();
  recordingWideMaterialCache = [];
  recordingCIPairs = [];
}

function getSharedCompalphaResources() {
  if (sharedCompalphaResources) return sharedCompalphaResources;
  sharedCompalphaResources = {
    sphereGeometry: new THREE.SphereGeometry(0.12,16,16),
    sphereMaterial: new THREE.MeshBasicMaterial({color:0xffffff}),
    axisGeometry: new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,-1),new THREE.Vector3(0,0,1)]),
    axisMaterial: new THREE.LineBasicMaterial({color:0xff0000}),
    coneGeometry: new THREE.ConeGeometry(0.1,0.314,16),
    coneMaterial: new THREE.MeshBasicMaterial({color:0xff0000}),
    layerMaterials: activeLayerDefs().map(ld => new THREE.LineBasicMaterial({
      color: ld.cor,
      transparent: true,
      opacity: ld.opacidade,
      linewidth: 0.7,
      depthWrite: false
    }))
  };
  return sharedCompalphaResources;
}

function buildCompalpha(index, meridianCount, meronIndex = 0, forceLightFilament = false) {
  const group = new THREE.Group();
  group.name = `compalpha-${index + 1}`;
  group.userData.compalphaIndex = index;
  const resources = getSharedCompalphaResources();
  const layerGroups = []; const layerMaterials = [];
  activeLayerDefs().forEach((ld, li) => {
    const layerGroup = new THREE.Group(); layerGroup.name = 'layer-'+li;
    const mat = resources.layerMaterials[li];
    layerMaterials.push(mat);
    const sourceLine = new THREE.LineSegments(getMeridianGeometry(meridianCount, li, ld), mat);
    sourceLine.name = 'ciMeridians';
    sourceLine.userData.ciLayerIndex = li;
    sourceLine.userData.lightFilament = forceLightFilament || useMetalphaLightFilament(meronIndex, meridianCount);
    // A linha fina original fica oculta: ela segue como fonte geométrica /
    // de cor e opacidade, mas o que se vê é a fita difusa de energia.
    sourceLine.visible = false;
    layerGroup.add(sourceLine);
    layerGroup.add(createEnergyCIMesh(sourceLine, li));
    if (activeRecordingProfile) layerGroup.add(createRecordingWideCIMesh(sourceLine, li));
    group.add(layerGroup); layerGroups.push(layerGroup);
  });
  group.userData.layerGroups = layerGroups; group.userData.layerMaterials = layerMaterials;
  const alphaPoint = new THREE.Mesh(resources.sphereGeometry, resources.sphereMaterial);
  alphaPoint.name = 'alphaPoint';
  group.add(alphaPoint);

  const axisGroup = new THREE.Group(); axisGroup.name = 'alphaVector';
  axisGroup.add(new THREE.Line(resources.axisGeometry, resources.axisMaterial));
  const cone = new THREE.Mesh(resources.coneGeometry, resources.coneMaterial);
  cone.position.set(0,0,1.157); cone.rotation.x = Math.PI/2; axisGroup.add(cone);

  group.add(axisGroup);
  group.add(makeAlphaLabel('Cα '+(index+1)));
  return group;
}

function getOutwardFaceIndices(indices) {
  const ordered = indices.slice();
  const a = basePositions[ordered[0]];
  const b = basePositions[ordered[1]];
  const c = basePositions[ordered[2]];
  const normal = new THREE.Vector3()
    .subVectors(b, a)
    .cross(new THREE.Vector3().subVectors(c, a));
  const center = ordered.reduce(
    (sum, index) => sum.add(basePositions[index]),
    new THREE.Vector3()
  ).divideScalar(ordered.length);

  if (normal.dot(center) < 0) ordered.reverse();
  return ordered;
}

function updateFaceGeometry(mesh, scale) {
  const positions = mesh.geometry.getAttribute('position');
  mesh.userData.faceIndices.forEach((vertexIndex, localIndex) => {
    const comp = mesh.userData.localComps?.[vertexIndex];
    const vertex = comp ? comp.position : basePositions[vertexIndex].clone().multiplyScalar(scale);
    positions.setXYZ(localIndex, vertex.x, vertex.y, vertex.z);
  });
  positions.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingBox();
  mesh.geometry.computeBoundingSphere();
}

function createFaceMesh(face, scale) {
  const geometry = new THREE.BufferGeometry();
  const faceIndices = getOutwardFaceIndices(face.indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(faceIndices.length * 3, 3));
  geometry.setIndex(faceIndices.length === 4 ? [0,1,2, 0,2,3] : [0,1,2]);

  const material = new THREE.MeshBasicMaterial({
    color: face.color,
    transparent: true,
    opacity: face.opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: true
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.faceIndices = faceIndices;
  mesh.renderOrder = 1;
  updateFaceGeometry(mesh, scale);
  return mesh;
}

// === RI CONFIG - SEGMENTOS CURTOS, LINHAS FINAS, CORES VIVAS ===
let riRotationSpeed = 0.012; // lento para perceber o giro
let riDashCountMC = 32;  // cada segmento anterior foi dividido em dois
let riDashCountIMC = 28; // cada segmento anterior foi dividido em dois
let riTubeThicknessFactor = 0.0064155; // 30% thinner; circle diameter does not change

function createRIAnimatedCircle({ center, normal, radius, lineColor, beadColor, direction, name }) {
  const circle = new THREE.Group();
  circle.name = name;
  circle.position.copy(center);
  circle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize());

  const isMC = name && name.startsWith('MC-');
  
  let vividLineColor, vividBeadColor;
  if(isMC){
    vividLineColor = 0x006dff;
    vividBeadColor = 0x0099ff;
  } else {
    vividLineColor = 0xffffff;
    vividBeadColor = 0xffffff;
  }

  const refPoints = [];
  const refSegments = 96;
  for (let i = 0; i < refSegments; i++) {
    const angle = (i / refSegments) * Math.PI * 2;
    refPoints.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0));
  }
  const refSegmentsPoints=[];
  for(let i=0;i<refPoints.length;i++)refSegmentsPoints.push(refPoints[i],refPoints[(i+1)%refPoints.length]);
  const refSource=new THREE.BufferGeometry().setFromPoints(refSegmentsPoints);
  const refLine=makeAuxCIMesh(getEnergyCIGeometry(refSource),makeAuxCIMaterial(vividLineColor,.30,CI_WIDTH_SCALE[isMC?1:0]));
  refSource.dispose();
  circle.add(refLine);

  const dashCount = isMC ? riDashCountMC : riDashCountIMC;
  const dashFillRatio = 0.78; // denso
  const dashArc = (Math.PI * 2 / dashCount) * dashFillRatio;
  // Espessura base - ajuste dinâmico é feito em updateCommonRICircles para Mod/Exd
  const tubeRadius = Math.max(radius * riTubeThicknessFactor, 0.003255); // 30% thinner than the prior RI line
  
  const dashTubeRadiusUniform={value:tubeRadius};
  const dashGroup = new THREE.Group();
  dashGroup.name = name + '-dashes';
  
  for (let d = 0; d < dashCount; d++) {
    const startAngle = d * (Math.PI * 2 / dashCount);
    const torusGeo = new THREE.TorusGeometry(radius, tubeRadius, 10, 20, dashArc);
    const dashMat = new THREE.MeshBasicMaterial({ 
      color: vividBeadColor, 
      transparent: false,
      opacity: 1.0
    });
    // Move only the tube cross-section along the original surface normal.
    // Its center curve, dash lengths, orientation and rotation are unchanged.
    dashMat.onBeforeCompile=shader=>{
      shader.uniforms.ciThickness=globalCIWidthUniform;
      shader.uniforms.ciTubeRadius=dashTubeRadiusUniform;
      shader.vertexShader='uniform float ciThickness, ciTubeRadius;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed += normal * ciTubeRadius * (ciThickness - 1.0);');
    };
    const dashMesh = new THREE.Mesh(torusGeo, dashMat);
    dashMesh.rotation.z = startAngle;
    dashMesh.position.z = 0.002;
    dashGroup.add(dashMesh);
  }

  circle.add(dashGroup);

  circle.userData.ri = {
    radius,
    baseRadius: radius,
    baseTubeRadius: tubeRadius,
    dashCount,
    dashArc,
    lastThicknessMultiplier: isMC ? 1.0 : 1.0,
    currentTubeRadius: tubeRadius,
    dashTubeRadiusUniform,
    direction,
    phase: Math.random() * Math.PI * 2,
    dashGroup,
    refMaterial: refLine.material,
    dashMaterials: dashGroup.children.map(child => child.material)
  };
  riAnimatedCircles.push(circle);
  return circle;
}

function getRIDistanceVisual() {
  const amount = THREE.MathUtils.clamp(triadSeparationAmount, 0, TRIAD_SEPARATION_DISTANCE);
  if (amount <= MOLECULAR_TRIAD_SEPARATION_DISTANCE) {
    return {
      stage: amount < MOLECULAR_TRIAD_SEPARATION_DISTANCE * .5 ? 'md' : 'mod',
      mix: THREE.MathUtils.clamp(amount / MOLECULAR_TRIAD_SEPARATION_DISTANCE, 0, 1),
      from: RI_DISTANCE_COLORS.md,
      to: RI_DISTANCE_COLORS.mod
    };
  }
  const mix = (amount - MOLECULAR_TRIAD_SEPARATION_DISTANCE) /
    (TRIAD_SEPARATION_DISTANCE - MOLECULAR_TRIAD_SEPARATION_DISTANCE);
  return {
    stage: mix < .5 ? 'mod' : 'exd',
    mix: THREE.MathUtils.clamp(mix, 0, 1),
    from: RI_DISTANCE_COLORS.mod,
    to: RI_DISTANCE_COLORS.exd
  };
}

function updateRIDistancePresentation() {
  const visual = getRIDistanceVisual();
  if (!buildInteractionActive && buildInteractionTab==='forces') {
    document.querySelectorAll('[data-distance-stage]').forEach(item => {
      item.classList.toggle('active', item.dataset.distanceStage === visual.stage);
      item.setAttribute('aria-pressed', String(item.dataset.distanceStage === visual.stage));
    });
  }

  riAnimatedCircles.forEach(circle => {
    const ri = circle.userData.ri;
    if (!ri) return;
    const colorRole = circle.userData.circleKind === 'MC' ? 'common' : 'intra';
    const color = new THREE.Color(visual.from[colorRole]).lerp(
      new THREE.Color(visual.to[colorRole]), visual.mix
    );
    // Improve contrast through saturation and reference-line opacity, not tube width.
    if(forceATPresentation){
      const hsl={};color.getHSL(hsl);
      if(hsl.s>.01)color.setHSL(hsl.h,1,Math.max(.5,hsl.l));
    }
    if(ri.refMaterial){ri.refMaterial.uniforms.lineColor.value.copy(color).convertSRGBToLinear();ri.refMaterial.uniforms.globalOpacity.value=forceATPresentation?.48:.30;}
    ri.dashMaterials?.forEach(material => material.color.copy(color));
  });
}

function buildRotatingInteraction(metalphaGroup) {
  const interactionGroup = new THREE.Group();
  interactionGroup.name = 'rotatingInteraction';
  interactionGroup.visible = false;
  metalphaGroup.add(interactionGroup);
  metalphaGroup.userData.interactionGroup = interactionGroup;
  metalphaGroup.userData.faceRICircles = [];

  // The cuboctahedron has eight triangular faces. Each face contains one
  // common MC and three IMC, one for each vertex-face incidence.
  cuboFaces.slice(0, 8).forEach((face, faceIndex) => {
    const commonCircle = createRIAnimatedCircle({
      center: new THREE.Vector3(),
      normal: new THREE.Vector3(0, 0, 1),
      radius: 1,
      lineColor: 0x446dff,
      beadColor: 0x68a7ff,
      direction: 1,
      name: `MC-F${faceIndex + 1}`
    });
    commonCircle.userData.faceIndex = faceIndex;
    commonCircle.userData.faceIndices = face.indices.slice();
    commonCircle.userData.circleKind = 'MC';
    interactionGroup.add(commonCircle);
    metalphaGroup.userData.faceRICircles.push(commonCircle);

    face.indices.forEach((vertexIndex, faceVertexIndex) => {
      const intraCircle = createRIAnimatedCircle({
        center: new THREE.Vector3(),
        normal: new THREE.Vector3(0, 0, 1),
        radius: 1,
        lineColor: 0xffffff,
        beadColor: 0xffffff,
        direction: 1,
        name: `IMC-F${faceIndex + 1}-V${faceVertexIndex + 1}`
      });
      intraCircle.userData.faceIndex = faceIndex;
      intraCircle.userData.faceIndices = face.indices.slice();
      intraCircle.userData.vertexIndex = vertexIndex;
      intraCircle.userData.circleKind = 'IMC';
      interactionGroup.add(intraCircle);
      metalphaGroup.userData.faceRICircles.push(intraCircle);
    });
  });
  updateCommonRICircles(metalphaGroup);
}

function updateCommonRICircles(metalphaGroup) {
  if (!metalphaGroup?.userData.faceRICircles) return;
  const faceGeometry = new Map();

  metalphaGroup.userData.faceRICircles.forEach(circle => {
    const indices = circle.userData.faceIndices;
    const comps = indices.map(index => metalphaGroup.userData.localComps[index]);
    const center = comps.reduce((sum, comp) => sum.add(comp.position), new THREE.Vector3()).divideScalar(3);
    const a = comps[0].position, b = comps[1].position, c = comps[2].position;
    const normal = new THREE.Vector3().subVectors(b, a)
      .cross(new THREE.Vector3().subVectors(c, a)).normalize();
    if (normal.dot(center) < 0) normal.negate();
    const commonRadius = comps.reduce(
      (sum, comp) => sum + center.distanceTo(comp.position), 0
    ) / 3;

    let data = faceGeometry.get(circle.userData.faceIndex);
    if (!data) {
      const vertexDirections = indices.map((vertexIndex, localIndex) => {
        const radial = comps[localIndex].position.clone().sub(center).normalize();
        const tangent = new THREE.Vector3().crossVectors(normal, radial).normalize();
        const axis = new THREE.Vector3(0, 0, 1)
          .applyQuaternion(metalphaGroup.userData.localComps[vertexIndex].userData.baseQuat)
          .normalize();
        const projection = axis.dot(tangent);
        return Math.abs(projection) < 1e-5 ? 1 : Math.sign(projection);
      });
      const directionSum = vertexDirections.reduce((sum, direction) => sum + direction, 0);
      data = { center, normal, commonRadius, comps, indices, vertexDirections,
        commonDirection: directionSum === 0 ? vertexDirections[0] : Math.sign(directionSum) };
      faceGeometry.set(circle.userData.faceIndex, data);
    }

    let radius = data.commonRadius;
    // Ajuste dinâmico de espessura para MoC e ExC nos modos Mod e Exd
    // MC (md) = espessura original, MoC (mod) = 50%, ExC (exd) = 33%
    if (circle.userData.circleKind === 'MC' || forceATPresentation) {
      let desiredMultiplier = 1.0;
      const thicknessStage=forceATPresentation?getRIDistanceVisual().stage:fiveMeronRIDistanceStage;
      if (typeof thicknessStage !== 'undefined') {
        if (thicknessStage === 'mod') desiredMultiplier = 0.5; // MoC = metade
        else if (thicknessStage === 'exd') desiredMultiplier = 0.33; // ExC = 1/3
      }
      // Se o multiplicador mudou, recria geometria dos dashes com nova espessura
      if (circle.userData.ri.lastThicknessMultiplier !== desiredMultiplier) {
        const baseRadius = circle.userData.ri.baseRadius || circle.userData.ri.radius;
        const baseTube = circle.userData.ri.baseTubeRadius || (baseRadius * riTubeThicknessFactor);
        const newTubeRadius = Math.max(baseRadius * riTubeThicknessFactor * desiredMultiplier, 0.003255 * desiredMultiplier);
        // Recria geometria de cada dash
        circle.userData.ri.dashGroup.children.forEach((dashMesh, d) => {
          const startAngle = d * (Math.PI * 2 / circle.userData.ri.dashCount);
          const dashArc = circle.userData.ri.dashArc;
          const newGeo = new THREE.TorusGeometry(baseRadius, newTubeRadius, 10, 20, dashArc);
          dashMesh.geometry.dispose();
          dashMesh.geometry = newGeo;
          dashMesh.rotation.z = startAngle;
        });
        circle.userData.ri.lastThicknessMultiplier = desiredMultiplier;
        circle.userData.ri.currentTubeRadius = newTubeRadius;
        circle.userData.ri.dashTubeRadiusUniform.value = newTubeRadius;
      }
    }

    circle.position.copy(data.center);
    if (circle.userData.circleKind === 'IMC') {
      const localIndex = data.indices.indexOf(circle.userData.vertexIndex);
      const radial = data.comps[localIndex].position.clone().sub(data.center).normalize();
      radius = data.commonRadius * INTRA_COMMON_RATIO;
      circle.position.addScaledVector(radial, data.commonRadius - radius);
      circle.userData.ri.direction = data.vertexDirections[localIndex];
    } else {
      circle.userData.ri.direction = data.commonDirection;
    }

    circle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    const scale = radius / circle.userData.ri.radius;
    circle.scale.setScalar(scale);
    circle.visible = riRunning && indices.every(
      vertexIndex => metalphaTriadVisible[COMP_TO_TRIAD.get(vertexIndex)]
    );
  });
  updateRIDistancePresentation();
}

function buildMeronGroup(meronIndex = 0) {
  const group = new THREE.Group();
  const mEdgeGroup = new THREE.Group();
  const mTriadeGroup = new THREE.Group();
  const mFaceGroup = new THREE.Group(); // New group for translucent faces

  group.add(mEdgeGroup);
  group.add(mTriadeGroup);
  group.add(mFaceGroup);

  group.userData = {
    edgeGroup: mEdgeGroup,
    triadeGroup: mTriadeGroup,
    faceGroup: mFaceGroup,
    localComps: [],
    meronIndex
  };

  for(let i=0; i<12; i++){
    const comp = buildCompalpha(i, currentMeridians, meronIndex);
    group.add(comp);
    compalphas.push(comp);
    group.userData.localComps.push(comp);
  }

  triades.forEach(t=>{
    const triCenter = new THREE.Vector3().add(basePositions[t.indices[0]]).add(basePositions[t.indices[1]]).add(basePositions[t.indices[2]]).divideScalar(3);
    const triNormal = triCenter.clone().normalize();
    t.indices.forEach(compIdx=>{
      const comp = group.userData.localComps[compIdx];
      const radial = basePositions[compIdx].clone().sub(triCenter).normalize();
      const axisDir = new THREE.Vector3().crossVectors(triNormal, radial).normalize();
      comp.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), axisDir);
      comp.userData.baseQuat = comp.quaternion.clone();
    });
  });

  const edgeMat = new THREE.LineBasicMaterial({ color: 0x5f6d8a, transparent: true, opacity: 0.7 });
  for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)if(basePositions[i].distanceTo(basePositions[j])<115){
    const line = new THREE.Line(new THREE.BufferGeometry(), edgeMat);
    mEdgeGroup.add(line); edgeLines.push({line,a:i,b:j,comps:group.userData.localComps});
  }

  triades.forEach((t, triadIndex)=>{
    const mat = new THREE.LineBasicMaterial({ color: 0xbfcfe6, transparent:true, opacity: 0.85 });
    [[t.indices[0],t.indices[1]],[t.indices[1],t.indices[2]],[t.indices[2],t.indices[0]]].forEach(([a,b])=>{
      const line = new THREE.Line(new THREE.BufferGeometry(), mat);
      line.userData.triadIndex = triadIndex;
      mTriadeGroup.add(line); triadeLines.push({line,a,b,comps:group.userData.localComps});
    });
  });

  // Create translucent faces - colors by meronic level
  const scale = currentDistance / 110;
  let meronColor, meronOpacity;
  if (meronIndex === 0) {
    // Metalpha - translucent white
    meronColor = 0xffffff; meronOpacity = 0.45;
  } else if (meronIndex >= 1 && meronIndex <= 4) {
    // Pentalpha - translucent lilac
    meronColor = 0x8A2BE2; meronOpacity = 0.50;
  } else if (meronIndex >= 5 && meronIndex <= 20) {
    // 3F: all 16 cuboctahedra belong to the same structural foundation - blue
    meronColor = 0x0000FF; meronOpacity = 0.55;
  } else {
    // 4F: the 48 cuboctahedra that complete Mass 69 - green
    meronColor = 0x00FF00; meronOpacity = 0.60;
  }

  cuboFaces.forEach(face => {
    const faceWithMeronColor = { ...face, color: meronColor, opacity: meronOpacity };
    const mesh = createFaceMesh(faceWithMeronColor, scale);
    mesh.userData.localComps = group.userData.localComps;
    mesh.userData.triadIndex = triades.findIndex(triad =>
      triad.indices.length === face.indices.length &&
      triad.indices.every(index => face.indices.includes(index))
    );
    updateFaceGeometry(mesh, scale);
    mFaceGroup.add(mesh);
    faceMeshes.push(mesh);
  });

  if (meronIndex === 0) buildRotatingInteraction(group);

  return group;
}

function getMeronicFoundationColor(meronIndex) {
  if (meronIndex === 0) return 0xFFFFFF;
  if (meronIndex <= 4) return 0x8A2BE2;
  if (meronIndex <= 20) return 0x0000FF;
  if (meronIndex <= 68) return 0x00FF00;
  if (meronIndex <= 152) return 0xFFD400;
  return 0xFF7A00;
}

function getLightweightFoundationColor(meronIndex) {
  return getMeronicFoundationColor(meronIndex);
}

function getLightweightFaceMaterial(color) {
  const key = String(color);
  if (!lightweightFaceMaterials.has(key)) {
    lightweightFaceMaterials.set(key, new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: faceOpacityValue,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: true
    }));
  }
  return lightweightFaceMaterials.get(key);
}

function getLightweightSharedResources() {
  if (lightweightSharedResources) return lightweightSharedResources;
  const scale = currentDistance / 110;
  const compResources = getSharedCompalphaResources();

  const alphaQuaternions = Array.from({ length: 12 }, () => new THREE.Quaternion());
  triades.forEach(triad => {
    const triCenter = triad.indices.reduce(
      (sum, index) => sum.add(basePositions[index]),
      new THREE.Vector3()
    ).divideScalar(3);
    const triNormal = triCenter.clone().normalize();
    triad.indices.forEach(compIndex => {
      const radial = basePositions[compIndex].clone().sub(triCenter).normalize();
      const axisDirection = new THREE.Vector3().crossVectors(triNormal, radial).normalize();
      alphaQuaternions[compIndex].setFromUnitVectors(new THREE.Vector3(0, 0, 1), axisDirection);
    });
  });

  const facePositions = [];
  cuboFaces.forEach(face => {
    const indices = getOutwardFaceIndices(face.indices);
    const triangles = indices.length === 4
      ? [[indices[0], indices[1], indices[2]], [indices[0], indices[2], indices[3]]]
      : [[indices[0], indices[1], indices[2]]];
    triangles.forEach(triangle => triangle.forEach(index => {
      const position = basePositions[index].clone().multiplyScalar(scale);
      facePositions.push(position.x, position.y, position.z);
    }));
  });
  const faceGeometry = new THREE.BufferGeometry();
  faceGeometry.setAttribute('position', new THREE.Float32BufferAttribute(facePositions, 3));
  faceGeometry.computeVertexNormals();
  faceGeometry.computeBoundingSphere();

  const edgePositions = [];
  for (let first = 0; first < 12; first++) {
    for (let second = first + 1; second < 12; second++) {
      if (basePositions[first].distanceTo(basePositions[second]) >= 115) continue;
      const a = basePositions[first].clone().multiplyScalar(scale);
      const b = basePositions[second].clone().multiplyScalar(scale);
      edgePositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  const edgeGeometry = new THREE.BufferGeometry();
  edgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(edgePositions, 3));

  const axisPositions = [];
  alphaQuaternions.forEach((quaternion, index) => {
    const center = basePositions[index].clone().multiplyScalar(scale);
    const direction = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion);
    const start = center.clone().addScaledVector(direction, -1);
    const end = center.clone().addScaledVector(direction, 1);
    axisPositions.push(start.x, start.y, start.z, end.x, end.y, end.z);
  });
  const axisGeometry = new THREE.BufferGeometry();
  axisGeometry.setAttribute('position', new THREE.Float32BufferAttribute(axisPositions, 3));

  lightweightSharedResources = {
    scale,
    alphaQuaternions,
    faceGeometry,
    edgeGeometry,
    axisGeometry,
    edgeMaterial: new THREE.LineBasicMaterial({ color: 0x5f6d8a, transparent: true, opacity: 0.82 }),
    axisMaterial: compResources.axisMaterial,
    sphereGeometry: compResources.sphereGeometry,
    sphereMaterial: compResources.sphereMaterial,
    coneGeometry: compResources.coneGeometry,
    coneMaterial: compResources.coneMaterial
  };
  return lightweightSharedResources;
}

function buildLightweightMeronGroup(meronIndex) {
  const resources = getLightweightSharedResources();
  const group = new THREE.Group();
  const edgeGroup = new THREE.Group();
  const triadeGroup = new THREE.Group();
  const faceGroup = new THREE.Group();
  const axisVisual = new THREE.Group();

  group.add(edgeGroup);
  group.add(triadeGroup);
  group.add(faceGroup);
  group.add(axisVisual);

  group.userData = {
    edgeGroup,
    triadeGroup,
    faceGroup,
    axisVisual,
    localComps: [],
    meronIndex,
    lightweight: true
  };

  resources.alphaQuaternions.forEach((quaternion, index) => {
    const anchor = new THREE.Object3D();
    anchor.position.copy(basePositions[index]).multiplyScalar(resources.scale);
    anchor.quaternion.copy(quaternion);
    anchor.userData.baseQuat = quaternion.clone();
    group.add(anchor);
    group.userData.localComps.push(anchor);
  });

  const faceMesh = new THREE.Mesh(
    resources.faceGeometry,
    getLightweightFaceMaterial(getLightweightFoundationColor(meronIndex))
  );
  faceMesh.renderOrder = 1;
  faceGroup.add(faceMesh);
  lightweightFaceMeshes.push(faceMesh);

  edgeGroup.add(new THREE.LineSegments(resources.edgeGeometry, resources.edgeMaterial));
  axisVisual.add(new THREE.LineSegments(resources.axisGeometry, resources.axisMaterial));

  const alphaPoints = new THREE.InstancedMesh(
    resources.sphereGeometry,
    resources.sphereMaterial,
    12
  );
  const arrowheads = new THREE.InstancedMesh(
    resources.coneGeometry,
    resources.coneMaterial,
    12
  );
  const unitScale = new THREE.Vector3(1, 1, 1);
  const matrix = new THREE.Matrix4();

  resources.alphaQuaternions.forEach((quaternion, index) => {
    const center = basePositions[index].clone().multiplyScalar(resources.scale);
    matrix.compose(center, new THREE.Quaternion(), unitScale);
    alphaPoints.setMatrixAt(index, matrix);

    const direction = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion);
    const arrowPosition = center.clone().addScaledVector(direction, 1.157);
    const arrowQuaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction
    );
    matrix.compose(arrowPosition, arrowQuaternion, unitScale);
    arrowheads.setMatrixAt(index, matrix);
  });
  alphaPoints.instanceMatrix.needsUpdate = true;
  arrowheads.instanceMatrix.needsUpdate = true;
  group.add(alphaPoints);
  axisVisual.add(arrowheads);

  return group;
}

function growthPositionKey(position) {
  return [position.x, position.y, position.z]
    .map(value => Math.round(value * 1e6))
    .join(',');
}

function simulateGrowthAttachment(parentState, triIndex, invert) {
  const tri = triades[triIndex];
  const simulationScale = 1 / 110;
  const vertices = tri.indices.map(index =>
    basePositions[index].clone().multiplyScalar(simulationScale)
  );
  const centerLocal = vertices[0].clone()
    .add(vertices[1])
    .add(vertices[2])
    .divideScalar(3);
  const normalLocal = centerLocal.clone().normalize();

  if (invert) {
    centerLocal.negate();
    normalLocal.negate();
  }

  const centerWorld = centerLocal.clone().applyQuaternion(parentState.quaternion);
  const position = parentState.position.clone().addScaledVector(centerWorld, 2);
  const qFlip = new THREE.Quaternion().setFromAxisAngle(normalLocal, Math.PI);
  const quaternion = parentState.quaternion.clone().multiply(qFlip);

  return { position, quaternion, t: triIndex, invert };
}

function simulateGrowthPlan(plan) {
  const states = [{
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion()
  }];

  for (let index = 1; index < plan.length; index++) {
    const entry = plan[index];
    states.push(simulateGrowthAttachment(states[entry.p], entry.t, entry.invert));
  }
  return states;
}

function appendFoundationGeneration(
  plan,
  states,
  externalParents,
  connectorInvert,
  branchInvert,
  expectedConnectorCount,
  expectedBranchCount,
  foundationLabel
) {
  const foundationStart = states.length;
  const occupied = new Map(
    states.map((state, index) => [growthPositionKey(state.position), index])
  );
  const connectorIndices = [];
  const connectorSet = new Set();
  const branchIndices = [];
  const branchSet = new Set();

  function registerAttachment(parentIndex, triIndex, invert) {
    const state = simulateGrowthAttachment(states[parentIndex], triIndex, invert);
    const key = growthPositionKey(state.position);
    let childIndex = occupied.get(key);

    if (childIndex === undefined) {
      childIndex = states.length;
      occupied.set(key, childIndex);
      plan.push({ p: parentIndex, t: triIndex, invert });
      states.push(state);
    } else {
      const orientationMatch = Math.abs(states[childIndex].quaternion.dot(state.quaternion));
      if (orientationMatch < 1 - 1e-6) {
        throw new Error(`${foundationLabel} produced conflicting EA orientations at one center.`);
      }
    }
    return childIndex;
  }

  // Each external unit continues through the same exposed Alpha direction.
  // Coincident continuations are a single shared connector, never stacked units.
  externalParents.forEach(parentIndex => {
    const connectorIndex = registerAttachment(
      parentIndex,
      plan[parentIndex].t,
      connectorInvert
    );
    if (connectorIndex < foundationStart) {
      throw new Error(`${foundationLabel} connector returned to an earlier foundation.`);
    }
    if (!connectorSet.has(connectorIndex)) {
      connectorSet.add(connectorIndex);
      connectorIndices.push(connectorIndex);
    }
  });

  // A connector grows only through its three remaining free Alpha directions.
  connectorIndices.forEach(connectorIndex => {
    const incomingTriad = plan[connectorIndex].t;
    for (let triIndex = 0; triIndex < triades.length; triIndex++) {
      if (triIndex === incomingTriad) continue;
      const branchIndex = registerAttachment(connectorIndex, triIndex, branchInvert);
      if (branchIndex < foundationStart) {
        // This direction already meets an earlier cuboctahedron, so it is not
        // a free outward face and creates no new unit.
        continue;
      }
      // Some free directions meet another connector from the same new
      // foundation. That is a shared lateral connection, not an inner fill.
      if (connectorSet.has(branchIndex)) continue;
      if (!branchSet.has(branchIndex)) {
        branchSet.add(branchIndex);
        branchIndices.push(branchIndex);
      }
    }
  });

  if (connectorIndices.length !== expectedConnectorCount ||
      branchIndices.length !== expectedBranchCount) {
    throw new Error(
      `${foundationLabel} expected ${expectedConnectorCount} connectors and ` +
      `${expectedBranchCount} external units, but generated ` +
      `${connectorIndices.length} and ${branchIndices.length}.`
    );
  }

  return { connectorIndices, branchIndices };
}


// Reorder only the addition sequence; the canonical growth generator
// continues to determine every center, orientation and shared connector.
// Keep the first nine entries for the stable-isomer seed indices.
// Within each existing sub-layer, minimize the variance in the four
// tetrahedral branch loads, then the squared centroid displacement.
// Shared boundary units contribute fractionally to their adjacent branches.
function balanceMeronGrowthPlan(plan, states) {
  const ordered = [], oldToNew = new Map();
  const rootDirections=states.slice(1,5).map(state=>state.position.clone().normalize());
  const centerSum=new THREE.Vector3();
  const append=index=>{
    const entry=plan[index];
    if(entry && !oldToNew.has(entry.p))throw new Error('Growth parent missing for '+index);
    oldToNew.set(index,ordered.length);
    ordered.push(entry?{...entry,p:oldToNew.get(entry.p)}:null);
    centerSum.add(states[index].position);
  };
  for(let i=0;i<9;i++)append(i);
  const ends=[21,33,69,93,153,195,303];
  let start=9;
  for(const end of ends){
    const loads=[0,0,0,0],frontier=[];
    for(let index=start;index<end;index++){
      const position=states[index].position;
      const scores=rootDirections.map(root=>root.dot(position));
      const maximum=Math.max(...scores);
      const sectors=scores.map((score,branch)=>maximum-score<1e-6?branch:-1).filter(branch=>branch>=0);
      frontier.push({index,position,sectors});
    }
    while(frontier.length){
      let best=null,bestLoad=Infinity,bestOffset=Infinity,bestNext=Infinity;
      // Where candidates are equally balanced now, prefer one whose next
      // eligible addition best cancels the displacement (e.g. antipodal pairs).
      function nextOffset(candidate){
        const nextLoads=loads.map((load,i)=>load+(candidate.sectors.includes(i)?1/candidate.sectors.length:0));
        const nextSum=centerSum.clone().add(candidate.position);
        let minLoad=Infinity,minOffset=Infinity;
        for(const next of frontier){
          if(next===candidate||(!oldToNew.has(plan[next.index].p)&&plan[next.index].p!==candidate.index))continue;
          const score=nextLoads.reduce((sum,load,i)=>sum+(load+(next.sectors.includes(i)?1/next.sectors.length:0))**2,0);
          const offset=nextSum.clone().add(next.position).lengthSq();
          if(score<minLoad-1e-8||(Math.abs(score-minLoad)<=1e-8&&offset<minOffset)){minLoad=score;minOffset=offset;}
        }
        return minOffset;
      }
      for(const candidate of frontier){
        if(!oldToNew.has(plan[candidate.index].p))continue;
        const weight=1/candidate.sectors.length;
        const loadScore=loads.reduce((sum,load,i)=>sum+(load+(candidate.sectors.includes(i)?weight:0))**2,0);
        const offset=centerSum.clone().add(candidate.position).lengthSq();
        if(loadScore<bestLoad-1e-8 || (Math.abs(loadScore-bestLoad)<=1e-8 && offset<bestOffset-1e-8)){
          best=candidate;bestLoad=loadScore;bestOffset=offset;bestNext=nextOffset(candidate);
        }else if(Math.abs(loadScore-bestLoad)<=1e-8&&Math.abs(offset-bestOffset)<=1e-8){
          const lookahead=nextOffset(candidate);
          if(lookahead<bestNext-1e-8||((lookahead===bestNext||Math.abs(lookahead-bestNext)<=1e-8)&&candidate.index<best.index)){
            best=candidate;bestLoad=loadScore;bestOffset=offset;bestNext=lookahead;
          }
        }
      }
      if(!best)throw new Error('No connected candidate in growth layer '+end);
      append(best.index);
      best.sectors.forEach(branch=>loads[branch]+=1/best.sectors.length);
      frontier.splice(frontier.indexOf(best),1);
    }
    start=end;
  }
  return ordered;
}

function createMeronGrowthPlan(limit) {
  // 1F–4F: preserve the approved Metalpha-to-Nonahexacontalpha structure.
  const legacyPairs = [
    null, {p:0,t:0},{p:0,t:1},{p:0,t:2},{p:0,t:3},
    {p:1,t:0},{p:2,t:1},{p:3,t:2},{p:4,t:3},
    {p:5,t:1},{p:5,t:2},{p:5,t:3},
    {p:6,t:0},{p:6,t:2},{p:6,t:3},
    {p:7,t:0},{p:7,t:1},{p:7,t:3},
    {p:8,t:0},{p:8,t:1},{p:8,t:2}
  ];
  const plan = legacyPairs.map((entry, index) => entry && ({
    ...entry,
    invert: index >= 9
  }));

  // 21 -> 33: the 12 outer blue cuboctahedra continue outward once.
  const firstGreenIndex = plan.length;
  for (let blueIndex = 9; blueIndex <= 20; blueIndex++) {
    plan.push({ p: blueIndex, t: plan[blueIndex].t, invert: true });
  }

  // 33 -> 69: the three remaining outward Alpha directions complete 48 green.
  const firstGreenEnd = plan.length;
  for (let greenIndex = firstGreenIndex; greenIndex < firstGreenEnd; greenIndex++) {
    const incomingTriad = plan[greenIndex].t;
    for (let triIndex = 0; triIndex < triades.length; triIndex++) {
      if (triIndex === incomingTriad) continue;
      plan.push({ p: greenIndex, t: triIndex, invert: false });
    }
  }

  const states = simulateGrowthPlan(plan);

  // 5F: the 36 external green units continue to shared yellow connectors;
  // each connector then branches through its three free Alpha directions.
  const greenExternalIndices = Array.from({ length: 36 }, (_, index) => 33 + index);
  const yellow = appendFoundationGeneration(
    plan,
    states,
    greenExternalIndices,
    false,
    true,
    24,
    60,
    '5F'
  );

  // 6F repeats the same outward genealogy from the 60 external yellow units.
  // Shared centers reduce 60 continuations to 42 orange connectors; the three
  // free directions from them form 108 external orange units (42 + 108 = 150).
  appendFoundationGeneration(
    plan,
    states,
    yellow.branchIndices,
    true,
    false,
    42,
    108,
    '6F'
  );

  if (plan.length !== 303) {
    throw new Error(`The Meron 303 plan ended at ${plan.length}.`);
  }
  return balanceMeronGrowthPlan(plan, states).slice(0, limit);
}

const MERON_GROWTH = createMeronGrowthPlan(MAX_MERON_COUNT);

// === STABLE MERONIC ISOMERS ================================================
// A stable isomer is a compact non-congruent outward growth plan with the same
// Metalpha count.  Shallow shell completion and cross-branch closure are
// preferred; open linear fission fragments are reserved for a future mode.
// Proper rotations are equivalent; locked reflections are deliberately not.
const VARIETY_EXTERIOR_DIRECTIONS = [];
for (let x = -1; x <= 1; x++) {
  for (let y = -1; y <= 1; y++) {
    for (let z = -1; z <= 1; z++) {
      if (x || y || z) VARIETY_EXTERIOR_DIRECTIONS.push(new THREE.Vector3(x, y, z).normalize());
    }
  }
}

const VARIETY_PROPER_ROTATIONS = [];
const VARIETY_AXIS_PERMUTATIONS = [
  [0,1,2], [0,2,1], [1,0,2], [1,2,0], [2,0,1], [2,1,0]
];
VARIETY_AXIS_PERMUTATIONS.forEach(permutation => {
  const inversions = Number(permutation[0] > permutation[1]) +
    Number(permutation[0] > permutation[2]) +
    Number(permutation[1] > permutation[2]);
  const parity = inversions % 2 ? -1 : 1;
  [-1, 1].forEach(sx => [-1, 1].forEach(sy => [-1, 1].forEach(sz => {
    if (parity * sx * sy * sz === 1) {
      VARIETY_PROPER_ROTATIONS.push({ permutation, signs: [sx, sy, sz] });
    }
  })));
});

const MERONIC_VARIETY_STRATEGIES = [
  {
    id: 'stable-opposite-shell',
    label: 'Stable closure · opposite triad',
    scoreMode: 'shell',
    meronTenSeed: { p: 5, t: 3, invert: true }
  },
  {
    id: 'stable-same-balanced',
    label: 'Stable closure · balanced branches',
    scoreMode: 'balanced',
    meronTenSeed: { p: 5, t: 1, invert: true }
  },
  {
    id: 'stable-opposite-isotropic',
    label: 'Stable closure · isotropic',
    scoreMode: 'isotropic',
    meronTenSeed: { p: 5, t: 3, invert: true }
  }
];
const meronicVarietyTracks = new Map();

function getMeronTenConnectionClass(plan) {
  if (!plan || plan.length < 10) return 'pre-10';
  const entry = plan[9];
  const samePoleConnections = new Set([
    '5:1', '5:2',
    '6:0', '6:3',
    '7:0', '7:3',
    '8:1', '8:2'
  ]);
  return samePoleConnections.has(`${entry.p}:${entry.t}`)
    ? 'two-same-pole-triads'
    : 'one-opposite-pole-triad';
}

function canonicalMeronicVarietyKey(states, mirror = false, plan = null) {
  const centroid = states.reduce(
    (sum, state) => sum.add(state.position),
    new THREE.Vector3()
  ).divideScalar(states.length);
  let best = null;

  VARIETY_PROPER_ROTATIONS.forEach(rotation => {
    const transformed = states.map(state => {
      const source = state.position.clone().sub(centroid);
      if (mirror) source.x *= -1;
      const values = source.toArray();
      return [0, 1, 2].map(axis =>
        Math.round(rotation.signs[axis] * values[rotation.permutation[axis]] * 1e5)
      ).join(',');
    }).sort().join('|');
    if (best === null || transformed < best) best = transformed;
  });
  return `${getMeronTenConnectionClass(plan)}::${best}`;
}

function createMeronicVarietyTrack(strategy) {
  const plan = MERON_GROWTH.slice(0, 9).map(entry => entry && ({ ...entry }));
  const states = simulateGrowthPlan(plan);
  const roles = Array(plan.length).fill('inner');
  [5, 6, 7, 8].forEach(index => { roles[index] = 'connector'; });
  const branchIds = [-1, 0, 1, 2, 3, 0, 1, 2, 3];
  const depths = [0, 1, 1, 1, 1, 2, 2, 2, 2];
  const usedTriads = Array.from({ length: plan.length }, () => new Set());
  const occupied = new Set(states.map(state => growthPositionKey(state.position)));
  const track = {
    strategy,
    plan,
    states,
    roles,
    branchIds,
    depths,
    usedTriads,
    occupied,
    connectionDistance: states[1].position.length(),
    minimumSpacing: states[1].position.length() - 1e-6
  };

  // Mass 10 has exactly two connection classes.  On each upper/lower blue
  // connector, two free triads continue toward the same pole and one free
  // triad continues toward the opposite pole.  All are locally outward and
  // therefore use the face orientation opposite to the connector's incoming
  // attachment.  Seed both classes explicitly instead of inferring them from
  // a generic convex-hull score.
  const seed = strategy.meronTenSeed;
  const parentState = track.states[seed.p];
  const seedState = simulateGrowthAttachment(parentState, seed.t, seed.invert);
  track.usedTriads[seed.p].add(seed.t);
  track.plan.push({ ...seed });
  track.states.push(seedState);
  track.roles.push('external');
  track.branchIds.push(track.branchIds[seed.p]);
  track.depths.push(track.depths[seed.p] + 1);
  track.usedTriads.push(new Set());
  track.occupied.add(growthPositionKey(seedState.position));
  return track;
}

function getStableExtentAnisotropy(states, candidateState) {
  const minimum = new THREE.Vector3(Infinity, Infinity, Infinity);
  const maximum = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  states.forEach(state => {
    minimum.min(state.position);
    maximum.max(state.position);
  });
  minimum.min(candidateState.position);
  maximum.max(candidateState.position);
  const extents = maximum.sub(minimum).toArray().sort((a, b) => a - b);
  return extents[2] - extents[0];
}

function compareStableMeronicCandidates(first, second, strategy) {
  const common =
    second.metrics.crossBranchContacts - first.metrics.crossBranchContacts ||
    second.metrics.extraContacts - first.metrics.extraContacts ||
    first.metrics.continuationPenalty - second.metrics.continuationPenalty ||
    first.metrics.depth - second.metrics.depth;
  if (common) return common;

  if (strategy.scoreMode === 'balanced') {
    return first.metrics.branchLoad - second.metrics.branchLoad ||
      first.metrics.anisotropy - second.metrics.anisotropy ||
      first.metrics.maximumRadius - second.metrics.maximumRadius;
  }
  if (strategy.scoreMode === 'isotropic') {
    return first.metrics.anisotropy - second.metrics.anisotropy ||
      first.metrics.branchLoad - second.metrics.branchLoad ||
      first.metrics.maximumRadius - second.metrics.maximumRadius;
  }
  return first.metrics.maximumRadius - second.metrics.maximumRadius ||
    first.metrics.anisotropy - second.metrics.anisotropy ||
    first.metrics.branchLoad - second.metrics.branchLoad;
}

function extendMeronicVarietyTrack(track, targetCount) {
  while (track.plan.length < targetCount) {
    const centroid = track.states.reduce(
      (sum, state) => sum.add(state.position),
      new THREE.Vector3()
    ).divideScalar(track.states.length);
    const branchLoads = track.branchIds.reduce((loads, branchId) => {
      if (branchId >= 0) loads[branchId] = (loads[branchId] || 0) + 1;
      return loads;
    }, {});
    const presentMaximumRadius = Math.max(...track.states.map(state => state.position.length()));
    const candidateMap = new Map();

    track.states.forEach((parentState, parentIndex) => {
      const role = track.roles[parentIndex];
      if (role === 'inner') return;
      const incomingTriad = track.plan[parentIndex].t;
      const triadOptions = role === 'connector'
        ? [0,1,2,3].filter(triadIndex =>
            triadIndex !== incomingTriad && !track.usedTriads[parentIndex].has(triadIndex)
          )
        : (track.usedTriads[parentIndex].has(incomingTriad) ? [] : [incomingTriad]);

      triadOptions.forEach(triIndex => {
        const invertOptions = role === 'connector'
          ? [!Boolean(track.plan[parentIndex].invert)]
          : [track.plan[parentIndex].invert];
        invertOptions.forEach(invert => {
          const state = simulateGrowthAttachment(parentState, triIndex, invert);
          const positionKey = growthPositionKey(state.position);
          if (track.occupied.has(positionKey)) return;
          if (track.states.some(existing =>
            existing.position.distanceTo(state.position) < track.minimumSpacing
          )) return;
          const displacement = state.position.clone().sub(parentState.position);
          if (displacement.dot(parentState.position) < -1e-7) return;
          if (candidateMap.has(positionKey)) return;

          const radial = state.position.clone().sub(centroid);
          const contactTolerance = track.connectionDistance * 1e-5;
          const contactIndices = [];
          track.states.forEach((existing, existingIndex) => {
            if (Math.abs(existing.position.distanceTo(state.position) - track.connectionDistance) <= contactTolerance) {
              contactIndices.push(existingIndex);
            }
          });
          const extraContactIndices = contactIndices.filter(index => index !== parentIndex);
          const parentBranch = track.branchIds[parentIndex];
          candidateMap.set(positionKey, {
            parentIndex,
            triIndex,
            invert,
            state,
            childRole: role === 'connector' ? 'external' : 'connector',
            metrics: {
              radius: radial.length(),
              maximumRadius: Math.max(presentMaximumRadius, state.position.length()),
              anisotropy: getStableExtentAnisotropy(track.states, state),
              branchLoad: branchLoads[parentBranch] || 0,
              depth: track.depths[parentIndex] + 1,
              continuationPenalty: role === 'external' ? 1 : 0,
              extraContacts: extraContactIndices.length,
              crossBranchContacts: extraContactIndices.filter(index =>
                track.branchIds[index] !== parentBranch
              ).length
            }
          });
        });
      });
    });

    const candidates = [...candidateMap.values()];
    if (!candidates.length) {
      throw new Error(`No valid stable-isomer candidate at Mass ${track.plan.length + 1}.`);
    }
    // Stable growth completes the shallowest available shell before extending
    // a branch farther.  Within that shell, cross-branch contacts, closure and
    // isotropy decide which Alpha triad is occupied next.
    const minimumDepth = Math.min(...candidates.map(candidate => candidate.metrics.depth));
    const stableFrontier = candidates.filter(candidate => candidate.metrics.depth === minimumDepth);
    stableFrontier.sort((first, second) =>
      compareStableMeronicCandidates(first, second, track.strategy) ||
      first.parentIndex - second.parentIndex ||
      first.triIndex - second.triIndex ||
      Number(first.invert) - Number(second.invert)
    );
    const chosen = stableFrontier[0];
    track.usedTriads[chosen.parentIndex].add(chosen.triIndex);
    track.plan.push({ p: chosen.parentIndex, t: chosen.triIndex, invert: chosen.invert });
    track.states.push(chosen.state);
    track.roles.push(chosen.childRole);
    track.branchIds.push(track.branchIds[chosen.parentIndex]);
    track.depths.push(track.depths[chosen.parentIndex] + 1);
    track.usedTriads.push(new Set());
    track.occupied.add(growthPositionKey(chosen.state.position));
  }
  return track;
}

function ensureMeronicVarietyTracks(targetCount) {
  if (targetCount <= 9) return;
  MERONIC_VARIETY_STRATEGIES.forEach(strategy => {
    let track = meronicVarietyTracks.get(strategy.id);
    if (!track) {
      track = createMeronicVarietyTrack(strategy);
      meronicVarietyTracks.set(strategy.id, track);
    }
    extendMeronicVarietyTrack(track, targetCount);
  });
}

function summarizeStableMeronicStructure(states, plan) {
  if (!states.length) return { contacts: 0, closureContacts: 0, maximumDepth: 0, maximumRadius: 0 };
  const connectionDistance = states[1]?.position.length() || 0;
  const tolerance = connectionDistance * 1e-5;
  let contacts = 0;
  for (let first = 0; first < states.length; first++) {
    for (let second = first + 1; second < states.length; second++) {
      if (Math.abs(states[first].position.distanceTo(states[second].position) - connectionDistance) <= tolerance) {
        contacts++;
      }
    }
  }
  const depths = [0];
  for (let index = 1; index < plan.length; index++) {
    depths[index] = (depths[plan[index].p] || 0) + 1;
  }
  return {
    contacts,
    closureContacts: Math.max(0, contacts - Math.max(0, states.length - 1)),
    maximumDepth: Math.max(...depths),
    maximumRadius: Math.max(...states.map(state => state.position.length()))
  };
}

function getMeronicVarieties(count, maximumDisplayed = 4) {
  const canonicalPlan = MERON_GROWTH.slice(0, count).map(entry => entry && ({ ...entry }));
  const canonicalStates = simulateGrowthPlan(canonicalPlan);
  const candidates = [{
    source: 'canonical',
    sourceLabel: 'Canonical structure',
    plan: canonicalPlan,
    states: canonicalStates,
    mirror: false,
    stability: summarizeStableMeronicStructure(canonicalStates, canonicalPlan)
  }];

  if (count > 9) {
    ensureMeronicVarietyTracks(count);
    MERONIC_VARIETY_STRATEGIES.forEach(strategy => {
      const track = meronicVarietyTracks.get(strategy.id);
      const plan = track.plan.slice(0, count).map(entry => entry && ({ ...entry }));
      const states = track.states.slice(0, count);
      const directKey = canonicalMeronicVarietyKey(states, false, plan);
      const mirrorKey = canonicalMeronicVarietyKey(states, true, plan);
      const stability = summarizeStableMeronicStructure(states, plan);
      const isPrimaryMassTenClass = strategy.id === 'stable-opposite-shell';
      if (!isPrimaryMassTenClass && stability.closureContacts === 0) return;
      const lockedChirality = directKey !== mirrorKey && stability.closureContacts > 0;
      candidates.push({
        source: strategy.id,
        sourceLabel: strategy.label,
        plan,
        states,
        mirror: false,
        chiral: lockedChirality,
        stability
      });
      if (lockedChirality) {
        candidates.push({
          source: strategy.id,
          sourceLabel: strategy.label,
          plan,
          states,
          mirror: true,
          chiral: true,
          stability
        });
      }
    });
  }

  const signatures = new Set();
  const selected = [];
  candidates.forEach(candidate => {
    if (selected.length >= maximumDisplayed) return;
    const signature = canonicalMeronicVarietyKey(candidate.states, candidate.mirror, candidate.plan);
    if (signatures.has(signature)) return;
    signatures.add(signature);
    selected.push({ ...candidate, signature });
  });

  const selectedBySource = selected.reduce((groups, candidate) => {
    if (!groups[candidate.source]) groups[candidate.source] = [];
    groups[candidate.source].push(candidate);
    return groups;
  }, {});
  selected.forEach((candidate, index) => {
    const pair = selectedBySource[candidate.source] || [];
    candidate.letter = String.fromCharCode(65 + index);
    candidate.chirality = pair.length > 1 && candidate.chiral
      ? (candidate.mirror ? 'Q−' : 'Q+')
      : '';
    candidate.title = `Stable Isomer ${candidate.letter}${candidate.chirality ? ` · ${candidate.chirality}` : ''}`;
  });
  return selected;
}

function simulateDisplayGrowthPlan(plan) {
  // Comparison is a compact Md catalogue, independent of the Build gap,
  // triad separation or active Mod/Exd animation.
  return simulateGrowthPlan(plan).map(state=>({
    position:state.position.clone().multiplyScalar(currentDistance),
    quaternion:state.quaternion.clone()
  }));
}

const comparisonScene = new THREE.Scene();
const comparisonCameras = [];
const comparisonControls = [];
const comparisonVariantRoots = [];
const comparisonCells = [...document.querySelectorAll('[data-comparison-cell]')];
const comparisonOverlay = document.getElementById('comparisonOverlay');
const comparisonGrid=comparisonOverlay.querySelector('.comparison-grid');
const comparisonResizeHandle = document.getElementById('comparisonResizeHandle');
let comparisonVariants = [];
let comparisonMode = false;
let comparisonBuildDirty=false;
let comparisonCamerasSynced = true;
let comparisonActiveView = 0;
let comparisonBuildToken = 0;
let comparisonSplitX = 0.5;
let comparisonSplitY = 0.5;
let comparisonResizePointerId = null;

const COMPARISON_SPLIT_MIN = 0.16;
const COMPARISON_SPLIT_MAX = 0.84;

for (let index = 0; index < 4; index++) {
  const viewCamera = new THREE.PerspectiveCamera(52, 1, 0.1, 10000);
  viewCamera.position.set(8, -7, 6);
  viewCamera.layers.set(index + 1);
  const viewControls = new OrbitControls(viewCamera, renderer.domElement);
  viewControls.enableDamping = true;
  viewControls.dampingFactor = 0.07;
  viewControls.minDistance = 1.5;
  viewControls.maxDistance = 8000;
  viewControls.enabled = false;
  comparisonCameras.push(viewCamera);
  comparisonControls.push(viewControls);
}

function getComparisonLayout(count,width,height){
  if(count<=1)return 'one';
  if(count===2)return width>=height?'two-columns':'two-rows';
  return count===3?'three':'four';
}
function getComparisonViewport(index,width,height,count=comparisonVariants.length||4){
  const layout=getComparisonLayout(count,width,height);
  const leftWidth=Math.round(width*comparisonSplitX),topHeight=Math.round(height*comparisonSplitY),bottomHeight=height-topHeight;
  if(layout==='one')return {x:0,y:0,width,height};
  if(layout==='two-columns')return {x:index?leftWidth:0,y:0,width:index?width-leftWidth:leftWidth,height};
  if(layout==='two-rows')return {x:0,y:index?0:bottomHeight,width,height:index?bottomHeight:topHeight};
  if(layout==='three'&&index===2)return {x:0,y:0,width,height:bottomHeight};
  const column=index%2,row=Math.floor(index/2);
  return {x:column?leftWidth:0,y:row?0:bottomHeight,width:column?width-leftWidth:leftWidth,height:row?bottomHeight:topHeight};
}

function setComparisonSplit(x, y) {
  comparisonSplitX = THREE.MathUtils.clamp(x, COMPARISON_SPLIT_MIN, COMPARISON_SPLIT_MAX);
  comparisonSplitY = THREE.MathUtils.clamp(y, COMPARISON_SPLIT_MIN, COMPARISON_SPLIT_MAX);
  const horizontalPercent = comparisonSplitX * 100;
  const verticalPercent = comparisonSplitY * 100;
  comparisonOverlay.style.setProperty('--comparison-split-x', `${horizontalPercent}%`);
  comparisonOverlay.style.setProperty('--comparison-split-y', `${verticalPercent}%`);
  comparisonResizeHandle.setAttribute(
    'aria-label',
    `Resize the four comparison viewports. Current division: ${Math.round(horizontalPercent)} percent horizontally and ${Math.round(verticalPercent)} percent vertically.`
  );
}

function resetComparisonLayout() {
  setComparisonSplit(0.5, 0.5);
}

function updateComparisonSplitFromPointer(event) {
  const rect = comparisonGrid.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const layout=comparisonGrid.dataset.layout;
  setComparisonSplit(layout==='two-rows'?comparisonSplitX:(event.clientX-rect.left)/rect.width,layout==='two-columns'?comparisonSplitY:(event.clientY-rect.top)/rect.height);
}

function finishComparisonResize(event) {
  if (comparisonResizePointerId === null) return;
  const pointerId = comparisonResizePointerId;
  comparisonResizePointerId = null;
  document.body.classList.remove('comparison-resizing');
  if (comparisonResizeHandle.hasPointerCapture?.(pointerId)) {
    comparisonResizeHandle.releasePointerCapture(pointerId);
  }
  comparisonControls.forEach((viewControls, index) => {
    viewControls.enabled = comparisonMode && index === comparisonActiveView && index < comparisonVariants.length;
  });
  if (event) event.preventDefault();
}

comparisonResizeHandle.addEventListener('pointerdown', event => {
  if (!comparisonMode || event.button > 0) return;
  event.preventDefault();
  event.stopPropagation();
  comparisonResizeHandle.focus({ preventScroll:true });
  comparisonResizePointerId = event.pointerId;
  comparisonResizeHandle.setPointerCapture(event.pointerId);
  comparisonControls.forEach(viewControls => { viewControls.enabled = false; });
  document.body.classList.add('comparison-resizing');
  updateComparisonSplitFromPointer(event);
});

comparisonResizeHandle.addEventListener('pointermove', event => {
  if (event.pointerId !== comparisonResizePointerId) return;
  event.preventDefault();
  updateComparisonSplitFromPointer(event);
});

comparisonResizeHandle.addEventListener('pointerup', finishComparisonResize);
comparisonResizeHandle.addEventListener('pointercancel', finishComparisonResize);
comparisonResizeHandle.addEventListener('lostpointercapture', finishComparisonResize);
comparisonResizeHandle.addEventListener('dblclick', event => {
  event.preventDefault();
  event.stopPropagation();
  resetComparisonLayout();
});
comparisonResizeHandle.addEventListener('keydown', event => {
  const step = event.shiftKey ? 0.08 : 0.02;
  let nextX = comparisonSplitX;
  let nextY = comparisonSplitY;
  if (event.key === 'ArrowLeft') nextX -= step;
  else if (event.key === 'ArrowRight') nextX += step;
  else if (event.key === 'ArrowUp') nextY -= step;
  else if (event.key === 'ArrowDown') nextY += step;
  else if (event.key === 'Home' || event.key === 'Enter' || event.key === ' ') {
    resetComparisonLayout();
    event.preventDefault();
    return;
  } else return;
  event.preventDefault();
  setComparisonSplit(nextX, nextY);
});

function setComparisonActiveView(index) {
  if (!comparisonMode || index < 0 || index >= comparisonVariants.length) return;
  comparisonActiveView = index;
  comparisonControls.forEach((viewControls, viewIndex) => {
    viewControls.enabled = viewIndex === comparisonActiveView;
  });
  comparisonCells.forEach((cell, viewIndex) => {
    cell.classList.toggle('active', viewIndex === comparisonActiveView);
  });
}

renderer.domElement.addEventListener('pointerdown', event => {
  if (!comparisonMode) return;
  const rect = comparisonGrid.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)return;
  const x=event.clientX-rect.left,y=rect.bottom-event.clientY;
  for(let i=0;i<comparisonVariants.length;i++){
    const v=getComparisonViewport(i,rect.width,rect.height);
    if(x>=v.x&&x<=v.x+v.width&&y>=v.y&&y<=v.y+v.height){setComparisonActiveView(i);break;}
  }
}, true);

function buildComparisonVariantRoot(variant, viewIndex) {
  const resources = getLightweightSharedResources();
  const displayStates = simulateDisplayGrowthPlan(variant.plan);
  const bounds = new THREE.Box3();
  displayStates.forEach(state => bounds.expandByPoint(state.position));
  const center = bounds.getCenter(new THREE.Vector3());
  const root = new THREE.Group();
  const faceGroup = new THREE.Group();
  const edgeGroup = new THREE.Group();
  const axisGroup = new THREE.Group();
  const pointGroup = new THREE.Group();
  const ownedGeometries = [];
  root.add(faceGroup, edgeGroup, axisGroup, pointGroup);

  const unitScale = new THREE.Vector3(1, 1, 1);
  const matrix = new THREE.Matrix4();
  // Transparent instances cannot be depth-sorted individually.  A single
  // InstancedMesh per foundation therefore blended near and far cuboctahedra
  // in an arbitrary order.  Keep the shared lightweight geometry/material,
  // but give each cuboctahedron its own Mesh so Three.js applies the same
  // camera-distance sorting used by the normal Builder view.
  displayStates.forEach((state, meronIndex) => {
    const faces = new THREE.Mesh(
      resources.faceGeometry,
      getLightweightFaceMaterial(getMeronicFoundationColor(meronIndex))
    );
    faces.position.copy(state.position).sub(center);
    faces.quaternion.copy(state.quaternion);
    faces.renderOrder = 1;
    faces.frustumCulled = false;
    faces.userData.meronIndex = meronIndex;
    faceGroup.add(faces);
  });

  function buildMergedLineGeometry(sourceGeometry) {
    const source = sourceGeometry.attributes.position;
    const positions = [];
    displayStates.forEach(state => {
      for (let index = 0; index < source.count; index++) {
        const point = new THREE.Vector3().fromBufferAttribute(source, index)
          .applyQuaternion(state.quaternion)
          .add(state.position)
          .sub(center);
        positions.push(point.x, point.y, point.z);
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeBoundingSphere();
    ownedGeometries.push(geometry);
    return geometry;
  }

  edgeGroup.add(new THREE.LineSegments(
    buildMergedLineGeometry(resources.edgeGeometry),
    resources.edgeMaterial
  ));
  axisGroup.add(new THREE.LineSegments(
    buildMergedLineGeometry(resources.axisGeometry),
    resources.axisMaterial
  ));

  const alphaPointCount = displayStates.length * 12;
  const alphaPoints = new THREE.InstancedMesh(
    resources.sphereGeometry,
    resources.sphereMaterial,
    alphaPointCount
  );
  const arrowheads = new THREE.InstancedMesh(
    resources.coneGeometry,
    resources.coneMaterial,
    alphaPointCount
  );
  const coneUp = new THREE.Vector3(0, 1, 0);
  let alphaInstance = 0;
  displayStates.forEach(state => {
    resources.alphaQuaternions.forEach((alphaQuaternion, compIndex) => {
      const localCenter = basePositions[compIndex].clone().multiplyScalar(resources.scale);
      const worldCenter = localCenter.clone().applyQuaternion(state.quaternion)
        .add(state.position)
        .sub(center);
      matrix.compose(worldCenter, new THREE.Quaternion(), unitScale);
      alphaPoints.setMatrixAt(alphaInstance, matrix);

      const axisDirection = new THREE.Vector3(0, 0, 1)
        .applyQuaternion(alphaQuaternion)
        .applyQuaternion(state.quaternion)
        .normalize();
      const arrowPosition = worldCenter.clone().addScaledVector(axisDirection, 1.157);
      const arrowQuaternion = new THREE.Quaternion().setFromUnitVectors(coneUp, axisDirection);
      matrix.compose(arrowPosition, arrowQuaternion, unitScale);
      arrowheads.setMatrixAt(alphaInstance, matrix);
      alphaInstance++;
    });
  });
  alphaPoints.instanceMatrix.needsUpdate = true;
  arrowheads.instanceMatrix.needsUpdate = true;
  alphaPoints.frustumCulled = false;
  arrowheads.frustumCulled = false;
  pointGroup.add(alphaPoints);
  axisGroup.add(arrowheads);

  let radius = currentDistance * 1.5;
  displayStates.forEach(state => {
    radius = Math.max(radius, state.position.distanceTo(center) + currentDistance * 1.5);
  });
  root.scale.x = variant.mirror ? -1 : 1;
  root.userData = {
    faceGroup,
    edgeGroup,
    axisGroup,
    pointGroup,
    ownedGeometries,
    radius,
    center,
    variant
  };
  root.traverse(object => object.layers.set(viewIndex + 1));
  return root;
}

function disposeComparisonRoots() {
  comparisonVariantRoots.splice(0).forEach(root => {
    (root.userData.ownedGeometries || []).forEach(geometry => geometry.dispose());
    comparisonScene.remove(root);
    root.clear();
  });
}

function syncComparisonVisibility() {
  const showFaces = document.getElementById('showFaces').checked;
  const showEdges = document.getElementById('showEdges').checked;
  const showAxes = document.getElementById('showVectors').checked;
  comparisonVariantRoots.forEach(root => {
    root.userData.faceGroup.visible = showFaces;
    root.userData.edgeGroup.visible = showEdges;
    root.userData.axisGroup.visible = showAxes;
  });
}

function resetComparisonCameras() {
  if (!comparisonVariantRoots.length) return;
  const maximumRadius = Math.max(...comparisonVariantRoots.map(root => root.userData.radius));
  const frame=getComparisonRenderFrame(renderer.domElement.clientWidth,renderer.domElement.clientHeight);
  const aspects=comparisonVariantRoots.map((_,i)=>{const v=getComparisonViewport(i,frame.width,frame.height);return v.width/Math.max(1,v.height);});
  const commonAspect=Math.min(...aspects);
  const direction = new THREE.Vector3(1, -1, 0.75).normalize();
  comparisonCameras.forEach((viewCamera, index) => {
    const radius = comparisonCamerasSynced
      ? maximumRadius
      : (comparisonVariantRoots[index]?.userData.radius || maximumRadius);
    const verticalFov = THREE.MathUtils.degToRad(viewCamera.fov);
    const aspect=comparisonCamerasSynced?commonAspect:(aspects[index]||commonAspect);
    const halfFit=Math.min(verticalFov/2,Math.atan(Math.tan(verticalFov/2)*Math.max(.05,aspect)));
    const distance = Math.max(12, radius / Math.sin(halfFit) * 1.18);
    viewCamera.position.copy(direction).multiplyScalar(distance);
    viewCamera.zoom = 1;
    viewCamera.updateProjectionMatrix();
    comparisonControls[index].target.set(0, 0, 0);
    comparisonControls[index].update();
  });
}

function syncComparisonCameraState() {
  if (!comparisonCamerasSynced || !comparisonVariants.length) return;
  const sourceCamera = comparisonCameras[comparisonActiveView];
  const sourceControls = comparisonControls[comparisonActiveView];
  comparisonCameras.forEach((viewCamera, index) => {
    if (index === comparisonActiveView || index >= comparisonVariants.length) return;
    viewCamera.position.copy(sourceCamera.position);
    viewCamera.quaternion.copy(sourceCamera.quaternion);
    viewCamera.up.copy(sourceCamera.up);
    viewCamera.zoom = sourceCamera.zoom;
    viewCamera.updateProjectionMatrix();
    comparisonControls[index].target.copy(sourceControls.target);
    comparisonControls[index].update();
  });
}

function syncComparisonControlLabels() {
  const label = comparisonCamerasSynced ? 'Linked cameras' : 'Independent cameras';
  document.getElementById('comparisonSyncPanel').textContent = label;
  document.getElementById('comparisonSyncQuick').textContent = label;
  document.getElementById('comparisonSpinPanel').textContent=window.autoRotate?'Pause rotation':'Resume rotation';
}

function updateComparisonCellLabels() {
  comparisonCells.forEach((cell, index) => {
    const title = cell.querySelector('.comparison-cell-title');
    const meta = cell.querySelector('.comparison-cell-meta');
    const variant = comparisonVariants[index];
    cell.classList.toggle('empty', !variant);
    if (!variant) {
      title.textContent = `Stable Isomer ${String.fromCharCode(65 + index)}`;
      meta.textContent = 'No additional stable non-equivalent isomer at this mass';
      return;
    }
    title.textContent = `${variant.title} · ${variant.sourceLabel}`;
    const closureText = variant.stability.closureContacts === 1
      ? '1 closure contact'
      : `${variant.stability.closureContacts} closure contacts`;
    meta.textContent = `Mass ${currentMeronCount} · ${currentMeronCount} Mα · ${closureText}`;
  });
}

async function rebuildComparisonWorkspace() {
  if (!comparisonMode) return;
  const token = ++comparisonBuildToken;
  const status = document.getElementById('comparisonStatus');
  const toolbarStatus = document.getElementById('comparisonToolbarStatus');
  status.textContent = `Generating stable isomeric varieties for Mass ${currentMeronCount}…`;
  toolbarStatus.textContent = `Mass ${currentMeronCount} · finding stable closures…`;
  await new Promise(resolve => requestAnimationFrame(resolve));

  try {
    const variants = getMeronicVarieties(currentMeronCount, 4);
    if (!comparisonMode || token !== comparisonBuildToken) return;
    disposeComparisonRoots();
    comparisonVariants = variants;
    comparisonVariants.forEach((variant, index) => {
      const root = buildComparisonVariantRoot(variant, index);
      comparisonScene.add(root);
      comparisonVariantRoots.push(root);
    });
    updateComparisonCellLabels();
    syncComparisonVisibility();
    setComparisonActiveView(0);
    resetComparisonCameras();
    const isomerWord = variants.length === 1 ? 'stable isomer' : 'stable isomers';
    status.textContent = `${variants.length} non-equivalent ${isomerWord} shown for Mass ${currentMeronCount}.`;
    toolbarStatus.textContent = `Mass ${currentMeronCount} · ${variants.length} ${isomerWord}`;
  } catch (error) {
    console.error(error);
    status.textContent = `Stable-isomer generation failed: ${error.message}`;
    toolbarStatus.textContent = 'Stable-isomer generation failed';
  }
}

async function enterComparisonMode() {
  if(pairMode) exitPairMode();
  if (comparisonMode) return;
  stopOpeningCameraSequence();
  if(magnetGravity.active)setMagnetGravityMode(false);
  if(fiveMeronRIDistanceMode)returnToMeronMode();
  comparisonMode = true;comparisonBuildDirty=false;
  document.body.classList.add('comparison-mode');
  document.getElementById('comparisonOverlay').setAttribute('aria-hidden', 'false');
  document.getElementById('comparisonModeToggle').textContent = 'Return to Build';
  document.getElementById('comparisonModeToggle').classList.add('active');
  activatePanelTab('compare');
  controls.enabled = false;
  syncComparisonControlLabels();
  await rebuildComparisonWorkspace();
}

function exitComparisonMode() {
  if (!comparisonMode) return;
  finishComparisonResize();
  comparisonMode = false;
  comparisonBuildToken++;
  document.body.classList.remove('comparison-mode');
  document.getElementById('comparisonOverlay').setAttribute('aria-hidden', 'true');
  document.getElementById('comparisonModeToggle').textContent = 'Return to Build';
  document.getElementById('comparisonModeToggle').classList.remove('active');
  comparisonControls.forEach(viewControls => { viewControls.enabled = false; });
  controls.enabled = !scriptPlaybackActive;
  disposeComparisonRoots();
  comparisonVariants = [];
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
  if(comparisonBuildDirty){comparisonBuildDirty=false;buildUniverse();syncPairUI();if(buildInteractionActive)fitBuildInteractionCamera();else fitCameraToCurrentStructure();}
  document.getElementById('comparisonStatus').textContent = 'Choose a mass to compare compact structures.';
  syncBuildInteractionUI();
}

function toggleComparisonCameraSync() {
  comparisonCamerasSynced = !comparisonCamerasSynced;
  syncComparisonControlLabels();
  if (comparisonCamerasSynced) syncComparisonCameraState();
}

function resetComparisonViews() {
  resetComparisonLayout();
  resetComparisonCameras();
}

function getComparisonRenderFrame(width,height,fullFrame=false){
  if(fullFrame)return {x:0,y:0,width,height};
  const canvas=renderer.domElement.getBoundingClientRect(),grid=comparisonGrid.getBoundingClientRect();
  const sx=width/Math.max(1,canvas.width),sy=height/Math.max(1,canvas.height);
  const left=THREE.MathUtils.clamp(Math.round((grid.left-canvas.left)*sx),0,Math.max(0,width-1));
  const right=THREE.MathUtils.clamp(Math.round((grid.right-canvas.left)*sx),left+1,width);
  const top=THREE.MathUtils.clamp(Math.round((grid.top-canvas.top)*sy),0,Math.max(0,height-1));
  const bottom=THREE.MathUtils.clamp(Math.round((grid.bottom-canvas.top)*sy),top+1,height);
  return {x:left,y:height-bottom,width:right-left,height:bottom-top};
}
function renderComparisonWorkspace(targetRenderer=renderer,fullFrame=false){
  const size=targetRenderer.getSize(new THREE.Vector2());
  const width=Math.max(1,Math.round(size.x)),height=Math.max(1,Math.round(size.y));
  const frame=getComparisonRenderFrame(width,height,fullFrame);
  const count=comparisonVariants.length,layout=getComparisonLayout(count||4,frame.width,frame.height);
  if(!fullFrame&&comparisonGrid.dataset.layout!==layout)comparisonGrid.dataset.layout=layout;
  const previousAutoClear=targetRenderer.autoClear;
  targetRenderer.autoClear=false;targetRenderer.setScissorTest(false);
  targetRenderer.setViewport(0,0,width,height);targetRenderer.setClearColor(0x020208,1);
  targetRenderer.clear(true,true,true);targetRenderer.setScissorTest(true);
  for(let index=0;index<count;index++){
    const viewport=getComparisonViewport(index,frame.width,frame.height,count);
    const x=frame.x+viewport.x,y=frame.y+viewport.y;
    if(viewport.width<1||viewport.height<1)continue;
    targetRenderer.setViewport(x,y,viewport.width,viewport.height);
    targetRenderer.setScissor(x,y,viewport.width,viewport.height);
    targetRenderer.clear(true,true,true);
    const viewCamera=comparisonCameras[index],priorAspect=viewCamera.aspect;
    viewCamera.aspect=viewport.width/Math.max(1,viewport.height);
    viewCamera.updateProjectionMatrix();
    targetRenderer.render(comparisonScene,viewCamera);
    if(fullFrame){viewCamera.aspect=priorAspect;viewCamera.updateProjectionMatrix();}
  }
  targetRenderer.setScissorTest(false);targetRenderer.setViewport(0,0,width,height);
  targetRenderer.autoClear=previousAutoClear;
}

document.getElementById('comparisonModeToggle').addEventListener('click',()=>activatePanelTab('build'));
document.getElementById('comparisonExitQuick').addEventListener('click',()=>activatePanelTab('build'));
document.getElementById('comparisonViewPanel').addEventListener('click',()=>activatePanelTab('view'));
for(const id of ['comparisonBackFromView','comparisonBackFromCapture'])document.getElementById(id).addEventListener('click',()=>activatePanelTab('compare'));
document.getElementById('comparisonSpinPanel').addEventListener('click',()=>{document.getElementById('rotateToggle').click();syncComparisonControlLabels();});
document.getElementById('comparisonSyncPanel').addEventListener('click', toggleComparisonCameraSync);
document.getElementById('comparisonSyncQuick').addEventListener('click', toggleComparisonCameraSync);
document.getElementById('comparisonResetPanel').addEventListener('click', resetComparisonViews);
document.getElementById('comparisonResetQuick').addEventListener('click', resetComparisonViews);

function setupSpatialDocking() {
  const dist = currentDistance;
  const scale = dist / 110;
  meronParent = new Array(meronGroups.length).fill(-1);
  meronParentTri = new Array(meronGroups.length).fill(-1);

  if (meronGroups.length > 0) {
    meronGroups[0].position.set(0, 0, 0);
    meronGroups[0].quaternion.identity();
  }

  // Md = 1 describes the Meronic interaction scale, but face-to-face docking
  // has no empty geometric gap.  Map that nominal interval continuously from
  // 1 -> 0 through 24 -> 24, then preserve the physical 24 -> 96 interval.
  // This gives a flush Md fit without introducing a jump during animation.
  let effectiveInterMeronDist = currentInterMeronDist;
  if (fiveMeronRIDistanceMode || buildInteractionActive) {
    effectiveInterMeronDist = currentInterMeronDist <= MOLECULAR_TRIAD_SEPARATION_DISTANCE
      ? Math.max(0, currentInterMeronDist - MERONIC_TRIAD_SEPARATION_DISTANCE) *
        MOLECULAR_TRIAD_SEPARATION_DISTANCE /
        (MOLECULAR_TRIAD_SEPARATION_DISTANCE - MERONIC_TRIAD_SEPARATION_DISTANCE)
      : currentInterMeronDist;
  }
  if(pairMode==='meronic'){
    effectiveInterMeronDist = Math.max(0, currentInterMeronDist - 1);
  }

  for (let i = 1; i < meronGroups.length; i++) {
    const g = MERON_GROWTH[i];
    if (!g) break;
    const parent = meronGroups[g.p];
    const child = meronGroups[i];
    const tri = triades[g.t];

    const v0 = basePositions[tri.indices[0]].clone().multiplyScalar(scale);
    const v1 = basePositions[tri.indices[1]].clone().multiplyScalar(scale);
    const v2 = basePositions[tri.indices[2]].clone().multiplyScalar(scale);

    let centerLocal = v0.clone().add(v1).add(v2).divideScalar(3);
    let normalLocal = centerLocal.clone().normalize();

    if (g.invert) {
      centerLocal.negate();
      normalLocal.negate();
    }

    const centerWorld = centerLocal.clone().applyQuaternion(parent.quaternion);
    const normalWorld = normalLocal.clone().applyQuaternion(parent.quaternion);

    child.position.copy(parent.position)
         .add(centerWorld.clone().multiplyScalar(2))
         .add(normalWorld.clone().multiplyScalar(effectiveInterMeronDist));

    // A half-turn around the shared face normal maps the child's opposite
    // triangle exactly onto the parent's triangle. It also maps each Alpha
    // Axis onto the direction of the corresponding parent Alpha Axis.
    const qFlip = new THREE.Quaternion().setFromAxisAngle(normalLocal, Math.PI);
    child.quaternion.copy(parent.quaternion).multiply(qFlip);

    meronParent[i] = g.p;
    meronParentTri[i] = g.t;
  }
  if(pairMode && meronGroups.length===2){
    const middle=meronGroups[0].position.clone().add(meronGroups[1].position).multiplyScalar(.5);
    meronGroups.forEach(g=>g.position.sub(middle));
    const align=new THREE.Quaternion().setFromUnitVectors(meronGroups[1].position.clone().normalize(),new THREE.Vector3(1,0,0));
    meronGroups.forEach(g=>{g.position.applyQuaternion(align);g.quaternion.premultiply(align)});
    controls.target.set(0,0,0);
  }
  updateMeronicFusionVisual();
}

function updateMeronicFusionVisual(){
  // Correção: em Meronic Distance 1 as tríades devem ficar FUNDIDAS (sobrepostas),
  // não desaparecer. Com effective gap 0 elas já coincidem exatamente.
  // Aqui garantimos que tudo fique visível para aparecer como uma única tríade fundida.
  if(!pairMode || meronGroups.length!==2) return;
  const second = meronGroups[1];
  if(!second) return;

  // Sempre restaura visibilidade - nada deve desaparecer no modo Meronic
  // A fusão é geométrica (posições coincidentes), não por esconder
  second.userData.localComps.forEach(comp=>{ 
    if(!comp.visible) comp.visible = true; 
  });
  if(typeof updateLayerVisibility==='function') updateLayerVisibility();
  
  const showFaces = document.getElementById('showFaces').checked;
  const showEdges = document.getElementById('showEdges').checked;
  const showTriades = document.getElementById('showTriades').checked;
  
  if(second.userData.faceGroup){
    if(!second.userData.faceGroup.visible && showFaces) second.userData.faceGroup.visible = true;
    second.userData.faceGroup.children.forEach(mesh=>{
      if(!mesh.visible && showFaces) mesh.visible = true;
    });
  }
  if(second.userData.edgeGroup && !second.userData.edgeGroup.visible && showEdges){
    second.userData.edgeGroup.visible = true;
  }
  if(second.userData.triadeGroup && !second.userData.triadeGroup.visible && showTriades){
    second.userData.triadeGroup.visible = true;
  }
  triadeLines.forEach(entry=>{
    if(entry.comps !== second.userData.localComps) return;
    if(!entry.line.visible && showTriades) entry.line.visible = true;
  });
  
  // Opcional: quando fundida (dist <=1.05), destaca levemente a tríade fundida
  const isFused = pairMode==='meronic' && currentInterMeronDist <= 1.05;
  if(isFused){
    // Mantém tudo visível, mas as duas tríades ocupam exatamente o mesmo espaço
    // graças ao effectiveInterMeronDist = 0 em setupSpatialDocking
  }
}

function updateLocalGeometries() {
  const scale = currentDistance/110;
  meronGroups.forEach((mg, meronIndex) => mg.userData.localComps.forEach((comp,i) => {
    comp.position.copy(basePositions[i]).multiplyScalar(scale);
    if (meronIndex === 0 && triadSeparationAmount > 0) {
      const triadIndex = COMP_TO_TRIAD.get(i);
      const triad = triades[triadIndex];
      const outward = triad.indices.reduce(
        (sum, index) => sum.add(basePositions[index]),
        new THREE.Vector3()
      ).normalize();
      comp.position.addScaledVector(outward, triadSeparationAmount);
    }
    // === DANÇA ===
    if(meronIndex===0 && danceEnabled){
      const danceFactor = computeDanceFactor(i, danceTime);
      // deslocamento radial para fora/dentro
      const radial = basePositions[i].clone().normalize();
      comp.position.addScaledVector(radial, basePositions[i].length()*scale*danceFactor);
      // também deslocamento extra para simular puxa-empurra linear (pequeno)
      // já está no radial
    }
  }));

  // Keep each face coincident with the dynamically positioned vertices.
  faceMeshes.forEach(mesh => updateFaceGeometry(mesh, scale));

  edgeLines.forEach(({line,a,b,comps}) => {
    const attr = line.geometry.attributes.position || line.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6),3)).attributes.position;
    attr.setXYZ(0,comps[a].position.x,comps[a].position.y,comps[a].position.z);
    attr.setXYZ(1,comps[b].position.x,comps[b].position.y,comps[b].position.z);
    attr.needsUpdate = true;
  });
  triadeLines.forEach(({line,a,b,comps}) => {
    const attr = line.geometry.attributes.position || line.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6),3)).attributes.position;
    attr.setXYZ(0,comps[a].position.x,comps[a].position.y,comps[a].position.z);
    attr.setXYZ(1,comps[b].position.x,comps[b].position.y,comps[b].position.z);
    attr.needsUpdate = true;
  });
  if (meronGroups[0]) updateCommonRICircles(meronGroups[0]);
}

function applySpinsAndPolarities() {
  // function kept empty after removal of polarity inversion
  meronGroups.forEach((mg) => {
    mg.userData.localComps.forEach((comp) => {
      comp.quaternion.copy(comp.userData.baseQuat);
    });
  });
}

function disposeUniverseResources() {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  [universeGroup,window.metalphaAssembly?.root,window.compalphaLab?.root].filter(Boolean).forEach(root=>root.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
    objectMaterials.filter(Boolean).forEach(material => {
      materials.add(material);
      if (material.map) textures.add(material.map);
    });
  }));

  // Include cached uniform/aligned variants that may not currently be attached.
  meridianGeometryCache.forEach(source => {
    geometries.add(source);
    const energy = energyCIGeometryCache.get(source);
    const recording = recordingWideGeometryCache.get(source);
    if (energy) geometries.add(energy);
    if (recording) geometries.add(recording);
  });
  textures.forEach(texture => texture.dispose());
  materials.forEach(material => material.dispose());
  geometries.forEach(geometry => geometry.dispose());
  universeGroup.clear();
  buildInteractionScene=null;
  window.metalphaAssembly?.invalidate();
  window.compalphaLab?.invalidate();
  alphaLabelMaterialCache.clear();
  meridianGeometryCache.clear();
  recordingWideGeometryCache = new WeakMap();
  recordingWideMaterialCache = [];
  recordingCIPairs = [];
  energyCIGeometryCache = new WeakMap();
  energyCIMaterialCache = [];
  energyCIPairs = [];
  sharedCompalphaResources = null;
  lightweightSharedResources = null;
  lightweightFaceMaterials.clear();
}

function buildUniverse() {
  if(pairMode) currentMeronCount=2;
  // Auto-desliga dança se não for Metalpha
  if(typeof currentMeronCount !== 'undefined' && currentMeronCount !== 1 && typeof danceEnabled !== 'undefined' && danceEnabled){
    danceEnabled = false;
    const chk = document.getElementById('danceEnabled');
    if(chk) chk.checked = false;
  }
  disposeUniverseResources();
  compalphas = [];
  meronGroups = [];
  edgeLines = [];
  triadeLines = [];
  faceMeshes = [];
  lightweightFaceMeshes = [];
  riAnimatedCircles = [];

  for(let i=0; i<currentMeronCount; i++){
    const mg = (i===0 || (cinemaFlightMode && i<69) || (!cinemaGrowthMode && !buildInteractionActive && i < 69)) ? buildMeronGroup(i) : buildLightweightMeronGroup(i);
    universeGroup.add(mg);
    meronGroups.push(mg);
  }

  setupSpatialDocking();
  updateLocalGeometries();
  applySpinsAndPolarities();

  updateLabelVisibility();
  updateVectorVisibility();
  updateLayerVisibility();
  updateEmphasis();
  updateFaceVisibility();
  updateFaceOpacity(faceOpacityValue);

  const showEdges = document.getElementById('showEdges').checked;
  const showTriades = document.getElementById('showTriades').checked;
  meronGroups.forEach(mg => {
    mg.userData.edgeGroup.visible = showEdges;
    mg.userData.triadeGroup.visible = showTriades;
  });
  applyMetalphaVisibility();
  applyRIState();
  if(buildInteractionActive)rebuildBuildInteractionScene();
}

function updateLabelVisibility(){
  const v = document.getElementById('showLabels').checked;
  compalphas.forEach(c => c.traverse(o => { if(o.name==='alphaLabel') o.visible = v; }));
}

function updateVectorVisibility(){
  const v = document.getElementById('showVectors').checked;
  compalphas.forEach(c => c.traverse(o => { if(o.name==='alphaVector') o.visible = v; }));
  meronGroups.forEach(group => {
    if (group.userData.axisVisual) group.userData.axisVisual.visible = v;
  });
}

function updateLayerVisibility(){
  document.querySelectorAll('.layer-toggle').forEach(cb => {
    const layer = parseInt(cb.dataset.layer);
    compalphas.forEach(c => {
      if (!c.userData.layerGroups[layer]) return;
      const belongsToMetalpha = meronGroups[0]?.userData.localComps.includes(c);
      c.userData.layerGroups[layer].visible = !buildInteractionActive && cb.checked && !(riRunning && belongsToMetalpha);
    });
  });
}

function updateEmphasis(){
  const on = document.getElementById('emphasizeMeridians').checked;
  const ops = IC_OPACITIES.map(v=>Math.min(1,v*(on?1.25:1)));
  compalphas.forEach(c => c.userData.layerMaterials.forEach((mat,i) => mat.opacity = ops[i]));
}

function updateFaceVisibility() {
  const show = document.getElementById('showFaces').checked;
  meronGroups.forEach(mg => {
    if (mg.userData.faceGroup) mg.userData.faceGroup.visible = show;
  });
  applyMetalphaVisibility();
}

function applyMetalphaVisibility() {
  const metalpha = meronGroups[0];
  if (!metalpha) return;

  metalpha.userData.localComps.forEach((comp, compIndex) => {
    comp.visible = atStructuresVisible && metalphaTriadVisible[COMP_TO_TRIAD.get(compIndex)];
  });

  const showEdges = document.getElementById('showEdges').checked;
  edgeLines.forEach(({ line, a, b, comps }) => {
    if (comps !== metalpha.userData.localComps) return;
    line.visible = atStructuresVisible && showEdges &&
      metalphaTriadVisible[COMP_TO_TRIAD.get(a)] &&
      metalphaTriadVisible[COMP_TO_TRIAD.get(b)];
  });

  const showTriadFaces = document.getElementById('showTriades').checked;
  triadeLines.forEach(({ line, comps }) => {
    if (comps !== metalpha.userData.localComps) return;
    line.visible = atStructuresVisible && showTriadFaces && metalphaTriadVisible[line.userData.triadIndex];
  });

  const showFaces = document.getElementById('showFaces').checked;
  metalpha.userData.faceGroup.children.forEach(mesh => {
    mesh.visible = atStructuresVisible && showFaces && mesh.userData.faceIndices.every(
      compIndex => metalphaTriadVisible[COMP_TO_TRIAD.get(compIndex)]
    );
  });

  if (metalpha.userData.faceRICircles) {
    updateCommonRICircles(metalpha);
  }
  applyFiveMeronMetalphaVisibility();
}

function applyFiveMeronMetalphaVisibility() {
  const active = fiveMeronRIDistanceMode && meronGroups.length === 5;
  meronGroups.forEach((group, index) => {
    if (index > 0) group.visible = !active || fiveMeronMetalphasVisible;
  });

  const central = meronGroups[0];
  if (active && central) {
    const showShell = fiveMeronMetalphasVisible;
    if (central.userData.faceGroup) {
      central.userData.faceGroup.visible = showShell && document.getElementById('showFaces').checked;
    }
    if (central.userData.edgeGroup) {
      central.userData.edgeGroup.visible = showShell && document.getElementById('showEdges').checked;
    }
  }

  const button = document.getElementById('toggleFiveMetalphasBtn');
  if (button) {
    button.disabled = !active;
    button.textContent = fiveMeronMetalphasVisible
      ? 'Hide Metalpha Structures'
      : 'Show Metalpha Structures';
    button.classList.toggle('off', active && !fiveMeronMetalphasVisible);
    button.setAttribute('aria-pressed', String(active && fiveMeronMetalphasVisible));
  }
  for(const topButton of [document.getElementById('topStructuresToggle'),document.getElementById('localStructuresToggle')]) if (topButton) {
    if(buildInteractionTab==='forces')topButton.disabled=!active;
    topButton.textContent = fiveMeronMetalphasVisible ? 'Hide Structures' : 'Show Structures';
    topButton.classList.toggle('off', active && !fiveMeronMetalphasVisible);
    topButton.setAttribute('aria-pressed', String(active && fiveMeronMetalphasVisible));
  }
  syncForceControls();
  if(buildInteractionActive)applyBuildInteractionVisibility();
}

function applyRIState() {
  const metalpha = meronGroups[0];
  if (!metalpha) return;
  metalpha.userData.localComps.forEach(comp => {
    comp.userData.layerGroups.forEach((layerGroup, layerIndex) => {
      const checkbox = document.querySelector(`.layer-toggle[data-layer="${layerIndex}"]`);
      layerGroup.visible = !buildInteractionActive && (!riRunning || forceATPresentation) && (checkbox?.checked ?? true);
    });
  });
  if (metalpha.userData.interactionGroup) {
    metalpha.userData.interactionGroup.visible = !buildInteractionActive && riRunning;
  }
  updateCommonRICircles(metalpha);

  const button = document.getElementById('runRIBtn');
  if (button) {
    button.textContent = riRunning ? 'Stop Rotating Interaction' : 'Run Rotating Interaction';
    button.classList.toggle('running', riRunning);
    button.setAttribute('aria-pressed', String(riRunning));
  }
  syncForceControls();
}

function animateTriadSeparation(separate) {
  stopOpeningCameraSequence();
  if(zoomAnimationFrame){cancelAnimationFrame(zoomAnimationFrame);zoomAnimationFrame=null;}
  triadsSeparated=separate;
  const from=triadSeparationAmount,to=separate?TRIAD_SEPARATION_DISTANCE:0;
  const token={};triadSeparationAnimation=token;
  function moveCamera(pose,done){
    const pos=camera.position.clone(),target=controls.target.clone(),start=performance.now();
    function step(now){if(triadSeparationAnimation!==token)return;const t=Math.min((now-start)/1200,1),ease=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
      camera.position.lerpVectors(pos,pose.position,ease);controls.target.lerpVectors(target,pose.target,ease);controls.update();
      if(t<1)requestAnimationFrame(step);else done();}
    requestAnimationFrame(step);
  }
  function moveTriads(done){const start=performance.now(),duration=900+2100*Math.abs(to-from)/TRIAD_SEPARATION_DISTANCE;
    function step(now){if(triadSeparationAnimation!==token)return;const t=Math.min((now-start)/duration,1),ease=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
      triadSeparationAmount=THREE.MathUtils.lerp(from,to,ease);updateLocalGeometries();
      if(t<1)requestAnimationFrame(step);else done();}
    requestAnimationFrame(step);
  }
  function finish(){triadSeparationAnimation=null;updateRIDistancePresentation();}
  if(separate){
    triadSeparationAmount=to;updateLocalGeometries();const pose=getCurrentStructureCameraPose();
    triadSeparationAmount=from;updateLocalGeometries();
    moveCamera(pose,()=>moveTriads(finish));
  }else moveTriads(()=>moveCamera(getStructureCameraTarget(1),finish));
  const button=document.getElementById('separateTriadsBtn');
  button.textContent=separate?'Join AT to Md':'Separate AT to Exd';button.classList.toggle('running',separate);button.setAttribute('aria-pressed',String(separate));syncForceControls();
}

const FIVE_MERON_RI_DISTANCES = {
  // At Md the Metalpha is structurally complete: its four Alpha Triads remain
  // joined.  The value 1 applies to the distance between Merons, not to an
  // internal displacement that would distort the central cuboctahedron.
  md:  { interMeron: MERONIC_TRIAD_SEPARATION_DISTANCE,  triad: 0 },
  mod: { interMeron: MOLECULAR_TRIAD_SEPARATION_DISTANCE, triad: MOLECULAR_TRIAD_SEPARATION_DISTANCE },
  exd: { interMeron: TRIAD_SEPARATION_DISTANCE, triad: TRIAD_SEPARATION_DISTANCE }
};

function syncFiveMeronRIDistanceUI() {
  const slider = document.getElementById('interMeronDist');
  const value = document.getElementById('interMeronDistVal');
  if (slider) slider.value = currentInterMeronDist;
  if (value) value.textContent = currentInterMeronDist.toFixed(1);
  syncMeronCountUI();
  syncMetalphaScriptUi();
  applyRIState();
  applyFiveMeronMetalphaVisibility();
  syncForceControls();
}

function activateFiveMeronRIDistance(stageName, animate = true) {
  if(buildInteractionActive)disableBuildInteraction(true);
  const target = FIVE_MERON_RI_DISTANCES[stageName];
  if (!target) return;
  fiveMeronRIDistanceStage = stageName;
  if (fiveMeronRIDistanceAnimation) {
    cancelAnimationFrame(fiveMeronRIDistanceAnimation);
    fiveMeronRIDistanceAnimation = null;
  }
  if (pairMode) exitPairMode();
  if (comparisonMode) exitComparisonMode();

  const wasFiveMeronMode = fiveMeronRIDistanceMode;
  const needsBuild = !wasFiveMeronMode || currentMeronCount !== 5;
  if (!wasFiveMeronMode) meronModeRestoreCount = currentMeronCount;
  fiveMeronRIDistanceMode = true;
  if (needsBuild) fiveMeronMetalphasVisible = true;
  pairMode = null;
  currentMeronCount = 5;
  if (needsBuild) riRunning = true;
  danceEnabled = false;
  const danceCheckbox = document.getElementById('danceEnabled');
  if (danceCheckbox) danceCheckbox.checked = false;

  if (needsBuild) {
    currentInterMeronDist = FIVE_MERON_RI_DISTANCES.md.interMeron;
    triadSeparationAmount = FIVE_MERON_RI_DISTANCES.md.triad;
    triadsSeparated = true;
    buildUniverse();
    syncFiveMeronRIDistanceUI();
  }
  syncPairUI();
  updateFiveMeronDistanceNotes(stageName);

  const fromInterMeron = currentInterMeronDist;
  const fromTriad = triadSeparationAmount;
  const cameraDuration = animate ? 950 : 0;
  const geometryDuration = animate ? 1550 : 0;

  function easeInOut(t) {
    return t < .5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2) / 2;
  }

  function setGeometry(interMeron, triad) {
    currentInterMeronDist = interMeron;
    triadSeparationAmount = triad;
    triadsSeparated = triad > .01;
    setupSpatialDocking();
    updateLocalGeometries();
    syncFiveMeronRIDistanceUI();
  }

  function targetCameraPose() {
    const savedInterMeron = currentInterMeronDist;
    const savedTriad = triadSeparationAmount;
    setGeometry(target.interMeron, target.triad);
    const pose = getCurrentStructureCameraPose();
    setGeometry(savedInterMeron, savedTriad);
    return pose;
  }

  function animateGeometry(done) {
    const startedAt = performance.now();
    function step(now) {
      const t = geometryDuration ? Math.min((now - startedAt) / geometryDuration, 1) : 1;
      const eased = easeInOut(t);
      setGeometry(
        THREE.MathUtils.lerp(fromInterMeron, target.interMeron, eased),
        THREE.MathUtils.lerp(fromTriad, target.triad, eased)
      );
      if (t < 1) fiveMeronRIDistanceAnimation = requestAnimationFrame(step);
      else {
        fiveMeronRIDistanceAnimation = null;
        done?.();
      }
    }
    fiveMeronRIDistanceAnimation = requestAnimationFrame(step);
  }

  function animateCamera(pose, done) {
    const fromPosition = camera.position.clone();
    const fromTarget = controls.target.clone();
    const startedAt = performance.now();
    function step(now) {
      const t = cameraDuration ? Math.min((now - startedAt) / cameraDuration, 1) : 1;
      const eased = easeInOut(t);
      camera.position.lerpVectors(fromPosition, pose.position, eased);
      controls.target.lerpVectors(fromTarget, pose.target, eased);
      camera.lookAt(controls.target);
      controls.update();
      if (t < 1) fiveMeronRIDistanceAnimation = requestAnimationFrame(step);
      else {
        fiveMeronRIDistanceAnimation = null;
        done?.();
      }
    }
    fiveMeronRIDistanceAnimation = requestAnimationFrame(step);
  }

  const increasing = target.triad > fromTriad + 1e-5;
  const decreasing = target.triad < fromTriad - 1e-5;
  if (increasing) {
    const pose = targetCameraPose();
    animateCamera(pose, () => animateGeometry());
  } else if (decreasing) {
    animateGeometry(() => animateCamera(getCurrentStructureCameraPose()));
  } else {
    setGeometry(target.interMeron, target.triad);
    animateCamera(getCurrentStructureCameraPose(), () => {
      fiveMeronRIDistanceAnimation = null;
    });
  }
}

// Build: project the face-circle presentation onto the selected growth
// topology. Md uses the actual triangular faces of each cuboctahedron;
// expanded stages use the aligned EA pairs on every actual docking face.
// All circles are batched into two instanced GPU draws, with no toroid
// geometry per Compalpha and no fixed limit at Meron 69.
function buildDistanceAt(progress){
  const p=THREE.MathUtils.clamp(progress,0,2);
  return p<=1?THREE.MathUtils.lerp(IC_DIAMETERS[1],IC_DIAMETERS[3],p):THREE.MathUtils.lerp(IC_DIAMETERS[3],IC_DIAMETERS[5],p-1);
}
function buildGapAt(progress){
  const d=buildDistanceAt(progress);
  return d<=IC_DIAMETERS[3]?(d-IC_DIAMETERS[1])*IC_DIAMETERS[3]/(IC_DIAMETERS[3]-IC_DIAMETERS[1]):d;
}
function makeBuildInteractionDescriptors(count,distance){
  const states=simulateGrowthPlan(MERON_GROWTH.slice(0,count));
  const centers=states.map(state=>state.position.clone().multiplyScalar(distance));
  const md=[],expanded=[],facesSeen=new Set(),contacts=[];
  const adjacency=Array.from({length:count},()=>[]);
  const dockingDistance=basePositions[triades[0].indices[0]].clone().add(basePositions[triades[0].indices[1]]).add(basePositions[triades[0].indices[2]]).divideScalar(3).length()*distance/110*2;
  const positionKey=p=>p.toArray().map(x=>Math.round(x*1e5)).join(',');
  function ring(list,anchor,center,u,v,radius,role,growth=0){
    list.push({anchor:anchor.clone(),offset:center.clone().sub(anchor),u:u.clone(),v:v.clone(),radius,role,growth});
  }
  function triangleRings(list,points,anchor,normalHint){
    const center=points.reduce((sum,p)=>sum.add(p),new THREE.Vector3()).divideScalar(3);
    const radius=points.reduce((sum,p)=>sum+p.distanceTo(center),0)/3;
    const u=points[0].clone().sub(center).normalize();
    const normal=new THREE.Vector3().subVectors(points[1],points[0]).cross(new THREE.Vector3().subVectors(points[2],points[0])).normalize();
    if(normalHint&&normal.dot(normalHint)<0)normal.negate();
    const v=normal.clone().cross(u).normalize();
    ring(list,anchor,center,u,v,radius,1);
    // Same tangent incircle construction as Forces (3 intra + 1 common).
    points.forEach(p=>{
      const r=radius*INTRA_COMMON_RATIO;
      const c=center.clone().addScaledVector(p.clone().sub(center).normalize(),radius-r);
      ring(list,anchor,c,u,v,r,0);
    });
  }
  // A shared physical face is rendered once, even if two Metalphas use it.
  for(let i=0;i<count;i++){
    const center=centers[i],q=states[i].quaternion;
    for(const face of cuboFaces.slice(0,8)){
      const points=face.indices.map(k=>basePositions[k].clone().multiplyScalar(distance/110).applyQuaternion(q).add(center));
      const key=points.map(positionKey).sort().join('|');
      if(facesSeen.has(key))continue;
      facesSeen.add(key);
      const hint=points.reduce((sum,p)=>sum.add(p),new THREE.Vector3()).divideScalar(3).sub(center);
      triangleRings(md,points,center,hint);
    }
  }
  // Build the entire contact graph, including closure links, and two-color it.
  // A 90-degree cubic symmetry rotation about local X exchanges the two
  // sets of four triangular faces and reverses EVERY EA at its world vertex.
  // Alternating the symmetry rotation along the bipartite contact graph
  // gives antiparallel EA at all separated facing vertex pairs.
  for(let i=0;i<count;i++)for(let j=i+1;j<count;j++){
    if(Math.abs(centers[i].distanceTo(centers[j])-dockingDistance)>Math.max(1e-6,dockingDistance*1e-5))continue;
    adjacency[i].push(j);adjacency[j].push(i);contacts.push([i,j]);
  }
  const turn=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2);
  const colors=Array(count).fill(-1);
  for(let root=0;root<count;root++){
    if(colors[root]!==-1)continue;
    colors[root]=0;
    const queue=[root];
    for(let k=0;k<queue.length;k++){
      const i=queue[k];
      for(const j of adjacency[i])if(colors[j]===-1){colors[j]=1-colors[i];queue.push(j);}
    }
  }
  const compactQuats=states.map(state=>state.quaternion.clone());
  const expandedQuats=compactQuats.map((q,i)=>colors[i]?q.clone().multiply(turn):q.clone());
  const axisDirections=Array.from({length:12},()=>new THREE.Vector3());
  triades.forEach(triad=>{
    const center=triad.indices.reduce((sum,index)=>sum.add(basePositions[index]),new THREE.Vector3()).divideScalar(3);
    const normal=center.clone().normalize();
    triad.indices.forEach(index=>axisDirections[index].crossVectors(normal,basePositions[index].clone().sub(center).normalize()).normalize());
  });
  const expandedVertices=centers.map((center,i)=>basePositions.map(p=>p.clone().multiplyScalar(distance/110).applyQuaternion(expandedQuats[i]).add(center)));
  const expandedAxes=expandedQuats.map(q=>axisDirections.map(v=>v.clone().applyQuaternion(q)));
  let alignedContacts=0,alignedAxes=0;
  const matchedPairs=[],tolerance=Math.max(1e-6,distance*1e-5);
  // Use the actual three facing Pa pairs, not triangles between outer
  // neighbors of a central Metalpha. Every valid graph edge is connected.
  // At an expanded distance g, the homologous Pa are g apart. Each
  // common CI has diameter g; two intra CI have diameter g/2 and meet
  // at the midpoint. The plane contains the two Pa and their opposed EA.
  for(const [i,j] of contacts){
    const a=centers[i],b=centers[j],anchor=a.clone().add(b).multiplyScalar(.5);
    const u=b.clone().sub(a).normalize(),pairs=[];
    for(let k=0;k<12;k++)for(let l=0;l<12;l++){
      const pa=expandedVertices[i][k],pb=expandedVertices[j][l];
      if(pa.distanceTo(pb)>tolerance)continue;
      const ea=expandedAxes[i][k],eb=expandedAxes[j][l];
      if(ea.dot(eb)>-1+1e-6||Math.abs(ea.dot(u))>1e-6)continue;
      pairs.push({k,l,point:pa.clone(),ea:ea.clone()});
    }
    // Never draw an attraction diagram for an unverified face.
    if(colors[i]===colors[j]||pairs.length!==3)continue;
    alignedContacts++;alignedAxes+=pairs.length;
    for(const pair of pairs){
      const v=pair.ea;
      ring(expanded,anchor,pair.point,u,v,.5,1,0);
      ring(expanded,anchor,pair.point,u,v,.25,0,-.25);
      ring(expanded,anchor,pair.point,u,v,.25,0,.25);
      matchedPairs.push({i,j,k:pair.k,l:pair.l});
    }
  }
  return {centers,compactQuats,expandedQuats,colors,md,expanded,dockingDistance,contacts:contacts.length,alignedContacts,alignedAxes,matchedPairs,mdFaces:facesSeen.size};
}
function makeBuildCircleBatch(rings,segments,coherentPair=false){
  const geometry=new THREE.InstancedBufferGeometry(),positions=[],arcs=[],indices=[];
  for(let k=0;k<segments;k++){
    const base=positions.length/3,lo=k/segments,hi=(k+1)/segments;
    positions.push(-1,0,0,1,0,0,-1,1,0,1,1,0);
    for(let j=0;j<4;j++)arcs.push(lo,hi);
    indices.push(base,base+2,base+1,base+2,base+3,base+1);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('arcPair',new THREE.Float32BufferAttribute(arcs,2));
  const vectors=(key)=>new THREE.InstancedBufferAttribute(Float32Array.from(rings.flatMap(r=>r[key].toArray())),3);
  geometry.setAttribute('circleAnchor',vectors('anchor'));
  geometry.setAttribute('circleOffset',vectors('offset'));
  geometry.setAttribute('circleU',vectors('u'));
  geometry.setAttribute('circleV',vectors('v'));
  geometry.setAttribute('circleParams',new THREE.InstancedBufferAttribute(Float32Array.from(rings.flatMap(r=>[r.radius,r.role,r.growth||0])),3));
  geometry.instanceCount=rings.length;
  const material=new THREE.ShaderMaterial({
    uniforms:{
      resolution:auxCIResolution,pixelRatio:auxCIPixelRatio,nearPlane:auxCINearPlane,ciThickness:globalCIWidthUniform,
      centerScale:{value:1},radiusScale:{value:1},phase:{value:0},visibility:{value:1},coherentPair:{value:coherentPair?1:0},
      intraColor:{value:new THREE.Color(0xffffff)},commonColor:{value:new THREE.Color(0x006dff).convertSRGBToLinear()},
      intraWidth:{value:1.2},commonWidth:{value:1.5}
    },
    vertexShader:`
      uniform vec2 resolution;
      uniform float pixelRatio,nearPlane,ciThickness,centerScale,radiusScale,intraWidth,commonWidth;
      attribute vec2 arcPair;
      attribute vec3 circleAnchor,circleOffset,circleU,circleV;
      attribute vec3 circleParams;
      varying float vAcross,vArc,vRole,vDiscard;
      vec3 pointAt(float t){
        float angle=t*6.28318530718;
        return circleAnchor*centerScale+circleOffset+radiusScale*(circleParams.z*circleU+circleParams.x*(cos(angle)*circleU+sin(angle)*circleV));
      }
      void main(){
        vec4 av=modelViewMatrix*vec4(pointAt(arcPair.x),1.),bv=modelViewMatrix*vec4(pointAt(arcPair.y),1.);
        float ta=arcPair.x,tb=arcPair.y;vDiscard=0.;
        bool ab=av.z>-nearPlane,bb=bv.z>-nearPlane;
        if(ab&&bb){vDiscard=1.;av=vec4(0.,0.,-nearPlane,1.);bv=av;}
        else if(ab){float f=clamp((-nearPlane-av.z)/(bv.z-av.z),0.,1.);av=mix(av,bv,f);ta=mix(ta,tb,f);}
        else if(bb){float f=clamp((-nearPlane-bv.z)/(av.z-bv.z),0.,1.);bv=mix(bv,av,f);tb=mix(tb,ta,f);}
        vec4 ac=projectionMatrix*av,bc=projectionMatrix*bv;
        vec2 an=ac.xy/ac.w,bn=bc.xy/bc.w;
        vec2 delta=(bn-an)*resolution,dir=delta/max(length(delta),0.0001);
        vec2 norm=vec2(-dir.y,dir.x);
        bool endPoint=position.y>0.5;
        vec4 clip=endPoint?bc:ac;vec2 ndc=endPoint?bn:an;
        float width=mix(intraWidth,commonWidth,circleParams.y)*ciThickness*pixelRatio;
        ndc+=(norm*position.x+dir*(endPoint?.22:-.22))*width/resolution;
        clip.xy=ndc*clip.w;vAcross=position.x;vArc=endPoint?tb:ta;vRole=circleParams.y;gl_Position=clip;
      }`,
    fragmentShader:`
      uniform float phase,visibility,coherentPair;
      uniform vec3 intraColor,commonColor;
      varying float vAcross,vArc,vRole,vDiscard;
      void main(){
        if(vDiscard>0.5)discard;
        float coverage=1.-smoothstep(.38,1.,abs(vAcross));
        float pattern=fract(vArc*mix(28.,32.,vRole)+phase*mix(mix(-1.,1.,vRole),1.,coherentPair));
        float dash=1.-smoothstep(.74,.79,pattern);
        float alpha=visibility*coverage*(.11+.84*dash);
        if(alpha<.005)discard;
        gl_FragColor=vec4(mix(intraColor,commonColor,vRole),alpha);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`,
    transparent:true,depthWrite:false,depthTest:true
  });
  const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;mesh.raycast=()=>{};return mesh;
}
function rebuildBuildInteractionScene(){
  const data=makeBuildInteractionDescriptors(currentMeronCount,currentDistance);
  const root=new THREE.Group();root.name='Build participating CI';
  const segments=currentMeronCount>153?48:currentMeronCount>69?64:96;
  const mdMesh=makeBuildCircleBatch(data.md,segments),expandedMesh=makeBuildCircleBatch(data.expanded,segments,true);
  root.add(mdMesh,expandedMesh);universeGroup.add(root);
  const box=new THREE.Box3().setFromPoints(data.centers),compactCenter=box.getCenter(new THREE.Vector3());
  const compactRadius=Math.max(currentDistance,...data.centers.map(p=>p.distanceTo(compactCenter)));
  const maxExpandedAnchor=Math.max(0,...data.expanded.map(r=>r.anchor.distanceTo(compactCenter)));
  const maxExpandedOffset=Math.max(0,...data.expanded.map(r=>r.offset.length()));
  const maxExpandedReach=Math.max(0,...data.expanded.map(r=>Math.abs(r.growth)+r.radius));
  buildInteractionScene={...data,root,mdMesh,expandedMesh,compactCenter,compactRadius,maxExpandedAnchor,maxExpandedOffset,maxExpandedReach};
  applyBuildInteractionGeometry(buildInteractionProgress);
  applyBuildInteractionVisibility();
  syncBuildInteractionUI();
}
function buildInteractionScale(progress=buildInteractionProgress){
  const d=buildInteractionScene?.dockingDistance||currentDistance*Math.sqrt(8/3);
  return 1+buildGapAt(progress)/Math.max(d,1e-6);
}
function applyBuildInteractionGeometry(progress){
  buildInteractionProgress=THREE.MathUtils.clamp(progress,0,2);
  currentInterMeronDist=buildDistanceAt(buildInteractionProgress);
  const v=document.getElementById('interMeronDistVal'),slider=document.getElementById('interMeronDist');
  if(v)v.textContent=currentInterMeronDist.toFixed(1);if(slider)slider.value=String(currentInterMeronDist);
  const data=buildInteractionScene;if(!data)return;
  const p=buildInteractionProgress,scale=buildInteractionScale(p),gap=buildGapAt(p);
  // First release the shared face, then rotate alternate units in the free
  // space. Reverse this sequence during compression. Do not show aligned
  // pair circles until the EA rotation has actually completed.
  const turn=THREE.MathUtils.smoothstep(p,.06,.24);
  meronGroups.forEach((g,i)=>{
    g.position.copy(data.centers[i]).multiplyScalar(scale);
    g.quaternion.copy(data.compactQuats[i]).slerp(data.expandedQuats[i],turn);
  });
  const mix=THREE.MathUtils.smoothstep(p,.24,.42),fade=1-THREE.MathUtils.smoothstep(p,0,.06);
  const density=Math.max(.45,1-Math.log2(Math.max(1,currentMeronCount))/16);
  const md=data.mdMesh.material.uniforms,ex=data.expandedMesh.material.uniforms;
  md.centerScale.value=scale;md.radiusScale.value=1;md.visibility.value=fade*density;
  ex.centerScale.value=scale;ex.radiusScale.value=gap;ex.visibility.value=mix*density;
  data.mdMesh.visible=fade>.002;data.expandedMesh.visible=mix>.002&&data.expanded.length>0;
  const from=p<1?'md':'mod',to=p<1?'mod':'exd',t=p<1?p:p-1;
  for(const [role,key] of [['intra','intraColor'],['common','commonColor']]){
    ex[key].value.set(RI_DISTANCE_COLORS[from][role]).lerp(new THREE.Color(RI_DISTANCE_COLORS[to][role]),t).convertSRGBToLinear();
  }
  const base=3.7;
  md.intraWidth.value=base*CI_WIDTH_SCALE[0];md.commonWidth.value=base*CI_WIDTH_SCALE[1];
  const k=p<1?0:2;
  ex.intraWidth.value=base*THREE.MathUtils.lerp(CI_WIDTH_SCALE[k],CI_WIDTH_SCALE[k+2],t);
  ex.commonWidth.value=base*THREE.MathUtils.lerp(CI_WIDTH_SCALE[k+1],CI_WIDTH_SCALE[k+3],t);
  if(p>=1){
    ex.intraWidth.value=base*THREE.MathUtils.lerp(CI_WIDTH_SCALE[2],CI_WIDTH_SCALE[4],t);
    ex.commonWidth.value=base*THREE.MathUtils.lerp(CI_WIDTH_SCALE[3],CI_WIDTH_SCALE[5],t);
  }
}
function applyBuildInteractionVisibility(){
  if(!buildInteractionActive)return;
  meronGroups.forEach(g=>{g.visible=buildInteractionStructures;});
  if(buildInteractionScene)buildInteractionScene.root.visible=true;
  for(const button of [document.getElementById('topStructuresToggle'),document.getElementById('localStructuresToggle')]){
    button.textContent=buildInteractionStructures?'Hide Structures':'Show Structures';
    button.classList.toggle('off',!buildInteractionStructures);button.setAttribute('aria-pressed',String(buildInteractionStructures));
  }
}
function getBuildInteractionCameraPose(progress=buildInteractionProgress){
  const data=buildInteractionScene;if(!data)return null;
  const scale=buildInteractionScale(progress),center=data.compactCenter.clone().multiplyScalar(scale);
  universeGroup.updateMatrixWorld(true);center.applyMatrix4(universeGroup.matrixWorld);
  const radius=Math.max(data.compactRadius*scale+currentDistance*1.8,progress>.24?data.maxExpandedAnchor*scale+data.maxExpandedOffset+data.maxExpandedReach*buildGapAt(progress):0);
  const halfV=THREE.MathUtils.degToRad(camera.fov)/2;
  const halfFit=Math.min(halfV,Math.atan(Math.tan(halfV)*Math.max(.2,camera.aspect)));
  const dist=Math.max(10,radius/Math.sin(halfFit)*1.12);
  const dir=camera.position.clone().sub(controls.target).normalize();if(!dir.lengthSq())dir.set(1,-1,.75).normalize();
  camera.far=Math.max(10000,dist+radius*4);camera.updateProjectionMatrix();controls.maxDistance=Math.max(8000,dist*3);
  return {target:center,position:center.clone().addScaledVector(dir,dist),distance:dist};
}
function fitBuildInteractionCamera(){
  if(!buildInteractionActive){fitCameraToCurrentStructure();return;}
  const pose=getBuildInteractionCameraPose();if(!pose)return;
  controls.target.copy(pose.target);camera.position.copy(pose.position);controls.update();
}
function syncBuildInteractionUI(){
  const tab=buildInteractionTab,normal=!document.body.classList.contains('comparison-mode')&&!['forces','magnet-gravity','body-editor','metalpha-assembly','compalpha-lab','compare'].includes(tab)&&!window.metalphaAssembly?.active&&!window.compalphaLab?.active;
  const top=normal&&(tab==='build'||buildInteractionActive);
  document.body.classList.toggle('builder-build-distances',top);
  const participating=document.getElementById('buildCIParticipating'),manual=document.getElementById('buildCIManual'),cycle=document.getElementById('buildCICycle');
  if(!participating||!manual||!cycle)return;
  participating.classList.toggle('active',buildInteractionActive);participating.setAttribute('aria-pressed',String(buildInteractionActive));
  manual.classList.toggle('active',!buildInteractionActive);manual.setAttribute('aria-pressed',String(!buildInteractionActive));
  cycle.disabled=currentMeronCount<2;cycle.textContent=buildInteractionAuto?'Stop cycle':'Auto cycle';cycle.classList.toggle('active',buildInteractionAuto);cycle.setAttribute('aria-pressed',String(buildInteractionAuto));
  const card=document.getElementById('buildManualCICard');if(card)card.hidden=buildInteractionActive;
  const status=document.getElementById('buildCIStatus'),data=buildInteractionScene;
  if(buildInteractionActive&&data){
    const stage=buildInteractionStage;
    status.textContent=currentMeronCount+' Metalphas · '+(buildInteractionTransition?'Changing distance and orientation…':stage==='md'?data.mdFaces+' unique triangular faces · '+data.md.length+' CI':data.alignedContacts+'/'+data.contacts+' aligned faces · '+data.alignedAxes+' opposed EA pairs · '+data.expanded.length+' CI')+(buildInteractionAuto?' · Auto compression / expansion':'');
  }else status.textContent='Choose Md, Mod or Exd above to display the participating circles for the selected Meron.';
  const topButton=document.getElementById('topStructuresToggle'),localButton=document.getElementById('localStructuresToggle');
  if(tab==='forces'){
    document.querySelectorAll('[data-distance-stage]').forEach(b=>b.disabled=false);topButton.disabled=localButton.disabled=!(fiveMeronRIDistanceMode&&currentMeronCount===5);
    updateRIDistancePresentation();return;
  }
  document.querySelectorAll('[data-distance-stage]').forEach(b=>{
    const selected=buildInteractionActive&&b.dataset.distanceStage===buildInteractionStage;
    b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected));
    b.disabled=currentMeronCount===1&&b.dataset.distanceStage!=='md';
  });
  topButton.disabled=!buildInteractionActive;localButton.disabled=!buildInteractionActive;
  if(buildInteractionActive)applyBuildInteractionVisibility();
  else {for(const b of [topButton,localButton]){b.textContent='Hide Structures';b.classList.remove('off');b.setAttribute('aria-pressed','false');}}
}
function enableBuildInteraction(){
  if(buildInteractionActive)return;
  stopOpeningCameraSequence();
  if(zoomAnimationFrame){cancelAnimationFrame(zoomAnimationFrame);zoomAnimationFrame=null;}
  if(pairMode)exitPairMode();if(comparisonMode)exitComparisonMode();
  if(fiveMeronRIDistanceAnimation){cancelAnimationFrame(fiveMeronRIDistanceAnimation);fiveMeronRIDistanceAnimation=null;}
  triadSeparationAnimation=null;
  buildInteractionSaved={gap:fiveMeronRIDistanceMode?0:currentInterMeronDist,dance:danceEnabled,ri:fiveMeronRIDistanceMode?false:riRunning,triad:fiveMeronRIDistanceMode?0:triadSeparationAmount,separated:fiveMeronRIDistanceMode?false:triadsSeparated,force:fiveMeronRIDistanceMode?false:forceATPresentation,at:atStructuresVisible,triads:metalphaTriadVisible.slice()};
  fiveMeronRIDistanceMode=false;fiveMeronMetalphasVisible=true;
  buildInteractionActive=true;buildInteractionStage='md';buildInteractionProgress=0;
  buildInteractionStructures=true;buildInteractionAuto=false;buildInteractionTransition=null;
  currentInterMeronDist=IC_DIAMETERS[1];triadSeparationAmount=0;triadsSeparated=false;riRunning=false;forceATPresentation=false;
  danceEnabled=false;document.getElementById('danceEnabled').checked=false;
  metalphaTriadVisible=[true,true,true,true];atStructuresVisible=true;
  buildUniverse();syncMeronCountUI();syncPairUI();syncBuildInteractionUI();fitBuildInteractionCamera();
}
function disableBuildInteraction(restore=true){
  if(!buildInteractionActive)return;
  buildInteractionActive=false;buildInteractionAuto=false;buildInteractionTransition=null;buildInteractionNextAt=0;
  const saved=buildInteractionSaved;buildInteractionSaved=null;
  if(saved){
    currentInterMeronDist=restore?saved.gap:currentInterMeronDist;
    triadSeparationAmount=restore?saved.triad:0;triadsSeparated=restore&&saved.separated;
    riRunning=restore&&saved.ri;forceATPresentation=restore&&saved.force;atStructuresVisible=saved.at;
    metalphaTriadVisible=saved.triads;danceEnabled=restore&&saved.dance&&currentMeronCount===1;
  }
  document.getElementById('danceEnabled').checked=danceEnabled;
  buildUniverse();syncMeronCountUI();syncPairUI();syncBuildInteractionUI();if(restore)fitCameraToCurrentStructure();
}
function selectBuildInteractionStage(stage,animate=true,manual=true){
  const index={md:0,mod:1,exd:2}[stage];if(index===undefined)return;
  if(currentMeronCount===1&&index>0)return;
  if(manual)buildInteractionAuto=false;
  enableBuildInteraction();
  buildInteractionStage=stage;buildInteractionTransition=null;
  const from=buildInteractionProgress;
  if(!animate||Math.abs(from-index)<1e-6){applyBuildInteractionGeometry(index);fitBuildInteractionCamera();buildInteractionNextAt=performance.now()+2200;}
  else buildInteractionTransition={from,to:index,start:performance.now(),duration:1550+500*Math.abs(index-from)};
  syncBuildInteractionUI();
}
function toggleBuildInteractionCycle(){
  if(buildInteractionAuto){buildInteractionAuto=false;syncBuildInteractionUI();return;}
  if(currentMeronCount<2)return;
  enableBuildInteraction();buildInteractionAuto=true;buildInteractionDirection=-1;
  selectBuildInteractionStage('exd',true,false);syncBuildInteractionUI();
}
function advanceBuildInteraction(now){
  if(!buildInteractionActive||!buildInteractionScene)return;
  // Suspend automatic movement while exploring another simulator or comparison.
  const inactive=magnetGravity.active||window.metalphaAssembly?.active||window.compalphaLab?.active||window.meronicBodyEditor?.active||comparisonMode;
  const data=buildInteractionScene, elapsed=data.lastFrame===undefined?0:Math.max(0,now-data.lastFrame);data.lastFrame=now;
  if(inactive){if(buildInteractionTransition)buildInteractionTransition.start+=elapsed;buildInteractionNextAt+=elapsed;return;}
  const phase=(now*.001*.6)%1;
  data.mdMesh.material.uniforms.phase.value=phase;data.expandedMesh.material.uniforms.phase.value=phase;
  if(buildInteractionTransition){
    const a=buildInteractionTransition,t=THREE.MathUtils.clamp((now-a.start)/a.duration,0,1),ease=t*t*(3-2*t);
    applyBuildInteractionGeometry(THREE.MathUtils.lerp(a.from,a.to,ease));
    fitBuildInteractionCamera();
    if(t>=1){buildInteractionTransition=null;buildInteractionNextAt=now+2200;syncBuildInteractionUI();}
  }else if(buildInteractionAuto&&now>=buildInteractionNextAt){
    const index={md:0,mod:1,exd:2}[buildInteractionStage];
    if(index===0)buildInteractionDirection=1;if(index===2)buildInteractionDirection=-1;
    const next=THREE.MathUtils.clamp(index+buildInteractionDirection,0,2);
    selectBuildInteractionStage(['md','mod','exd'][next],true,false);
  }
}

function returnToMeronMode() {
  if(buildInteractionActive){syncBuildInteractionUI();fitBuildInteractionCamera();return;}
  if (pairMode) exitPairMode();
  if (comparisonMode) exitComparisonMode();
  const restoreCount = fiveMeronRIDistanceMode ? meronModeRestoreCount : currentMeronCount;
  if (fiveMeronRIDistanceAnimation) {
    cancelAnimationFrame(fiveMeronRIDistanceAnimation);
    fiveMeronRIDistanceAnimation = null;
  }
  triadSeparationAnimation = null;
  fiveMeronRIDistanceMode = false;
  fiveMeronMetalphasVisible = true;
  fiveMeronRIDistanceStage = 'md';
  triadSeparationAmount = 0;
  triadsSeparated = false;
  currentInterMeronDist = 0;
  riRunning = false;
  currentMeronCount = THREE.MathUtils.clamp(Math.round(restoreCount || 1), 1, MAX_MERON_COUNT);
  buildUniverse();
  syncMeronCountUI();
  syncMetalphaScriptUi();
  syncPairUI();
  fitCameraToCurrentStructure();
}

function selectMetalpha() {
  if(buildInteractionActive)disableBuildInteraction(true);
  fiveMeronRIDistanceMode = false;
  fiveMeronMetalphasVisible = true;
  if(pairMode) exitPairMode();
  if (currentMeronCount === 1) return;
  currentMeronCount = 1;
  syncMeronCountUI();
  buildUniverse();
  syncPairUI();
  if (comparisonMode) rebuildComparisonWorkspace();
}

let atStructuresVisible=true;
function setupMetalphaControls() {
  const forces=document.getElementById('panel-forces'),cards=forces.querySelectorAll(':scope > .control-card');
  const switcher=document.createElement('div');switcher.className='force-action-grid';switcher.style.marginBottom='12px';switcher.innerHTML='<button id="forceATMode" type="button" class="force-action" aria-pressed="true">Metalpha Triads</button><button id="forceMeronMode" type="button" class="force-action" aria-pressed="false">4 Metalphas · Md/Mod/Exd</button>';forces.prepend(switcher);
  function setForcePresentation(multi){
    forceATPresentation=!multi;
    cards[0].hidden=multi;cards[1].hidden=!multi;
    document.getElementById('forceATMode').setAttribute('aria-pressed',String(!multi));document.getElementById('forceMeronMode').setAttribute('aria-pressed',String(multi));
    if(multi)activateFiveMeronRIDistance('md',true);
    else{selectMetalpha();atStructuresVisible=true;metalphaTriadVisible=[true,true,true,true];document.getElementById('toggleATStructures').textContent='Hide AT';document.querySelectorAll('.layer-toggle').forEach(cb=>cb.checked=true);updateLayerVisibility();riRunning=true;applyRIState();applyMetalphaVisibility();syncMetalphaScriptUi();fitCameraToCurrentStructure();}
  }
  document.getElementById('forceATMode').onclick=()=>setForcePresentation(false);
  document.getElementById('forceMeronMode').onclick=()=>setForcePresentation(true);
  cards[1].hidden=true;
  document.getElementById('toggleATStructures').onclick=()=>{atStructuresVisible=!atStructuresVisible;document.getElementById('toggleATStructures').textContent=atStructuresVisible?'Hide AT':'Show AT';applyMetalphaVisibility();};

  document.querySelectorAll('.triad-toggle').forEach(button => {
    const triadIndex = Number(button.dataset.triad);
    button.addEventListener('click', event => {
      event.stopPropagation();
      selectMetalpha();
      metalphaTriadVisible[triadIndex] = !metalphaTriadVisible[triadIndex];
      button.classList.toggle('off', !metalphaTriadVisible[triadIndex]);
      button.textContent = `${metalphaTriadVisible[triadIndex] ? 'Hide' : 'Show'} AT ${triadIndex + 1}`;
      button.setAttribute('aria-pressed', String(metalphaTriadVisible[triadIndex]));
      applyMetalphaVisibility();
      applyRIState();
    });
  });

  document.getElementById('separateTriadsBtn').addEventListener('click', event => {
    event.stopPropagation();
    selectMetalpha();
    forceATPresentation=true;atStructuresVisible=true;metalphaTriadVisible=[true,true,true,true];document.getElementById('toggleATStructures').textContent='Hide AT';applyMetalphaVisibility();riRunning=true;applyRIState();animateTriadSeparation(!triadsSeparated);
  });

  document.getElementById('toggleFiveMetalphasBtn').addEventListener('click', event => {
    event.stopPropagation();
    if (!fiveMeronRIDistanceMode) activateFiveMeronRIDistance('exd', true);
    fiveMeronMetalphasVisible = !fiveMeronMetalphasVisible;
    applyFiveMeronMetalphaVisibility();
    fitCameraToCurrentStructure();
  });

}

function selectMeronCount(value){
  const n=Number(value);
  if(!Number.isFinite(n)||n<1)return syncMeronCountUI();
  const i=THREE.MathUtils.clamp(Math.round(n),1,MAX_MERON_COUNT);
  if(i===currentMeronCount&&!fiveMeronRIDistanceMode&&!pairMode){syncMeronCountUI();return;}
  if(pairMode)exitPairMode();
  if(fiveMeronRIDistanceMode){
    if(fiveMeronRIDistanceAnimation)cancelAnimationFrame(fiveMeronRIDistanceAnimation);
    fiveMeronRIDistanceAnimation=null;triadSeparationAnimation=null;
    triadSeparationAmount=0;triadsSeparated=false;currentInterMeronDist=0;riRunning=false;
  }
  fiveMeronRIDistanceMode=false;fiveMeronMetalphasVisible=true;
  currentMeronCount=i;
  if(buildInteractionActive){
    buildInteractionTransition=null;
    if(i===1){buildInteractionStage='md';buildInteractionAuto=false;}
    buildInteractionProgress={md:0,mod:1,exd:2}[buildInteractionStage];
    currentInterMeronDist=buildDistanceAt(buildInteractionProgress);buildInteractionNextAt=performance.now()+1800;
  }
  if(i!==1){danceEnabled=false;document.getElementById('danceEnabled').checked=false;}
  syncMeronCountUI();
  if(comparisonMode){
    // Changing mass in Compare rebuilds only its compact scene. Restore the
    // Builder at the selected mass on exit, without regenerating every CI now.
    comparisonBuildDirty=true;
    rebuildComparisonWorkspace();return;
  }
  buildUniverse();syncPairUI();
  if(buildInteractionActive)fitBuildInteractionCamera();
  else if(i>69)fitCameraToCurrentStructure();
  syncBuildInteractionUI();
}
function createMeronCountUI(){
  const container=document.getElementById('meronCountContainer');
  container.innerHTML='';
  for(let i=1;i<=MAX_MERON_COUNT;i++){
    const label=document.createElement('label');
    label.className=`chip text-center ${i===1?'active':''}`;
    label.style.minWidth='32px';
    label.innerHTML=`<input type="radio" name="meronCount" value="${i}" class="sr-only">${i}`;
    label.querySelector('input').addEventListener('change',()=>selectMeronCount(i));
    container.appendChild(label);
  }
  const field=document.getElementById('meronMassInput');
  field.addEventListener('change',()=>selectMeronCount(field.value));
  field.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();selectMeronCount(field.value);field.blur();}});
  document.getElementById('meronMassPrev').onclick=()=>selectMeronCount(currentMeronCount-1);
  document.getElementById('meronMassNext').onclick=()=>selectMeronCount(currentMeronCount+1);
}
function syncMeronCountUI(){
  document.querySelectorAll('#meronCountContainer .chip').forEach(label=>{
    const input=label.querySelector('input'),selected=Number(input.value)===currentMeronCount;
    label.classList.toggle('active',selected);input.checked=selected;
  });
  document.getElementById('meronMassInput').value=currentMeronCount;
  document.getElementById('meronMassPrev').disabled=currentMeronCount<=1;
  document.getElementById('meronMassNext').disabled=currentMeronCount>=MAX_MERON_COUNT;
  updateMeronInfo(currentMeronCount);
}

function updateAlphaDistance(value) {
  currentDistance = parseFloat(value) || 1.7320508075688772;
  // document.getElementById('alphaDistance').value = currentDistance; // Removed non-existent UI element
  // document.getElementById('alphaDistanceVal').textContent = currentDistance.toFixed(3); // Removed non-existent UI element
  setupSpatialDocking();
  updateLocalGeometries();
}

function getCurrentStructureCameraPose() {
  if (!meronGroups.length) {
    return { position: camera.position.clone(), target: controls.target.clone() };
  }
  const bounds = new THREE.Box3();
  universeGroup.updateMatrixWorld(true);
  meronGroups.forEach(group => {
    if (!group.visible) return;
    const comps = group.userData.localComps || [];
    if (!comps.length) bounds.expandByPoint(group.getWorldPosition(new THREE.Vector3()));
    comps.forEach(comp => {
      if (comp.visible) bounds.expandByPoint(comp.getWorldPosition(new THREE.Vector3()));
    });
  });
  if (bounds.isEmpty()) bounds.expandByPoint(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const radius = Math.max(currentDistance * 1.5, bounds.getBoundingSphere(new THREE.Sphere()).radius + currentDistance * .9);

  const direction = camera.position.clone().sub(controls.target);
  if (direction.lengthSq() < 1e-8) direction.set(1, -1, 0.75);
  direction.normalize();
  const verticalFov = THREE.MathUtils.degToRad(camera.fov);
  const distance = Math.max(20, radius / Math.sin(verticalFov / 2) * 1.18);
  return {
    target: center,
    position: center.clone().addScaledVector(direction, distance)
  };
}

function fitCameraToCurrentStructure() {
  const pose = getCurrentStructureCameraPose();
  controls.target.copy(pose.target);
  camera.position.copy(pose.position);
  camera.lookAt(pose.target);
  controls.update();
}

// Camera - corrected axes: top = +Y looking down, front = +Z looking back
const camPositions = {
  geral: new THREE.Vector3(380, -320, 260).normalize(),
  topo: new THREE.Vector3(0, 1, 0),          // +Y axis (top view) - de cima para baixo
  frente: new THREE.Vector3(0, 0, 1),        // +Z axis (front view) - da frente para tras
  tras: new THREE.Vector3(0, 0, -1),         // -Z axis (back view)
  esquerda: new THREE.Vector3(-1, 0, 0),     // -X axis (left view)
  direita: new THREE.Vector3(1, 0, 0),       // +X axis (right view)
  iso: new THREE.Vector3(1, 1, 1).normalize() // Isometrica classica
};

function getMetalphaCenter(){
  try {
    if(typeof meronGroups !== 'undefined' && meronGroups.length){
      universeGroup.updateMatrixWorld(true);
      return meronGroups[0].getWorldPosition(new THREE.Vector3());
    }
  } catch(e){}
  return new THREE.Vector3(0,0,0);
}

let isAnimatingCam = false;

document.querySelectorAll('.cam-btn[data-cam]').forEach(b => {
  b.addEventListener('click', () => {
    if (isAnimatingCam) return;
    const dir = camPositions[b.dataset.cam];
    if(!dir) return;
    if(comparisonMode){
      const index=comparisonActiveView,c=comparisonCameras[index],vc=comparisonControls[index];
      if(!c||!vc)return;
      const distance=c.position.distanceTo(vc.target)||12;
      c.up.set(0,b.dataset.cam==='topo'?0:1,b.dataset.cam==='topo'?-1:0);
      c.position.copy(vc.target).addScaledVector(dir,distance);c.lookAt(vc.target);vc.update();
      syncComparisonCameraState();return;
    }
    const center = getMetalphaCenter();
    const currentDist = camera.position.distanceTo(controls.target) || 320;
    const targetPosition = center.clone().add(dir.clone().multiplyScalar(currentDist));
    // Define up vector per view to avoid gimbal flip
    let targetUp;
    if(b.dataset.cam === 'topo'){
      targetUp = new THREE.Vector3(0,0,-1); // +Z points to top of screen in top view, standard
    } else if(b.dataset.cam === 'frente'){
      targetUp = new THREE.Vector3(0,1,0);  // +Y up in front view
    } else {
      targetUp = new THREE.Vector3(0,1,0);
    }
    animateCamera(camera.position.clone(), targetPosition, center.clone(), targetUp, 1000);
  });
});


function animateCamera(startPos, endPos, endTarget, endUp, duration) {
  isAnimatingCam = true;
  const startTime = performance.now();
  const startClone = startPos.clone();
  const startTarget = controls.target.clone();
  const startUp = camera.up.clone();

  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const easeProgress = progress < 0.5
      ? 2 * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 2) / 2;

    camera.position.lerpVectors(startClone, endPos, easeProgress);
    controls.target.lerpVectors(startTarget, endTarget, easeProgress);
    if(endUp){
      camera.up.lerpVectors(startUp, endUp, easeProgress).normalize();
    }
    controls.update();

    if (progress < 1) {
      requestAnimationFrame(update);
    }
    else {
      controls.target.copy(endTarget);
      camera.position.copy(endPos);
      if(endUp) camera.up.copy(endUp);
      controls.update();
      isAnimatingCam = false;
    }
  }
  requestAnimationFrame(update);
}

// Shared scene snapshots are retained for switching simulator modes.
const scriptPlaybackActive=false;
function cancelScriptPlayback() {}
function clampNumber(value, min, max, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? THREE.MathUtils.clamp(parsed, min, max) : fallback;
}

function captureScriptState() {
  return {
    cameraPosition: camera.position.toArray(),
    cameraTarget: controls.target.toArray(),
    cameraZoom: camera.zoom,
    universeQuaternion: universeGroup.quaternion.toArray(),
    currentMeronCount,
    pairMode,
    currentInterMeronDist,
    currentMeridians,
    meridianResolution,
    faceOpacityValue,
    rotateSpeed,
    autoRotate: Boolean(window.autoRotate),
    showVectors: document.getElementById('showVectors').checked,
    showEdges: document.getElementById('showEdges').checked,
    showTriades: document.getElementById('showTriades').checked,
    showFaces: document.getElementById('showFaces').checked,
    showLabels: document.getElementById('showLabels').checked,
    emphasizeMeridians: document.getElementById('emphasizeMeridians').checked,
    layerVisibility: Array.from(document.querySelectorAll('.layer-toggle'), checkbox => checkbox.checked),
    danceEnabled,
    danceAmpDeg,
    danceFreq,
    danceMode,
    metalphaTriadVisible: [...metalphaTriadVisible],
    triadsSeparated,
    triadSeparationAmount,
    riRunning,
    fiveMeronRIDistanceMode,
    fiveMeronMetalphasVisible,
    fiveMeronRIDistanceStage,
    zoomedOut
  };
}

function syncMetalphaScriptUi() {
  document.querySelectorAll('.triad-toggle').forEach(button => {
    const index = Number(button.dataset.triad);
    const visible = metalphaTriadVisible[index] !== false;
    button.classList.toggle('off', !visible);
    button.textContent = `${visible ? 'Hide' : 'Show'} AT ${index + 1}`;
    button.setAttribute('aria-pressed', String(visible));
  });
  const separateButton = document.getElementById('separateTriadsBtn');
  separateButton.textContent = triadsSeparated ? 'Join AT to Md' : 'Separate AT to Exd';
  separateButton.classList.toggle('running', triadsSeparated);
  separateButton.setAttribute('aria-pressed', String(triadsSeparated));
  updateRIDistancePresentation();
  syncForceControls();
}

function applyScriptState(state) {
  if (!state) return;
  triadSeparationAnimation = null;

  const nextPairMode=PAIR_MODES[state.pairMode]?state.pairMode:null;
  const pairChanged=nextPairMode!==pairMode;pairMode=nextPairMode;
  const nextCount = pairMode?2:Math.round(clampNumber(state.currentMeronCount, 1, MAX_MERON_COUNT, 1));
  const nextMeridians = [12, 18, 36].includes(Number(state.currentMeridians)) ? Number(state.currentMeridians) : 36;
  const nextResolution = Math.round(clampNumber(state.meridianResolution, 12, 96, 48));
  const requiresRebuild = pairChanged || nextCount !== currentMeronCount || nextMeridians !== currentMeridians || nextResolution !== meridianResolution;

  currentMeronCount = nextCount;
  currentMeridians = nextMeridians;
  meridianResolution = nextResolution;
  currentInterMeronDist = clampNumber(state.currentInterMeronDist, 0, 2000, 0);
  rotateSpeed = clampNumber(state.rotateSpeed, 0, 0.01, 0.0015);
  danceEnabled = Boolean(state.danceEnabled) && currentMeronCount === 1;
  danceAmpDeg = clampNumber(state.danceAmpDeg, 0, 120, 60);
  danceFreq = clampNumber(state.danceFreq, 1, 60, 20);
  danceMode = Math.round(clampNumber(state.danceMode, 0, 3, 3));
  metalphaTriadVisible = Array.isArray(state.metalphaTriadVisible)
    ? [0, 1, 2, 3].map(index => state.metalphaTriadVisible[index] !== false)
    : [true, true, true, true];
  triadsSeparated = Boolean(state.triadsSeparated);
  triadSeparationAmount = clampNumber(
    state.triadSeparationAmount,
    0,
    TRIAD_SEPARATION_DISTANCE,
    triadsSeparated ? TRIAD_SEPARATION_DISTANCE : 0
  );
  riRunning = Boolean(state.riRunning);
  fiveMeronRIDistanceMode = Boolean(state.fiveMeronRIDistanceMode) && currentMeronCount === 5 && !pairMode;
  fiveMeronMetalphasVisible = state.fiveMeronMetalphasVisible !== false;
  fiveMeronRIDistanceStage = ['md','mod','exd'].includes(state.fiveMeronRIDistanceStage)
    ? state.fiveMeronRIDistanceStage
    : 'md';
  zoomedOut = Boolean(state.zoomedOut);
  window.autoRotate = Boolean(state.autoRotate);

  const checkboxStates = {
    showVectors: state.showVectors,
    showEdges: state.showEdges,
    showTriades: state.showTriades,
    showFaces: state.showFaces,
    showLabels: state.showLabels,
    emphasizeMeridians: state.emphasizeMeridians
  };
  Object.entries(checkboxStates).forEach(([id, checked]) => {
    if (typeof checked === 'boolean') document.getElementById(id).checked = checked;
  });
  if (Array.isArray(state.layerVisibility)) {
    document.querySelectorAll('.layer-toggle').forEach((checkbox, index) => {
      checkbox.checked = state.layerVisibility[index] !== false;
    });
  }

  document.querySelectorAll('input[name="meridians"]').forEach(input => {
    input.checked = Number(input.value) === currentMeridians;
  });
  document.getElementById('meridianResolution').value = meridianResolution;
  document.getElementById('meridianResVal').textContent = meridianResolution;
  document.getElementById('interMeronDist').value = currentInterMeronDist;
  document.getElementById('interMeronDistVal').textContent = currentInterMeronDist.toFixed(1);
  document.getElementById('rotateSpeed').value = rotateSpeed;
  document.getElementById('rotateSpeedVal').textContent = rotateSpeed.toFixed(4);
  document.getElementById('rotateToggle').textContent = window.autoRotate ? 'Pause' : 'Resume';
  document.getElementById('danceEnabled').checked = danceEnabled;
  document.getElementById('danceAmp').value = danceAmpDeg;
  document.getElementById('danceAmpVal').textContent = `${danceAmpDeg.toFixed(0)}°${danceAmpDeg >= 115 ? ' → ∞!' : ''}`;
  document.getElementById('danceFreq').value = danceFreq;
  document.getElementById('danceFreqVal').textContent = `${danceFreq.toFixed(1)}Hz`;
  document.querySelectorAll('.dance-mode').forEach(button => button.classList.toggle('active', Number(button.dataset.mode) === danceMode));
  document.getElementById('zoomIMCExC').textContent = zoomedOut ? 'ExC → IMC' : 'IMC → ExC';

  syncMeronCountUI();
  syncPairUI();
  if (requiresRebuild) buildUniverse();
  else {
    setupSpatialDocking();
    updateLocalGeometries();
  }

  if(pairMode)updatePairNotes();
  updateFaceOpacity(clampNumber(state.faceOpacityValue, 0, 1, faceOpacityValue));
  document.getElementById('faceOpacity').value = faceOpacityValue;
  updateLabelVisibility();
  updateVectorVisibility();
  updateLayerVisibility();
  updateEmphasis();
  updateFaceVisibility();
  meronGroups.forEach(group => {
    group.userData.edgeGroup.visible = document.getElementById('showEdges').checked;
    group.userData.triadeGroup.visible = document.getElementById('showTriades').checked;
  });
  syncMetalphaScriptUi();
  applyMetalphaVisibility();
  applyRIState();
  if (comparisonMode && requiresRebuild) rebuildComparisonWorkspace();

  if (Array.isArray(state.universeQuaternion) && state.universeQuaternion.length === 4) {
    universeGroup.quaternion.fromArray(state.universeQuaternion);
  }
  universeGroup.scale.setScalar(1);
  if (Array.isArray(state.cameraPosition) && state.cameraPosition.length === 3) camera.position.fromArray(state.cameraPosition);
  if (Array.isArray(state.cameraTarget) && state.cameraTarget.length === 3) controls.target.fromArray(state.cameraTarget);
  camera.zoom = clampNumber(state.cameraZoom, 0.05, 20, 1);
  camera.updateProjectionMatrix();
  controls.update();
}

// Two-Metalpha presentation controls.
let pairNotesMinimized=false;
function syncPairNotesToggle(){
  const note=document.getElementById('pairNotes');
  note.classList.toggle('collapsed',pairNotesMinimized);
  const button=document.getElementById('pairNotesToggle');
  if(!button)return;
  button.textContent=pairNotesMinimized?'ⓘ Guide':'− Hide guide';
  button.setAttribute('aria-expanded',String(!pairNotesMinimized));
  document.getElementById('pairNotesContent').hidden=pairNotesMinimized;
}
document.getElementById('pairNotes').addEventListener('click',event=>{
  if(!event.target.closest('#pairNotesToggle'))return;
  pairNotesMinimized=!pairNotesMinimized;
  syncPairNotesToggle();
});
function updatePairNotes(){
  if(!pairMode)return;
  const cfg=PAIR_MODES[pairMode];
  const note=document.getElementById('pairNotes');
  const wasOpen=note.querySelector('details')?.open;
  const sameMode=note.dataset.mode===pairMode;
  const details={
    meronic:'At the Meronic distance between two Metalpha Merons, Meronic/Intrameronic Interaction (the strong force, in the TUIDG interpretation) dominates. In TUIDG, this interaction occurs through direct connections between MC and IMC. At the initial setting of 1 Meronic Distance, the facing Alpha Triads of the two Metalpha Merons fuse into a single shared triad. The MC become common to both structures and rotate concordantly, producing Meronic Attraction. In this description, Meronic Interaction is purely attractive, while IMC represent its intrameronic counterpart.',
    molecular:'At the Molecular distance between two Metalpha Merons, Molecular/Intramolecular Interaction (electrostatic/electromagnetic forces) dominates. In TUIDG, this interaction occurs through direct connections between MoC and IMoC. At the initial separation of 24 Meronic Distances, the IMoC of both Merons touch with discordant rotations, initiating Molecular Repulsion (molecular electrostatic repulsion) between them, while their MoC become common and rotate concordantly, initiating Molecular Attraction between them.',
    exomolecular:'At the Exomolecular distance between two Metalpha Merons, Exomolecular/Intraexomolecular Interaction (the gravitational force) dominates. In TUIDG, this interaction occurs through direct connections between ExC and IExC. At the initial separation of 96 Meronic Distances, the IExC of both Merons touch with discordant rotations, initiating Gravitational Repulsion (macroscopic electrostatic repulsion) between them, while their ExC become common and rotate concordantly, initiating Gravitational Attraction between them.'
  };
  note.innerHTML=`<button id="pairNotesToggle" type="button" aria-controls="pairNotesContent" aria-expanded="true">− Hide explanation</button><div id="pairNotesContent"><h2>${cfg.title} · Two Metalpha Merons</h2><details ${window.innerWidth>760?'open':''}><summary>${cfg.common} / ${cfg.intra} Interaction — ${cfg.force}</summary><p>${details[pairMode]}</p><p class="pair-facts">IC diameters used consistently throughout the geometry and interface:</p><div class="pair-key" aria-label="IC diameters">${IC_NAMES.map((name,i)=>`<span><i style="background:#${LAYER_DEFS[i].cor.toString(16).padStart(6,'0')}"></i>${name} · D = ${formatICDiameter(IC_DIAMETERS[i])}</span>`).join('')}</div></details><p class="pair-facts">D = circle diameter. · 24 Compalphas · Facing-triad separation: ${currentInterMeronDist.toFixed(2)} · Center separation: ${meronGroups.length===2?meronGroups[0].position.distanceTo(meronGroups[1].position).toFixed(2):'—'} · Model units. The camera rotates around the pair midpoint. Zoom in to inspect the smaller IC.</p></div>`;
  if(sameMode && wasOpen!==undefined) note.querySelector('details').open=wasOpen;
  note.dataset.mode=pairMode;
  syncPairNotesToggle();
}
function updateFiveMeronDistanceNotes(stageName=fiveMeronRIDistanceStage){
  if(!fiveMeronRIDistanceMode)return;
  const modeName={md:'meronic',mod:'molecular',exd:'exomolecular'}[stageName]||'meronic';
  const cfg=PAIR_MODES[modeName];
  const target=FIVE_MERON_RI_DISTANCES[stageName]||FIVE_MERON_RI_DISTANCES.md;
  const note=document.getElementById('pairNotes');
  const wasOpen=note.querySelector('details')?.open;
  const sameMode=note.dataset.mode===`five-${stageName}`;
  const details={
    md:'At the Meronic distance, the four Alpha Triads move one Meronic Distance away from the central Metalpha position and remain aligned with the four external Metalpha Merons. Meronic/Intrameronic Interaction dominates through the MC and IMC. Concordant MC rotation represents Meronic Attraction and stabilizes the common structural directions, while IMC represent the intrameronic counterpart of the same Rotating Interaction.',
    mod:'At the Molecular distance, the four Alpha Triads and their corresponding external Metalpha Merons move to 24 Meronic Distances. Molecular/Intramolecular Interaction dominates through MoC and IMoC. Discordant IMoC rotations represent the beginning of Molecular Repulsion, while concordant common MoC rotations represent Molecular Attraction in the four simultaneous Alpha directions.',
    exd:'At the Exomolecular distance, the four Alpha Triads and their corresponding external Metalpha Merons move to 96 Meronic Distances. Exomolecular/Intraexomolecular Interaction dominates through ExC and IExC. Discordant IExC rotations represent large-scale repulsion, while concordant common ExC rotations represent Exomolecular Attraction associated with gravitational interaction in the TUIDG interpretation.'
  };
  note.innerHTML=`<button id="pairNotesToggle" type="button" aria-controls="pairNotesContent" aria-expanded="true">− Hide explanation</button><div id="pairNotesContent"><h2>${cfg.title} · Four Alpha Triads and Four External Metalpha Merons</h2><details ${window.innerWidth>760?'open':''}><summary>${cfg.common} / ${cfg.intra} Interaction — ${cfg.force}</summary><p>${details[stageName]}</p><p class="pair-facts">IC diameters used consistently throughout the geometry and interface:</p><div class="pair-key" aria-label="IC diameters">${IC_NAMES.map((name,i)=>`<span><i style="background:#${LAYER_DEFS[i].cor.toString(16).padStart(6,'0')}"></i>${name} · D = ${formatICDiameter(IC_DIAMETERS[i])}</span>`).join('')}</div></details><p class="pair-facts">Distance = ${target.interMeron} · 5 Metalpha Merons · 60 Compalphas · four simultaneous Alpha directions. Use Hide Structures to isolate the four Alpha Triads.</p></div>`;
  if(sameMode && wasOpen!==undefined) note.querySelector('details').open=wasOpen;
  note.dataset.mode=`five-${stageName}`;
  syncPairNotesToggle();
}
function syncPairUI(){
  const active=Boolean(pairMode);
  const fiveActive=fiveMeronRIDistanceMode && currentMeronCount===5;
  document.body.classList.toggle('pair-mode',active);
  document.getElementById('pairActions').hidden=!active;document.getElementById('pairRotationSlot').hidden=!active;document.getElementById('pairNotes').hidden=!(active||fiveActive);
  const card=document.getElementById('meronicRotationCard');
  if(active)document.getElementById('pairRotationSlot').appendChild(card);
  else document.getElementById('rotationHome').after(card);
  controls.enablePan=!active;
  if(active)camera.clearViewOffset();
  document.getElementById('circleTypesTitle').textContent='Circle Types and Diameters';
  const distanceButtonValues={md:IC_DIAMETERS[1],mod:IC_DIAMETERS[3],exd:IC_DIAMETERS[5]};
  document.querySelectorAll('[data-distance-stage]').forEach(button=>{
    button.textContent=`${button.dataset.distanceStage[0].toUpperCase()+button.dataset.distanceStage.slice(1)} · ${formatICDiameter(distanceButtonValues[button.dataset.distanceStage])}`;
  });
  const fiveModeName={md:'meronic',mod:'molecular',exd:'exomolecular'}[fiveMeronRIDistanceStage];
  document.querySelectorAll('[data-pair-mode]').forEach(b=>{const on=active?b.dataset.pairMode===pairMode:(fiveActive&&b.dataset.pairMode===fiveModeName);b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});
  document.querySelectorAll('.layer-toggle').forEach((cb,i)=>{
    cb.nextElementSibling.innerHTML=`<span class="legend-dot" style="background:#${LAYER_DEFS[i].cor.toString(16).padStart(6,'0')}"></span>${IC_NAMES[i]} · ${icSizeLabel(i)}`;
  });
  const slider=document.getElementById('interMeronDist');slider.step=active?'0.1':'1';slider.max=active?String(Math.max(PAIR_MODES[pairMode].gap*4,currentInterMeronDist)):'2000';slider.value=currentInterMeronDist;
  if(active){
    const hints={
      meronic:'Meronic · Distance 1 = Triads fused into one (7 triads). Strong force.',
      molecular:'Molecular · Distance 24: IMoC touch with discordant rotations; common MoC rotate concordantly.',
      exomolecular:'Exomolecular · Distance 96: IExC touch with discordant rotations; common ExC rotate concordantly.'
    };
    document.getElementById('interMeronHint').textContent = hints[pairMode] || 'Gap between facing Alpha triads.';
  } else {
    document.getElementById('interMeronHint').textContent='At 0.0, Cuboctahedrons touch vertex to vertex.';
  }
  document.getElementById('danceEnabled').disabled=active;
  if(active){document.getElementById('meronInfo').textContent='2 Metalpha Merons · 24 Ca · '+PAIR_MODES[pairMode].title;document.getElementById('meronCountVal').textContent='2 separate Metalpha';updatePairNotes()}
  else if(fiveActive){document.getElementById('meronInfo').textContent='Central Metalpha + 4 external Metalpha · '+PAIR_MODES[fiveModeName].title;document.getElementById('meronCountVal').textContent='5 Metalpha';updateFiveMeronDistanceNotes()}
}
let pairCameraAllLayers=false;
function presentationFrame(){
  // All zooms preserve the full-canvas center, regardless of the overlay dock.
  camera.clearViewOffset();
  return {width:Math.max(80,window.innerWidth-32),height:Math.max(80,window.innerHeight-32)};
}

function getStructureCameraTarget(layerIndex){
  const frame=presentationFrame();
  universeGroup.updateMatrixWorld(true);
  const centers=meronGroups.map(g=>g.getWorldPosition(new THREE.Vector3()));
  const center=pairMode?new THREE.Vector3():new THREE.Box3().setFromPoints(centers).getCenter(new THREE.Vector3());
  const scale=universeGroup.getWorldScale(new THREE.Vector3()).x;
  // A IC circle has diameter 2r; its toroidal envelope extends 2r from the Alpha axis.
  const extent=(currentDistance+2*LAYER_DEFS[layerIndex].r)*scale;
  const radius=Math.max(...centers.map(p=>p.distanceTo(center)))+extent;
  const halfV=THREE.MathUtils.degToRad(camera.fov)/2;
  const halfFit=Math.atan(Math.tan(halfV)*Math.min(frame.height/window.innerHeight,frame.width/window.innerHeight));
  const distance=radius/Math.sin(halfFit)*1.10;
  const dir=camera.position.clone().sub(controls.target).normalize();
  if(!dir.lengthSq())dir.set(1,-1,.7).normalize();
  camera.far=Math.max(10000,distance+radius*3);camera.updateProjectionMatrix();
  controls.maxDistance=Math.max(8000,distance*2);
  return {position:center.clone().addScaledVector(dir,distance),target:center,distance,radius};
}
function getPairCameraTarget(allLayers=false){
  if(!pairMode||meronGroups.length!==2)return null;
  const pose=getStructureCameraTarget(allLayers?5:PAIR_MODES[pairMode].layer);
  if(pairMode==='exomolecular' && !allLayers){
    // Close presentation matching the reference: about 1.67x the overview scale.
    // "All six IC" retains the complete outer-field framing.
    pose.distance*=0.60;
    pose.position.sub(pose.target).multiplyScalar(0.60).add(pose.target);
  }
  return pose;
}
function fitPairCamera(allLayers=true){
  if(!pairMode||meronGroups.length!==2)return;
  pairCameraAllLayers=allLayers;
  document.getElementById('pairFit').classList.toggle('active',allLayers);
  document.getElementById('pairFocus').classList.toggle('active',!allLayers);
  const pose=getPairCameraTarget(allLayers);
  const damping=controls.enableDamping;controls.enableDamping=false;controls.update();
  controls.target.copy(pose.target);camera.position.copy(pose.position);camera.zoom=1;camera.updateProjectionMatrix();controls.update();controls.enableDamping=damping;
}

let pairTransitionAnimation=null;

function animateToPairMode(newModeName){
  if(!PAIR_MODES[newModeName]) return;
  const targetGap = PAIR_MODES[newModeName].gap;
  const fromGap = pairMode ? currentInterMeronDist : 0;
  const fromMode = pairMode;

  if(fromMode===newModeName && Math.abs(fromGap-targetGap)<0.01){
    fitPairCamera(false);
    return;
  }

  // Cancela transição anterior
  if(pairTransitionAnimation){
    cancelAnimationFrame(pairTransitionAnimation.raf);
    pairTransitionAnimation=null;
  }

  cancelScriptPlayback();
  if(comparisonMode) exitComparisonMode();

  if(!pairMode){
    if(!pairRestoreState) pairRestoreState=captureScriptState();
  }

  // Define novo modo e reconstrói com gap inicial (para ter tamanhos de IC corretos)
  pairMode=newModeName;
  currentMeronCount=2;
  currentInterMeronDist=fromGap;

  // Configura UI básica
  danceEnabled=false;const de=document.getElementById('danceEnabled'); if(de) de.checked=false;
  riRunning=false;triadsSeparated=false;triadSeparationAmount=0;triadSeparationAnimation=null;metalphaTriadVisible=[true,true,true,true];
  // NÃO resetar quaternion aqui - preserva Meronic Rotation para transição fluida
  // universeGroup.quaternion.identity() removido - era a causa da travada/inversão
  universeGroup.scale.setScalar(1);
  document.querySelectorAll('.layer-toggle').forEach(cb=>cb.checked=true);
  const sf=document.getElementById('showFaces'); if(sf) sf.checked=false;
  const se=document.getElementById('showEdges'); if(se) se.checked=true;
  const sv=document.getElementById('showVectors'); if(sv) sv.checked=true;

  buildUniverse();
  syncMeronCountUI();syncMetalphaScriptUi();syncPairUI();
  activatePanelTab('forces');

  // Salva estado inicial de câmera
  const startCamPos = camera.position.clone();
  const startTarget = controls.target.clone();

  // Calcula posição final de câmera para o gap alvo
  // Temporariamente seta para targetGap para calcular radius final
  const savedGap = currentInterMeronDist;
  currentInterMeronDist = targetGap;
  setupSpatialDocking();
  const camTarget = getPairCameraTarget(false);
  const endCamPos = camTarget ? camTarget.position.clone() : startCamPos.clone();
  const endTarget = camTarget ? camTarget.target.clone() : new THREE.Vector3(0,0,0);

  // Restaura gap inicial para começar animação
  currentInterMeronDist = fromGap;
  setupSpatialDocking();
  updateLocalGeometries();
  updateMeronicFusionVisual();
  document.getElementById('interMeronDist').value=currentInterMeronDist;
  document.getElementById('interMeronDistVal').textContent=currentInterMeronDist.toFixed(1);

  const startTime = performance.now();
  // Duração proporcional à distância a percorrer: 900ms base + 12ms por unidade de gap
  const duration = 900 + Math.abs(targetGap - fromGap)*12;
  function easeInOutCubic(t){ return t<0.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2; }

  function step(now){
    const elapsed = now - startTime;
    const t = Math.min(elapsed/duration, 1);
    const eased = easeInOutCubic(t);

    currentInterMeronDist = THREE.MathUtils.lerp(fromGap, targetGap, eased);
    const slider=document.getElementById('interMeronDist');
    if(slider){
      slider.value=currentInterMeronDist;
      // atualiza max dinamicamente para não cortar
      slider.max=String(Math.max(PAIR_MODES[pairMode].gap*4, currentInterMeronDist*1.2));
    }
    const valEl=document.getElementById('interMeronDistVal');
    if(valEl) valEl.textContent=currentInterMeronDist.toFixed(1);

    setupSpatialDocking();
    updateLocalGeometries();
    updateMeronicFusionVisual();

    camera.position.lerpVectors(startCamPos, endCamPos, eased);
    controls.target.lerpVectors(startTarget, endTarget, eased);
    controls.update();

    if(t<1){
      pairTransitionAnimation.raf = requestAnimationFrame(step);
    } else {
      currentInterMeronDist = targetGap;
      if(slider) slider.value=targetGap;
      if(valEl) valEl.textContent=targetGap.toFixed(1);
      setupSpatialDocking();
      updateLocalGeometries();
      updateMeronicFusionVisual();
      updatePairNotes();
      fitPairCamera(false);
      pairTransitionAnimation=null;
    }
  }
  pairTransitionAnimation={raf: requestAnimationFrame(step)};
}
function enterPairMode(name){
  if(buildInteractionActive)disableBuildInteraction(true);
  if(!PAIR_MODES[name])return;
  // Usa transição suave em vez de salto abrupto
  animateToPairMode(name);
}
function exitPairMode(){
  if(!pairMode)return;
  if(pairTransitionAnimation){cancelAnimationFrame(pairTransitionAnimation.raf);pairTransitionAnimation=null;}
  camera.clearViewOffset();
  const prior=pairRestoreState;pairRestoreState=null;
  if(prior)applyScriptState(prior);
  else {pairMode=null;currentMeronCount=1;currentInterMeronDist=0;buildUniverse();syncMeronCountUI();syncPairUI();}
}
document.querySelectorAll('[data-pair-mode]').forEach(button=>button.addEventListener('click',()=>{
  const stage={meronic:'md',molecular:'mod',exomolecular:'exd'}[button.dataset.pairMode];
  activateFiveMeronRIDistance(stage,true);
}));
document.getElementById('pairExit').addEventListener('click',exitPairMode);
document.getElementById('pairFit').addEventListener('click',()=>fitPairCamera(true));
document.getElementById('pairFocus').addEventListener('click',()=>fitPairCamera(false));

// Initialization
createMeronCountUI();
setupMetalphaControls();
document.getElementById('buildCIParticipating').onclick=()=>{if(!buildInteractionActive)selectBuildInteractionStage('md',true,true);};
document.getElementById('buildCIManual').onclick=()=>disableBuildInteraction(true);
document.getElementById('buildCICycle').onclick=toggleBuildInteractionCycle;
document.getElementById('buildCIFit').onclick=fitBuildInteractionCamera;

syncMeronCountUI();
buildUniverse();
syncBuildInteractionUI();

// Removed the setTimeout block that was setting meronCount to 21.

// const alphaSlider = document.getElementById('alphaDistance'); // Removed non-existent UI element

// slider locked - no event

document.getElementById('rotateToggle').addEventListener('click', e => {
  window.autoRotate =!window.autoRotate;
  e.target.textContent = window.autoRotate? 'Pause' : 'Resume';
  syncComparisonControlLabels();
});
window.autoRotate = true;
document.getElementById('rotateSpeed').addEventListener('input', e => {
  rotateSpeed = parseFloat(e.target.value);
  document.getElementById('rotateSpeedVal').textContent = rotateSpeed.toFixed(4);
});

document.getElementById('interMeronDist').addEventListener('input', e => {
  const requestedGap = parseFloat(e.target.value);
  if(buildInteractionActive)disableBuildInteraction(false);
  fiveMeronRIDistanceMode = false;
  fiveMeronMetalphasVisible = true;
  if(pairTransitionAnimation){cancelAnimationFrame(pairTransitionAnimation.raf);pairTransitionAnimation=null;}
  currentInterMeronDist = requestedGap;
  document.getElementById('interMeronDistVal').textContent = currentInterMeronDist.toFixed(1);
  setupSpatialDocking();
  updateLocalGeometries();
  updateMeronicFusionVisual();
  if(pairMode){updatePairNotes();fitPairCamera(pairCameraAllLayers);}
  if (comparisonMode) rebuildComparisonWorkspace();
  applyFiveMeronMetalphaVisibility();
  syncPairUI();
});

document.querySelectorAll('[data-distance-stage]').forEach(button => {
  button.addEventListener('click', () => {
    if(buildInteractionTab==='forces')activateFiveMeronRIDistance(button.dataset.distanceStage,true);
    else selectBuildInteractionStage(button.dataset.distanceStage,true,true);
    syncForceControls();syncBuildInteractionUI();
  });
});

document.getElementById('localStructuresToggle').addEventListener('click',()=>document.getElementById('topStructuresToggle').click());
document.getElementById('topStructuresToggle').addEventListener('click', () => {
  if(buildInteractionActive){buildInteractionStructures=!buildInteractionStructures;applyBuildInteractionVisibility();syncBuildInteractionUI();}
  else if(buildInteractionTab==='forces')document.getElementById('toggleFiveMetalphasBtn')?.click();
});

document.getElementById('faceOpacity').addEventListener('input', e => { updateFaceOpacity(e.target.value); });

// New event listener for meridian resolution
document.getElementById('meridianResolution').addEventListener('input', e => {
  meridianResolution = parseInt(e.target.value);
  document.getElementById('meridianResVal').textContent = meridianResolution;
  buildUniverse(); // Rebuild scene with new resolution
});

// autoAlign removed
document.getElementById('showLabels').addEventListener('change', updateLabelVisibility);
document.getElementById('showVectors').addEventListener('change', updateVectorVisibility);
document.getElementById('showVectors').addEventListener('change', syncComparisonVisibility);

// === DANÇA LISTENERS ===
const danceEnabledEl = document.getElementById('danceEnabled');
if(danceEnabledEl){
  danceEnabledEl.addEventListener('change', e=>{ danceEnabled=e.target.checked; if(!danceEnabled){ updateLocalGeometries(); } });
}
const danceAmpEl = document.getElementById('danceAmp');
const danceAmpValEl = document.getElementById('danceAmpVal');
if(danceAmpEl){
  danceAmpEl.addEventListener('input', e=>{
    danceAmpDeg=parseFloat(e.target.value);
    danceAmpValEl.textContent=danceAmpDeg+'°'+(danceAmpDeg>=115?' → ∞!':'');
    danceAmpValEl.style.color = danceAmpDeg>=100 ? '#ff4444' : danceAmpDeg>=40 ? '#ffaa44' : '#ffe06b';
  });
}
const danceFreqEl = document.getElementById('danceFreq');
const danceFreqValEl = document.getElementById('danceFreqVal');
if(danceFreqEl){
  danceFreqEl.addEventListener('input', e=>{
    danceFreq=parseFloat(e.target.value);
    danceFreqValEl.textContent=danceFreq.toFixed(1)+'Hz';
  });
}
document.querySelectorAll('.dance-mode').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    document.querySelectorAll('.dance-mode').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    danceMode=parseInt(btn.dataset.mode);
  });
});

document.getElementById('showEdges').addEventListener('change', e => {
  meronGroups.forEach(mg => mg.userData.edgeGroup.visible = e.target.checked);
  applyMetalphaVisibility();
  syncComparisonVisibility();
});
document.getElementById('showTriades').addEventListener('change', e => {
  meronGroups.forEach(mg => mg.userData.triadeGroup.visible = e.target.checked);
  applyMetalphaVisibility();
});
document.getElementById('showFaces').addEventListener('change', () => {
  updateFaceVisibility();
  syncComparisonVisibility();
});

document.querySelectorAll('input[name="meridians"]').forEach(r => r.addEventListener('change', e => {
  if(e.target.checked){ currentMeridians = parseInt(e.target.value); buildUniverse(); };
}));
document.getElementById('emphasizeMeridians').addEventListener('change', updateEmphasis);
document.querySelectorAll('.layer-toggle').forEach(cb => cb.addEventListener('change', updateLayerVisibility));

// Body Editor: independent scene graph, fixed Md scale, PA-to-PA interaction.
const bodyEditor = (() => {
  const root=new THREE.Group(); root.visible=false; scene.add(root);
  const bodies=[]; let active=false, selected=null, selectedMeron=-1, serial=0, saved=null, drag=null;
  const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2();
  const panel=document.createElement('section'); panel.id='bodyEditorPanel'; panel.className='panel-pane'; panel.dataset.panelPane='body-editor'; panel.setAttribute('role','tabpanel'); panel.hidden=true;
  const field=(id,label,value,step='0.1',min='')=>`<label>${label}<input id="be-${id}" type="number" step="${step}" value="${value}" ${min!==''?`min="${min}"`:''}></label>`;
  panel.innerHTML=`<div class="be-row"><select id="be-shape"><option value="plate">Plate</option><option value="box">Box / cube</option><option value="sphere">Sphere</option><option value="cone">Cone</option></select><button id="be-add">Add body</button></div>
    <div class="be-row"><select id="be-body" aria-label="Selected body"></select><button id="be-delete">Delete</button><button id="be-fit">Frame bodies</button></div>
    <div class="be-grid">${field('w','Width/Diameter',48,'0.1',0.1)}${field('h','Height',48,'0.1',0.1)}${field('z','Depth/Thickness',4,'0.1',0.1)}${field('count','Metalphas',6,'1',1)}</div>
    <button id="be-rebuild">Apply dimensions / distribute</button>
    <h3>Body position / rotation</h3><div class="be-grid">${['x','y','zpos'].map((k,i)=>field(k,['X','Y','Z'][i],0)).join('')}${['rx','ry','rz'].map((k,i)=>field(k,['X°','Y°','Z°'][i],0,'1')).join('')}</div>
    <div class="be-row"><span>Move with X / Y / Z arrows</span><button id="be-apply">Apply transform</button></div>
    <p>Click a body to show X (red), Y (green), Z (blue). Drag an arrow for one axis, or the white center for free movement. Orbit on empty space. Shift-click selects a Metalpha.</p>
    <h3>Individual Metalpha</h3><select id="be-meron"><option value="-1">Whole body</option></select><div class="be-grid">${['mx','my','mz'].map((k,i)=>field(k,['Local X','Local Y','Local Z'][i],0)).join('')}</div><button id="be-move-meron">Apply local position</button>
    <h3>Interaction</h3><div class="be-row"><select id="be-sign"><option value="1">Concordant · attraction</option><option value="-1">Discordant · repulsion</option></select><label><input id="be-exc" type="checkbox" checked> Show ExC</label></div>
    <label>MC opacity <input id="be-ci-opacity" type="range" min="0" max="1" step="0.005" value="0.80"></label>
    <label>ExC opacity <input id="be-exc-opacity" type="range" min="0" max="1" step="0.005" value="0.08"></label>
    <label><input id="be-grid" type="checkbox" checked> Grid XZ · 1 Md squares</label>
    <label>Body opacity <input id="be-opacity" type="range" min="0.02" max="0.7" step="0.01" value="0.15"></label>
    <div class="be-row">${field('gap','Initial plates: face gap',44,'0.1',0)}<button id="be-gap-apply">Set gap</button></div>
    <output id="be-status" aria-live="polite"></output><div class="be-row"><button id="be-save">Save scene</button><button id="be-load">Load scene</button><input id="be-file" type="file" accept="application/json,.json" hidden></div>`;
  panelBody.appendChild(panel); panelPanes.push(panel);
  const style=document.createElement('style');style.textContent=`#bodyEditorPanel{color:#dfebff;font:12px system-ui}#bodyEditorPanel[hidden]{display:none}#bodyEditorPanel h2{font-size:16px;display:flex;justify-content:space-between}#bodyEditorPanel h3{margin:12px 0 6px;font-size:12px;color:#91c9ed}#bodyEditorPanel p{font-size:11px;color:#a8bad0}#bodyEditorPanel button,#bodyEditorPanel select,#bodyEditorPanel input[type=number]{background:#1b2c43;color:#eaf3ff;border:1px solid #526782;border-radius:7px;padding:6px;min-width:0}#bodyEditorPanel button{cursor:pointer}#bodyEditorPanel label{display:flex;flex-direction:column;gap:3px}#bodyEditorPanel .be-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0}#bodyEditorPanel .be-grid input{width:100%;box-sizing:border-box}#bodyEditorPanel .be-row{display:flex;gap:6px;align-items:center;margin:7px 0;flex-wrap:wrap}#bodyEditorPanel .be-row select{flex:1;max-width:180px}#be-status{display:block;white-space:pre-line;padding:9px;background:#101a2c;border-radius:8px}.builder-mode-switch{grid-template-columns:repeat(3,minmax(0,1fr))!important}`;document.head.appendChild(style);
  // Right-hand explanation follows the translucent, collapsible RI panel.
  const explanation=document.createElement('aside');explanation.id='be-theory';explanation.hidden=true;explanation.setAttribute('aria-label','Casimir effect: Quantum Theory and Meronic Model');
  explanation.innerHTML=`<header><strong>Casimir effect · TQ / MM</strong><button id="be-theory-pin" type="button" aria-pressed="false">Pin</button><button id="be-theory-toggle" type="button" aria-expanded="true" aria-controls="be-theory-content" aria-label="Minimize explanation">−</button></header>
    <div id="be-theory-content">
      <h3>Quantum Theory (TQ)</h3>
      <p>For two ideal parallel conducting plates, the usual description relates the attraction to a separation-dependent change in the electromagnetic field’s zero-point energy. The resulting electromagnetic stress is often illustrated as lower vacuum pressure between the plates than outside.</p>
      <p>The same force can also be described in terms of electromagnetic interactions (sinusoidal waves) between the charges and currents in the materials, without explicitly invoking the supposed zero-point energy. Virtual photons are elements of this calculation; they are like literal particles that appear out of nowhere and strike the plates.</p>
      <h3>Meronic Model (MM / TUIDG)</h3>
      <p>In the MM, the measured attraction is attributed to <strong>Exomolecular Interaction: the Rotating Interaction (IG / RI) of the Interaction Circles (CI) of the Compalphas forming the Merons</strong>. Compalphas are immaterial toroidal geometric fields; no material particles, photons or waves are exchanged, and no external vacuum pressure is required by this proposed mechanism.</p>
      <p><strong>Concordant CI rotation produces attraction; discordant rotation produces repulsion.</strong> In this interpretation, the strong interaction and gravity are manifestations of the same IG: their difference lies in the distance between Compalphas, already at the Meronic level. Casimir attraction is interpreted as gravity at small separations through the Exomolecular Circles (ExC).</p>
      <h3>What the Body Editor shows</h3>
      <p><span class="be-blue">Navy blue: MC with the Construction proportions; Metalpha display size reduced to 50%.</span> <span class="be-red">ExC with variable dimensions, passing through the center of the nearest Metalpha in the other body. Its color follows the CI color rule by its current diameter: blue (MC, D 1) → green (IMoC, D 12) → yellow (MoC, D 24) → orange (IExC, D 48) → red (ExC, D 96). Closer plates give smaller ExC, back toward blue; farther plates give larger ExC, toward red.</span> The six Metalphas lie on a broad regular hexagon at the middle of each plate’s thickness, with space between their MC. Neighboring Metalpha centers are separated by 12 Md, the intramolecular reference associated with the green CI layer. The green circles need not be displayed: MC remain navy blue and ExC red. The dimensions are didactic MM units, not experimentally calibrated lengths. Distances used in the interaction readout are measured between Alpha Points (PA), not between body surfaces.</p>
      <p>The MM accepts the experimental measurements and proposes a different underlying mechanism. Here the force readout uses the normalized pair rule |F| / F₀ = (1 Md / d)², summed over PA pairs. It is a didactic MM visualization, not an experimentally calibrated Casimir force in newtons.</p>
      <p class="be-source">Reference for the alternative quantum formulation: <a href="https://doi.org/10.1103/PhysRevD.72.021301" target="_blank" rel="noopener noreferrer">R. L. Jaffe, 2005</a>.</p>
    </div>`;
  document.body.appendChild(explanation);
  const theoryStyle=document.createElement('style');theoryStyle.textContent=`#be-theory[hidden]{display:none!important}#be-theory{position:fixed;top:18px;right:18px;z-index:45;width:min(400px,calc(100vw - 390px));max-height:calc(100dvh - 110px);display:flex;flex-direction:column;overflow:hidden;border:1px solid #526782;border-radius:12px;background:rgba(8,14,24,.88);box-shadow:0 14px 40px #0005;backdrop-filter:blur(18px);color:#dfebff;font:12px/1.6 system-ui}#be-theory header{display:flex;align-items:center;gap:7px;padding:10px 12px;border-bottom:1px solid #526782}#be-theory header strong{flex:1}#be-theory button{background:#1b2c43;color:#eaf3ff;border:1px solid #526782;border-radius:7px;padding:4px 7px;cursor:pointer}#be-theory-content{min-height:0;overflow:auto;padding:4px 17px 17px;overscroll-behavior:contain;scrollbar-width:thin}#be-theory h3{font-size:13px;color:#91c9ed;margin:15px 0 7px}#be-theory p{margin:0 0 12px}#be-theory a,.be-blue{color:#5aafff}#be-theory .be-red{color:#ff7373}#be-theory .be-source{font-size:11px}#be-theory.be-collapsed{width:auto}#be-theory.be-collapsed #be-theory-content{display:none}@media(max-width:760px){#be-theory{top:70px;right:8px;width:min(360px,calc(100vw - 16px));max-height:calc(100dvh - 150px)}#be-theory.be-collapsed{width:auto}}`;document.head.appendChild(theoryStyle);
  const theoryToggle=explanation.querySelector('#be-theory-toggle');
  function collapseTheory(collapsed){explanation.classList.toggle('be-collapsed',collapsed);theoryToggle.textContent=collapsed?'+':'−';theoryToggle.setAttribute('aria-expanded',String(!collapsed));theoryToggle.setAttribute('aria-label',collapsed?'Expand explanation':'Minimize explanation');}
  theoryToggle.onclick=()=>collapseTheory(!explanation.classList.contains('be-collapsed'));
  const theoryPin=explanation.querySelector('#be-theory-pin');theoryPin.onclick=()=>{const pinned=theoryPin.getAttribute('aria-pressed')!=='true';theoryPin.setAttribute('aria-pressed',String(pinned));theoryPin.textContent=pinned?'Unpin':'Pin';if(pinned)collapseTheory(false);};
  explanation.addEventListener('pointerenter',()=>{if(matchMedia('(hover:hover)').matches)collapseTheory(false);});
  explanation.addEventListener('pointerleave',()=>{if(matchMedia('(hover:hover)').matches&&theoryPin.getAttribute('aria-pressed')!=='true')collapseTheory(true);});
  const $=id=>document.getElementById('be-'+id), num=id=>Number($(id).value);
  $('count').max='12';
  const button=document.createElement('button');button.type='button';button.className='builder-mode-button';button.dataset.builderMode='body-editor';button.setAttribute('aria-pressed','false');button.innerHTML='<span>Body</span><span>Editor</span>';button.addEventListener('click',()=>enter());document.querySelector('.builder-mode-switch').appendChild(button);
  const blueMaterial=new THREE.LineBasicMaterial({color:0x123b80,transparent:true,opacity:.80,blending:THREE.NormalBlending,depthWrite:false,depthTest:true});
  const excMaterial=new THREE.LineBasicMaterial({color:0xff3030,transparent:true,opacity:.08,blending:THREE.NormalBlending,depthWrite:false,depthTest:true});
  const blueCIMaterial=makeAuxCIMaterial(0x123b80,blueMaterial.opacity,CI_WIDTH_SCALE[1]);
  // Body Editor: cor do ExC em função do seu diâmetro atual, seguindo a
  // regra de cores dos CI do Builder (LAYER_DEFS / IC_DIAMETERS).
  // Paradas: MC azul (D 1) -> IMoC verde (D 12) -> MoC amarelo (D 24)
  // -> IExC laranja (D 48) -> ExC vermelho (D 96).
  // Interpolação em log(D), porque os diâmetros vão de 1 a 96.
  // D <= 1 fica azul, D >= 96 fica vermelho. Ao aproximar as placas o
  // diâmetro cai e a cor volta para o azul; ao afastar, vai para o vermelho.
  const beCIStops=[
    {d:IC_DIAMETERS[1],color:new THREE.Color(LAYER_DEFS[1].cor)},
    {d:IC_DIAMETERS[2],color:new THREE.Color(LAYER_DEFS[2].cor)},
    {d:IC_DIAMETERS[3],color:new THREE.Color(LAYER_DEFS[3].cor)},
    {d:IC_DIAMETERS[4],color:new THREE.Color(LAYER_DEFS[4].cor)},
    {d:IC_DIAMETERS[5],color:new THREE.Color(LAYER_DEFS[5].cor)}
  ];
  function beCIColorForDiameter(diameter,out=new THREE.Color()){
    if(!Number.isFinite(diameter)||diameter<=beCIStops[0].d)return out.copy(beCIStops[0].color);
    if(diameter>=beCIStops[beCIStops.length-1].d)return out.copy(beCIStops[beCIStops.length-1].color);
    for(let i=0;i<beCIStops.length-1;i++){
      const a=beCIStops[i],b=beCIStops[i+1];
      if(diameter<a.d||diameter>b.d)continue;
      const k=(Math.log(diameter)-Math.log(a.d))/(Math.log(b.d)-Math.log(a.d));
      return out.copy(a.color).lerp(b.color,THREE.MathUtils.clamp(k,0,1));
    }
    return out.copy(beCIStops[beCIStops.length-1].color);
  }
  const pointMaterial=new THREE.MeshBasicMaterial({color:0x123b80,transparent:true,opacity:.4,depthWrite:false});
  // Reuse the Builder's meridian generator, with circle smoothness 48.
  const previousResolution=meridianResolution;
  meridianResolution=48;
  const unitCI=getMeridianGeometry(18,1,{r:1});
  const unitCIRibbon=getEnergyCIGeometry(unitCI);
  meridianResolution=previousResolution;

  const faceBlueMaterial=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.12,side:THREE.DoubleSide,blending:THREE.NormalBlending,depthWrite:false});
  const cuboMaterial=new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.65,blending:THREE.NormalBlending,depthWrite:false});
  const mats=[blueMaterial,blueCIMaterial,excMaterial,pointMaterial,faceBlueMaterial,cuboMaterial];
  // Grid stays fixed in world XZ, with one small square per Md.
  const grid=new THREE.GridHelper(200,200,0x5a91bc,0x233c55);grid.name='BodyEditor_Grid_XZ_1Md';grid.material.transparent=true;grid.material.opacity=.5;root.add(grid);
  const axes=new THREE.AxesHelper(8);root.add(axes);
  const gizmo=new THREE.Group();gizmo.name='BodyEditor_MoveGizmo';gizmo.visible=false;scene.add(gizmo);
  const handles=[],axisVectors=[new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1)];
  axisVectors.forEach((axis,i)=>{
    const arrow=new THREE.ArrowHelper(axis,new THREE.Vector3(),1,[0xff5050,0x65e96d,0x4b9aff][i],.22,.12);
    arrow.traverse(o=>{if(o.material){o.material.depthTest=false;o.material.depthWrite=false;}o.renderOrder=10000;});gizmo.add(arrow);
    const pick=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.94,8),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthTest:false,depthWrite:false}));
    pick.position.copy(axis).multiplyScalar(.53);pick.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis);pick.userData.moveAxis=i;gizmo.add(pick);handles.push(pick);
  });
  const centerHandle=new THREE.Mesh(new THREE.SphereGeometry(.13,16,12),new THREE.MeshBasicMaterial({color:0xffffff,depthTest:false,depthWrite:false}));centerHandle.renderOrder=10001;centerHandle.userData.moveAxis=-1;gizmo.add(centerHandle);handles.push(centerHandle);
  function frame(){
    const object=selectedMeron<0?selected?.group:selected?.merons[selectedMeron];gizmo.visible=active&&!!object;
    if(!gizmo.visible)return;object.updateWorldMatrix(true,false);gizmo.position.copy(object.getWorldPosition(new THREE.Vector3()));
    const viewportHeight=renderer.domElement.clientHeight||window.innerHeight||900;
    const scale=camera.position.distanceTo(gizmo.position)*2*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)*100/viewportHeight;
    gizmo.scale.setScalar(Math.max(.25,scale));gizmo.updateMatrixWorld(true);
  }
  const vertices=rawVertices.map(v=>new THREE.Vector3(...v).normalize());
  // Share one 24-edge geometry across all Body Editor Metalphas.
  const cuboGeometry=(()=>{const points=[],seen=new Set();cuboFaces.forEach(face=>{face.indices.forEach((i,k)=>{const j=face.indices[(k+1)%face.indices.length],key=[i,j].sort((a,b)=>a-b).join(':');if(!seen.has(key)){seen.add(key);points.push(vertices[i],vertices[j]);}});});return new THREE.BufferGeometry().setFromPoints(points);})();
  const cuboFaceGeometry=(()=>{const points=[];cuboFaces.forEach(face=>{const ids=face.indices;const triangles=ids.length===4?[[0,1,2],[0,2,3]]:[[0,1,2]];triangles.forEach(triangle=>triangle.forEach(k=>points.push(vertices[ids[k]])));});return new THREE.BufferGeometry().setFromPoints(points);})();
  const quats=vertices.map(()=>new THREE.Quaternion());
  triades.forEach(t=>{const c=t.indices.reduce((a,i)=>a.add(vertices[i]),new THREE.Vector3()).divideScalar(3);t.indices.forEach(i=>quats[i].setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3().crossVectors(c.clone().normalize(),vertices[i].clone().sub(c).normalize()).normalize()));});
  function metalpha(){
    const g=new THREE.Group();g.scale.setScalar(.5);g.userData.pas=[];g.userData.exc=[];g.userData.cis=[];
    vertices.forEach((p,i)=>{const ca=new THREE.Group();ca.position.copy(p);ca.quaternion.copy(quats[i]);g.add(ca);g.userData.pas.push(ca);ca.userData.excTargets=new Map();
      const resources=getSharedCompalphaResources();const pa=new THREE.Mesh(resources.sphereGeometry,pointMaterial);pa.scale.setScalar(.3);ca.add(pa);
      const axis=new THREE.Line(resources.axisGeometry,blueMaterial);axis.scale.setScalar(.25);ca.add(axis);
      const ci=makeAuxCIMesh(unitCIRibbon,blueCIMaterial);ci.scale.setScalar(IC_GEOMETRY_RADII[1]);ci.name='Metalpha_MC';ca.add(ci);g.userData.cis.push(ci);
    });
    const faces=new THREE.Mesh(cuboFaceGeometry,faceBlueMaterial);faces.name='Metalpha_CuboctahedronFaces';g.add(faces);
    const cubo=new THREE.LineSegments(cuboGeometry,cuboMaterial);cubo.name='Metalpha_Cuboctahedron';g.add(cubo);
    return g;
  }

  function clearOwned(group){const geometries=new Set(),materials=new Set();group.traverse(o=>{if(o.geometry && o.geometry!==unitCI && o.geometry!==unitCIRibbon && o.geometry!==cuboGeometry && o.geometry!==cuboFaceGeometry && !Array.from(meridianGeometryCache.values()).includes(o.geometry) && !Object.values(getSharedCompalphaResources()).includes(o.geometry))geometries.add(o.geometry);if(o.material&&!mats.includes(o.material)&&!Object.values(getSharedCompalphaResources()).includes(o.material))materials.add(o.material);});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());group.clear();}
  function inside(b,p){const [w,h,z]=b.dims;if(b.shape==='sphere')return p.length()<=w/2-1.75;if(b.shape==='cone'){const radius=(w/2)*(h/2-p.y)/h;return Math.hypot(p.x,p.z)+1.75<=radius&&Math.abs(p.y)<=h/2-1.75;}return Math.abs(p.x)<=w/2-1.75&&Math.abs(p.y)<=h/2-1.75&&Math.abs(p.z)<=z/2-1.75;}
  function distribute(b){
    const [w,h,z]=b.dims;
    if(b.shape==='plate'){
      // Six independent Metalphas on a broad regular hexagon, at mid-thickness.
      if(b.count===6){
        const radius=IC_DIAMETERS[2]; // Intramolecular reference: 12 Md between neighboring centers.
        if(w/2<radius+1.75||h/2<Math.sqrt(3)*radius/2+1.75)throw new Error('Enlarge the plate to fit the hexagon with 12 Md intramolecular spacing.');
        return Array.from({length:6},(_,k)=>new THREE.Vector3(radius*Math.cos(k*Math.PI/3),radius*Math.sin(k*Math.PI/3),0));
      }
      // Shared vertices of regular hexagons, rather than a square/triangular grid.
      const pitch=Math.max(3.5,Math.min(w,h)/(2*Math.sqrt(b.count))), seen=new Set(), candidates=[];
      const cols=Math.ceil(w/(1.5*pitch))+2,rows=Math.ceil(h/(Math.sqrt(3)*pitch))+2;
      for(let q=-cols;q<=cols;q++)for(let r=-rows;r<=rows;r++)for(let k=0;k<6;k++){
        const x=1.5*pitch*q+pitch*Math.cos(k*Math.PI/3),y=Math.sqrt(3)*pitch*(r+q/2)+pitch*Math.sin(k*Math.PI/3);
        const point=new THREE.Vector3(x,y,0),key=x.toFixed(5)+','+y.toFixed(5);
        if(!seen.has(key)&&inside(b,point)){seen.add(key);candidates.push(point);}
      }
      candidates.sort((a,c)=>a.lengthSq()-c.lengthSq()||a.y-c.y||a.x-c.x);
      if(candidates.length<b.count)throw new Error(`Only ${candidates.length} Metalphas fit in the hexagonal plate. Enlarge the plate or reduce the count.`);
      return candidates.slice(0,b.count);
    }
    const candidates=[],depth=b.shape==='sphere'||b.shape==='cone'?w:z,height=b.shape==='sphere'?w:h;
    for(let y=-height/2+1.75;y<=height/2-1.75+1e-7;y+=3.5)for(let x=-w/2+1.75;x<=w/2-1.75+1e-7;x+=3.5)for(let zz=-depth/2+1.75;zz<=depth/2-1.75+1e-7;zz+=3.5){if(candidates.length>20000)break;const p=new THREE.Vector3(x,y,zz);if(inside(b,p))candidates.push(p);}
    candidates.sort((a,c)=>a.lengthSq()-c.lengthSq());if(candidates.length<b.count)throw new Error(`Only ${candidates.length} Metalphas fit at fixed scale. Enlarge the body or reduce the count.`);
    return candidates.slice(0,b.count);
  }
  function geometry(b){const [w,h,z]=b.dims;return b.shape==='sphere'?new THREE.SphereGeometry(w/2,32,20):b.shape==='cone'?new THREE.ConeGeometry(w/2,h,32):new THREE.BoxGeometry(w,h,z);}
  function rebuild(b,positions){const pos=positions||distribute(b);clearOwned(b.group);b.merons=[];const geo=geometry(b);b.shell=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:b.color,transparent:true,opacity:num('opacity'),depthWrite:false,side:THREE.DoubleSide}));b.group.add(b.shell);b.edges=new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:b.color,transparent:true,opacity:.7}));b.group.add(b.edges);pos.forEach(p=>{const m=metalpha();m.position.copy(p);b.group.add(m);b.merons.push(m);});}
  function add(shape='plate',dims=[48,48,4],count=6,position=new THREE.Vector3()){validate(dims,count);if(bodies.length>=8)throw new Error('Maximum 8 bodies.');const b={id:++serial,shape,dims,count,color:bodies.length%2?0xffb583:0x76cfff,group:new THREE.Group(),merons:[]};rebuild(b);b.group.position.copy(position);b.group.position.y=(shape==='sphere'?dims[0]:dims[1])/2;root.add(b.group);bodies.push(b);select(b);return b;}
  function select(b,index=-1){selected=b;selectedMeron=index;list();sync();bodies.forEach(c=>c.edges.material.color.set(c===b?0xffff99:c.color));frame();}
  function list(){$('body').innerHTML=bodies.map(b=>`<option value="${b.id}">Body ${b.id} · ${b.shape}</option>`).join('');if(selected)$('body').value=selected.id;}
  function sync(){if(!selected)return;const b=selected;$('shape').value=b.shape;['w','h','z'].forEach((k,i)=>$(k).value=b.dims[i]);$('count').value=b.count;['x','y','zpos'].forEach((k,i)=>$(k).value=b.group.position.getComponent(i).toFixed(3));['rx','ry','rz'].forEach((k,i)=>$(k).value=THREE.MathUtils.radToDeg(b.group.rotation[['x','y','z'][i]]).toFixed(2));$('meron').innerHTML='<option value="-1">Whole body</option>'+b.merons.map((m,i)=>`<option value="${i}">Metalpha ${i+1}</option>`).join('');$('meron').value=selectedMeron;syncMeron();update();}
  function syncMeron(){const m=selected?.merons[selectedMeron];['mx','my','mz'].forEach((k,i)=>$(k).value=m?m.position.getComponent(i).toFixed(3):0);}
  function update(){if(!active)return;root.updateMatrixWorld(true);let minimum=Infinity,pairs=0;const force=new THREE.Vector3();let overlap=false;const points=bodies.map(b=>b.merons.flatMap(m=>m.userData.pas.map(p=>p.getWorldPosition(new THREE.Vector3()))));
    for(let a=0;a<bodies.length;a++)for(let b=a+1;b<bodies.length;b++){const f=new THREE.Vector3();for(const p of points[a])for(const q of points[b]){const delta=q.clone().sub(p),d=delta.length();minimum=Math.min(minimum,d);pairs++;if(d<1e-8){overlap=true;continue;}f.addScaledVector(delta,num('sign')/(d*d*d));}if(bodies[a]===selected)force.add(f);if(bodies[b]===selected)force.sub(f);}
    let diameterMin=Infinity,diameterMax=0;
    const merons=bodies.flatMap(b=>b.merons);
    const owners=new Map();bodies.forEach(b=>b.merons.forEach(m=>owners.set(m,b)));

    merons.forEach(m=>m.userData.pas.forEach(ca=>{
      const targets=ca.userData.excTargets,used=new Set();
      // One visible ExC per Compalpha: target the nearest Metalpha in another body.
      const center=m.getWorldPosition(new THREE.Vector3());let neighbor=null,best=Infinity;
      merons.forEach(other=>{if(owners.get(other)===owners.get(m))return;const d=center.distanceToSquared(other.getWorldPosition(new THREE.Vector3()));if(d<best){best=d;neighbor=other;}});
      (neighbor?[neighbor]:[]).forEach(other=>{used.add(other.uuid);let line=targets.get(other.uuid);
        if(!line){
          // Cada ExC tem seu próprio material: a cor depende do seu próprio
          // diâmetro. O excMaterial segue como mestre (opacidade do slider).
          const mat=makeAuxCIMaterial(0xff3030,excMaterial.opacity,CI_WIDTH_SCALE[5]);
          line=makeAuxCIMesh(unitCIRibbon,mat);line.name='ExC_to_'+other.uuid;ca.add(line);targets.set(other.uuid,line);
        }
        const target=ca.worldToLocal(other.getWorldPosition(new THREE.Vector3()));
        const rho=Math.hypot(target.x,target.y),distance=target.length();
        // Horn torus through the target center: R = (rho² + z²) / (2 rho).
        // Axial degeneracy uses a perpendicular plane for this connection only.
        line.quaternion.identity();let radius=distance<1e-8?0:distance*distance/(2*Math.max(rho,1e-8));
        if(rho<1e-6&&distance>1e-8){line.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(1,0,0));radius=distance/2;}
        line.scale.setScalar(radius);line.visible=$('exc').checked&&radius>0;line.userData.target=other;line.userData.radius=radius;
        // Cor pelo diâmetro atual: azul (perto) -> verde -> amarelo -> laranja -> vermelho (longe).
        beCIColorForDiameter(2*radius,line.material.uniforms.lineColor.value).convertSRGBToLinear();
         line.material.uniforms.layerWidthScale.value=ciWidthScaleForDiameter(2*radius);
        line.material.uniforms.globalOpacity.value=excMaterial.opacity;
        diameterMin=Math.min(diameterMin,2*radius);diameterMax=Math.max(diameterMax,2*radius);
      });
      targets.forEach((line,key)=>{if(!used.has(key)){ca.remove(line);if(line.material&&line.material!==excMaterial)line.material.dispose();targets.delete(key);}});
    }));
    $('status').textContent=`${bodies.length} bodies · ${bodies.reduce((s,b)=>s+b.count,0)} Metalphas\n${pairs} interbody PA pairs\nMinimum PA distance: ${Number.isFinite(minimum)?minimum.toFixed(3)+' Md':'—'}\nVariable ExC Ø: ${Number.isFinite(diameterMin)?diameterMin.toFixed(3):'—'}–${diameterMax.toFixed(3)} Md\nSelected body |ΣF| / F₀: ${force.length().toPrecision(5)}\nF / F₀ = (1 Md / d)²${overlap?'\nCoincident PA: singular interaction; move bodies apart.':''}`;
  }
  function fit(){const bounds=new THREE.Box3();bodies.forEach(b=>{b.group.updateMatrixWorld(true);bounds.union(new THREE.Box3().setFromObject(b.shell));});if(bounds.isEmpty())return;const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3()).length();controls.target.copy(center);camera.position.copy(center).add(new THREE.Vector3(.4,.3,1).normalize().multiplyScalar(Math.max(8,size*1.5)));controls.update();}
  function enter(){if(active)return;window.compalphaLab?.leave();window.metalphaAssembly?.leave();cancelScriptPlayback();if(comparisonMode)exitComparisonMode();stopOpeningCameraSequence();if(magnetGravity.active)setMagnetGravityMode(false);saved={pos:camera.position.clone(),target:controls.target.clone(),min:controls.minDistance,max:controls.maxDistance,auto:controls.autoRotate,pair:pairMode};pairMode=null;active=true;explanation.hidden=false;collapseTheory(window.innerWidth<=760&&theoryPin.getAttribute('aria-pressed')!=='true');root.visible=true;universeGroup.visible=false;panel.hidden=false;document.body.classList.add('body-editor-active');activatePanelTab('body-editor');controls.autoRotate=false;controls.minDistance=.1;controls.maxDistance=100000;if(!bodies.length){add('plate',[48,48,4],6,new THREE.Vector3(0,0,-24));add('plate',[48,48,4],6,new THREE.Vector3(0,0,24));}fit();update();}
  function leave(){if(!active)return;endDrag();active=false;explanation.hidden=true;gizmo.visible=false;root.visible=false;panel.hidden=true;universeGroup.visible=true;document.body.classList.remove('body-editor-active');pairMode=saved.pair;camera.position.copy(saved.pos);controls.target.copy(saved.target);controls.minDistance=saved.min;controls.maxDistance=saved.max;controls.autoRotate=saved.auto;controls.update();}
  function safe(fn){try{fn();}catch(e){$('status').textContent=e.message;}}
  $('add').onclick=()=>safe(()=>{add($('shape').value,[num('w'),num('h'),num('z')],Math.round(num('count')),new THREE.Vector3(bodies.length*15,0,0));fit();});
  $('body').onchange=()=>select(bodies.find(b=>b.id===num('body')));$('fit').onclick=fit;$('meron').onchange=()=>{selectedMeron=num('meron');syncMeron();};
  function validate(dims,count){if(dims.some(d=>!Number.isFinite(d)||d<.1||d>500)||!Number.isInteger(count)||count<1||count>12)throw new Error('Dimensions: 0.1–500 Md. Metalphas per body: 1–12.');}
  $('rebuild').onclick=()=>safe(()=>{if(!selected)return;const dims=[num('w'),num('h'),num('z')],count=num('count');validate(dims,count);const proposed={...selected,shape:$('shape').value,dims,count};const positions=distribute(proposed);Object.assign(selected,{shape:proposed.shape,dims,count});rebuild(selected,positions);const box=new THREE.Box3().setFromObject(selected.shell);selected.group.position.y-=box.min.y;selectedMeron=-1;sync();});
  $('apply').onclick=()=>safe(()=>{if(!selected)return;const p=['x','y','zpos'].map(num),r=['rx','ry','rz'].map(num);if([...p,...r].some(v=>!Number.isFinite(v)))throw new Error('Enter finite coordinates and angles.');selected.group.position.fromArray(p);selected.group.rotation.set(...r.map(THREE.MathUtils.degToRad));sync();});
  $('move-meron').onclick=()=>safe(()=>{const m=selected?.merons[selectedMeron];if(!m)return;const p=new THREE.Vector3(num('mx'),num('my'),num('mz'));if(!inside(selected,p))throw new Error('The Metalpha must remain inside its body.');m.position.copy(p);update();});
  $('delete').onclick=()=>{if(!selected)return;root.remove(selected.group);clearOwned(selected.group);bodies.splice(bodies.indexOf(selected),1);selected=null;if(bodies.length)select(bodies[0]);else{list();update();}};
  $('ci-opacity').oninput=()=>{blueMaterial.opacity=num('ci-opacity');blueCIMaterial.uniforms.globalOpacity.value=blueMaterial.opacity;};$('exc-opacity').oninput=()=>{excMaterial.opacity=num('exc-opacity');bodies.forEach(b=>b.merons.forEach(m=>m.userData.pas.forEach(ca=>ca.userData.excTargets.forEach(line=>{line.material.uniforms.globalOpacity.value=excMaterial.opacity;}))));};$('grid').onchange=()=>{grid.visible=$('grid').checked;axes.visible=$('grid').checked;};
  $('sign').onchange=update;$('exc').onchange=update;$('opacity').oninput=()=>bodies.forEach(b=>b.shell.material.opacity=num('opacity'));
  $('gap-apply').onclick=()=>safe(()=>{if(bodies.length!==2||bodies.some(b=>!['plate','box'].includes(b.shape)||b.group.rotation.x||b.group.rotation.y||b.group.rotation.z))throw new Error('Gap preset requires two unrotated plates / boxes.');const gap=num('gap');if(!Number.isFinite(gap)||gap<0)throw new Error('Gap must be nonnegative.');bodies[1].group.position.copy(bodies[0].group.position).add(new THREE.Vector3(0,0,(bodies[0].dims[2]+bodies[1].dims[2])/2+gap));sync();});
  function setRay(e){const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);}
  function startMove(e,axisIndex){
    const object=selectedMeron<0?selected?.group:selected?.merons[selectedMeron];if(!object)return;
    const origin=object.getWorldPosition(new THREE.Vector3()),view=camera.getWorldDirection(new THREE.Vector3());
    const axis=axisIndex<0?null:axisVectors[axisIndex].clone();let normal=view.clone();
    if(axis){normal.addScaledVector(axis,-normal.dot(axis));if(normal.lengthSq()<1e-8){normal.copy(camera.up).addScaledVector(axis,-camera.up.dot(axis));}normal.normalize();}
    const plane=new THREE.Plane().setFromNormalAndCoplanarPoint(normal,origin),hit=raycaster.ray.intersectPlane(plane,new THREE.Vector3());if(!hit)return;
    drag={object,plane,axis,start:hit,origin,id:e.pointerId};controls.enabled=false;renderer.domElement.setPointerCapture(e.pointerId);e.preventDefault();e.stopImmediatePropagation();
  }
  renderer.domElement.addEventListener('pointerdown',e=>{
    if(!active||e.button!==0)return;frame();setRay(e);
    const handleHit=gizmo.visible?raycaster.intersectObjects(handles,false)[0]:null;
    if(handleHit){startMove(e,handleHit.object.userData.moveAxis);return;}
    root.updateMatrixWorld(true);const hit=raycaster.intersectObjects(bodies.map(b=>b.shell),false)[0];
    if(!hit){selected=null;selectedMeron=-1;frame();return;}
    const b=bodies.find(b=>b.shell===hit.object);let index=-1;
    if(e.shiftKey){let distance=Infinity;b.merons.forEach((m,i)=>{const d=m.getWorldPosition(new THREE.Vector3()).distanceTo(hit.point);if(d<distance){distance=d;index=i;}});}
    select(b,index);e.stopImmediatePropagation();e.preventDefault();
  },true);
  renderer.domElement.addEventListener('pointermove',e=>{
    if(!drag)return;setRay(e);const p=raycaster.ray.intersectPlane(drag.plane,new THREE.Vector3());if(!p)return;
    const delta=p.sub(drag.start);if(drag.axis){const amount=delta.dot(drag.axis);delta.copy(drag.axis).multiplyScalar(amount);}
    const world=drag.origin.clone().add(delta),local=drag.object.parent.worldToLocal(world);
    if(selectedMeron>=0&&!inside(selected,local))return;drag.object.position.copy(local);sync();frame();e.stopImmediatePropagation();
  },true);
  function endDrag(){if(!drag)return;if(renderer.domElement.hasPointerCapture(drag.id))renderer.domElement.releasePointerCapture(drag.id);drag=null;controls.enabled=true;}
  renderer.domElement.addEventListener('pointerup',endDrag,true);renderer.domElement.addEventListener('pointercancel',endDrag,true);
  $('save').onclick=()=>{const data={version:1,bodies:bodies.map(b=>({shape:b.shape,dims:b.dims,count:b.count,position:b.group.position.toArray(),rotation:[b.group.rotation.x,b.group.rotation.y,b.group.rotation.z],metalphas:b.merons.map(m=>m.position.toArray())})),sign:num('sign'),exc:$('exc').checked};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='meronic-body-scene.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  $('load').onclick=()=>$('file').click();$('file').onchange=async()=>{try{const file=$('file').files[0];if(!file)return;const data=JSON.parse(await file.text());if(data.version!==1||!Array.isArray(data.bodies)||data.bodies.length>8)throw new Error('Invalid scene. Maximum 8 bodies.');data.bodies.forEach(b=>{validate(b.dims,b.count);if(!['plate','box','sphere','cone'].includes(b.shape)||![b.position,b.rotation].every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite))||!Array.isArray(b.metalphas)||b.metalphas.length!==b.count||!b.metalphas.every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)&&inside(b,new THREE.Vector3(...a))))throw new Error('Invalid body or local coordinates.');});bodies.forEach(b=>{root.remove(b.group);clearOwned(b.group);});bodies.length=0;selected=null;data.bodies.forEach(b=>{const created={id:++serial,shape:b.shape,dims:b.dims,count:b.count,color:bodies.length%2?0xffb583:0x76cfff,group:new THREE.Group(),merons:[]};rebuild(created,b.metalphas.map(p=>new THREE.Vector3(...p)));created.group.position.fromArray(b.position);created.group.rotation.set(...b.rotation);root.add(created.group);bodies.push(created);});$('sign').value=data.sign===-1?-1:1;$('exc').checked=!!data.exc;if(bodies.length)select(bodies[0]);else{list();update();}fit();}catch(e){$('status').textContent=e.message;}finally{$('file').value='';}};
  window.meronicBodyEditor={enter,leave,bodies,update,select,frame,get active(){return active;}};return {frame,get active(){return active;}};
})();

// Progressive Metalpha construction. Uses the same toroids, filament shader,
// CI layer colors, and final vertex/axis geometry as the normal Meronic Builder.
// The free test uses an experimental orientation-dependent interaction and an IMC exclusion distance.
const metalphaAssembly = (() => {
  const $ = id => document.getElementById(id);
  const root = new THREE.Group();
  root.name = 'metalphaAssembly';
  root.visible = false;
  scene.add(root);

  const vertexOrder = triades.flatMap(triad => triad.indices);
  const triadIndices = triades.map((_, j) => [j*3,j*3+1,j*3+2]);
  const zAxis = new THREE.Vector3(0,0,1);
  const finalAxes = [];
  triades.forEach(triad => {
    const center = triad.indices.reduce((sum,index)=>sum.add(basePositions[index]),new THREE.Vector3()).divideScalar(3);
    const normal = center.clone().normalize();
    triad.indices.forEach(index => {
      const radial = basePositions[index].clone().sub(center).normalize();
      finalAxes[vertexOrder.indexOf(index)] = new THREE.Vector3().crossVectors(normal,radial).normalize();
    });
  });
  // Use each actual face centroid and the existing final Ea orientation.
  // The shorter arc between the two local meridian planes is acos(1/3).
  const finalFacePhases = vertexOrder.map((vertex, seq) => {
    const inverse = new THREE.Quaternion().setFromUnitVectors(zAxis, finalAxes[seq]).invert();
    const planes = cuboFaces.slice(0, 8).filter(face => face.indices.includes(vertex)).map(face => {
      const center = face.indices.reduce((sum, index) => sum.add(basePositions[index]), new THREE.Vector3()).divideScalar(3);
      const local = center.sub(basePositions[vertex]).applyQuaternion(inverse);
      return THREE.MathUtils.euclideanModulo(Math.atan2(local.y, local.x), Math.PI);
    }).sort((a, b) => a - b);
    // Choose the beginning of the acute arc, allowing for wrap at 180°.
    return planes[1] - planes[0] <= Math.PI / 2 ? planes[0] : planes[1];
  });
  let active=false, saved=null, items=[], links=null, repulsion=null, triangles=null, pressureBoundary=null;
  let cinemaShell=null, cinemaOuterGeometry=false;
  let count=1, triadMode=false, mode='guided', paused=false, playing=false, nextAt=0;
  let freeModel='collective', perturbation=null, perturbIndex=1, perturbAngle=20, tiltDirection='radial', driveHz=1, fixedPa=false;
  let transition=null, particles=[], freeTime=0, freeStats=null, lastNow=0, accumulator=0, lastReadout=0;
  let unit=1.7320508075688772;
  const motionMs=1250, intervalMs=1900, dt=.01;
  const linearDamping=Math.exp(-2.8*dt);
  let dampingRate=4.5, rotationalInertia=.13;
  // Dimensionless confinement control: 100% corresponds to wall stiffness 60.
  // The radius is measured in DM from the cluster's moving centroid to each Pa.
  // This is a soft external confinement experiment, not a law of infinite space.
  let pressureLevel=0, pressureTarget=.85, pressureRadius=.85;
  const pressureStiffness=60, pressureRate=.22;

  function buildPressureBoundary(){
    const points=[],segments=96;
    for(let plane=0;plane<3;plane++)for(let j=0;j<segments;j++){
      for(const angle of [j*2*Math.PI/segments,(j+1)*2*Math.PI/segments]){
        const c=Math.cos(angle),s=Math.sin(angle);
        points.push(plane===0?new THREE.Vector3(c,s,0):plane===1?new THREE.Vector3(c,0,s):new THREE.Vector3(0,c,s));
      }
    }
    const geo=new THREE.BufferGeometry().setFromPoints(points);
    const object=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0xf7a15d,transparent:true,opacity:.42,depthWrite:false}));
    object.name='External pressure boundary';
    object.visible=false;root.add(object);return object;
  }
  function clusterRadius(){
    return particles.reduce((radius,p)=>Math.max(radius,p.pos.length()),0);
  }
  function openPressureBoundary(){
    pressureRadius=Math.max(pressureTarget,clusterRadius()+.10);
  }
  function updatePressureBoundary(){
    if(!pressureBoundary)return;
    pressureBoundary.visible=mode==='free'&&pressureLevel>0&&$('maPressureBoundary').checked;
    pressureBoundary.scale.setScalar(unit*pressureRadius);
  }
  function advancePressureBoundary(){
    if(pressureLevel<=0)return;
    // Slow, frame-rate-independent motion; pause also pauses the wall.
    const delta=pressureTarget-pressureRadius,step=pressureRate*dt;
    pressureRadius+=Math.sign(delta)*Math.min(Math.abs(delta),step);
  }

  function makeLineBuffer(color,opacity){
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(66*6),3).setUsage(THREE.DynamicDrawUsage));
    geometry.setDrawRange(0,0);
    const object = new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));
    object.frustumCulled=false;
    root.add(object);
    return object;
  }
  function build(){
    if(items.length) return;
    for(let seq=0;seq<12;seq++){
      const comp=buildCompalpha(seq,12,0,true);
      comp.userData.faceAligned = false;
      comp.visible=false;
      root.add(comp);items.push(comp);
    }
    links=makeLineBuffer(0x2b5bff,.92);
    repulsion=makeLineBuffer(0xffffff,.82);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(220*9),3).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0,0);
    triangles=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x497cff,transparent:true,opacity:.15,side:THREE.DoubleSide,depthWrite:false}));
    triangles.frustumCulled=false;
    root.add(triangles);
    pressureBoundary=buildPressureBoundary();
    syncVisible();
  }
  // Called only after the parent renderer has disposed shared caches and the
  // assembly scene's independent line/face buffers exactly once.
  function invalidate(){
    root.clear();items=[];links=null;repulsion=null;triangles=null;pressureBoundary=null;transition=null;cinemaShell=null;cinemaOuterGeometry=false;
  }
  function syncMeridianAlignment(){
    // Completed triads have their canonical Ea directions. Incomplete triads
    // and free relaxation retain the original uniformly spaced meridians.
    const alignedCount = mode === 'guided' && $('maFaceAligned').checked ? Math.floor(count / 3) * 3 : 0;
    items.forEach((comp, seq) => {
      const aligned = seq < alignedCount;
      if (comp.userData.faceAligned === aligned) return;
      comp.userData.faceAligned = aligned;
      comp.userData.layerGroups.forEach((group, layerIndex) => {
        const line = group.getObjectByName('ciMeridians');
        const geometry = getMeridianGeometry(12, layerIndex, LAYER_DEFS[layerIndex], aligned);
        line.geometry = geometry;
        line.userData.energyLine.geometry = getEnergyCIGeometry(geometry);
        if (line.userData.recordingWideLine) {
          line.userData.recordingWideLine.geometry = getRecordingWideGeometry(geometry);
        }
        // Rotate only the CI layers around the local Ea; do not move or
        // reorient the Ca, Alpha Point, Alpha Axis or physics state.
        group.rotation.z = aligned ? finalFacePhases[seq] : 0;
      });
    });
  }
  function syncVisible(){
    syncMeridianAlignment();
    const toggles=[...document.querySelectorAll('.ma-ci-toggle')];
    items.forEach((comp,i)=>{
      comp.visible=i<count;
      comp.userData.layerGroups.forEach((g,j)=>g.visible=!!toggles[j]?.checked);
      const axis=comp.getObjectByName('alphaVector');
      const label=comp.getObjectByName('alphaLabel');
      if(axis)axis.visible=$('maAxes').checked;
      if(label)label.visible=$('maLabels').checked;
    });
    if(links)links.visible=$('maBonds').checked;
    if(repulsion)repulsion.visible=mode==='free' && $('maBonds').checked;
    if(triangles)triangles.visible=$('maFaces').checked;
    updatePressureBoundary();
  }
  function activePositions(n){
    const positions=vertexOrder.slice(0,n).map(index=>basePositions[index].clone().multiplyScalar(unit/110));
    const center=positions.reduce((sum,p)=>sum.add(p),new THREE.Vector3()).divideScalar(n);
    return positions.map(p=>p.sub(center));
  }
  // A directed 120-degree pair of tangent Alpha Axes corresponds to a
  // 60-degree acute angle between the axis lines. A two-member partial
  // triad is given orthogonal axes until its third member arrives.
  function stageAxes(n){
    const axes=finalAxes.slice(0,n).map(axis=>axis.clone());
    if(n%3===2){
      const a=n-2,b=n-1;
      const bisector=axes[a].clone().add(axes[b]).normalize();
      const side=axes[a].clone().sub(axes[b]).normalize();
      axes[a]=bisector.clone().add(side).normalize();
      axes[b]=bisector.clone().sub(side).normalize();
    }
    return axes;
  }
  function targetPoses(n){
    const positions=activePositions(n),axes=stageAxes(n);
    return positions.map((position,i)=>({position,quaternion:new THREE.Quaternion().setFromUnitVectors(zAxis,axes[i])}));
  }
  function stopPlay(){
    playing=false;nextAt=0;
    $('maPlay').textContent='Play assembly';
    $('maPlay').setAttribute('aria-pressed','false');
    $('maPlay').classList.remove('active');
  }
  function stageDescription(){
    if(mode==='free')return count+' Cα · '+(fixedPa?'fixed Pa · ':'free Pa · ')+(freeModel==='collective'?'collective dipole relaxation':freeModel==='geometric'?'geometric relaxation':'previous IG relaxation');
    if(count===1)return '1 Cα · isolated Compalpha';
    if(count===2)return '2 Cα · joined pair, Alpha Axes at 90°';
    if(count===3)return '3 Cα · first Alpha Triad, axes at 60° (acute angle)';
    if(count===12)return '12 Cα · 4 Alpha Triads · Metalpha cuboctahedron';
    const complete=Math.floor(count/3),extra=count%3;
    if(extra)return count+' Cα · '+complete+' complete Alpha Triad'+(complete===1?'':'s')+' + '+extra+' Cα (tentative next triad)';
    return count+' Cα · '+complete+' linked Alpha Triads';
  }
  function syncUi(){
    const steps=triadMode?count/3:count,max=triadMode?4:12;
    $('maCount').max=String(max);$('maCount').value=String(steps);
    $('maCountLabel').textContent=triadMode?'Alpha Triads':'Compalphas';
    $('maCountValue').textContent=steps+' / '+max;
    $('maPrev').disabled=steps<=1;$('maNext').disabled=steps>=max;
    $('maPlay').disabled=mode==='free';
    for(const [id,on] of [['maByCompalpha',!triadMode],['maByTriad',triadMode],['maGuided',mode==='guided'],['maFree',mode==='free']]){
      $(id).setAttribute('aria-pressed',String(on));$(id).classList.toggle('active',on);
    }
    $('maStage').textContent=stageDescription();
    $('maFreeControls').hidden=mode!=='free';
    for(const [id,on] of [['maCollectiveModel',freeModel==='collective'],['maGeometricModel',freeModel==='geometric'],['maPreviousModel',freeModel==='dipolar'],['maLockPa',fixedPa],['maRadialTilt',tiltDirection==='radial'],['maTransverseTilt',tiltDirection==='transverse']]){
      $(id).setAttribute('aria-pressed',String(on));$(id).classList.toggle('active',on);
    }
    $('maModelNote').textContent=freeModel==='collective'
      ?'All pairs interact through U = [a·b − 3(a·n)(b·n)] / r³. No reference-axis or target-vertex forces; an ideal magnetic dipole comparison, not a validated MM law.'
      :freeModel==='geometric'
      ?'Local geometric trial: d = 1 DM, oriented Eα angle = 120°, and Eα₁ + Eα₂ parallel to Pa–Pa. No target vertices or fixed bonds. Interaction fades to zero outside 0.67–1.33 DM.'
      :'Previous experimental dipolar IG; favors head-to-tail orientation.';
    $('maLinkNote').textContent=freeModel==='geometric'
      ?'Blue = favorable local compatibility; white = unfavorable interaction or near IMC contact. A geometric triangle is not necessarily a coherent Alpha Triad.'
      :freeModel==='collective'?'Blue = negative dipole pair energy; white = positive pair energy or near IMC contact. Only nearby links are drawn; all pairs still interact.'
      :'Blue = favorable previous IG; white = unfavorable orientation or near IMC contact.';
    $('maLockPa').textContent=fixedPa?'Unlock Pa':'Lock Pa';
    $('maConstraintNote').textContent=fixedPa?'Pa positions are fixed; Eα are free except for an explicitly held/driven axis. Unlock Pa to test structural stability.':'Pa and Eα evolve without target poses. Scatter starts a new free assembly.';
    $('maPressure').disabled=fixedPa;
    $('maPressureRadius').disabled=fixedPa;
    $('maRandomAxes').disabled=mode!=='free'||!particles.length;
    $('maMinimizeAxes').disabled=mode!=='free'||!fixedPa||freeModel!=='collective'||!particles.length||perturbation?.kind==='drive';
    $('maReleaseAxis').disabled=!perturbation||!['hold','drive'].includes(perturbation.kind);
    $('maOscillateAxis').classList.toggle('active',perturbation?.kind==='drive');
    $('maHoldAxis').classList.toggle('active',perturbation?.kind==='hold');
    $('maDriveHzValue').textContent=driveHz.toFixed(1)+' Hz';
    $('maAngularInertiaValue').textContent=rotationalInertia.toFixed(2);
    $('maAngularDampingValue').textContent=dampingRate.toFixed(1)+' /s';
    perturbIndex=Math.min(count,Math.max(1,perturbIndex));
    $('maPerturbIndex').max=String(count);$('maPerturbIndex').value=String(perturbIndex);
    $('maPerturbIndexValue').textContent='Cα '+perturbIndex;
    $('maPerturbAngleValue').textContent=perturbAngle+'°';
    $('maPerturb').disabled=mode!=='free'||!particles.length;
    $('maGuidedNote').hidden=mode!=='guided';
    $('maFaceAligned').disabled=mode!=='guided';
    $('maPause').textContent=paused?'Resume':'Pause';
    $('maPause').setAttribute('aria-pressed',String(paused));
    $('maPause').classList.toggle('active',paused);
    $('maPressure').value=String(pressureLevel);
    $('maPressureValue').textContent=pressureLevel?pressureLevel+'%':'Off';
    $('maPressureRadius').value=String(pressureTarget);
    $('maPressureRadiusValue').textContent=pressureTarget.toFixed(2)+' DM';
  }
  function maxVisibleCI(){
    let radius=0;
    document.querySelectorAll('.ma-ci-toggle').forEach(cb=>{
      if(cb.checked)radius=Math.max(radius,2*LAYER_DEFS[Number(cb.dataset.layer)].r);
    });
    return radius;
  }
  function fit(onlyOut=false){
    if(!active||!items.length)return;
    const extent=Math.max(unit*.55,...items.slice(0,count).map(comp=>comp.position.length()),pressureBoundary?.visible?unit*pressureRadius:0);
    const radius=extent+Math.max(.55,maxVisibleCI());
    const direction=camera.position.clone().sub(controls.target);
    if(direction.lengthSq()<1e-6)direction.set(1,-1,.75);
    direction.normalize();
    const vHalf=THREE.MathUtils.degToRad(camera.fov)*.5;
    const hHalf=Math.atan(Math.tan(vHalf)*Math.max(.2,camera.aspect));
    const distance=Math.max(1.5,radius/Math.sin(Math.min(vHalf,hHalf))*1.14);
    const current=camera.position.distanceTo(controls.target);
    if(onlyOut&&distance<=current)return;
    controls.target.set(0,0,0);
    camera.position.copy(direction.multiplyScalar(distance));
    camera.lookAt(controls.target);controls.update();
  }
  function guidedTo(n,animate=true){
    build();
    const oldVisible=items.map(o=>o.visible);
    count=n;
    const targets=targetPoses(n);
    const starts=[];
    for(let i=0;i<n;i++){
      const item=items[i],target=targets[i];
      if(!oldVisible[i]&&animate){
        const direction=triadMode
          ? triades[Math.floor(i/3)].indices.reduce((v,index)=>v.add(basePositions[index]),new THREE.Vector3()).normalize()
          : basePositions[vertexOrder[i]].clone().normalize();
        item.position.copy(target.position).addScaledVector(direction,unit*1.6);
        item.quaternion.copy(target.quaternion);
        if(!triadMode)item.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.55));
      }
      if(!animate||n===1){
        item.position.copy(target.position);item.quaternion.copy(target.quaternion);
      }
      starts.push({position:item.position.clone(),quaternion:item.quaternion.clone()});
    }
    syncVisible();
    transition=animate&&n>1?{start:performance.now(),starts,targets}:null;
    // Guided additions/removals preserve the observer's chosen camera pose.
    // Fit view, Reset and entering a mode still offer explicit reframing.
    syncUi();updateLinks();
  }
  // Experimental orientation-dependent Rotating Interaction.
  // No target arrangement is encoded here: every Eα direction is dynamic.
  // A geometrical angular factor is maximal for coaxial head-to-tail axes
  // and changes sign for reversed axes. Force and torque are derivatives
  // of the same trial potential, not a validated physical law of the MM.
  const minPaDistance=IC_DIAMETERS[0], interactionDistance=IC_DIAMETERS[1];
  const contactDistance=minPaDistance+1e-7;
  function randomAxis(){
    const z=Math.random()*2-1,phi=Math.random()*2*Math.PI,r=Math.sqrt(Math.max(0,1-z*z));
    return new THREE.Vector3(r*Math.cos(phi),r*Math.sin(phi),z);
  }
  function angularAgreement(a,b,n){
    return THREE.MathUtils.clamp((3*a.dot(n)*b.dot(n)-a.dot(b))*.5,-1,1);
  }
  // Candidate local structural relation, inferred from the 24 edges of the
  // guided Metalpha but evaluated identically on ALL pairs, without vertex
  // indices, templates, permanent bonds, or reference-pose forces.
  // U = h(r) [-1 + 2(a·b+1/2)^2 + |n × (a+b)|^2],
  // h=(1-((r-1)/0.33)^2)^2 inside its support, zero outside.
  // Units are dimensionless DM. The hard IMC projection is independent.
  const geometricRange=.33*interactionDistance;
  function geometricResidual(a,b,n){
    const sum=a.clone().add(b),t=sum.dot(n),perp=sum.addScaledVector(n,-t);
    const d=a.dot(b)+.5;
    return {d,t,perp,penalty:2*d*d+perp.lengthSq(),error:d*d+perp.lengthSq()};
  }
  function solve(list){
    const forces=list.map(()=>new THREE.Vector3()),torques=list.map(()=>new THREE.Vector3());
    let energy=0,neighbors=0,totalForce=0,totalTorque=0,minDistance=Infinity,pairAgreement=null;
    let compatibleEdges=0,nearEdges=0,angularResidual=0;
    for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
      const a=list[i].axis,b=list[j].axis,delta=list[j].pos.clone().sub(list[i].pos);
      const actual=delta.length(),r=Math.max(minPaDistance,actual);
      const n=actual>1e-12?delta.multiplyScalar(1/actual):new THREE.Vector3(1,0,0);
      minDistance=Math.min(minDistance,actual);
      if(freeModel==='geometric'){
        const q=(r-interactionDistance)/geometricRange;
        if(Math.abs(q)>=1)continue;
        const g=geometricResidual(a,b,n),h=(1-q*q)**2;
        const dh=-4*q*(1-q*q)/geometricRange,L=-1+g.penalty;
        energy+=h*L;
        // F_i = ∇_delta U; -Eα × ∂U/∂Eα is the rotational torque.
        const force=n.clone().multiplyScalar(dh*L).addScaledVector(g.perp,-2*h*g.t/r);
        const magnitude=force.length();if(magnitude>60)force.multiplyScalar(60/magnitude);
        forces[i].add(force);forces[j].sub(force);
        const gradA=b.clone().multiplyScalar(4*g.d).addScaledVector(g.perp,2);
        const gradB=a.clone().multiplyScalar(4*g.d).addScaledVector(g.perp,2);
        torques[i].add(a.clone().cross(gradA).multiplyScalar(-h));
        torques[j].add(b.clone().cross(gradB).multiplyScalar(-h));
        if(Math.abs(actual-interactionDistance)<=.1*interactionDistance){
          nearEdges++;angularResidual+=g.error;if(g.error<=.01)compatibleEdges++;
        }
        if(actual>=.8*interactionDistance&&actual<=1.2*interactionDistance)neighbors++;
        continue;
      }
      const an=a.dot(n),bn=b.dot(n),c=angularAgreement(a,b,n);
      if(list.length===2)pairAgreement=c;
      if(freeModel==='collective'){
        // Ideal dipole pair energy. Derivatives of the SAME potential give
        // the translational force and both torques (dimensionless DM units).
        const ab=a.dot(b),invR3=1/(r*r*r);
        energy+=(ab-3*an*bn)*invR3;
        const force=n.clone().multiplyScalar(ab-5*an*bn).addScaledVector(a,bn).addScaledVector(b,an).multiplyScalar(-3*invR3/r);
        forces[i].add(force);forces[j].sub(force);
        torques[i].add(a.clone().cross(n.clone().multiplyScalar(3*bn).sub(b)).multiplyScalar(invR3));
        torques[j].add(b.clone().cross(n.clone().multiplyScalar(3*an).sub(a)).multiplyScalar(invR3));
        if(actual>=.8*interactionDistance&&actual<=1.2*interactionDistance)neighbors++;
        continue;
      }
      // Keep the reference Gaussian attraction and quartic repulsion, but
      // scale the latter by the actual IMC diameter. A weak inverse-distance
      // tail lets separated Ca still interact; its radial force is ~1/r².
      const rep=.8*Math.pow(minPaDistance/r,4),dRep=-4*rep/r;
      const width=.6*interactionDistance,g=Math.exp(-Math.pow((r-interactionDistance)/width,2));
      const dg=-2*(r-interactionDistance)*g/(width*width),q=interactionDistance/r;
      const J=1.5*(.8*q*q*g+.2*q);
      const dJ=1.5*(.8*q*q*(dg-2*g/r)-.2*q/r);
      energy+=rep-J*c;
      // grad_n(C) projected onto the plane perpendicular to the PA–PA line.
      const tangent=a.clone().multiplyScalar(1.5*bn).addScaledVector(b,1.5*an);
      tangent.addScaledVector(n,-tangent.dot(n));
      const force=n.clone().multiplyScalar(dRep-dJ*c).addScaledVector(tangent,-J/r);
      // F_i = grad_delta(U), F_j = -F_i; equal and opposite.
      const magnitude=force.length();if(magnitude>60)force.multiplyScalar(60/magnitude);
      forces[i].add(force);forces[j].sub(force);
      // tau_i = -Eα_i × dU/dEα_i, with U = rep - J*C.
      torques[i].add(a.clone().cross(n.clone().multiplyScalar(3*bn).sub(b)).multiplyScalar(J*.5));
      torques[j].add(b.clone().cross(n.clone().multiplyScalar(3*an).sub(a)).multiplyScalar(J*.5));
      if(actual>=.8*interactionDistance&&actual<=1.2*interactionDistance)neighbors++;
    }
    // The virtual boundary has no preferred direction, pair, axis, or target vertex.
    // Only Pa outside the spherical pressure boundary receive a radial force.
    // U_wall = (k/2) max(0, |r_i - centroid| - R)^2. Remove uniform drift
    // so this moving-centroid confinement acts on the internal geometry alone.
    let wallEnergy=0,wallForce=0,wallContacts=0;
    const stiffness=pressureStiffness*pressureLevel/100;
    if(stiffness>0&&list.length){
      const center=list.reduce((v,p)=>v.add(p.pos),new THREE.Vector3()).divideScalar(list.length);
      const net=new THREE.Vector3();
      list.forEach((p,i)=>{
        const radial=p.pos.clone().sub(center),r=radial.length(),excess=Math.max(0,r-pressureRadius);
        if(excess<=0||r<=1e-12)return;
        const magnitude=stiffness*excess;
        radial.multiplyScalar(-magnitude/r);
        forces[i].add(radial);net.add(radial);
        wallEnergy+=.5*stiffness*excess*excess;wallForce+=magnitude;wallContacts++;
      });
      net.divideScalar(list.length);forces.forEach(force=>force.sub(net));
    }
    energy+=wallEnergy;
    forces.forEach(force=>totalForce+=force.length());
    torques.forEach(torque=>totalTorque+=torque.length());
    return {forces,torques,energy,neighbors,totalForce,totalTorque,minDistance,pairAgreement,wallEnergy,wallForce,wallContacts,compatibleEdges,nearEdges,angularRms:nearEdges?Math.sqrt(angularResidual/nearEdges):null};
  }
  function centerParticles(){
    if(!particles.length)return;
    const center=particles.reduce((v,p)=>v.add(p.pos),new THREE.Vector3()).divideScalar(particles.length);
    const velocity=particles.reduce((v,p)=>v.add(p.vel),new THREE.Vector3()).divideScalar(particles.length);
    particles.forEach(p=>{p.pos.sub(center);p.vel.sub(velocity)});
  }
  function closestPaDistance(){
    let minimum=Infinity;
    for(let i=0;i<particles.length;i++)for(let j=i+1;j<particles.length;j++)minimum=Math.min(minimum,particles[i].pos.distanceTo(particles[j].pos));
    return minimum;
  }
  function enforceMinimumSpacing(){
    if(particles.length<2)return;
    // Symmetric hard distance projection. Iterate since a correction of one
    // pair can interfere with another. This is independent of force strength.
    for(let sweep=0;sweep<40;sweep++){
      let corrected=false;
      for(let i=0;i<particles.length;i++)for(let j=i+1;j<particles.length;j++){
        const a=particles[i],b=particles[j],delta=b.pos.clone().sub(a.pos),r=delta.length();
        if(r>=contactDistance)continue;
        corrected=true;
        const direction=r>1e-12?delta.multiplyScalar(1/r):randomAxis();
        const penetration=(contactDistance-r)*.5;
        a.pos.addScaledVector(direction,-penetration);b.pos.addScaledVector(direction,penetration);
      }
      if(!corrected)break;
    }
    // Guarantee the lower bound even for a tightly packed multi-contact
    // cluster where the iterative solver has a small residual.
    let minimum=closestPaDistance();
    if(minimum<contactDistance&&minimum>1e-12){
      const center=particles.reduce((v,p)=>v.add(p.pos),new THREE.Vector3()).divideScalar(particles.length);
      const scale=contactDistance/minimum*(1+1e-10);
      particles.forEach(p=>p.pos.sub(center).multiplyScalar(scale).add(center));
    }
    // Remove inward normal velocity at contacts instead of letting Ca
    // repeatedly penetrate and rebound. Tangential velocity is preserved.
    for(let sweep=0;sweep<3;sweep++)for(let i=0;i<particles.length;i++)for(let j=i+1;j<particles.length;j++){
      const a=particles[i],b=particles[j],delta=b.pos.clone().sub(a.pos),r=delta.length();
      if(r>contactDistance+1e-5||r<1e-12)continue;
      const n=delta.multiplyScalar(1/r),normalVelocity=b.vel.clone().sub(a.vel).dot(n);
      if(normalVelocity<0){
        a.vel.addScaledVector(n,normalVelocity*.5);
        b.vel.addScaledVector(n,-normalVelocity*.5);
      }
    }
  }
  function particle(){
    let position;
    if(freeModel==='geometric'){
      // The local potential has finite support. Scatter close enough to permit
      // interactions without giving any Cα a destination or preset orientation.
      if(particles.length===1)position=particles[0].pos.clone().addScaledVector(randomAxis(),(1.08+.17*Math.random())*interactionDistance);
      else for(let attempt=0;attempt<150;attempt++){
        position=randomAxis().multiplyScalar(1.35*Math.cbrt(Math.random())*interactionDistance);
        if(particles.every(p=>p.pos.distanceTo(position)>minPaDistance*1.05))break;
      }
      return newFreeParticle(position,randomAxis());
    }
    // The two-Ca experiment starts within visible interaction range, with
    // independent random polarities; their final positions are never set.
    if(particles.length===1){
      position=particles[0].pos.clone().addScaledVector(randomAxis(),(1.25+.40*Math.random())*interactionDistance);
    }else{
      for(let attempt=0;attempt<100;attempt++){
        position=new THREE.Vector3((Math.random()-.5)*3.2,(Math.random()-.5)*3.2,(Math.random()-.5)*3.2).multiplyScalar(interactionDistance);
        if(particles.every(p=>p.pos.distanceTo(position)>minPaDistance*1.25))break;
      }
    }
    return newFreeParticle(position,randomAxis());
  }
  function newFreeParticle(pos,axis){return {pos,vel:new THREE.Vector3(),acc:new THREE.Vector3(),axis,omega:new THREE.Vector3(),torque:new THREE.Vector3()};}
  function drawFree(){
    for(let i=0;i<count;i++){
      items[i].position.copy(particles[i].pos).multiplyScalar(unit);
      items[i].quaternion.setFromUnitVectors(zAxis,particles[i].axis);
    }
    updatePressureBoundary();
  }
  function refreshForces(){
    freeStats=solve(particles);
    particles.forEach((p,i)=>{p.acc.copy(freeStats.forces[i]);p.torque.copy(freeStats.torques[i]);});
  }
  function prepareFree(n,scatter=false){
    build();
    transition=null;count=n;clearPerturbation();
    if(scatter||particles.length!==n){fixedPa=false; if(scatter){particles=[];freeTime=0;paused=false;}}
    particles=particles.slice(0,n);
    while(particles.length<n)particles.push(particle());
    centerParticles();enforceMinimumSpacing();centerParticles();
    if(scatter)openPressureBoundary();
    refreshForces();
    lastNow=0;accumulator=0;drawFree();syncVisible();syncUi();updateLinks();fit(true);readout(true);
  }
  // The reference orientation is used ONLY to report the angular response.
  // It is never consulted by solve() or by the integration of any Ca.
  function clearPerturbation(){
    perturbation=null;
    $('maPerturbStats').textContent='Select an axis to test its collective response.';
    $('maAxisResponses').textContent='';$('maAxisResponseDetails').hidden=true;
  }
  function measurePerturbation(){
    if(!perturbation||perturbation.reference.length!==particles.length)return;
    perturbation.current=particles.map((p,i)=>THREE.MathUtils.radToDeg(p.axis.angleTo(perturbation.reference[i])));
    perturbation.current.forEach((angle,i)=>{perturbation.peaks[i]=Math.max(perturbation.peaks[i],angle);});
  }
  function perturbAxis(kind='pulse'){
    if(mode!=='free'||!particles.length)return;
    const i=Math.min(particles.length-1,Math.max(0,perturbIndex-1)),p=particles[i];
    // Tilt toward the local radial direction (relative to the centroid), or
    // in the orthogonal tangent direction. At the centroid choose a basis.
    const tangent=p.pos.clone().addScaledVector(p.axis,-p.pos.dot(p.axis));
    if(tangent.lengthSq()<1e-12){
      tangent.copy(Math.abs(p.axis.z)<.9?zAxis:new THREE.Vector3(1,0,0));
      tangent.addScaledVector(p.axis,-tangent.dot(p.axis));
    }
    tangent.normalize();
    if(tiltDirection==='transverse')tangent.crossVectors(p.axis,tangent.clone()).normalize();
    const rotationAxis=p.axis.clone().cross(tangent).normalize();
    perturbation={index:i,kind,angle:perturbAngle,hz:driveHz,direction:tiltDirection,start:freeTime,phaseStart:freeTime,phaseOffset:0,rotationAxis,reference:particles.map(p=>p.axis.clone()),current:particles.map(()=>0),peaks:particles.map(()=>0)};
    p.omega.set(0,0,0);
    if(kind!=='drive')p.axis.applyAxisAngle(rotationAxis,THREE.MathUtils.degToRad(perturbAngle)).normalize();
    paused=false;lastNow=0;accumulator=0;
    measurePerturbation();refreshForces();drawFree();syncUi();updateLinks();readout(true);
  }
  function controlledAxis(i){
    return perturbation&&i===perturbation.index&&['hold','drive'].includes(perturbation.kind);
  }
  function updateDrivenAxis(time){
    if(perturbation?.kind!=='drive')return;
    const p=particles[perturbation.index];
    const phase=perturbation.phaseOffset+2*Math.PI*perturbation.hz*(time-perturbation.phaseStart);
    const angle=THREE.MathUtils.degToRad(perturbation.angle)*Math.sin(phase);
    p.axis.copy(perturbation.reference[perturbation.index]).applyAxisAngle(perturbation.rotationAxis,angle).normalize();
    p.omega.set(0,0,0);
  }
  function releaseAxis(){
    if(!perturbation||!controlledAxis(perturbation.index))return;
    perturbation.kind='released';particles[perturbation.index].omega.set(0,0,0);
    paused=false;lastNow=0;accumulator=0;
    refreshForces();syncUi();readout(true);
  }
  function initializeMetalpha(lock){
    stopPlay();build();mode='free';transition=null;count=12;paused=false;fixedPa=lock;
    pressureLevel=0;pressureRadius=pressureTarget;freeTime=0;clearPerturbation();
    // Guided coordinates and axes are INITIAL CONDITIONS only. Locking
    // positions suppresses translation, never prescribes any free axis.
    const positions=activePositions(12),axes=stageAxes(12);
    particles=positions.map((p,i)=>newFreeParticle(p.divideScalar(unit),axes[i]));
    centerParticles();enforceMinimumSpacing();refreshForces();
    lastNow=0;accumulator=0;drawFree();syncVisible();syncUi();updateLinks();fit(true);readout(true);
  }
  function togglePaLock(){
    if(mode!=='free'||!particles.length)return;
    fixedPa=!fixedPa;
    particles.forEach(p=>p.vel.set(0,0,0));
    if(fixedPa){pressureLevel=0;pressureRadius=pressureTarget;}
    lastNow=0;accumulator=0;refreshForces();drawFree();syncUi();readout(true);
  }
  function randomizeAxes(){
    if(mode!=='free'||!particles.length)return;
    clearPerturbation();particles.forEach(p=>{p.axis.copy(randomAxis());p.omega.set(0,0,0)});
    paused=false;lastNow=0;accumulator=0;refreshForces();drawFree();syncUi();updateLinks();readout(true);
  }
  function minimizeAxes(){
    if(mode!=='free'||!fixedPa||freeModel!=='collective'||perturbation?.kind==='drive')return;
    // Static coordinate descent: align each free dipole with the total
    // field of the other 11 (or fewer), updating sequentially. This is
    // distinct from time integration and does not advance the clock.
    for(let sweep=0;sweep<1000;sweep++){
      let maxChange=0;
      for(let i=0;i<particles.length;i++){
        if(controlledAxis(i))continue;
        const p=particles[i],field=new THREE.Vector3();
        for(let j=0;j<particles.length;j++){
          if(j===i)continue;
          const q=particles[j],n=q.pos.clone().sub(p.pos),r=n.length();
          if(r<1e-12)continue;
          n.divideScalar(r);
          field.addScaledVector(n.clone().multiplyScalar(3*q.axis.dot(n)).sub(q.axis),1/Math.pow(Math.max(r,minPaDistance),3));
        }
        if(field.lengthSq()<1e-20)continue;
        field.normalize();maxChange=Math.max(maxChange,p.axis.distanceTo(field));p.axis.copy(field);
      }
      if(maxChange<1e-10)break;
    }
    particles.forEach(p=>p.omega.set(0,0,0));paused=true;lastNow=0;accumulator=0;
    measurePerturbation();refreshForces();drawFree();syncUi();updateLinks();readout(true);
  }
  function restoreFree(){
    build();transition=null;
    if(particles.length!==count){prepareFree(count,true);return;}
    refreshForces();lastNow=0;accumulator=0;drawFree();syncVisible();syncUi();updateLinks();readout(true);
  }
  function changeFreeModel(model){
    if(freeModel===model)return;
    freeModel=model;clearPerturbation();
    // Switch equations on the current configuration, preserving positions
    // and momenta, so the two models can be compared without a new scatter.
    refreshForces();syncUi();updateLinks();readout(true);
  }
  function integrate(){
    const rotation=new THREE.Quaternion();
    // Evaluate the driven orientation at the beginning of this step.
    updateDrivenAxis(freeTime);
    if(perturbation?.kind==='drive')refreshForces();
    const angularDamping=Math.exp(-dampingRate*dt);
    for(let i=0;i<particles.length;i++){
      const p=particles[i];
      if(!fixedPa){
        p.vel.addScaledVector(p.acc,dt).multiplyScalar(linearDamping);
        p.pos.addScaledVector(p.vel,dt);
      }
      if(controlledAxis(i)){p.omega.set(0,0,0);continue;}
      // Angular acceleration from the interaction torque, with finite
      // rotational inertia and damping. No artificial axis targeting.
      p.omega.addScaledVector(p.torque,dt/rotationalInertia).multiplyScalar(angularDamping);
      p.omega.addScaledVector(p.axis,-p.omega.dot(p.axis));
      const speed=p.omega.length();if(speed>10)p.omega.multiplyScalar(10/speed);
      const w=p.omega.length();
      if(w>1e-10)p.axis.applyQuaternion(rotation.setFromAxisAngle(p.omega.clone().multiplyScalar(1/w),w*dt)).normalize();
    }
    if(!fixedPa){enforceMinimumSpacing();centerParticles();advancePressureBoundary();}
    freeTime+=dt;updateDrivenAxis(freeTime);refreshForces();measurePerturbation();
  }
  function setCount(n,animate=true){
    n=Math.max(1,Math.min(12,Math.round(n)));
    if(triadMode)n=Math.max(3,Math.min(12,Math.ceil(n/3)*3));
    if(mode==='free'){if(n!==count)prepareFree(n,false);}
    else guidedTo(n,animate);
  }
  function writePoint(attribute,index,position){attribute.setXYZ(index,position.x,position.y,position.z);}
  function updateLinks(){
    if(!items.length||!links)return;
    const mc=links.geometry.getAttribute('position'),imc=repulsion.geometry.getAttribute('position'),face=triangles.geometry.getAttribute('position');
    let m=0,w=0,f=0,complete=0;
    const adjacency=Array.from({length:count},()=>Array(count).fill(false));
    for(let i=0;i<count;i++)for(let j=i+1;j<count;j++){
      const a=items[i].position,b=items[j].position,d=a.distanceTo(b)/unit;
      if(mode==='free'){
        if(d>=.8*interactionDistance&&d<=1.2*interactionDistance)adjacency[i][j]=adjacency[j][i]=true;
        if(d<=(freeModel==='geometric'?1.33:1.2)*interactionDistance&&particles[i]&&particles[j]){
          const direction=b.clone().sub(a).normalize();
          const agreement=freeModel==='geometric'
            ?1-geometricResidual(particles[i].axis,particles[j].axis,direction).penalty
            :angularAgreement(particles[i].axis,particles[j].axis,direction);
          const inRange=freeModel!=='geometric'||Math.abs(d-interactionDistance)<geometricRange;
          if(d<=minPaDistance+.05*interactionDistance||(inRange&&agreement<-.05)){writePoint(imc,w++,a);writePoint(imc,w++,b);}
          else if(inRange&&agreement>.05){writePoint(mc,m++,a);writePoint(mc,m++,b);}
        }
      }else if(d>=.8&&d<=1.2){adjacency[i][j]=adjacency[j][i]=true;writePoint(mc,m++,a);writePoint(mc,m++,b);}
    }
    const isTriangle=(i,j,k)=>k<count&&adjacency[i][j]&&adjacency[i][k]&&adjacency[j][k];
    function addTriangle(i,j,k){writePoint(face,f++,items[i].position);writePoint(face,f++,items[j].position);writePoint(face,f++,items[k].position);}
    if(mode==='guided'){
      for(const [i,j,k] of triadIndices)if(isTriangle(i,j,k)){complete++;addTriangle(i,j,k);}
      // At twelve Ca include the four remaining triangular faces of the
      // cuboctahedron, but do not count them as Alpha Triads.
      if(count===12&&!transition){
        for(let i=0;i<count;i++)for(let j=i+1;j<count;j++)for(let k=j+1;k<count;k++){
          if(isTriangle(i,j,k)&&!triadIndices.some(t=>t[0]===i&&t[1]===j&&t[2]===k))addTriangle(i,j,k);
        }
      }
    }else{
      for(let i=0;i<count;i++)for(let j=i+1;j<count;j++)for(let k=j+1;k<count;k++)if(isTriangle(i,j,k))addTriangle(i,j,k);
    }
    for(const [object,attr,n] of [[links,mc,m],[repulsion,imc,w],[triangles,face,f]]){
      attr.needsUpdate=true;object.geometry.setDrawRange(0,n);
    }
    let label=mode==='guided'?complete+' complete Alpha Triad'+(complete===1?'':'s')+' · '+m/2+' MC links':m/2+(freeModel==='geometric'?' favorable local links':freeModel==='collective'?' favorable dipole links':' favorable IG links')+' · '+w/2+' repulsive/near-IMC links · '+f/3+' geometric triangles';
    if (mode==='guided' && count===12 && !transition && f/3===8 && $('maFaceAligned').checked) {
      label += ' · 24 face-aligned IMC';
    }
    const status=$('maGeometryStatus');if(status.textContent!==label)status.textContent=label;
  }
  function readout(force=false){
    if(mode!=='free'||!freeStats)return;
    const now=performance.now();if(!force&&now-lastReadout<120)return;lastReadout=now;
    const minimum=Number.isFinite(freeStats.minDistance)?freeStats.minDistance.toFixed(4)+' DM':'—';
    const pair=freeStats.pairAgreement===null?'':'\nN–S angular agreement: '+freeStats.pairAgreement.toFixed(3)+' / +1';
    const confinement=fixedPa?'\nPa: Locked · positional forces not applied':pressureLevel>0?'\nBoundary radius: '+pressureRadius.toFixed(3)+' DM\nPa outside boundary: '+freeStats.wallContacts+' / '+count+' · Wall |F|: '+freeStats.wallForce.toFixed(3):'\nExternal pressure: Off';
    // Relative nearest-neighbor diagnostic only; it does not influence motion.
    let proximity='';
    if(particles.length>1&&Number.isFinite(freeStats.minDistance)){
      const degree=particles.map(()=>0);let pairs=0;
      const cutoff=1.14*freeStats.minDistance;
      for(let i=0;i<particles.length;i++)for(let j=i+1;j<particles.length;j++){
        if(particles[i].pos.distanceTo(particles[j].pos)<=cutoff){degree[i]++;degree[j]++;pairs++;}
      }
      const low=Math.min(...degree),high=Math.max(...degree);
      proximity='\nNear pairs (≤1.14 × min.): '+pairs+'\nNear neighbors per Cα: '+low+(high===low?'':'–'+high);
    }
    let structural='';
    if(freeModel==='geometric'){
      structural='\nCompatible MC links (±0.10 DM; angular residual ≤0.10): '+freeStats.compatibleEdges+'/'+freeStats.nearEdges;
      structural+='\nAngular residual RMS: '+(freeStats.angularRms===null?'—':freeStats.angularRms.toFixed(4));
    }
    if(count===12){
      const check=assessMetalphaSearch(particles.flatMap(p=>p.pos.toArray()),particles.flatMap(p=>p.axis.toArray()));
      structural+='\nCuboctahedral error: '+(100*check.error).toFixed(2)+'% · edges '+check.edges+'/24';
      structural+='\nCoherent Alpha Triads: '+check.coherentTriads+'/4 · '+(check.match?'Cuboctahedral geometry':'Different geometry');
    }
    const angularSpeed=Math.sqrt(particles.reduce((sum,p)=>sum+p.omega.lengthSq(),0)/Math.max(1,particles.length));
    if(perturbation){
      const i=perturbation.index,others=perturbation.current.filter((_,j)=>i!==j),peaks=perturbation.peaks.filter((_,j)=>i!==j);
      const kind=perturbation.kind;
      const action=kind==='drive'?'oscillating ±'+perturbation.angle+'° at '+perturbation.hz.toFixed(1)+' Hz':kind==='hold'?'held at '+perturbation.angle+'°':'released after '+perturbation.angle+'° test';
      $('maPerturbStats').textContent='Cα '+(i+1)+' · '+action+' ('+perturbation.direction+')\nCurrent deviation: '+perturbation.current[i].toFixed(2)+'°\nOther Eα changed ≥0.5°: '+peaks.filter(x=>x>=.5).length+'/'+others.length+'\nOther Eα max now / peak: '+Math.max(0,...others).toFixed(2)+'° / '+Math.max(0,...peaks).toFixed(2)+'°\nElapsed: '+(freeTime-perturbation.start).toFixed(2)+' s';
      const cells=perturbation.current.map((a,j)=>(j+1)+': '+a.toFixed(2)+'° / '+perturbation.peaks[j].toFixed(2)+'°');
      $('maAxisResponseDetails').hidden=false;
      $('maAxisResponses').textContent='Cα · current / peak deviation\n'+cells.join('\n');
    }
    const freeTorque=freeStats.torques.reduce((sum,t,i)=>sum+(controlledAxis(i)?0:t.length()),0);
    $('maFreeStats').textContent='Min. Pa–Pa: '+minimum+'\nIMC limit: '+minPaDistance.toFixed(3)+' DM'+pair+structural+'\nAngular speed RMS: '+THREE.MathUtils.radToDeg(angularSpeed).toFixed(2)+'°/s'+
      '\nCluster radius: '+clusterRadius().toFixed(3)+' DM'+confinement+proximity+
      '\nPotential U: '+freeStats.energy.toFixed(3)+'\nSum |F|: '+freeStats.totalForce.toFixed(3)+' · Free Σ|τ|: '+freeTorque.toFixed(3)+'\nTime: '+freeTime.toFixed(2)+' s';
  }
  function switchUnit(useTriads){
    if(triadMode===useTriads)return;
    stopPlay();triadMode=useTriads;
    setCount(useTriads?Math.ceil(count/3)*3:count,true);
  }
  function switchMode(next){
    if(mode===next)return;
    stopPlay();mode=next;transition=null;
    if(next==='free'){prepareFree(count,true);fit();}
    else{paused=false;clearPerturbation();guidedTo(count,true);fit();}
  }
  function enter(){
    if(active)return;
    cancelScriptPlayback();
    if(comparisonMode)exitComparisonMode();
    stopOpeningCameraSequence();
    if(magnetGravity.active)setMagnetGravityMode(false);
    saved={position:camera.position.clone(),target:controls.target.clone(),zoom:camera.zoom,view:camera.view?.enabled?{...camera.view}:null,min:controls.minDistance,max:controls.maxDistance,autoRotate:controls.autoRotate,controlsEnabled:controls.enabled,universeVisible:universeGroup.visible};
    unit=Math.max(.01,currentDistance);
    active=true;root.visible=true;universeGroup.visible=false;
    document.body.classList.add('metalpha-assembly-active');
    controls.autoRotate=false;controls.enabled=true;controls.minDistance=.3;controls.maxDistance=8000;
    camera.zoom=1;camera.clearViewOffset();camera.position.set(1,-1,.75);controls.target.set(0,0,0);
    camera.updateProjectionMatrix();
    if(mode==='free')restoreFree();else guidedTo(count,false);
    fit();lastNow=0;
  }
  function leave(){
    if(!active)return;
    stopPlay();active=false;root.visible=false;transition=null;lastNow=0;
    document.body.classList.remove('metalpha-assembly-active');
    if(!saved)return;
    universeGroup.visible=saved.universeVisible;
    controls.minDistance=saved.min;controls.maxDistance=saved.max;controls.autoRotate=saved.autoRotate;controls.enabled=saved.controlsEnabled;
    camera.position.copy(saved.position);controls.target.copy(saved.target);camera.zoom=saved.zoom;
    if(saved.view)camera.setViewOffset(saved.view.fullWidth,saved.view.fullHeight,saved.view.offsetX,saved.view.offsetY,saved.view.width,saved.view.height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();camera.lookAt(controls.target);controls.update();saved=null;
  }
  function frame(now){
    if(!active)return;
    if(!items.length){if(mode==='free')restoreFree();else guidedTo(count,false);}
    if(mode==='guided'){
      if(transition){
        const t=Math.max(0,Math.min(1,(now-transition.start)/motionMs)),eased=t*t*(3-2*t);
        for(let i=0;i<count;i++){
          const item=items[i],from=transition.starts[i],to=transition.targets[i];
          item.position.copy(from.position).lerp(to.position,eased);
          item.quaternion.copy(from.quaternion).slerp(to.quaternion,eased);
        }
        if(t===1)transition=null;
        updateLinks();
      }
      if(playing&&now>=nextAt){
        if(count===12){if(!transition)stopPlay();}
        else{setCount(count+(triadMode?3:1),true);nextAt=now+intervalMs;}
      }
    }else{
      if(!paused){
        if(lastNow)accumulator+=Math.min(.12,Math.max(0,(now-lastNow)/1000));
        let steps=0;while(accumulator>=dt&&steps<12){integrate();accumulator-=dt;steps++;}
        if(steps){drawFree();updateLinks();}
      }
      readout();lastNow=now;
    }
  }

  $('maByCompalpha').onclick=()=>switchUnit(false);
  $('maByTriad').onclick=()=>switchUnit(true);
  $('maCount').oninput=e=>{stopPlay();setCount(Number(e.target.value)*(triadMode?3:1),true);};
  $('maPrev').onclick=()=>{stopPlay();setCount(count-(triadMode?3:1),true);};
  $('maNext').onclick=()=>{stopPlay();setCount(count+(triadMode?3:1),true);};
  $('maReset').onclick=()=>{stopPlay();if(mode==='free'){prepareFree(triadMode?3:1,true);fit();}else{guidedTo(triadMode?3:1,false);fit();}};
  $('maPlay').onclick=()=>{
    if(playing){stopPlay();return;}
    if(mode!=='guided')return;
    if(count===12)guidedTo(triadMode?3:1,false);
    playing=true;nextAt=performance.now()+300;$('maPlay').textContent='Pause assembly';$('maPlay').classList.add('active');$('maPlay').setAttribute('aria-pressed','true');
  };
  $('maGuided').onclick=()=>switchMode('guided');
  $('maFree').onclick=()=>switchMode('free');
  $('maFixedMetalpha').onclick=()=>initializeMetalpha(true);
  $('maRelease').onclick=()=>initializeMetalpha(false);
  $('maCollectiveModel').onclick=()=>changeFreeModel('collective');
  $('maLockPa').onclick=togglePaLock;
  $('maRandomAxes').onclick=randomizeAxes;
  $('maMinimizeAxes').onclick=minimizeAxes;
  $('maGeometricModel').onclick=()=>changeFreeModel('geometric');
  $('maPreviousModel').onclick=()=>changeFreeModel('dipolar');
  $('maPerturbIndex').oninput=e=>{perturbIndex=Number(e.target.value);$('maPerturbIndexValue').textContent='Cα '+perturbIndex;};
  $('maPerturbAngle').oninput=e=>{
    perturbAngle=Number(e.target.value);$('maPerturbAngleValue').textContent=perturbAngle+'°';
    if(perturbation?.kind==='drive'){
      perturbation.angle=perturbAngle;updateDrivenAxis(freeTime);measurePerturbation();refreshForces();drawFree();updateLinks();readout(true);
    }
  };
  $('maPerturb').onclick=()=>perturbAxis('pulse');
  $('maHoldAxis').onclick=()=>perturbAxis('hold');
  $('maOscillateAxis').onclick=()=>perturbAxis('drive');
  $('maReleaseAxis').onclick=releaseAxis;
  $('maRadialTilt').onclick=()=>{tiltDirection='radial';syncUi();};
  $('maTransverseTilt').onclick=()=>{tiltDirection='transverse';syncUi();};
  $('maDriveHz').oninput=e=>{
    driveHz=Number(e.target.value);
    if(perturbation?.kind==='drive'){
      perturbation.phaseOffset+=2*Math.PI*perturbation.hz*(freeTime-perturbation.phaseStart);
      perturbation.phaseStart=freeTime;perturbation.hz=driveHz;
      readout(true);
    }
    syncUi();
  };
  $('maAngularInertia').oninput=e=>{rotationalInertia=Number(e.target.value);syncUi();};
  $('maAngularDamping').oninput=e=>{dampingRate=Number(e.target.value);syncUi();};
  $('maPause').onclick=()=>{paused=!paused;lastNow=0;accumulator=0;syncUi();};
  $('maScatter').onclick=()=>{prepareFree(count,true);fit();};
  $('maPressure').oninput=e=>{
    if(fixedPa)return;
    const previous=pressureLevel;
    pressureLevel=THREE.MathUtils.clamp(Number(e.target.value)||0,0,100);
    if(previous===0&&pressureLevel>0)openPressureBoundary();
    updatePressureBoundary();refreshForces();syncUi();readout(true);
    if(previous===0&&pressureLevel>0)fit(true);
  };
  $('maPressureRadius').oninput=e=>{
    pressureTarget=THREE.MathUtils.clamp(Number(e.target.value)||.85,.30,3.50);
    if(pressureLevel===0)pressureRadius=pressureTarget;
    updatePressureBoundary();syncUi();readout(true);
  };
  $('maPressureBoundary').onchange=()=>{updatePressureBoundary();if(pressureBoundary?.visible)fit(true);};
  ['maAxes','maBonds','maFaces','maLabels'].forEach(id=>$(id).onchange=()=>syncVisible());
  $('maFaceAligned').onchange=()=>{syncMeridianAlignment();updateLinks();};
  document.querySelectorAll('.ma-ci-toggle').forEach(cb=>cb.onchange=()=>{syncVisible();fit();});
  $('maFit').onclick=()=>fit();
  syncUi();
  // Only the film adapter uses this deterministic sampler. The same 12 native
  // Compalpha objects remain in the scene for formation and CI revelation.
  let cinemaKey = '', cinemaProgress = 0, cinemaRadius = 1, cinemaStartRadius = 1;
  function cinemaFitLayer(layer){
    const vHalf=THREE.MathUtils.degToRad(camera.fov)*.5;
    const hHalf=Math.atan(Math.tan(vHalf)*Math.max(.2,camera.aspect));
    return Math.max(1.5,(unit+Math.max(.55,2*LAYER_DEFS[layer].r))/Math.sin(Math.min(vHalf,hHalf))*1.14);
  }
  function cinemaSurface(opacity){
    // Exact faces from the native Builder at the final Alpha Point positions.
    // No new simulated matter; this is the translucent structural outline.
    if(opacity>0&&!cinemaShell){
      cinemaShell=new THREE.Group();cinemaShell.name='Cinematic native Metalpha faces';
      cuboFaces.forEach(face=>{
        const mesh=createFaceMesh({...face,color:0xffffff,opacity:.5},unit/110);
        cinemaShell.add(mesh);
      });
      root.add(cinemaShell);
    }
    if(cinemaShell){
      cinemaShell.visible=opacity>0;
      cinemaShell.children.forEach(mesh=>mesh.material.opacity=.5*opacity);
    }
    if(triangles)triangles.material.opacity=.15*(1-opacity);
  }
  function cinemaOuterMeridians(enabled){
    // The reference recording uses the Builder's 36-meridian detail. Keep
    // the two face-aligned inner layers intact, and reveal native 36-meridian
    // outer layers only in the cinematic shot.
    if(cinemaOuterGeometry===enabled)return;
    items.forEach(comp=>comp.userData.layerGroups.forEach((group,i)=>{
      if(i<2)return;
      const line=group.getObjectByName('ciMeridians');
      const geometry=getMeridianGeometry(enabled?36:12,i,LAYER_DEFS[i],!enabled&&comp.userData.faceAligned);
      line.geometry=geometry;
      line.userData.energyLine.geometry=getEnergyCIGeometry(geometry);
      if(line.userData.recordingWideLine)line.userData.recordingWideLine.geometry=getRecordingWideGeometry(geometry);
    }));
    cinemaOuterGeometry=enabled;
  }
  function cinemaSample(shot){
    if(!active){cinemaKey='';enter();}
    if(mode!=='guided')switchMode('guided');
    stopPlay();
    triadMode=shot.count-shot.from===3;
    const layers=Array.isArray(shot.layers)?shot.layers:[0,1];
    const key=shot.from+':'+shot.count+':'+layers.join(',')+':'+(shot.axes!==false)+':'+Boolean(shot.ciExpansion)+':'+Boolean(shot.completeSurface);
    document.querySelectorAll('.ma-ci-toggle').forEach(cb=>cb.checked=layers.includes(+cb.dataset.layer));
    $('maAxes').checked=shot.axes!==false;
    if(shot.editMode==='assembly'){$('maBonds').checked=shot.edges;$('maFaces').checked=shot.faces;}else{$('maBonds').checked=true;$('maFaces').checked=true;}
    if(key!==cinemaKey||shot.phase<cinemaProgress){
      cinemaOuterMeridians(false);
      guidedTo(shot.from,false);
      if(shot.from!==shot.count)guidedTo(shot.count,true);
      if(shot.completeSurface){
        cinemaRadius=cinemaFitLayer(1);
        if(!shot.ciExpansion){fit();cinemaStartRadius=Math.max(cinemaRadius,camera.position.distanceTo(controls.target));}
        else cinemaStartRadius=cinemaRadius;
      }else{fit();cinemaRadius=camera.position.distanceTo(controls.target);cinemaStartRadius=cinemaRadius;}
      cinemaKey=key;
    }
    if(shot.editMode==='assembly')syncVisible();
    cinemaProgress=shot.phase;
    if(transition)frame(transition.start+motionMs*Math.min(1,Math.max(0,shot.phase)));
    cinemaSurface(shot.surfaceOpacity||0);
    if(shot.ciExpansion&&shot.reveal){
      cinemaOuterMeridians(true);
      const {fromLayer,toLayer,cameraT,opacity}=shot.reveal;
      items.forEach(comp=>comp.userData.layerGroups.forEach((g,i)=>g.visible=opacity[i]>0));
      const a=cinemaFitLayer(fromLayer),b=cinemaFitLayer(toLayer);
      return a*Math.pow(b/a,cameraT);
    }
    if(shot.editMode==='assembly'&&layers.length)return cinemaFitLayer(Math.max(...layers));
    const t=shot.phase*shot.phase*(3-2*shot.phase);
    return cinemaStartRadius*Math.pow(cinemaRadius/cinemaStartRadius,t);
  }
  return {root,enter,leave,frame,invalidate,fit,cinemaSample,get active(){return active;},
    get diagnostics(){return {mode,model:freeModel,fixedPa,paused,time:freeTime,
      energy:freeStats?.energy,torque:freeStats?.totalTorque,minDistance:freeStats?.minDistance,
      positions:particles.map(p=>p.pos.toArray()),axes:particles.map(p=>p.axis.toArray()),
      perturbation:perturbation?{kind:perturbation.kind,index:perturbation.index,current:perturbation.current.slice(),peaks:perturbation.peaks.slice()}:null};}};

})();
window.metalphaAssembly=metalphaAssembly;

/* Assembly Lab: variable experimental IG attraction and repulsion.
   Previous IG = attraction 100%, repulsion 100%, extra range 0.
   Geometry classification is a diagnostic only; never used by the solver. */
function createCompalphaLabEngine(n,target,rng=Math.random){
  const dmin=IC_DIAMETERS[0],contact=dmin+1e-7,dt=.01,sz=n*3;
  const p=new Float64Array(sz),a=new Float64Array(sz),v=new Float64Array(sz),w=new Float64Array(sz),f=new Float64Array(sz),tau=new Float64Array(sz);
  const ix=new Int32Array(n),iy=new Int32Array(n),iz=new Int32Array(n),next=new Int32Array(n),keys=new Float64Array(n);
  let heads=new Int32Array(0),pressure=0,radius=Math.max(target+.1,.56*Math.cbrt(n)),time=0,minimum=Infinity,wallContacts=0,wallForce=0,clusterRadius=0,energy=0;
  let attraction=0,repulsion=100,repulsionRange=2,nearIMCPairs=0,meanNearest=0;
  const nearest=new Float64Array(n);
  const dampV=Math.exp(-2.8*dt),dampW=Math.exp(-4.5*dt);
  let spread=radius;
  for(let i=0;i<sz;i+=3){
    for(let tries=0;;tries++){
      if(tries&&tries%400===0)spread*=1.08;
      const z=2*rng()-1,phi=2*Math.PI*rng(),t=Math.sqrt(1-z*z),r=spread*Math.cbrt(rng());
      const x=r*t*Math.cos(phi),y=r*t*Math.sin(phi),zz=r*z;let ok=true;
      for(let j=0;j<i;j+=3)if((x-p[j])**2+(y-p[j+1])**2+(zz-p[j+2])**2<.25){ok=false;break;}
      if(ok){p[i]=x;p[i+1]=y;p[i+2]=zz;break;}
    }
    const z=2*rng()-1,phi=2*Math.PI*rng(),r=Math.sqrt(1-z*z);a[i]=r*Math.cos(phi);a[i+1]=r*Math.sin(phi);a[i+2]=z;
  }
  function center(){
    let x=0,y=0,z=0,vx=0,vy=0,vz=0;
    for(let i=0;i<sz;i+=3){x+=p[i];y+=p[i+1];z+=p[i+2];vx+=v[i];vy+=v[i+1];vz+=v[i+2];}
    x/=n;y/=n;z/=n;vx/=n;vy/=n;vz/=n;
    for(let i=0;i<sz;i+=3){p[i]-=x;p[i+1]-=y;p[i+2]-=z;v[i]-=vx;v[i+1]-=vy;v[i+2]-=vz;}
  }
  function extent(){let m=0;for(let i=0;i<sz;i+=3)m=Math.max(m,p[i]**2+p[i+1]**2+p[i+2]**2);return Math.sqrt(m);}
  function contacts(){
    let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
    for(let i=0;i<n;i++){
      const o=3*i,x=Math.floor(p[o]/contact),y=Math.floor(p[o+1]/contact),z=Math.floor(p[o+2]/contact);
      ix[i]=x;iy[i]=y;iz[i]=z;minX=Math.min(minX,x);minY=Math.min(minY,y);minZ=Math.min(minZ,z);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);maxZ=Math.max(maxZ,z);
    }
    const sy=maxY-minY+3,nsz=maxZ-minZ+3,stride=sy*nsz,cells=(maxX-minX+3)*stride,dense=cells<=1000000,map=dense?null:new Map();
    if(dense){if(heads.length<cells)heads=new Int32Array(cells);heads.fill(-1,0,cells);}
    for(let i=0;i<n;i++){
      const k=(ix[i]-minX+1)*stride+(iy[i]-minY+1)*nsz+iz[i]-minZ+1;keys[i]=k;
      if(dense){next[i]=heads[k];heads[k]=i;}else{next[i]=map.get(k)??-1;map.set(k,i);}
    }
    let changes=0;const c2=contact*contact*(1-1e-10);
    for(let i=0;i<n;i++){
      const o=3*i,base=keys[i];
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
        const cell=base+dx*stride+dy*nsz+dz;
        for(let j=dense?heads[cell]:(map.get(cell)??-1);j>=0;j=next[j]){
          if(j<=i)continue;const q=j*3;
          let x=p[q]-p[o],y=p[q+1]-p[o+1],z=p[q+2]-p[o+2],r2=x*x+y*y+z*z;
          if(r2>=c2)continue;const r=Math.sqrt(r2);
          if(r>1e-12){x/=r;y/=r;z/=r;}else{x=1;y=0;z=0;}
          const s=(contact-r)*.5;p[o]-=s*x;p[o+1]-=s*y;p[o+2]-=s*z;p[q]+=s*x;p[q+1]+=s*y;p[q+2]+=s*z;
          const rel=(v[q]-v[o])*x+(v[q+1]-v[o+1])*y+(v[q+2]-v[o+2])*z;
          if(rel<0){const k=rel*.5;v[o]+=k*x;v[o+1]+=k*y;v[o+2]+=k*z;v[q]-=k*x;v[q+1]-=k*y;v[q+2]-=k*z;}
          changes++;
        }
      }
    }
    return changes;
  }
  function enforce(){
    for(let k=0;k<(n>150?8:12);k++)if(!contacts())break;
    let m2=Infinity;for(let i=0;i<sz;i+=3)for(let j=i+3;j<sz;j+=3){const x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2];m2=Math.min(m2,x*x+y*y+z*z);}
    if(m2<contact*contact&&m2>1e-24){const scale=contact/Math.sqrt(m2)*(1+1e-10);for(let i=0;i<sz;i++)p[i]*=scale;}
  }
  function solve(){
    f.fill(0);tau.fill(0);nearest.fill(Infinity);minimum=Infinity;wallContacts=0;wallForce=0;energy=0;nearIMCPairs=0;
    const gainA=attraction/100,gainR=repulsion/100,invRange=repulsionRange>0?1/repulsionRange:0;
    for(let i=0;i<sz;i+=3){
      const ai=a[i],aj=a[i+1],ak=a[i+2],xi=p[i],yi=p[i+1],zi=p[i+2];
      for(let j=i+3;j<sz;j+=3){
        let x=p[j]-xi,y=p[j+1]-yi,z=p[j+2]-zi;
        const actual=Math.sqrt(x*x+y*y+z*z);minimum=Math.min(minimum,actual);
        nearest[i/3]=Math.min(nearest[i/3],actual);nearest[j/3]=Math.min(nearest[j/3],actual);
        if(actual<=dmin+.005)nearIMCPairs++;
        const r=Math.max(dmin,actual),inv=1/r;
        if(actual>1e-12){const q=1/actual;x*=q;y*=q;z*=q;}else{x=1;y=0;z=0;}
        const bi=a[j],bj=a[j+1],bk=a[j+2],an=ai*x+aj*y+ak*z,bn=bi*x+bj*y+bk*z;
        const c=Math.max(-1,Math.min(1,(3*an*bn-ai*bi-aj*bj-ak*bk)*.5));
        // Independent repulsive radial potential: original quartic core
        // plus screened inverse-distance tail, with adjustable decay length.
        // U_R = gainR * [.8 (D_IMC/r)^4 + 1.5 (D_IMC/r) exp(-r/L)].
        // L=0 removes the tail. Its derivative always pushes outward.
        const h=dmin*inv,h2=h*h,core=.8*h2*h2;
        const tail=gainR>0&&invRange>0?1.5*h*Math.exp(-r*invRange):0;
        const rep=gainR*(core+tail),dRep=-gainR*(4*core*inv+tail*(inv+invRange));
        // The angular part has separate gains on the favorable and
        // discordant branches. Setting gainA=0 removes favorable attraction
        // and its torque; setting gainR=0 removes continuous repulsion.
        // The hard IMC bound remains active even when both gains are zero.
        const angularGain=c>0?gainA:c<0?gainR:(gainA+gainR)*.5,weightedC=angularGain*c;
        const d=r-1,g=Math.exp(-d*d/.36),dg=-2*d*g/.36,q2=inv*inv;
        const J=1.5*(.8*q2*g+.2*inv),dJ=1.5*(.8*q2*(dg-2*g*inv)-.2*q2);energy+=rep-J*weightedC;
        const tx=1.5*(ai*bn+bi*an),ty=1.5*(aj*bn+bj*an),tz=1.5*(ak*bn+bk*an),proj=tx*x+ty*y+tz*z,rad=dRep-dJ*weightedC,fac=J*inv*angularGain;
        let fx=x*rad-fac*(tx-x*proj),fy=y*rad-fac*(ty-y*proj),fz=z*rad-fac*(tz-z*proj);
        const fl2=fx*fx+fy*fy+fz*fz;if(fl2>3600){const s=60/Math.sqrt(fl2);fx*=s;fy*=s;fz*=s;}
        f[i]+=fx;f[i+1]+=fy;f[i+2]+=fz;f[j]-=fx;f[j+1]-=fy;f[j+2]-=fz;
        const hJ=J*.5*angularGain,ux=3*bn*x-bi,uy=3*bn*y-bj,uz=3*bn*z-bk,vx=3*an*x-ai,vy=3*an*y-aj,vz=3*an*z-ak;
        tau[i]+=hJ*(aj*uz-ak*uy);tau[i+1]+=hJ*(ak*ux-ai*uz);tau[i+2]+=hJ*(ai*uy-aj*ux);
        tau[j]+=hJ*(bj*vz-bk*vy);tau[j+1]+=hJ*(bk*vx-bi*vz);tau[j+2]+=hJ*(bi*vy-bj*vx);
      }
    }
    clusterRadius=extent();meanNearest=nearest.reduce((sum,v)=>sum+v,0)/n;
    if(pressure>0){
      const k=.60*pressure;let sx=0,sy=0,sz0=0;
      for(let i=0;i<sz;i+=3){
        const r=Math.hypot(p[i],p[i+1],p[i+2]),excess=Math.max(0,r-radius);if(excess<=0||r<1e-12)continue;
        const mag=k*excess,h=-mag/r,x=h*p[i],y=h*p[i+1],z=h*p[i+2];
        f[i]+=x;f[i+1]+=y;f[i+2]+=z;sx+=x;sy+=y;sz0+=z;wallContacts++;wallForce+=mag;energy+=.5*k*excess*excess;
      }
      sx/=n;sy/=n;sz0/=n;for(let i=0;i<sz;i+=3){f[i]-=sx;f[i+1]-=sy;f[i+2]-=sz0;}
    }
  }
  function setPhysics(level,newTarget=target,newA=attraction,newR=repulsion,newRange=repulsionRange){
    target=newTarget;if(pressure===0&&level>0)radius=Math.max(target,extent()+.1);
    pressure=level;attraction=newA;repulsion=newR;repulsionRange=newRange;solve();
  }
  function step(){
    for(let i=0;i<sz;i+=3){
      for(let k=i;k<i+3;k++){v[k]=(v[k]+f[k]*dt)*dampV;p[k]+=v[k]*dt;w[k]=(w[k]+tau[k]*dt/.13)*dampW;}
      const x=a[i],y=a[i+1],z=a[i+2],dot=x*w[i]+y*w[i+1]+z*w[i+2];w[i]-=dot*x;w[i+1]-=dot*y;w[i+2]-=dot*z;
      const mag=Math.hypot(w[i],w[i+1],w[i+2]);if(mag>1e-10){
        if(mag>10){const q=10/mag;w[i]*=q;w[i+1]*=q;w[i+2]*=q;}
        const m=Math.min(mag,10),c=Math.cos(m*dt),s=Math.sin(m*dt)/m;
        const nx=c*x+s*(w[i+1]*z-w[i+2]*y),ny=c*y+s*(w[i+2]*x-w[i]*z),nz=c*z+s*(w[i]*y-w[i+1]*x),nr=Math.hypot(nx,ny,nz)||1;
        a[i]=nx/nr;a[i+1]=ny/nr;a[i+2]=nz/nr;
      }
    }
    enforce();center();if(pressure>0){const d=target-radius;radius+=Math.sign(d)*Math.min(Math.abs(d),.22*dt);}time+=dt;solve();
  }
  center();radius=Math.max(target,extent()+.1);solve();
  return {n,p,a,dt,step,setPhysics,get stats(){return {time,minimum,meanNearest,nearIMCPairs,radius,clusterRadius,wallContacts,wallForce,energy,pressure,target,attraction,repulsion,repulsionRange};}};
}
function scanCompalphaLab(p,a,n,cutoff){
  const ds=new Float64Array(n*n),near=Array.from({length:n},()=>[]),cubes=[],anti=[],alphas=[],triangles=[];
  let triCount=0,alphaCount=0,shellCount=0,antiCount=0;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    const d=Math.hypot(p[3*i]-p[3*j],p[3*i+1]-p[3*j+1],p[3*i+2]-p[3*j+2]);ds[i*n+j]=ds[j*n+i]=d;
    if(d<=cutoff){near[i].push(j);near[j].push(i);}
  }
  const dot=(i,j)=>a[3*i]*a[3*j]+a[3*i+1]*a[3*j+1]+a[3*i+2]*a[3*j+2];
  function favorable(i,j){const d=ds[i*n+j]||1,x=(p[3*j]-p[3*i])/d,y=(p[3*j+1]-p[3*i+1])/d,z=(p[3*j+2]-p[3*i+2])/d;return (3*(a[3*i]*x+a[3*i+1]*y+a[3*i+2]*z)*(a[3*j]*x+a[3*j+1]*y+a[3*j+2]*z)-dot(i,j))*.5>0;}
  for(let i=0;i<n;i++)for(const j of near[i]){if(j<=i)continue;for(const k of near[i]){
    if(k<=j)continue;const x=ds[i*n+j],y=ds[i*n+k],z=ds[j*n+k];if(z>cutoff||Math.max(x,y,z)>1.15*Math.min(x,y,z))continue;
    triCount++;const ok=[Math.abs(dot(i,j)),Math.abs(dot(i,k)),Math.abs(dot(j,k))].every(d=>d>=.2588&&d<=.7072)&&favorable(i,j)&&favorable(i,k)&&favorable(j,k);
    if(ok){alphaCount++;if(alphas.length<100)alphas.push({kind:'Alpha-like triad',indices:[i,j,k]});}
    else if(triangles.length<100)triangles.push({kind:'Geometric triangle',indices:[i,j,k]});
  }}
  const expected=[...Array(24).fill(1),...Array(12).fill(Math.SQRT2),...Array(24).fill(Math.sqrt(3)),...Array(6).fill(2)];
  const antiVertices=[];for(let i=0;i<6;i++)antiVertices.push([Math.cos(i*Math.PI/3),Math.sin(i*Math.PI/3),0]);
  for(const h of [-1,1])for(let i=0;i<3;i++){const t=Math.PI/6+i*2*Math.PI/3;antiVertices.push([Math.cos(t)/Math.sqrt(3),Math.sin(t)/Math.sqrt(3),h*Math.sqrt(2/3)]);}
  const antiExpected=[];for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)antiExpected.push(Math.hypot(...antiVertices[i].map((v,k)=>v-antiVertices[j][k])));antiExpected.sort((a,b)=>a-b);
  const seen=new Set();
  function check(ids){
    if(ids.length!==12)return;ids=ids.slice().sort((x,y)=>x-y);const key=ids.join(',');if(seen.has(key))return;seen.add(key);
    let x=0,y=0,z=0;for(const i of ids){x+=p[3*i];y+=p[3*i+1];z+=p[3*i+2];}x/=12;y/=12;z/=12;
    const radii=ids.map(i=>Math.hypot(p[3*i]-x,p[3*i+1]-y,p[3*i+2]-z)),r=radii.reduce((s,v)=>s+v,0)/12;
    if(r<.4||r>cutoff*1.15||radii.some(d=>Math.abs(d/r-1)>.12))return;
    const degrees=Array(12).fill(0),ratios=[];
    for(let i=0;i<12;i++)for(let j=i+1;j<12;j++){const q=ds[ids[i]*n+ids[j]]/r;ratios.push(q);if(Math.abs(q-1)<=.12){degrees[i]++;degrees[j]++;}}
    if(degrees.some(d=>d!==4))return;ratios.sort((a,b)=>a-b);
    const err=Math.sqrt(ratios.reduce((s,d,i)=>s+(d-expected[i])**2,0)/66),ae=Math.sqrt(ratios.reduce((s,d,i)=>s+(d-antiExpected[i])**2,0)/66);
    const antipodal=ids.every(i=>ids.some(j=>i!==j&&Math.hypot(p[3*i]+p[3*j]-2*x,p[3*i+1]+p[3*j+1]-2*y,p[3*i+2]+p[3*j+2]-2*z)<=.20*r));
    const cubo=antipodal&&err<=.035&&err<ae,isAnti=!cubo&&ae<=.035&&ae<err;if(!cubo&&!isAnti)return;
    let occupied=-1;for(let i=0;i<n;i++)if(!ids.includes(i)&&Math.hypot(p[3*i]-x,p[3*i+1]-y,p[3*i+2]-z)<.25*r){occupied=i;break;}
    if(cubo){shellCount++;if(cubes.length<100)cubes.push({kind:'Cuboctahedral candidate',indices:ids,error:err,centerIndex:occupied,radius:r});}
    else{antiCount++;if(anti.length<100)anti.push({kind:'Anticuboctahedral candidate',indices:ids,error:ae,centerIndex:occupied,radius:r});}
  }
  for(let i=0;i<n;i++){
    const list=[];for(let j=0;j<n;j++){if(i===j||ds[i*n+j]>cutoff*2.2)continue;const d=ds[i*n+j];let at=list.length;while(at>0&&ds[i*n+list[at-1]]>d)at--;if(at<12){list.splice(at,0,j);if(list.length>12)list.pop();}}
    if(list.length>=11)check([i,...list.slice(0,11)]);if(list.length===12)check(list);
  }
  cubes.sort((a,b)=>a.error-b.error);anti.sort((a,b)=>a.error-b.error);
  return {triCount,alphaCount,shellCount,antiCount,neighborPairs:near.reduce((s,x)=>s+x.length,0)/2,candidates:[...cubes,...anti,...alphas,...triangles]};
}
// Deterministic seeds reproduce the initial random Pa positions and Ea directions.
function meronicSeededRandom(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
// Diagnostic only: no reference geometry is supplied to the integrator.
// A triad must occupy an actual triangular face and have coherent circulation.
function assessMetalphaSearch(p,a){
  const n=12,point=i=>[p[3*i],p[3*i+1],p[3*i+2]],axis=i=>[a[3*i],a[3*i+1],a[3*i+2]];
  const add=(u,v)=>u.map((x,i)=>x+v[i]),sub=(u,v)=>u.map((x,i)=>x-v[i]),scale=(u,s)=>u.map(x=>x*s);
  const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2],norm=u=>Math.hypot(...u),unit=u=>scale(u,1/(norm(u)||1));
  const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const pts=Array.from({length:n},(_,i)=>point(i)),center=scale(pts.reduce(add,[0,0,0]),1/n),q=pts.map(v=>sub(v,center));
  const radii=q.map(norm),r=radii.reduce((v,x)=>v+x,0)/n;
  if(!Number.isFinite(r)||r<=1e-9)return {score:999,error:999,radius:0,edges:0,neighbors:0,triads:0,coherentTriads:0,match:false};
  const ds=[],degrees=Array(n).fill(0),edge=Array.from({length:n},()=>Array(n).fill(false));
  let edges=0,min=Infinity;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    const length=norm(sub(q[i],q[j]));min=Math.min(min,length);const d=length/r;ds.push(d);
    if(Math.abs(d-1)<=.12){edge[i][j]=edge[j][i]=true;edges++;degrees[i]++;degrees[j]++;}
  }
  ds.sort((a,b)=>a-b);
  const error=Math.sqrt(ds.reduce((s,d,i)=>s+(d-(i<24?1:i<36?Math.SQRT2:i<60?Math.sqrt(3):2))**2,0)/66);
  const rad=radii.map(d=>Math.abs(d/r-1)),radRms=Math.sqrt(rad.reduce((s,d)=>s+d*d,0)/n);
  const anti=Math.max(...q.map((v,i)=>Math.min(...q.filter((_,j)=>j!==i).map(w=>norm(add(v,w))/r))));
  const neighbors=degrees.filter(d=>d===4).length;
  const match=error<=.035&&Math.max(...rad)<=.12&&anti<=.20&&neighbors===12&&r>=.4&&r<=1.4375&&min>=.464-1e-6;
  const faces=[[],[]],tol=Math.cos(25*Math.PI/180);
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(edge[i][j])for(let k=j+1;k<n;k++)if(edge[i][k]&&edge[j][k]){
    const ids=[i,j,k],c=scale(ids.map(i=>q[i]).reduce(add,[0,0,0]),1/3);
    let normal=unit(cross(sub(q[j],q[i]),sub(q[k],q[i])));if(dot(normal,c)<0)normal=scale(normal,-1);
    const align=ids.map(i=>dot(axis(i),unit(cross(normal,sub(q[i],c)))));
    const mask=(1<<i)|(1<<j)|(1<<k);
    if(align.every(v=>v>=tol))faces[0].push(mask);
    if(align.every(v=>v<=-tol))faces[1].push(mask);
  }
  // All selected face triads share the same outward circulation, up to
  // reversal of the whole structure. No vertex may belong to two triads.
  let triads=0,coherentTriads=0;
  for(const list of [...faces,[...faces[0],...faces[1]]]){let masks=new Set([0]);for(const face of list)for(const m of [...masks])if(!(m&face))masks.add(m|face);
    for(let m of masks){let c=0;while(m){m&=m-1;c++;}triads=Math.max(triads,c/3);if(list===faces[0]||list===faces[1])coherentTriads=Math.max(coherentTriads,c/3);}
  }
  const score=error+.25*radRms+.06*anti+.003*Math.abs(edges-24)+.002*(12-neighbors)+ .009*(4-triads)+.006*(4-coherentTriads)+.008*Math.abs(r-1);
  return {score,error,radius:r,edges,neighbors,triads,coherentTriads,match,min};
}
// Run exact 12-Ca physics in a separate worker, independent of the viewport.
function metalphaSearchRank(x){
  return (x.releaseFull?1e4:0)+(x.confinedFull?1000:0)+(x.releaseStable?300:0)+(x.confinedStable?100:0)+(x.best.match?10:0)+x.best.triads*.5-x.best.score;
}
function metalphaSearchWorkerMain(){
  const TOP=12,baseTrials=[
    {seed:4157197428,A:10,R:70,L:5.5,P:70,radius:.45,staged:true},
    {seed:494234955,A:30,R:195,L:3.5,P:90,radius:.45,staged:false},
    {seed:3632953913,A:25,R:270,L:4.75,P:100,radius:.65,staged:false},
    {seed:1628765671,A:0,R:115,L:.5,P:45,radius:1.3,staged:false}
  ];
  let running=false,results=[],current=null,timer=null,remaining=0,nextId=1,seedSalt=0;
  const rand=(lo,hi)=>Math.floor(Math.random()*(hi-lo+1))+lo,clip=(x,l,h)=>Math.max(l,Math.min(h,x));
  const jitter=(x,step,span,l,h)=>clip(Math.round(x/step+rand(-span,span))*step,l,h);
  function recipe(id){
    if(id<=baseTrials.length)return {...baseTrials[id-1]};
    // Odd multiplier gives distinct seeds for distinct 32-bit trial IDs.
    const seed=(Math.imul(id,1664525)+seedSalt)>>>0,mode=rand(0,5);
    if(results.length&&Math.random()<.65){
      const q=results[rand(0,Math.min(results.length-1,5))].recipe;
      return {seed,A:jitter(q.A,5,8,0,300),R:jitter(q.R,5,12,0,300),L:jitter(q.L,.25,5,0,6),P:jitter(q.P,5,5,0,100),
        radius:jitter(q.radius,.05,6,.30,2),staged:Math.random()<.2?!q.staged:q.staged};
    }
    return {seed,A:mode===0?0:mode<3?rand(1,12)*5:rand(1,60)*5,R:rand(1,60)*5,L:rand(0,24)*.25,P:rand(3,20)*5,radius:rand(6,40)*.05,staged:mode===3||mode===4};
  }
  const better=(x,y)=>!y||(x.match!==y.match?x.match:x.score<y.score);
  function begin(){
    const id=nextId++,r=recipe(id),e=createCompalphaLabEngine(12,r.radius,meronicSeededRandom(r.seed));
    e.setPhysics(r.P,r.radius,r.staged?0:r.A,r.R,r.L);
    current={id,recipe:r,e,i:0,best:null,ever:false,geomStreak:0,alphaStreak:0,confinedStable:false,confinedFull:false,releaseStable:false,releaseFull:false,phase:'screen'};
  }
  function sample(t){
    const s={...assessMetalphaSearch(t.e.p,t.e.a),step:t.i};
    if(s.match)t.ever=true;
    t.geomStreak=s.match?t.geomStreak+1:0;t.alphaStreak=s.match&&s.coherentTriads===4?t.alphaStreak+1:0;
    if(t.phase!=='release'&&better(s,t.best))t.best=s;
    if(t.i===3200){
      if(!t.ever)return finish(t);
      t.phase='confined';t.geomStreak=0;t.alphaStreak=0;
    }
    if(t.i===12000){
      t.confinedStable=t.geomStreak>=5;t.confinedFull=t.alphaStreak>=5;
      if(t.confinedStable){t.best=s;t.phase='release';t.geomStreak=0;t.alphaStreak=0;t.e.setPhysics(0,t.recipe.radius,t.recipe.A,t.recipe.R,t.recipe.L);}
      else return finish(t);
    }
    if(t.i===18000){
      t.releaseStable=t.geomStreak>=5;t.releaseFull=t.alphaStreak>=5&&t.confinedFull;
      if(t.releaseStable)t.best=s;
      return finish(t);
    }
  }
  function finish(t){
    const record=t.best?{id:t.id,recipe:t.recipe,best:t.best,confinedStable:t.confinedStable,confinedFull:t.confinedFull,releaseStable:t.releaseStable,releaseFull:t.releaseFull}:null;
    if(record){results.push(record);results.sort((a,b)=>metalphaSearchRank(b)-metalphaSearchRank(a));results=results.slice(0,TOP);}
    remaining--;current=null;
    self.postMessage({type:'result',id:t.id,record,cubo:t.ever,confined:t.confinedStable,full:t.confinedFull,released:t.releaseFull});
    if(t.releaseFull||remaining===0){running=false;self.postMessage({type:'idle'});}
  }
  function stop(){running=false;if(timer!==null)clearTimeout(timer);timer=null;current=null;remaining=0;self.postMessage({type:'paused'});}
  function tick(){
    timer=null;if(!running)return;
    const until=performance.now()+38;
    do{
      if(!current)begin();const t=current,r=t.recipe;
      if(r.staged&&t.i===800)t.e.setPhysics(r.P,r.radius,r.A,r.R,r.L);
      t.e.step();t.i++;
      if(t.i>=400&&t.i%100===0)sample(t);
    }while(running&&performance.now()<until);
    if(running)timer=setTimeout(tick,0);
  }
  self.onmessage=e=>{
    const m=e.data;
    if(m.type==='run'&&!running){nextId=m.firstId;remaining=m.count;seedSalt=m.seedSalt>>>0;results=m.history.slice(0,TOP);current=null;running=true;tick();}
    else if(m.type==='pause')stop();
  };
}

// Main-thread coordinator. Workers receive disjoint short batches, share the
// global best recipes at every batch, and report each finished trial exactly once.
function createMetalphaSearchPool(makeWorker,notify,now=()=>performance.now()){
  const TOP=12,BATCH=8;
  const empty=()=>({completed:0,cubes:0,confined:0,full:0,released:0,results:[],elapsed:0,nextId:1,seedSalt:(Math.random()*4294967296)>>>0});
  let d=empty(),workers=[],state='idle',reason='Ready',limit=0,started=0,startCount=0,requested=0,failed=0;
  let lastNotify=-Infinity,uiTimer=null,stopTimer=null,rate=0;
  const outstanding=()=>workers.reduce((n,w)=>n+w.remaining,0);
  function elapsedRun(){return state==='idle'?0:Math.max(0,(now()-started)/1000);}
  function snapshot(){
    const t=elapsedRun();
    return {...d,results:d.results.slice(),elapsed:d.elapsed+t,running:state==='running',pausing:state==='pausing',reason,
      workers:workers.length,requested,failed,inFlight:outstanding(),runRate:state==='idle'?rate:t>0?(d.completed-startCount)*60/t:0};
  }
  function report(force=false){
    if(force||now()-lastNotify>=350){
      if(uiTimer!==null)clearTimeout(uiTimer);uiTimer=null;lastNotify=now();notify(snapshot());return;
    }
    if(uiTimer===null)uiTimer=setTimeout(()=>{uiTimer=null;report(true);},350);
  }
  function remove(entry){
    if(!workers.includes(entry))return;
    workers=workers.filter(w=>w!==entry);entry.w.onmessage=null;entry.w.onerror=null;entry.w.terminate();
  }
  function finalize(){
    if(state==='idle')return;
    const t=elapsedRun();d.elapsed+=t;rate=t>0?(d.completed-startCount)*60/t:0;state='idle';
    if(stopTimer!==null)clearTimeout(stopTimer);stopTimer=null;report(true);
  }
  function pause(message='Paused'){
    if(state!=='running')return;
    state='pausing';reason=message;report(true);
    for(const entry of [...workers])try{entry.w.postMessage({type:'pause'});}catch(e){remove(entry);}
    if(!workers.length)return finalize();
    stopTimer=setTimeout(()=>{for(const entry of [...workers])remove(entry);finalize();},3000);
  }
  function onError(entry){
    if(!workers.includes(entry))return;
    remove(entry);failed++;
    if(!workers.length){if(state==='running')reason='Search paused: all CPU workers failed';finalize();return;}
    if(state==='running')for(const e of [...workers])dispatch(e);
    report(true);
  }
  function dispatch(entry){
    if(state!=='running'||entry.busy||!workers.includes(entry))return;
    const room=limit?Math.max(0,limit-d.completed-outstanding()):BATCH;
    const idleCount=workers.filter(w=>!w.busy).length||1;
    const count=Math.min(BATCH,Math.ceil(room/idleCount));if(!count)return;
    const firstId=d.nextId;d.nextId+=count;entry.remaining=count;entry.expected=firstId;entry.busy=true;
    try{entry.w.postMessage({type:'run',firstId,count,seedSalt:d.seedSalt,history:d.results.slice(0,6)});}catch(e){onError(entry);}
  }
  function receive(entry,m){
    if(!workers.includes(entry))return;
    if(m.type==='result'){
      if(!entry.remaining||m.id!==entry.expected||m.record&&m.record.id!==m.id)return onError(entry);
      entry.expected++;entry.remaining--;d.completed++;
      if(m.cubo)d.cubes++;if(m.confined)d.confined++;if(m.full)d.full++;if(m.released)d.released++;
      if(m.record){d.results.push(m.record);d.results.sort((a,b)=>metalphaSearchRank(b)-metalphaSearchRank(a)||a.id-b.id);d.results=d.results.slice(0,TOP);}
      if(state==='running'&&m.released)pause('Full Metalpha candidate survived pressure release');
      else if(state==='running'&&limit&&d.completed>=limit)pause('Trial budget completed');
      else report();
    }else if(m.type==='idle'){
      if(state==='running'){
        if(entry.remaining)return onError(entry);
        entry.busy=false;dispatch(entry);
      }
    }else if(m.type==='paused'){
      remove(entry);
      if(!workers.length)finalize();else report();
    }
  }
  function start(count,budget){
    if(state!=='idle')return;
    limit=Number(budget)||0;requested=count;failed=0;rate=0;
    if(limit&&d.completed>=limit){reason='Choose a larger budget or reset';report(true);return;}
    state='running';reason='Searching';started=now();startCount=d.completed;
    const useful=limit?Math.min(count,limit-d.completed):count;
    for(let i=0;i<useful;i++){
      try{
        const w=makeWorker(),entry={w,remaining:0,expected:0,busy:false};
        workers.push(entry);w.onmessage=e=>receive(entry,e.data);w.onerror=()=>onError(entry);
      }catch(e){failed++;}
    }
    if(!workers.length){reason='Automatic search requires browser Web Worker support';finalize();return;}
    // Keep all selected processors busy even close to a small global budget.
    for(const entry of [...workers]){
      if(state!=='running')break;
      dispatch(entry);
    }
    report(true);
  }
  function reset(){
    for(const entry of [...workers])remove(entry);if(stopTimer!==null)clearTimeout(stopTimer);stopTimer=null;
    state='idle';d=empty();reason='Ready';requested=failed=rate=0;report(true);
  }
  function restore(saved){
    if(state!=='idle')return;
    const maxId=Math.max(0,...saved.results.map(r=>Number(r.id)||0));
    d={...empty(),completed:saved.completed,cubes:saved.cubes,confined:saved.confined,full:saved.full,released:saved.released,
      results:saved.results.slice(0,TOP),elapsed:Number(saved.elapsed)||0,nextId:Math.max(saved.completed+1,maxId+1,Number(saved.nextId)||1),
      seedSalt:Number.isFinite(saved.seedSalt)?saved.seedSalt>>>0:(Math.random()*4294967296)>>>0};
    reason='Saved search restored';report(true);
  }
  return {start,pause,reset,restore,snapshot};
}

function compalphaLabWorkerMain(){
  let engine=null,id=0,paused=true,speed=1,timer=null,last=0,acc=0,lastSent=0,rateStart=0,steps=0,rate=0,replay=null,replayStep=0,replayFast=false;
  function send(done=false){
    if(!engine)return;const now=performance.now();if(!rateStart)rateStart=now;if(now-rateStart>=1000){rate=steps*engine.dt/((now-rateStart)/1000);steps=0;rateStart=now;}
    const p=engine.p.slice(),a=engine.a.slice();self.postMessage({id,n:engine.n,p,a,stats:engine.stats,rate:paused?0:rate,paused,replaying:!!replay,replayDone:done},[p.buffer,a.buffer]);lastSent=now;
  }
  function stop(){if(timer!==null)clearTimeout(timer);timer=null;last=0;acc=0;rateStart=0;steps=0;rate=0;}
  function schedule(delay=0){if(!paused&&engine&&timer===null)timer=setTimeout(tick,delay);}
  function oneStep(){
    if(replay){const r=replay.recipe;
      if(r.staged&&replayStep===800)engine.setPhysics(r.P,r.radius,r.A,r.R,r.L);
      if(replayStep===12000)engine.setPhysics(0,r.radius,r.A,r.R,r.L);
    }
    engine.step();steps++;
    if(replay&&++replayStep>=replay.best.step){replay=null;replayFast=false;paused=true;stop();send(true);return false;}
    return true;
  }
  function tick(){
    timer=null;if(paused||!engine)return;const now=performance.now();
    if(replayFast){const until=now+35;while(performance.now()<until)if(!oneStep())return;if(performance.now()-lastSent>=150)send();schedule();return;}
    if(last)acc=Math.min(.08,acc+Math.min(.10,Math.max(0,(now-last)/1000))*speed);last=now;let n=0;const start=performance.now();
    while(acc>=engine.dt&&n<8&&(n===0||performance.now()-start<12)){acc-=engine.dt;n++;if(!oneStep())return;}
    if(performance.now()-lastSent>=80)send();schedule(acc>=engine.dt?0:5);
  }
  self.onmessage=e=>{
    const m=e.data;
    if(m.type==='init'||m.type==='replay'){
      stop();id=m.id;replay=m.type==='replay'?m.result:null;replayStep=0;replayFast=!!m.fast;
      if(replay){const r=replay.recipe;engine=createCompalphaLabEngine(12,r.radius,meronicSeededRandom(r.seed));engine.setPhysics(r.P,r.radius,r.staged?0:r.A,r.R,r.L);}
      else{engine=createCompalphaLabEngine(m.count,m.target);engine.setPhysics(m.pressure,m.target,m.attraction,m.repulsion,m.repulsionRange);}
      speed=m.speed;paused=m.paused;send();schedule();return;
    }
    if(!engine||m.id!==id)return;
    if(m.type==='control'){
      if(m.cancelReplay){replay=null;replayFast=false;}
      if(!replay&&(engine.stats.pressure!==m.pressure||engine.stats.target!==m.target||engine.stats.attraction!==m.attraction||engine.stats.repulsion!==m.repulsion||engine.stats.repulsionRange!==m.repulsionRange))engine.setPhysics(m.pressure,m.target,m.attraction,m.repulsion,m.repulsionRange);
      if(paused!==m.paused||speed!==m.speed){stop();speed=m.speed;paused=m.paused;}send();schedule();
    }
  };
}


const compalphaLab=(()=>{
  const $=id=>document.getElementById(id),root=new THREE.Group(),maxCount=500,unit=Math.sqrt(3);
  root.name='Compalpha Assembly Lab';root.visible=false;scene.add(root);
  let active=false,saved=null,engine=null,paused=false,lastNow=0,acc=0,lastReadout=0,rate=0,rateStart=0,stepsPeriod=0;
  let count=100,pressure=60,target=1.50,speed=1,cutoff=.65,selection=[],candidate=null,scanResult=null;
  let attraction=0,repulsion=100,repulsionRange=2;
  let worker=null,workerFailed=false,serial=0,pending=false,initializing=false;
  let autoRunning=false,autoPausing=false,autoResults=[],autoSelected='',autoReplayActive=false,autoReplayRecord=null,autoOptionSignature='';
  const reportedCPU=Math.max(1,Math.floor(Number(navigator.hardwareConcurrency)||1)),maxCPUWorkers=Math.min(32,reportedCPU),defaultCPUWorkers=Math.max(1,Math.min(8,reportedCPU-1));
  const autoStorageKey='tuidg-metalpha-search-v1';
  let points=null,axes=null,boundary=null,edges=null,overview=[],detail=[],origins=null,directions=null,visibleIds=[],pointerStart=null;
  const white=new THREE.Color(0xe8f2ff),gold=new THREE.Color(0xffcb65),matrix=new THREE.Matrix4(),zAxis=new THREE.Vector3(0,0,1),raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
  function localInit(){engine=createCompalphaLabEngine(count,target);engine.setPhysics(pressure,target,attraction,repulsion,repulsionRange);initializing=false;if(active){draw();syncUi();fit();readout(true);}}
  function ensureWorker(){
    if(worker||workerFailed)return !!worker;if(typeof Worker==='undefined'){workerFailed=true;return false;}
    let url;try{
      const source='const IC_DIAMETERS='+JSON.stringify(IC_DIAMETERS)+';\n'+createCompalphaLabEngine.toString()+';\n'+meronicSeededRandom.toString()+';\n('+compalphaLabWorkerMain.toString()+')();';
      url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));worker=new Worker(url);URL.revokeObjectURL(url);
      worker.onmessage=e=>{
        const m=e.data;if(m.id!==serial)return;const fresh=initializing;
        if(paused&&scanResult&&!pending&&!m.paused&&!autoReplayActive)return;
        engine={n:m.n,p:m.p,a:m.a,stats:m.stats,dt:.01};initializing=false;rate=m.rate;
        if(autoReplayActive){
          pressure=m.stats.pressure;target=m.stats.target;attraction=m.stats.attraction;repulsion=m.stats.repulsion;repulsionRange=m.stats.repulsionRange;
          $('labPressure').value=String(pressure);$('labRadius').value=String(target);syncUi();
        }
        if(m.replayDone&&autoReplayActive){
          const result=autoReplayRecord;autoReplayActive=false;autoReplayRecord=null;paused=true;
          const check=assessMetalphaSearch(engine.p,engine.a);
          if(check.match){setSelection(Array.from({length:12},(_,i)=>i),{kind:'Reproduced cuboctahedral candidate',error:check.error,radius:check.radius,centerIndex:-1});}
          $('labScanStatus').textContent='Replayed seed '+result.recipe.seed+' · '+(check.match?'Cuboctahedral candidate':'Closest snapshot')+' · '+check.triads+'/4 circulating face triads.';
          if(active){draw();fit();syncUi();readout(true);}
        }
        if(active){draw();if(fresh){syncUi();fit();}readout(true);}
        if(pending&&m.paused&&!autoReplayActive){pending=false;performScan();}
      };
      worker.onerror=()=>{if(worker)worker.terminate();worker=null;workerFailed=true;pending=false;autoReplayActive=false;autoReplayRecord=null;clearScan('Background worker unavailable; main-thread fallback. Replay interrupted.');setSelection([]);localInit();};
      return true;
    }catch(e){if(url)URL.revokeObjectURL(url);workerFailed=true;worker=null;return false;}
  }
  function post(cancelReplay=false){if(worker)worker.postMessage({type:'control',id:serial,pressure,target,attraction,repulsion,repulsionRange,speed,paused:paused||!active,cancelReplay});}
  function physicsControl(){if(worker){const cancel=autoReplayActive;autoReplayActive=false;autoReplayRecord=null;if(cancel)$('labScanStatus').textContent='Replay interrupted by manual physics controls.';post(cancel);}else if(engine)engine.setPhysics(pressure,target,attraction,repulsion,repulsionRange);}
  function lineBuffer(cap,color,opacity){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(cap*3),3).setUsage(THREE.DynamicDrawUsage));g.setDrawRange(0,0);
    const o=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));o.frustumCulled=false;root.add(o);return o;
  }
  function overviewLayer(i){
    const r=LAYER_DEFS[i].r,positions=[],segments=24;
    for(let m=0;m<12;m++){const u=m*Math.PI/6,cu=Math.cos(u),su=Math.sin(u);for(let j=0;j<segments;j++)for(const k of [j,j+1]){const v=k*2*Math.PI/segments;positions.push(...MeronicCore.hornPoint(r,u,v,"z"));}}
    const g=new THREE.InstancedBufferGeometry(),corners=[],starts=[],ends=[],indices=[];
    for(let k=0;k<positions.length;k+=6){
      const base=corners.length/3;
      corners.push(-1,0,0,1,0,0,-1,1,0,1,1,0);
      for(let v=0;v<4;v++){starts.push(positions[k],positions[k+1],positions[k+2]);ends.push(positions[k+3],positions[k+4],positions[k+5]);}
      indices.push(base,base+2,base+1,base+2,base+3,base+1);
    }
    g.setIndex(indices);
    g.setAttribute('position',new THREE.Float32BufferAttribute(corners,3));
    g.setAttribute('instanceStart',new THREE.Float32BufferAttribute(starts,3));
    g.setAttribute('instanceEnd',new THREE.Float32BufferAttribute(ends,3));
    g.setAttribute('labOrigin',origins);g.setAttribute('labAxis',directions);g.instanceCount=0;
    const m=makeAuxCIMaterial(LAYER_DEFS[i].cor,i===0?.18:.13,CI_WIDTH_SCALE[i],'lab');
    const obj=makeAuxCIMesh(g,m);obj.visible=false;root.add(obj);return obj;
  }
  function build(){
    if(points)return;
    points=new THREE.InstancedMesh(new THREE.SphereGeometry(.095,8,6),new THREE.MeshBasicMaterial({color:0xffffff}),maxCount);points.count=0;points.instanceMatrix.setUsage(THREE.DynamicDrawUsage);points.frustumCulled=false;root.add(points);
    axes=lineBuffer(maxCount*6,0xff4545,.83);edges=lineBuffer(66*2,0xffc45f,.95);
    const q=[];for(let plane=0;plane<3;plane++)for(let i=0;i<96;i++)for(const j of [i,i+1]){const u=j*Math.PI/48,c=Math.cos(u),s=Math.sin(u);q.push(plane===0?new THREE.Vector3(c,s,0):plane===1?new THREE.Vector3(c,0,s):new THREE.Vector3(0,c,s));}
    boundary=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(q),new THREE.LineBasicMaterial({color:0xe5a068,transparent:true,opacity:.32,depthWrite:false}));boundary.visible=false;root.add(boundary);
    origins=new THREE.InstancedBufferAttribute(new Float32Array(maxCount*3),3).setUsage(THREE.DynamicDrawUsage);directions=new THREE.InstancedBufferAttribute(new Float32Array(maxCount*3),3).setUsage(THREE.DynamicDrawUsage);overview=[overviewLayer(0),overviewLayer(1)];
  }
  function ensureDetail(n){
    while(detail.length<n){const g=buildCompalpha(detail.length,12,0,true);for(const name of ['alphaPoint','alphaVector','alphaLabel']){const c=g.getObjectByName(name);if(c)c.visible=false;}g.visible=false;root.add(g);detail.push(g);}
  }
  function invalidate(){overview.forEach(o=>{o.geometry.dispose();o.material.dispose();});root.clear();points=null;axes=null;boundary=null;edges=null;origins=null;directions=null;overview=[];detail=[];}
  function draw(){
    if(!engine)return;build();
    const p=engine.p,a=engine.a,selected=new Set(selection),hide=$('labHideOthers').checked&&selection.length>0,all=$('labAllCI').checked&&!hide,showAxes=$('labAxes').checked;
    const at=axes.geometry.getAttribute('position');let vertex=0,instances=0;visibleIds=[];
    for(let i=0;i<engine.n;i++){
      if(hide&&!selected.has(i))continue;const j=3*i,x=p[j]*unit,y=p[j+1]*unit,z=p[j+2]*unit,ax=a[j],ay=a[j+1],az=a[j+2];
      matrix.makeTranslation(x,y,z);points.setMatrixAt(instances,matrix);points.setColorAt(instances,selected.has(i)?gold:white);
      origins.setXYZ(instances,x,y,z);directions.setXYZ(instances,ax,ay,az);visibleIds.push(i);instances++;
      if(showAxes){
        const l=unit*.27,tx=x+ax*l,ty=y+ay*l,tz=z+az*l;let sx,sy,sz;
        if(Math.abs(az)<.9){sx=-ay;sy=ax;sz=0;}else{sx=az;sy=0;sz=-ax;}const s=.075*unit/(Math.hypot(sx,sy,sz)||1);sx*=s;sy*=s;sz*=s;
        at.setXYZ(vertex++,x-ax*l,y-ay*l,z-az*l);at.setXYZ(vertex++,tx,ty,tz);
        at.setXYZ(vertex++,tx,ty,tz);at.setXYZ(vertex++,tx-ax*.13*unit+sx,ty-ay*.13*unit+sy,tz-az*.13*unit+sz);
        at.setXYZ(vertex++,tx,ty,tz);at.setXYZ(vertex++,tx-ax*.13*unit-sx,ty-ay*.13*unit-sy,tz-az*.13*unit-sz);
      }
    }
    points.count=instances;points.instanceMatrix.needsUpdate=true;if(points.instanceColor)points.instanceColor.needsUpdate=true;
    origins.needsUpdate=true;directions.needsUpdate=true;at.needsUpdate=true;axes.geometry.setDrawRange(0,vertex);axes.visible=showAxes;
    overview.forEach(o=>{o.visible=all;o.geometry.instanceCount=instances;});boundary.visible=$('labBoundary').checked&&pressure>0;boundary.scale.setScalar(engine.stats.radius*unit);
    const showDetail=$('labSelectedCI').checked;if(showDetail)ensureDetail(selection.length);
    const toggles=[...document.querySelectorAll('.lab-ci-toggle')],aVec=new THREE.Vector3();
    detail.forEach((g,i)=>{g.visible=showDetail&&i<selection.length;if(!g.visible)return;const j=selection[i]*3;g.position.set(p[j]*unit,p[j+1]*unit,p[j+2]*unit);aVec.set(a[j],a[j+1],a[j+2]);g.quaternion.setFromUnitVectors(zAxis,aVec);g.userData.layerGroups.forEach((l,k)=>l.visible=!!toggles[k]?.checked);});
    const edge=edges.geometry.getAttribute('position');let b=0;
    if(candidate)for(let i=0;i<selection.length;i++)for(let j=i+1;j<selection.length;j++){const u=3*selection[i],v=3*selection[j],d=Math.hypot(p[u]-p[v],p[u+1]-p[v+1],p[u+2]-p[v+2]);if(selection.length===12&&Math.abs(d/candidate.radius-1)>.12)continue;edge.setXYZ(b++,p[u]*unit,p[u+1]*unit,p[u+2]*unit);edge.setXYZ(b++,p[v]*unit,p[v+1]*unit,p[v+2]*unit);}
    edge.needsUpdate=true;edges.geometry.setDrawRange(0,b);
  }
  function fit(focus=false){
    if(!active||!engine)return;const p=engine.p,center=new THREE.Vector3();let r=0,margin=0;
    if(selection.length&&$('labSelectedCI').checked)document.querySelectorAll('.lab-ci-toggle').forEach(cb=>{if(cb.checked)margin=Math.max(margin,2*LAYER_DEFS[Number(cb.dataset.layer)].r);});
    if(focus&&selection.length){for(const i of selection)center.add(new THREE.Vector3(p[3*i],p[3*i+1],p[3*i+2]).multiplyScalar(unit));center.divideScalar(selection.length);for(const i of selection)r=Math.max(r,center.distanceTo(new THREE.Vector3(p[3*i],p[3*i+1],p[3*i+2]).multiplyScalar(unit)));r+=Math.max(.65,margin);}
    else r=unit*Math.max(engine.stats.clusterRadius,$('labBoundary').checked&&pressure>0?engine.stats.radius:0)+Math.max(.65,margin,$('labAllCI').checked?2.2:0);
    const d=camera.position.clone().sub(controls.target);if(d.lengthSq()<1e-8)d.set(1,-1,.75);d.normalize();
    const half=THREE.MathUtils.degToRad(camera.fov)*.5,h=Math.atan(Math.tan(half)*Math.max(.2,camera.aspect));
    controls.target.copy(center);camera.position.copy(center).addScaledVector(d,Math.max(1.5,r/Math.sin(Math.min(half,h))*1.13));camera.lookAt(center);controls.update();
  }
  function readout(force=false){
    if(!engine)return;const now=performance.now();if(!force&&now-lastReadout<300)return;lastReadout=now;
    if(!worker){if(!rateStart)rateStart=now;if(now-rateStart>=1000){rate=stepsPeriod*engine.dt/((now-rateStart)/1000);stepsPeriod=0;rateStart=now;}}
    const s=engine.stats;$('labStats').textContent=engine.n+' Cα · '+(engine.n*(engine.n-1)/2).toLocaleString('en-US')+' pair interactions\nMin. Pa–Pa: '+s.minimum.toFixed(4)+' DM · IMC limit: 0.464 DM\nMean nearest Pa–Pa: '+s.meanNearest.toFixed(4)+' DM\nPairs near IMC (≤0.469 DM): '+s.nearIMCPairs+'\nCluster radius: '+s.clusterRadius.toFixed(3)+' DM\n'+(pressure?'Boundary radius: '+s.radius.toFixed(3)+' DM · '+s.wallContacts+' outside\nWall |F|: '+s.wallForce.toFixed(2):'External pressure: Off')+'\nSimulated time: '+s.time.toFixed(2)+' s · '+(paused?'Paused':rate.toFixed(2)+'× actual speed')+'\nPhysics: '+(worker?'Background worker':'Main thread');
  }
  function syncUi(){
    $('labCountValue').textContent=$('labCount').value+(Number($('labCount').value)!==count?' (apply)':'');
    $('labRun').textContent=paused?'Resume':'Pause';$('labRun').setAttribute('aria-pressed',String(!paused));$('labRun').classList.toggle('active',!paused);
    $('labSpeedValue').textContent=speed.toFixed(2)+'×';$('labPressureValue').textContent=pressure?pressure+'%':'Off';$('labRadiusValue').textContent=target.toFixed(2)+' DM';$('labNeighborValue').textContent=cutoff.toFixed(2)+' DM';
    $('labAttraction').value=String(attraction);$('labRepulsion').value=String(repulsion);$('labRepulsionRange').value=String(repulsionRange);
    $('labAttractionValue').textContent=attraction?attraction+'%':'Off';$('labRepulsionValue').textContent=repulsion?repulsion+'%':'Off';$('labRepulsionRangeValue').textContent=repulsionRange?repulsionRange.toFixed(2)+' DM':'Short range only';
    for(const [id,on] of [['labRepulsionOnly',attraction===0&&repulsion===100&&repulsionRange===2],['labPreviousIG',attraction===100&&repulsion===100&&repulsionRange===0]]){$(id).classList.toggle('active',on);$(id).setAttribute('aria-pressed',String(on));}
    $('labFocus').disabled=$('labClear').disabled=$('labHideOthers').disabled=!selection.length;$('labScan').disabled=!engine||autoReplayActive;
  }
  function setSelection(ids,c=null){
    selection=ids.slice();candidate=c;let label='No selection';
    if(selection.length===1)label='Selected Cα '+(selection[0]+1);
    else if(c){label=c.kind+' · '+selection.length+' Cα';if(c.error!==undefined)label+='\nGeometry error: '+(c.error*100).toFixed(2)+'% · shell radius '+c.radius.toFixed(3)+' DM\n'+(c.centerIndex>=0?'Central Pa: Cα '+(c.centerIndex+1):'No Pa detected at shell center');label+='\nCα: '+selection.map(i=>i+1).join(', ');}
    $('labSelection').textContent=label;syncUi();draw();
  }
  function clearScan(message='Scan a frozen snapshot for geometry candidates. Click a Pa to inspect a Compalpha.'){
    scanResult=null;$('labCandidate').replaceChildren(new Option('No scan yet',''));$('labCandidate').disabled=true;$('labScanStatus').textContent=message;if(candidate)setSelection([]);
  }
  function setPaused(on){
    if(paused&&!on){pending=false;clearScan('Simulation resumed. Scan again to analyze a new snapshot.');}
    paused=on;lastNow=0;acc=0;rateStart=0;stepsPeriod=0;rate=0;post();syncUi();readout(true);
  }
  function reset(){
    autoReplayActive=false;autoReplayRecord=null;
    const desired=THREE.MathUtils.clamp(Math.round(Number($('labCount').value)||100),12,500);
    if(desired!==count){target=THREE.MathUtils.clamp(Math.round(target*Math.cbrt(desired/count)*20)/20,.3,10);$('labRadius').value=String(target);}
    count=desired;pending=false;engine=null;clearScan();selection=[];candidate=null;$('labSelection').textContent='No selection';paused=false;lastNow=0;acc=0;rate=0;rateStart=0;stepsPeriod=0;syncUi();
    if(ensureWorker()){
      initializing=true;serial++;build();points.count=0;axes.geometry.setDrawRange(0,0);edges.geometry.setDrawRange(0,0);boundary.visible=false;overview.forEach(o=>o.visible=false);detail.forEach(o=>o.visible=false);
      $('labStats').textContent='Scattering '+count+' Cα…';worker.postMessage({type:'init',id:serial,count,target,pressure,attraction,repulsion,repulsionRange,speed,paused:!active});
    }else localInit();
  }
  function scan(){if(!engine||autoReplayActive)return;if(worker){pending=true;setPaused(true);$('labScanStatus').textContent='Analyzing frozen snapshot…';}else{setPaused(true);performScan();}}
  function performScan(){
    if(!engine)return;scanResult=scanCompalphaLab(engine.p,engine.a,engine.n,cutoff);const r=scanResult,sel=$('labCandidate');
    sel.replaceChildren(new Option('Select a candidate',''));r.candidates.forEach((c,i)=>sel.add(new Option(c.kind+' · '+(i+1)+(c.centerIndex>=0?' (occupied center)':''),String(i))));sel.disabled=!r.candidates.length;
    $('labScanStatus').textContent='Near pairs: '+r.neighborPairs+' · Equilateral-like triangles: '+r.triCount+' · Alpha-like: '+r.alphaCount+' · Cuboctahedral shells: '+r.shellCount+' · Anticuboctahedral shells: '+r.antiCount+(r.candidates.length>=100?' · Up to 100 per category.':'');
    if(r.candidates.length){sel.value='0';setSelection(r.candidates[0].indices,r.candidates[0]);}else setSelection([]);
  }
  function enter(){
    if(active)return;window.metalphaAssembly?.leave();window.meronicBodyEditor?.leave();cancelScriptPlayback();if(comparisonMode)exitComparisonMode();stopOpeningCameraSequence();if(magnetGravity.active)setMagnetGravityMode(false);
    if(zoomAnimationFrame){cancelAnimationFrame(zoomAnimationFrame);zoomAnimationFrame=null;}
    saved={position:camera.position.clone(),target:controls.target.clone(),zoom:camera.zoom,view:camera.view?.enabled?{...camera.view}:null,min:controls.minDistance,max:controls.maxDistance,auto:controls.autoRotate,enabled:controls.enabled,universe:universeGroup.visible};
    active=true;root.visible=true;universeGroup.visible=false;document.body.classList.add('compalpha-lab-active');controls.autoRotate=false;controls.enabled=true;controls.minDistance=.22;controls.maxDistance=8000;camera.clearViewOffset();camera.zoom=1;camera.updateProjectionMatrix();camera.position.set(1,-1,.75);controls.target.set(0,0,0);
    if(!engine&&!initializing)reset();else if(engine){build();draw();syncUi();fit();readout(true);}post();lastNow=0;acc=0;stepsPeriod=0;rateStart=0;
  }
  function leave(){
    if(!active)return;if(autoRunning)autoPool.pause();active=false;root.visible=false;lastNow=0;acc=0;post();document.body.classList.remove('compalpha-lab-active');if(!saved)return;
    universeGroup.visible=saved.universe;camera.position.copy(saved.position);controls.target.copy(saved.target);camera.zoom=saved.zoom;controls.minDistance=saved.min;controls.maxDistance=saved.max;controls.autoRotate=saved.auto;controls.enabled=saved.enabled;
    if(saved.view)camera.setViewOffset(saved.view.fullWidth,saved.view.fullHeight,saved.view.offsetX,saved.view.offsetY,saved.view.width,saved.view.height);else camera.clearViewOffset();camera.updateProjectionMatrix();camera.lookAt(controls.target);controls.update();saved=null;
  }
  function frame(now){
    if(!active||!engine)return;if(!points){build();draw();}
    if(!paused&&!worker){if(lastNow)acc=Math.min(.08,acc+Math.max(0,Math.min(.10,(now-lastNow)/1000))*speed);let steps=0,start=performance.now();while(acc>=engine.dt&&steps<8&&(steps===0||performance.now()-start<8)){engine.step();acc-=engine.dt;steps++;stepsPeriod++;}if(steps)draw();}lastNow=now;readout();
  }
  function updateAutoDetail(){
    const r=autoResults.find(x=>String(x.id)===autoSelected),detail=$('labAutoDetail');
    $('labAutoShow').disabled=$('labAutoReplay').disabled=!r;
    if(!r){detail.textContent='Search first to obtain reproducible results.';return;}
    const p=r.recipe,b=r.best;
    detail.textContent='Seed '+p.seed+' · snapshot '+(b.step/100).toFixed(0)+' s\n'+
      'Attractive '+p.A+'% · Repulsive '+p.R+'%\nRange '+p.L.toFixed(2)+' DM · Pressure '+p.P+'%\nTarget '+p.radius.toFixed(2)+' DM'+(p.staged?' · 8 s repulsion first':'')+
      '\nGeometry error '+(b.error*100).toFixed(2)+'% · Radius '+b.radius.toFixed(3)+' DM\nEdges '+b.edges+'/24 · Four-neighbor vertices '+b.neighbors+'/12\nFace triads '+b.triads+'/4 · Same circulation '+b.coherentTriads+'/4\n'+
      '120 s confined shell: '+(r.confinedStable?'Yes':'No')+' · Full: '+(r.confinedFull?'Yes':'No')+'\nPressure-free shell: '+(r.releaseStable?'Yes':'No')+' · Full: '+(r.releaseFull?'Yes':'No');
  }
  function updateAuto(m){
    autoRunning=m.running;autoPausing=m.pausing;autoResults=m.results;const sel=$('labAutoCandidate');
    if(!autoResults.some(x=>String(x.id)===autoSelected))autoSelected=autoResults.length?String(autoResults[0].id):'';
    const signature=autoResults.map(r=>r.id).join(',');
    const options=autoResults.map((r,i)=>new Option((i+1)+'. '+(r.releaseFull?'Full · released':r.confinedFull?'Full · confined':r.confinedStable?'Confined shell':r.best.match?'Cuboctahedral':'Near geometry')+' · '+(r.best.error*100).toFixed(2)+'% · '+r.best.triads+'/4 AT',String(r.id)));
    if(signature!==autoOptionSignature){sel.replaceChildren(...(options.length?options:[new Option('No results yet','')]));autoOptionSignature=signature;}sel.value=autoSelected;sel.disabled=!options.length;
    $('labAutoRun').textContent=autoPausing?'Pausing…':autoRunning?'Pause search':m.completed?'Resume search':'Start search';
    $('labAutoRun').disabled=autoPausing;$('labAutoRun').classList.toggle('active',autoRunning);$('labAutoLimit').disabled=$('labAutoWorkers').disabled=autoRunning||autoPausing;
    $('labAutoStatus').textContent=(autoPausing?'Pausing':autoRunning?'Searching':m.reason||'Ready')+' · '+m.completed.toLocaleString('en-US')+' trials\nCuboctahedral: '+m.cubes+' · Confined: '+m.confined+'\nFull confined: '+m.full+' · Full released: '+m.released+'\n'+
      (autoRunning||autoPausing?m.workers+' CPU worker'+(m.workers===1?'':'s')+' · '+m.inFlight+' queued/in progress'+(m.failed?' · '+m.failed+' failed':'')+'\n':'')+
      (m.runRate>0?m.runRate.toFixed(1)+' trials/min (this run) · ':m.elapsed>0?(m.completed*60/m.elapsed).toFixed(1)+' trials/min (overall avg) · ':'')+Math.floor(m.elapsed)+' s total';
    updateAutoDetail();
    const save={completed:m.completed,cubes:m.cubes,confined:m.confined,full:m.full,released:m.released,results:m.results,elapsed:m.elapsed,nextId:m.nextId,seedSalt:m.seedSalt};
    try{localStorage.setItem(autoStorageKey,JSON.stringify(save));}catch(e){}
  }
  const autoWorkerSource='const IC_DIAMETERS='+JSON.stringify(IC_DIAMETERS)+';\n'+[createCompalphaLabEngine,meronicSeededRandom,assessMetalphaSearch,metalphaSearchRank].map(f=>f.toString()).join(';\n')+';\n('+metalphaSearchWorkerMain.toString()+')();';
  const autoPool=createMetalphaSearchPool(()=>{
    const url=URL.createObjectURL(new Blob([autoWorkerSource],{type:'text/javascript'}));
    try{return new Worker(url);}finally{URL.revokeObjectURL(url);}
  },updateAuto);
  function selectedCPUWorkers(){return $('labAutoWorkers').value==='auto'?defaultCPUWorkers:Number($('labAutoWorkers').value)||1;}
  const workerPicker=$('labAutoWorkers');
  workerPicker.replaceChildren(new Option('Auto · '+defaultCPUWorkers+' worker'+(defaultCPUWorkers===1?'':'s'),'auto'),...Array.from({length:maxCPUWorkers},(_,i)=>new Option((i+1)+' worker'+(i?'s':''),String(i+1))));
  $('labAutoCpuInfo').textContent=reportedCPU+' logical processor'+(reportedCPU===1?'':'s')+' reported. Auto uses up to 8 and reserves one when possible.';
  try{const choice=localStorage.getItem(autoStorageKey+'-workers');if([...workerPicker.options].some(o=>o.value===choice))workerPicker.value=choice;}catch(e){}
  workerPicker.onchange=()=>{try{localStorage.setItem(autoStorageKey+'-workers',workerPicker.value);}catch(e){}};
  function replayAuto(fast){
    const r=autoResults.find(x=>String(x.id)===autoSelected);if(!r)return;
    if(!ensureWorker()){$('labAutoDetail').textContent='Replay unavailable: the physics worker could not start.';return;}
    count=12;const p=r.recipe;pressure=p.P;target=p.radius;attraction=p.staged?0:p.A;repulsion=p.R;repulsionRange=p.L;
    $('labCount').value='12';$('labPressure').value=String(pressure);$('labRadius').value=String(target);
    engine=null;pending=false;clearScan(fast?'Reconstructing exact snapshot from seed…':'Replaying from the original random scatter…');selection=[];candidate=null;$('labSelection').textContent='No selection';
    paused=false;autoReplayActive=true;autoReplayRecord=r;initializing=true;serial++;build();points.count=0;axes.geometry.setDrawRange(0,0);edges.geometry.setDrawRange(0,0);boundary.visible=false;overview.forEach(o=>o.visible=false);detail.forEach(o=>o.visible=false);syncUi();
    $('labStats').textContent=fast?'Reconstructing 12 Cα…':'Replaying 12 Cα…';
    worker.postMessage({type:'replay',id:serial,result:r,fast,speed,paused:!active});
  }
  $('labAutoRun').onclick=()=>{
    if(autoPausing)return;
    if(autoRunning){autoPool.pause();return;}
    if(!autoReplayActive)setPaused(true);
    autoPool.start(selectedCPUWorkers(),Number($('labAutoLimit').value));
  };
  $('labAutoReset').onclick=()=>{autoSelected='';autoPool.reset();};
  $('labAutoCandidate').onchange=e=>{autoSelected=e.target.value;updateAutoDetail();};
  $('labAutoShow').onclick=()=>replayAuto(true);$('labAutoReplay').onclick=()=>replayAuto(false);
  try{
    const saved=JSON.parse(localStorage.getItem(autoStorageKey)||'null');
    if(saved&&Number.isSafeInteger(saved.completed)&&saved.completed>=0&&Array.isArray(saved.results)&&saved.results.every(r=>r.recipe&&r.best&&Number.isFinite(r.best.coherentTriads))){
      autoPool.restore(saved);
    }else updateAuto(autoPool.snapshot());
  }catch(e){updateAuto(autoPool.snapshot());}
  $('labCount').oninput=()=>syncUi();$('labScatter').onclick=reset;$('labRun').onclick=()=>setPaused(!paused);$('labFit').onclick=()=>fit();$('labScan').onclick=scan;
  $('labSpeed').oninput=e=>{speed=Number(e.target.value);post();syncUi();};$('labPressure').oninput=e=>{pressure=Number(e.target.value);physicsControl();syncUi();draw();readout(true);};$('labRadius').oninput=e=>{target=Number(e.target.value);physicsControl();syncUi();draw();readout(true);};
  function changeIG(a,r,range){attraction=a;repulsion=r;repulsionRange=range;physicsControl();syncUi();readout(true);}
  $('labAttraction').oninput=e=>changeIG(Number(e.target.value),repulsion,repulsionRange);
  $('labRepulsion').oninput=e=>changeIG(attraction,Number(e.target.value),repulsionRange);
  $('labRepulsionRange').oninput=e=>changeIG(attraction,repulsion,Number(e.target.value));
  $('labRepulsionOnly').onclick=()=>changeIG(0,100,2);
  $('labPreviousIG').onclick=()=>changeIG(100,100,0);
  $('labNeighbor').oninput=e=>{cutoff=Number(e.target.value);if(scanResult)clearScan('Neighbor distance changed. Scan again.');syncUi();};
  $('labCandidate').onchange=e=>{const c=e.target.value!==''?scanResult?.candidates[Number(e.target.value)]:null;setSelection(c?c.indices:[],c);};
  $('labFocus').onclick=()=>fit(true);$('labClear').onclick=()=>{$('labCandidate').value='';setSelection([]);};
  ['labAxes','labBoundary','labAllCI','labSelectedCI','labHideOthers'].forEach(id=>$(id).onchange=()=>draw());document.querySelectorAll('.lab-ci-toggle').forEach(cb=>cb.onchange=()=>draw());
  renderer.domElement.addEventListener('pointerdown',e=>{if(active&&e.button===0)pointerStart={x:e.clientX,y:e.clientY,id:e.pointerId};});
  renderer.domElement.addEventListener('pointerup',e=>{const down=pointerStart;pointerStart=null;if(!active||!points||!down||down.id!==e.pointerId||Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)return;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObject(points,false)[0];if(hit&&visibleIds[hit.instanceId]!==undefined){$('labCandidate').value='';setSelection([visibleIds[hit.instanceId]]);}});
  renderer.domElement.addEventListener('pointercancel',()=>pointerStart=null);
  return {root,enter,leave,frame,invalidate,fit,get active(){return active;}};
})();
window.compalphaLab=compalphaLab;

// polarity removed
function animate(now = performance.now()){
  requestAnimationFrame(animate);
  bodyEditor.frame();
  metalphaAssembly.frame(now);
  compalphaLab.frame(now);
  updateMagnetGravityFrame(now);
  advanceBuildInteraction(now);
  if (magnetGravity.active) {
    const elapsed=Math.min(100,Math.max(0,now-(magnetGravity.lastOrbitTime ?? now)));
    magnetGravity.lastOrbitTime=now;
    controls.autoRotateSpeed=1.2*elapsed/(1000/60);
  }
  if(!compalphaLab.active && !metalphaAssembly.active && !magnetGravity.active && window.autoRotate && !scriptPlaybackActive) {
    if (comparisonMode) comparisonVariantRoots.forEach(root => { root.rotation.y += rotateSpeed; });
    else universeGroup.rotation.y += rotateSpeed;
  }
  // === DANÇA ===
  if(danceEnabled && !compalphaLab.active && !metalphaAssembly.active && !magnetGravity.active){
    danceTime += 0.016; // ~60fps * freq via compute
    // Atualiza geometrias com nova posição dançante
    updateLocalGeometries();
  }

    if (riRunning && !compalphaLab.active && !metalphaAssembly.active && !magnetGravity.active) {
    riAnimatedCircles.forEach(circle => {
      if (!circle.visible || !circle.userData.ri) return;
      const state = circle.userData.ri;
      state.phase += riRotationSpeed * state.direction;
      if (state.dashGroup) {
        state.dashGroup.rotation.z = state.phase;
      }
    });
  }
  if (comparisonMode) comparisonControls[comparisonActiveView]?.update();
  else {
    if(pairMode && !compalphaLab.active && !metalphaAssembly.active && !magnetGravity.active && !bodyEditor.active) controls.target.set(0,0,0);
    controls.update();
  }

  syncEnergyCILines();
  const recordingActive = Boolean(activeRecordingProfile && recordingRenderer);
  // Feed the encoder first. While recording, the on-screen preview is reduced
  // to 10 fps so the dedicated 1440p/portrait renderer keeps the full budget.
  if (recordingActive) renderRecordingFrame(now);
  const previewInterval = recordingActive ? 1000 / activeRecordingProfile.previewFps : 0;
  if (!recordingActive || now - lastRecordingPreviewTime >= previewInterval) {
    lastRecordingPreviewTime = now;
    if (comparisonMode) {
      syncComparisonCameraState();
      renderComparisonWorkspace();
      renderCinematicOverlay(renderer, window.innerWidth, window.innerHeight);
    } else renderSceneWithCinematicOverlay(renderer, camera, window.innerWidth, window.innerHeight);
  }
}
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (metalphaAssembly.active) metalphaAssembly.fit(true);
  if (magnetGravity.active) fitMagnetGravityCamera();
});

let zoomedOut = false;
let zoomAnimationFrame=null;
let openingCameraSequence = null;

function stopOpeningCameraSequence() {
  if (!openingCameraSequence) return;
  openingCameraSequence.active = false;
  cancelAnimationFrame(openingCameraSequence.frame);
  openingCameraSequence = null;
  camera.clearViewOffset();
  document.removeEventListener('pointerdown', stopOpeningCameraSequence, true);
  document.removeEventListener('wheel', stopOpeningCameraSequence, true);
  document.removeEventListener('keydown', stopOpeningCameraSequence, true);
  document.removeEventListener('visibilitychange', resetOpeningCameraClock);
  window.removeEventListener('tuidg-tab-activity', resetOpeningCameraClock);
  window.removeEventListener('resize', updateOpeningCameraOnResize);
}

function resetOpeningCameraClock() {
  if (openingCameraSequence) openingCameraSequence.lastTime = 0;
}

function updateOpeningCameraOnResize() {
  const sequence = openingCameraSequence;
  if (!sequence?.active) return;
  sequence.startDistance = sequence.getStartDistance();
  if (sequence.phase === 'hold') {
    camera.position.copy(sequence.target).addScaledVector(sequence.direction, sequence.startDistance);
    controls.update();
  }
}

function startOpeningCameraSequence() {
  // Keep the Builder's original close view as the endpoint of this introduction.
  // Both endpoints look at the true center, regardless of the control panel.
  const finalPosition = camera.position.clone();
  const finalTarget = getMetalphaCenter();
  const direction = finalPosition.clone().sub(finalTarget).normalize();
  // In this renderer a toroidal IC extends twice its geometry radius from
  // its Alpha Axis.  Fit the complete ExC envelope to the visible height.
  const outerRadius = currentDistance + 2 * LAYER_DEFS[5].r;
  const getStartDistance = () => {
    const halfFov = THREE.MathUtils.degToRad(camera.fov) / 2;
    return outerRadius / Math.sin(halfFov) * 1.025;
  };
  const startDistance = getStartDistance();
  const finalDistance = finalPosition.distanceTo(finalTarget);
  camera.clearViewOffset();
  controls.target.copy(finalTarget);
  camera.position.copy(finalTarget).addScaledVector(direction, startDistance);
  camera.lookAt(finalTarget);
  controls.update();

  const sequence = {active: true, frame: 0, phase: 'hold', elapsed: 0, lastTime: 0,
    target: finalTarget, direction, startDistance, getStartDistance};
  openingCameraSequence = sequence;
  document.addEventListener('pointerdown', stopOpeningCameraSequence, true);
  document.addEventListener('wheel', stopOpeningCameraSequence, true);
  document.addEventListener('keydown', stopOpeningCameraSequence, true);
  document.addEventListener('visibilitychange', resetOpeningCameraClock);
  window.addEventListener('tuidg-tab-activity', resetOpeningCameraClock);
  window.addEventListener('resize', updateOpeningCameraOnResize);

  function step(now) {
    if (!sequence.active) return;
    sequence.elapsed += sequence.lastTime ? Math.max(0, now - sequence.lastTime) : 0;
    sequence.lastTime = now;
    if (sequence.phase === 'hold' && sequence.elapsed >= 3000) {
      sequence.phase = 'zoom';
      sequence.elapsed = 0;
    }
    if (sequence.phase === 'zoom') {
      const progress = Math.min(sequence.elapsed / 3600, 1);
      const eased = progress < .5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      // Geometric distance interpolation makes each IC scale pass smoothly.
      const distance = sequence.startDistance * Math.pow(finalDistance / sequence.startDistance, eased);
      camera.position.copy(finalTarget).addScaledVector(direction, distance);
      controls.target.copy(finalTarget);
      controls.update();
      if (progress === 1) {
        camera.position.copy(finalPosition);
        controls.target.copy(finalTarget);
        controls.update();
        stopOpeningCameraSequence();
        return;
      }
    }
    sequence.frame = requestAnimationFrame(step);
  }
  sequence.frame = requestAnimationFrame(step);
}

document.getElementById('zoomIMCExC').addEventListener('click', () => {
  const startPos = camera.position.clone();
  const startTarget = controls.target.clone();
  if(zoomAnimationFrame)cancelAnimationFrame(zoomAnimationFrame);
  const pose=getStructureCameraTarget(zoomedOut?0:5);
  const endPos=pose.position;
  const duration = 3600;
  const startTime = performance.now();

  function animateZoom(now) {
    const t = Math.min((now - startTime) / duration, 1);
    const ease = t < 0.5 ? 2*t*t : -1 + (4 - 2*t)*t;
    camera.position.lerpVectors(startPos, endPos, ease);
    controls.target.lerpVectors(startTarget, pose.target, ease);
    controls.update();
    if (t < 1) zoomAnimationFrame=requestAnimationFrame(animateZoom);
    else zoomAnimationFrame=null;
  }
  zoomAnimationFrame=requestAnimationFrame(animateZoom);
  zoomedOut = !zoomedOut;
  document.getElementById('zoomIMCExC').textContent = zoomedOut ? 'ExC → IMC' : 'IMC → ExC';
});

let layoutFrame=null;
function refreshPresentationFrame(){
  if(layoutFrame)cancelAnimationFrame(layoutFrame);
  layoutFrame=requestAnimationFrame(()=>{
    if(pairMode && !window.compalphaLab?.active && !window.metalphaAssembly?.active && !pairTransitionAnimation && !scriptPlaybackActive)fitPairCamera(pairCameraAllLayers);
  });
}
// Overlay changes do not move or zoom the pair. Reframe only on viewport resize.
window.addEventListener('resize',refreshPresentationFrame);
syncPairUI();
if(cinemaMode){
  let cinemaGrowthPose=null;
  // Film-only cache: the real native model is built just once, including all
  // six CI layers. Each prefix of the Builder's balanced growth plan retains
  // its exact canonical docking positions and orientations.
  let flightCache=null;
  const geometricLerp=(a,b,t)=>a*Math.pow(b/a,t);
  function prepareFlight(count=21,meridians=12,axes=false){
    cinemaGrowthMode=true;cinemaFlightMode=true;
    currentMeronCount=count;currentInterMeronDist=0;
    // The revised cut builds only the needed tier (9, 21, or 69); every
    // visible CI uses the requested native 18-meridian geometry.
    currentMeridians=meridians;riRunning=false;triadSeparationAmount=0;
    metalphaTriadVisible=[true,true,true,true];atStructuresVisible=true;
    document.querySelectorAll('.layer-toggle').forEach(cb=>cb.checked=true);
    document.getElementById('showVectors').checked=axes;
    document.getElementById('showLabels').checked=false;
    document.getElementById('showEdges').checked=true;
    document.getElementById('showFaces').checked=true;
    document.getElementById('showTriades').checked=true;
    buildUniverse();universeGroup.visible=true;
    camera.zoom=1;camera.clearViewOffset();camera.updateProjectionMatrix();
    universeGroup.updateMatrixWorld(true);
    const poses=meronGroups.map(g=>g.position.clone()),seen=new Set(),duplicates=[],bounds=[],box=new THREE.Box3();
    const key=p=>[p.x,p.y,p.z].map(x=>Math.round(x*1e5)).join(':');
    meronGroups.forEach(g=>{
      const repeated=[];
      g.userData.localComps.forEach(comp=>{
        const p=comp.getWorldPosition(new THREE.Vector3()),k=key(p);
        repeated.push(seen.has(k));seen.add(k);box.expandByPoint(p);
      });
      duplicates.push(repeated);
      const sphere=box.getBoundingSphere(new THREE.Sphere());
      bounds.push({center:sphere.center.clone(),radius:sphere.radius});
    });
    flightCache={poses,duplicates,bounds,layer:-1,count,meridians,axes};
  }
  function sampleFlight(shot){
    const n=THREE.MathUtils.clamp(Math.round(shot.mass),1,shot.frontDock?69:21);
    const count=shot.frontDock?(n<=9?9:n<=21?21:69):21;
    const detail=shot.frontDock?18:12,axes=!!shot.frontDock&&shot.axes===true;
    if(!cinemaFlightMode||!flightCache||flightCache.count!==count||flightCache.meridians!==detail||flightCache.axes!==axes)prepareFlight(count,detail,axes);
    universeGroup.visible=true;
    const {pull,dock,pan}=shot.flight;
    const outer=shot.outerLayer;
    if(flightCache.layer!==outer){
      document.querySelectorAll('.layer-toggle').forEach(cb=>cb.checked=Number(cb.dataset.layer)<=outer);
      updateLayerVisibility();flightCache.layer=outer;
    }
    const {poses,duplicates,bounds}=flightCache;
    for(let i=0;i<meronGroups.length;i++){
      const g=meronGroups[i],incoming=shot.flightKind==='add'&&i===n-1;
      g.visible=i<n&&(!incoming||dock>0);
      g.position.copy(poses[i]);
      if(!g.visible)continue;
      // The arriving Metalpha is guided from its parent-facing direction.
      // At the end it is exactly in the native Builder's canonical pose.
      if(incoming&&dock<1){
        const direction=poses[i].clone().sub(poses[meronParent[i]]).normalize();
        g.position.addScaledVector(direction,currentDistance*(shot.frontDock?.85:1.25)*(1-dock));
      }
      // Shared Alpha Triads coincide at docking: draw each Alpha Point's
      // native CI geometry only once, avoiding doubled brightness.
      g.userData.localComps.forEach((c,j)=>c.visible=!duplicates[i][j]||(incoming&&dock<1));
    }
    if(shot.frontDock)return frontDockCamera(shot,n);
    const a=bounds[shot.flightKind==='add'?n-2:n-1],b=bounds[n-1];
    const center=a.center.clone().lerp(b.center,pan);
    const half=THREE.MathUtils.degToRad(camera.fov)*.5;
    const tangent=Math.tan(half)*Math.min(1,camera.aspect);
    const fit=(r,coverage)=>r/Math.sin(Math.atan(tangent*coverage));
    const close=bound=>fit(bound.radius+2*LAYER_DEFS[1].r,.60);
    const currentClose=close(b);
    const outerExtent=b.radius+2*LAYER_DEFS[outer].r;
    const approach=shot.flightKind==='add'?currentDistance*1.25:0;
    const overview=Math.max(currentClose*1.32,fit(outerExtent+approach,.90));
    const closePath=geometricLerp(close(a),currentClose,pan);
    const radius=geometricLerp(closePath,overview,pull);
    return {target:center,radius};
  }


  // The camera sees the actual receiving face, derived from the same native
  // canonical docking positions as the arriving Metalpha. It is deliberately
  // a little oblique so the joining triangle is not hidden directly behind it.
  function frontFor(child){
    const {poses}=flightCache;
    if(child<1||child>=poses.length)return new THREE.Vector3(1,.4,1).normalize();
    const out=poses[child].clone().sub(poses[meronParent[child]]).normalize();
    const tangent=new THREE.Vector3(0,1,0).cross(out);
    if(tangent.lengthSq()<1e-8)tangent.set(1,0,0).cross(out);
    tangent.normalize();
    return out.clone().addScaledVector(tangent,.39).normalize();
  }
  function turnDirection(a,b,t){
    const q=new THREE.Quaternion().setFromUnitVectors(a,b);
    return a.clone().applyQuaternion(new THREE.Quaternion().slerp(q,t)).normalize();
  }
  function aroundY(v,angle){return v.clone().applyAxisAngle(new THREE.Vector3(0,1,0),angle).normalize();}
  function frontDockCamera(shot,n){
    const {poses,bounds}=flightCache, {pull,pan,turn,orbit}=shot.flight;
    const b=bounds[n-1],kind=shot.flightKind;
    const half=THREE.MathUtils.degToRad(camera.fov)*.5,tangent=Math.tan(half)*Math.min(1,camera.aspect);
    const fit=(r,coverage)=>r/Math.sin(Math.atan(tangent*coverage));
    function focus(m,child){
      const bound=bounds[m-1],center=bound.center.clone();
      if(child>0&&child<poses.length){
        const face=poses[child].clone().add(poses[meronParent[child]]).multiplyScalar(.5);
        center.lerp(face,.20);
      }
      return {center,radius:fit(bound.radius+center.distanceTo(bound.center)+2*LAYER_DEFS[1].r,.60)};
    }
    if(kind==='add'){
      const before=focus(n-1,n-1);
      const after=focus(n,shot.endWide?-1:n);
      const front=frontFor(n-1);
      const next=shot.endWide?aroundY(front,.72):frontFor(n);
      const center=before.center.clone().lerp(after.center,pan);
      const close=geometricLerp(before.radius,after.radius,pan);
      const margin=Math.max(before.center.distanceTo(b.center),after.center.distanceTo(b.center));
      const overview=Math.max(after.radius*1.32,fit(b.radius+margin+2*LAYER_DEFS[shot.outerLayer].r,.90));
      // While dock < 1, pull, pan and turn are all exactly zero. The existing
      // nucleus stays close, stationary, and face-on. Only AFTER docking may
      // the camera retreat and turn toward the next selected face.
      return {target:center,radius:geometricLerp(close,overview,pull),
        direction:turnDirection(front,next,turn)};
    }
    if(kind==='jump'){
      const front=new THREE.Vector3(1,.52,1.08).normalize(),f=focus(n,-1);
      const overview=Math.max(f.radius*1.32,fit(b.radius+2*LAYER_DEFS[shot.outerLayer].r,.90));
      return {target:f.center,radius:geometricLerp(f.radius,overview,pull),direction:aroundY(front,orbit*1.24)};
    }
    const f=focus(1,1),front=frontFor(1);
    if(kind==='hold')return {target:f.center,radius:f.radius,direction:aroundY(front,.23*Math.sin(Math.PI*orbit))};
    const overview=Math.max(f.radius*1.32,fit(b.radius+f.center.distanceTo(b.center)+2*LAYER_DEFS[shot.outerLayer].r,.90));
    return {target:f.center,radius:geometricLerp(f.radius,overview,pull),
      direction:aroundY(front,-1.10*(1-turn))};
  }

  // Native Compare geometry for the film, without entering the interactive
  // comparison UI. Same growth plans, faces, edges, points, and Alpha axes.
  let filmIsomerCache=null;
  function prepareFilmIsomers(mass,allowSingle=false){
    if(filmIsomerCache?.mass===mass)return filmIsomerCache;
    releaseFilmIsomers();
    const varieties=getMeronicVarieties(mass,2);
    if(!varieties.length||(!allowSingle&&varieties.length!==2))throw new Error('Two distinct native Meronic isomers are required.');
    const splitScene=new THREE.Scene();
    const roots=varieties.map((variant,index)=>{
      const root=buildComparisonVariantRoot(variant,index);
      root.userData.faceGroup.visible=true;
      root.userData.edgeGroup.visible=true;
      root.userData.axisGroup.visible=true;
      splitScene.add(root);return root;
    });
    const views=roots.map((root,index)=>{
      const view=new THREE.PerspectiveCamera(52,1,.1,10000);
      view.layers.set(index+1);return view;
    });
    filmIsomerCache={mass,roots,views,splitScene,radius:Math.max(...roots.map(r=>r.userData.radius))};
    return filmIsomerCache;
  }
  function releaseFilmIsomers(){
    if(!filmIsomerCache)return;
    for(const root of filmIsomerCache.roots){
      (root.userData.ownedGeometries||[]).forEach(g=>g.dispose());
      if(root.parent)root.parent.remove(root);
      root.clear();
    }
    filmIsomerCache=null;
  }
  function renderFilmIsomers(shot,ctx,w,h){
    const model=prepareFilmIsomers(shot.mass,shot.editMode==='compare');
    model.roots.forEach(root=>root.userData.axisGroup.visible=shot.axes!==false);
    const cellWidth=Math.floor(w/2),top=Math.round(h*.235),bottom=Math.round(h*.13);
    const viewHeight=Math.max(1,h-top-bottom),inset=Math.round(w*.014);
    const viewWidth=Math.max(1,cellWidth-inset*2);
    const aspect=viewWidth/viewHeight;
    const half=THREE.MathUtils.degToRad(52)*.5;
    // The same camera distance and angles in both views make the equality
    // in count and different compact geometry directly comparable.
    const fit=model.radius/Math.sin(Math.min(half,Math.atan(Math.tan(half)*aspect)));
    const radius=fit*1.08*shot.zoom;
    const cp=Math.cos(shot.pitch),prevAutoClear=renderer.autoClear;
    const previousClear=renderer.getClearColor(new THREE.Color()).clone(),previousAlpha=renderer.getClearAlpha();
    renderer.autoClear=false;renderer.setScissorTest(false);
    renderer.setViewport(0,0,w,h);renderer.setClearColor(0x020208,1);renderer.clear(true,true,true);
    try{
      renderer.setScissorTest(true);
      model.views.forEach((view,index)=>{
        const x=(index?cellWidth:0)+inset;
        renderer.setViewport(x,bottom,viewWidth,viewHeight);
        renderer.setScissor(x,bottom,viewWidth,viewHeight);
        renderer.clear(true,true,true);
        view.aspect=aspect;view.updateProjectionMatrix();
        view.position.set(radius*cp*Math.sin(shot.yaw),radius*Math.sin(shot.pitch),radius*cp*Math.cos(shot.yaw));
        view.lookAt(0,0,0);if(shot.panX||shot.panY){const shift=new THREE.Vector3(shot.panX||0,shot.panY||0,0).multiplyScalar(radius*.7).applyQuaternion(view.quaternion);view.position.add(shift);}
        renderer.render(model.splitScene,view);
      });
      ctx.drawImage(renderer.domElement,0,0,w,h);
    }finally{
      renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);
      renderer.setClearColor(previousClear,previousAlpha);renderer.autoClear=prevAutoClear;
    }
    // Essential comparison labels are encoded into preview AND video.
    // Use native variant titles; the common scale and red axes remain on.
    const u=h/1080;
    ctx.save();ctx.textAlign='center';ctx.textBaseline='top';
    ctx.fillStyle='#4a546a';ctx.fillRect(cellWidth,Math.round(h*.165),Math.max(1,Math.round(u*1.5)),Math.round(h*.67));
    model.roots.forEach((root,index)=>{
      const x=(index+.5)*cellWidth;
      const variant=root.userData.variant;
      ctx.fillStyle='#eef4ff';ctx.font='600 '+Math.round(30*u)+'px system-ui';
      ctx.fillText('Isomer '+variant.letter,x,h*.165,cellWidth*.9);
      ctx.fillStyle='#9ab5cf';ctx.font=Math.round(21*u)+'px system-ui';
      ctx.fillText(shot.mass+' Metalphas · '+variant.sourceLabel,x,h*.201,cellWidth*.92);
    });
    if(model.roots.length===1){ctx.fillStyle='#aec5d9';ctx.font=Math.round(24*u)+'px system-ui';ctx.fillText('No second native isomer',cellWidth*1.5,h*.5,cellWidth*.9);}
    ctx.restore();
  }

  // Declarative Studio shots use the same native construction and CI meshes.
  let editableMode=null,editStructure=null,magnetDiffuse=null,bodyStateKey='';
  function editedGrowth(shot){
    const n=shot.mass,count=Math.max(n,shot.capacity||n),detail=shot.meridians;
    if(!cinemaFlightMode||!flightCache||flightCache.count!==count||flightCache.meridians!==detail||flightCache.axes!==shot.axes)prepareFlight(count,detail,shot.axes);
    const layerKey='editor:'+shot.layers.join(',');
    if(flightCache.layer!==layerKey){
      document.querySelectorAll('.layer-toggle').forEach(cb=>cb.checked=shot.layers.includes(+cb.dataset.layer));
      updateLayerVisibility();flightCache.layer=layerKey;
    }
    const {poses,duplicates,bounds}=flightCache;
    const dock=shot.arrival?.progress??1;
    meronGroups.forEach((g,i)=>{
      const incoming=i===n-1&&shot.arrival&&n>1;
      g.visible=i<n&&(!incoming||dock>0);g.position.copy(poses[i]);
      if(incoming&&dock<1)g.position.addScaledVector(poses[i].clone().sub(poses[meronParent[i]]).normalize(),currentDistance*(1-dock));
      g.userData.localComps.forEach((c,j)=>c.visible=!duplicates[i][j]||(incoming&&dock<1));
      g.userData.faceGroup.visible=shot.faces;g.userData.edgeGroup.visible=shot.edges;g.userData.triadeGroup.visible=shot.triads;
    });
    const b=bounds[n-1],a=bounds[Math.max(0,n-2)],center=shot.arrival?a.center.clone().lerp(b.center,dock):b.center.clone();
    const bound=shot.arrival?THREE.MathUtils.lerp(a.radius,b.radius,dock):b.radius;
    const extent=shot.layers.length?2*LAYER_DEFS[Math.max(...shot.layers)].r:1;
    const tangent=Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*Math.min(1,camera.aspect);
    return {target:center,radius:(bound+extent+0.1)/Math.sin(Math.atan(tangent*.82))};
  }
  function editedStructure(shot){
    if(editStructure!==shot.mass||!cinemaGrowthMode){
      cinemaFlightMode=false;flightCache=null;cinemaGrowthMode=true;currentMeronCount=shot.mass;currentInterMeronDist=0;
      document.querySelectorAll('.layer-toggle').forEach(cb=>cb.checked=false);
      document.getElementById('showLabels').checked=false;buildUniverse();editStructure=shot.mass;
      const pose=getCurrentStructureCameraPose();cinemaGrowthPose={target:pose.target.clone(),radius:pose.position.distanceTo(pose.target)};
    }
    for(const k of ['Vectors','Faces','Edges','Triades'])document.getElementById('show'+k).checked=shot[{Vectors:'axes',Faces:'faces',Edges:'edges',Triades:'triads'}[k]];
    updateVectorVisibility();meronGroups.forEach(g=>{g.userData.faceGroup.visible=shot.faces;g.userData.edgeGroup.visible=shot.edges;g.userData.triadeGroup.visible=shot.triads;});
    universeGroup.visible=true;return cinemaGrowthPose;
  }
  function editedMagnet(shot){
    if(!magnetGravity.active)setMagnetGravityMode(true);
    if(!magnetDiffuse)magnetDiffuse=magnetGravity.axes.map((a,i)=>{
      const y=2*((i*.61803398875+.23)%1)-1,phi=i*2.39996322973,r=Math.sqrt(1-y*y);
      return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(r*Math.cos(phi),y,r*Math.sin(phi)));
    });
    magnetGravity.transition=null;magnetGravity.gap=shot.gap;positionMagnetGravity();
    magnetGravity.axes.forEach((a,i)=>{if(shot.mode==='aligned')a.ca.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(0,i<24?1:-1,0));else a.ca.quaternion.copy(magnetDiffuse[i]);});
    magnetGravity.ciMaterial.uniforms.globalOpacity.value=shot.opacity;
    magnetGravity.bodies.forEach(b=>{b.shellMaterial.opacity=shot.bodyOpacity;b.edgeMaterial.opacity=Math.min(1,shot.bodyOpacity*1.5);});
    fitMagnetGravityCamera();return {target:new THREE.Vector3(),radius:camera.position.length()};
  }
  function editedBodies(shot){
    const b=window.meronicBodyEditor;if(!b.active){b.enter();bodyStateKey='';}
    const key=[shot.gap,shot.opacity,shot.exOpacity,shot.bodyOpacity,shot.circles].join(':');
    if(bodyStateKey!==key){
      b.select(null);b.bodies[0].group.position.set(0,24,-(shot.gap+4)/2);b.bodies[1].group.position.set(0,24,(shot.gap+4)/2);
      document.getElementById('be-ci-opacity').value=shot.opacity;document.getElementById('be-ci-opacity').oninput();
      document.getElementById('be-exc-opacity').value=shot.exOpacity;document.getElementById('be-exc-opacity').oninput();
      document.getElementById('be-exc').checked=shot.circles;document.getElementById('be-grid').checked=false;document.getElementById('be-grid').onchange();
      b.bodies.forEach(x=>x.shell.material.opacity=shot.bodyOpacity);b.update();bodyStateKey=key;
    }
    return {target:new THREE.Vector3(0,24,0),radius:Math.max(100,(shot.gap+60)*1.4)};
  }
  window.MeronicCinema = {
    renderAt(shot,ctx){
      const w=ctx.canvas.width,h=ctx.canvas.height;
      if(renderer.domElement.width!==w||renderer.domElement.height!==h){
        renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();
      }
      const mode=shot.editMode||null;
      if(mode!==editableMode){
        if(magnetGravity.active)setMagnetGravityMode(false);
        if(window.meronicBodyEditor?.active)window.meronicBodyEditor.leave();
        if(metalphaAssembly.active)metalphaAssembly.leave();
        cinemaFlightMode=false;flightCache=null;cinemaGrowthMode=false;editStructure=null;currentMeridians=36;editableMode=mode;
      }
      if(shot.isomerComparison||mode==='compare'){
        renderFilmIsomers(shot,ctx,w,h);return;
      }
      releaseFilmIsomers();
      let baseRadius,target,direction;
      if(mode==='growth'){const p=editedGrowth(shot);target=p.target;baseRadius=p.radius;}
      else if(mode==='structure'){const p=editedStructure(shot);target=p.target;baseRadius=p.radius;}
      else if(mode==='magnet'){const p=editedMagnet(shot);target=p.target;baseRadius=p.radius;}
      else if(mode==='bodies'){const p=editedBodies(shot);target=p.target;baseRadius=p.radius;}
      else if(mode==='assembly'){
        const n=shot.count,arrival=shot.arrival;
        baseRadius=metalphaAssembly.cinemaSample({...shot,from:arrival?Math.max(1,arrival.from):n,count:n,phase:arrival?.progress??1,completeSurface:n===12&&shot.faces,surfaceOpacity:n===12&&shot.faces?1:0});
        target=new THREE.Vector3();
      }
      else if(shot.growthFlight&&shot.flight){
        if(metalphaAssembly.active)metalphaAssembly.leave();
        const pose=sampleFlight(shot);target=pose.target;baseRadius=pose.radius;direction=pose.direction;
      }else if(shot.mass){
        if(metalphaAssembly.active)metalphaAssembly.leave();
        const wasFlight=cinemaFlightMode;cinemaFlightMode=false;
        if(wasFlight){flightCache=null;currentMeridians=36;}
        const mass=THREE.MathUtils.clamp(Math.round(shot.mass),1,MAX_MERON_COUNT);
        if(wasFlight||!cinemaGrowthMode||mass!==currentMeronCount){
          cinemaGrowthMode=true;
          currentMeronCount=mass;currentInterMeronDist=0;
          document.querySelectorAll('.layer-toggle').forEach(cb=>cb.checked=false);
          document.getElementById('showVectors').checked=false;
          document.getElementById('showLabels').checked=false;
          document.getElementById('showEdges').checked=true;
          document.getElementById('showFaces').checked=true;
          buildUniverse();universeGroup.visible=true;
          const pose=getCurrentStructureCameraPose();
          cinemaGrowthPose={target:pose.target.clone(),radius:pose.position.distanceTo(pose.target)};
        }
        target=cinemaGrowthPose.target;baseRadius=cinemaGrowthPose.radius;
      }else{
        if(cinemaFlightMode){
          cinemaFlightMode=false;flightCache=null;cinemaGrowthMode=false;
          currentMeridians=36;currentMeronCount=1;
          buildUniverse();
        }
        baseRadius=metalphaAssembly.cinemaSample(shot);target=new THREE.Vector3();
      }
      const radius=baseRadius*shot.zoom;
      // For front docking, the editable camera controls are offsets around
      // the native face direction; older shots keep their original angles.
      const yaw=direction?Math.atan2(direction.x,direction.z)+shot.yaw:shot.yaw;
      const pitch=direction?THREE.MathUtils.clamp(Math.asin(direction.y)+shot.pitch,-1.52,1.52):shot.pitch;
      const cp=Math.cos(pitch);
      controls.target.copy(target);
      camera.position.set(radius*cp*Math.sin(yaw),radius*Math.sin(pitch),radius*cp*Math.cos(yaw)).add(target);
      camera.lookAt(controls.target);
      if(shot.panX||shot.panY){
        const shift=new THREE.Vector3(shot.panX||0,shot.panY||0,0).multiplyScalar(radius*.7).applyQuaternion(camera.quaternion);
        camera.position.add(shift);controls.target.add(shift);camera.lookAt(controls.target);
      }
      syncEnergyCILines();
      if(mode==='growth')energyCIMaterialCache.forEach(mat=>{if(mat)mat.uniforms.lineOpacity.value*=shot.opacity;});
      // Fade the native ribbon shaders, never scale the geometry. syncEnergyCI-
      // Lines resets their base opacity on every frame, including subsequent shots.
      if(shot.ciExpansion&&shot.reveal)energyCIMaterialCache.forEach((mat,i)=>{
        if(mat)mat.uniforms.lineOpacity.value*=shot.reveal.opacity[i%LAYER_DEFS.length];
      });
      renderer.render(scene,camera);
      ctx.drawImage(renderer.domElement,0,0,w,h);
    }
  };
}else{
  startOpeningCameraSequence();
  // The first rendered frame must already show the centered ExC overview.
  animate();
}
