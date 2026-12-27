# Orbital rendering

Orbital tries WebGPU when the browser exposes it on desktop. Devices with a
coarse primary pointer prefer WebGL 2 to keep cabin memory lower and allow
context restoration in place. The Graphics panel shows the active API.
Use `?renderer=webgl` to select the original WebGL 2 path
or `?renderer=webgpu` to require WebGPU while debugging. Serve the app
over HTTPS or localhost for WebGPU.

Automatic selection falls back to WebGL if the adapter, device, shader
translator or presentation context cannot start. If the canvas fails to
provide a frame, the GPU queue rejects a submission or the device is lost,
the app reloads with WebGL explicitly selected. This avoids a retry loop
and resets the current flight. A forced WebGPU start reports failures,
with a WebGL retry button on the loading screen. Device loss always
triggers recovery.

## How frames reach the GPU

Three r188's `WebGLRenderer` prepares the scene and material commands. On
the WebGPU path it receives `WebGPUContext`, a simulator-specific command
adapter. The only graphics context created for the flight canvas is a
`GPUCanvasContext`. The browser runs WGSL through native WebGPU pipelines.
This keeps the existing Three shader chunks, material hooks, shadow passes
and custom instrument cameras in one place for both backends.

- `shader.ts` and `preprocess.ts` link the GLSL pair, assign bindings and
  locations, and translate with Naga. A worker handles preloaded programs.
  A material needed immediately can also translate on the main thread.
  Check centroid interpolation after a translator upgrade. The two shadow
  coordinates need it on both stages to stay on the receiving triangle
  at an MSAA edge. Test with a slow pan across the folded solar blankets.
- `pipeline.ts` caches pipelines per shader, vertex layout, render state and
  target. `uniforms.ts` and `commands.ts` pack per-draw values into one
  dynamic uniform buffer. `buffers.ts` shares matching vertex streams.
  When the cabin culler selects several sections of the same mesh,
  `SectionBatch` passes the remaining index ranges to `drawSections` in
  `context.ts`. They reuse the first draw's bindings and render pass.
  Vertex arrays retain shared index and vertex buffers until their
  last binding is removed. Evicting a room can otherwise invalidate
  hardware still visible through another hatch.
- `CabinPipelines` prepares the station for both the canvas and live
  monitors. The pilot camera uses reversed depth. Monitors, glass
  reflections and crew shadows each need a matching attachment format,
  sample count and ordinary depth range when preparing their pipelines.
  For open hatches, `CabinPass.samples` selects the smallest mesh per
  material and vertex layout. It prepares distant shells at entry and
  the temporary crossing view while each neighbouring room streams in.
  When the pilot approaches a hatch, native pipeline compilation can
  overlap the glide. Three visits small groups of materials between
  input callbacks. The room and its monitors wait for the last pipeline
  before displaying the full model. Station warm-up includes close-up
  rail and shield instances that are hidden in the wide station view.
- `clock.ts` uses timestamp queries when available. It resolves the
  preceding four frames at the start of a later frame, keeping query
  readback out of the final canvas pass. At reduced frame rates it
  also checks whether the previous submission finished before
  the next refresh. The check works without timestamps and never waits
  for the GPU. Automatic resolution history is separate for each API.
- `targets.ts` keeps offscreen textures in the simulator's bottom-up row
  order. The screen resolves directly to the browser canvas. Its viewport,
  winding, fragment coordinates and vertical derivatives must all use the
  same orientation. Camera depth can be sampled directly from MSAA depth.
- `textures.ts` owns image storage, filtering and mip generation. A texture
  updated for a second camera in the same submission needs a separate
  backing image so both cameras see the right pose.

The adapter implements the commands and shader constructs used here.
Check the paths below when upgrading Three or Naga or adding a new material,
texture format, primitive or render pass. On first use, compiling a new
pipeline can take longer than drawing subsequent frames.

## Checks

The browser checks use Playwright and the local assets. They can run from
the project root without a dev server.

```sh
npm test
npm run build
npm run test:mobile
npm run test:renderers
ALL_VIEWS=1 npm run test:renderers
QUALITY=ultra SCALE=150 npm run test:renderers -- ship/dragon eva/arrays eva/arm kibo destiny
ORBIT_TIME=2026-12-24T06:53:00Z QUALITY=high npm run test:renderers -- orbit eva/truss cupola
ORBIT_TIME=2026-12-24T07:13:59.259Z QUALITY=high npm run test:renderers -- eva/arrays window/limb
BENCH_BUILD=1 RENDERER=webgpu npm run test:play -- chromium webkit-touch
BENCH_BUILD=1 RENDERER=webgpu node tools/verify-exterior.mjs
BENCH_BUILD=1 RENDERER=webgpu node tools/verify-touch.mjs
```

Use `RENDERER=webgl` to run the same interaction or exterior checks on
WebGL. The Chromium WebGPU checks disable WebGL. The renderer comparison
uses the same camera input, orbital epoch, animation time and resolution
on both paths. It fixes orbital time before startup and starts the Cupola
reflection at the same cube face after warm-up. This keeps all six sides
in the normal rotation. It checks image differences and scene detail, then tests
automatic selection, frame pacing without optional features, recovery
and PNG capture with both APIs enabled.

The default comparison runs seven views at Medium and 100% scale. It
checks full-resolution RGB, a 128-pixel-wide copy and the triangle count
from five frames of pilot-camera motion. The image test counts the canvas
and the pilot's HDR target as `geometry`. Auxiliary maps such as Earthshine
can reuse the pilot camera on their own schedule. Their count appears as
`offscreen`. The throughput test includes all passes and instrument feeds.
`ALL_VIEWS=1` visits orbit, every visiting spacecraft, each spacewalk
start, the arm ride, all cabins and all window views. Pass destination
IDs after `--` for a shorter route. `SCALE` is a percentage of the
`WIDTH` and `HEIGHT` in CSS pixels, subject to the simulator's pixel cap.
`ORBIT_TIME` fixes the simulated time on both APIs. The examples above
cover eclipse and sunrise with the bundled orbital elements.

For uncapped throughput, set `FRAMES` to the length of each scripted pan.
The test alternates between two paused instances of the simulator. It
reports the median of seven timed batches after warm-up and waits for
GPU completion. This measures steady-state frame cost, excluding
startup, navigation and display refresh. Use `bench:render` for frame
pacing, entry times and asynchronous GPU timings when available.

```sh
FRAMES=36 npm run test:renderers
REVERSE=1 FRAMES=36 WIDTH=1920 HEIGHT=1200 npm run test:renderers
BENCH_BUILD=1 STABLE=1 RENDERER=webgpu WIDTH=1280 HEIGHT=800 DPR=1 GRAPHICS='{"resolution":100}' npm run bench:render -- orbit kibo
BENCH_BUILD=1 RENDERER=webgpu IMMEDIATE=1 GLIDE=1 ROOM_DELAY_MS=550 FRAMES=48 npm run bench:render -- hatch/harmony/kibo
```

To check room eviction, cross several hatches and return to the first
room in the same session. This also exercises the camera feeds and the
crew shadow maps when another room becomes visible.

```sh
BENCH_BUILD=1 RENDERER=webgpu STABLE=1 GLIDE=1 FRAMES=72 npm run bench:render -- \
  hatch/unity/destiny hatch/harmony/kibo hatch/tranquility/cupola \
  hatch/unity/destiny hatch/harmony/kibo hatch/tranquility/cupola
```
