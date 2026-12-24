# TUIDG — Meronic Simulator

A parallel, modular implementation of the Meronic Model simulators. The six original root HTML files and the existing index remain unchanged.

## Entry point and source of truth

- `index.html`: unified English workspace and direct hash links for all eight views.
- `core/meronic-core.js`: renderer-independent definitions of the six CI families, reference diameters, distance scales, horn torus sampling, cuboctahedron topology, RI layer profiles and 2D tangent circle centers. Update common geometry here, not in each scene.
- `core/app.js`, `core/app.css`: one navigation, lifecycle, fullscreen and optional recording controller.
- `core/scene-bridge.js`: same-origin messages to pause inactive renderers, navigate Builder workspaces, and transfer keyboard shortcuts.
- `core/mobile-controls.css`: the existing shared mobile stylesheet captured from the root; `core/scene.css` adds shared control accessibility.
- `scenes/`: each established simulation split into HTML, scene logic and scene CSS. These are the current integrated scene sources. `vendor/` holds the original embedded Builder dependencies (Three.js r128, OrbitControls, Tailwind), now cacheable separately. The existing Cyclic Interaction r134 and Cyclic Current r180 dependencies retain their original upstream URLs.
- `tests/geometry.test.cjs`: numeric regression test; `node tests/geometry.test.cjs`.

## Compatibility & design

Renderer contexts intentionally remain isolated (same-origin iframe per original engine); this avoids global-name conflicts and supports different Three.js generations without rewriting the physics. Each scene actually consumes the shared kernel, rather than simply linking to the original standalone pages. Inactive scenes are lazy-loaded once and receive a pause message; use **More → Release inactive scenes** to unload their resources (their state is lost). The original scene's unit conversions, meridian counts, display shades, approximations, and geometry-specific design choices are retained. Builder face and triad indices remain unchanged. Geometry data now uses typed arrays for shared mesh-generation hot paths instead of allocating new vectors per point. No changes to model equations or interpretation are intended.

Direct links: #builder, #magnetism-gravity, #body-editor, #rotating, #cyclical, #diagrams, #double-slit, #current. The Builder's Compare, Forces, Metalpha Assembly, Assembly Lab, Interaction, View and Capture controls remain available inside the original Builder workspace.

Capture: the unified Record button uses the browser's screen/tab capture permission. Select the current simulator tab and stop via the toolbar. Video format depends on browser; for high-resolution renderer-only capture use the original Builder Capture mode. Ctrl+Right pauses/resumes the current scene, or pauses/resumes the active shared recording; Ctrl+Down stops shared recording. Builder-specific configurable shortcuts retain priority unless a shared recording is active. Restart and release ask for confirmation before resetting scene state. Internet is still necessary for the original external dependencies in some scenes; this is not the optional fully offline single-file edition.

For future development, modify the modular files here, test the eight routes and use the original root files as an independent fallback. If the browser cannot initialize WebGL, the workspace shows a clear diagnostic and offers links to the two non-WebGL scenes. No scientific claims are established by the numerical tests; they check geometry equivalence only.

## Source snapshot
Root commit: 09578d2a20839b3a1433a34ca62fb47b662f3b6c.
