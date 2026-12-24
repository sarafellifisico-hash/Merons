# Cinematic Studio
Open `simulator/studio/` in the deployed GitHub Pages site. Select a native scene, edit shot durations, adjust camera distance and orbit, preview, then export a silent clip. The browser chooses MP4 if supported, otherwise WebM. Keep the tab visible during export; encoding is real-time, not a guaranteed offline frame-perfect render. HD is recommended on slower devices. Diagrams have no 3D camera controls.

The studio requests `?cinema=1` on the original integrated scene documents. Each scene exposes a narrowly scoped `MeronicCinema.renderAt(shot, context)` only in this mode. The output consists of the original renderers' canvas frames plus optional English editorial captions. Ordinary simulator controls, geometry, physics, and original root-level standalone files are unchanged. The guided Metalpha sequence is an explanatory construction, not a simulation of spontaneously occurring assembly.

No audio is generated or added; narration can be synchronized in a later editing stage. WebGL is required for Rotating Interaction and Build a Metalpha; the diagrams are a native 2D alternative.
