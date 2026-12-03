# Aether · Skybox Studio

Aether is a browser editor for procedural fantasy skyboxes. React and TypeScript power the editor, and the same Three.js and WebGL 2 renderer draws the viewport, preset thumbnails, and export files. This package contains the source for version 0.6.0.

## Accomplished so far

| Phase | Delivered |
| --- | --- |
| 1 · Foundation | A 360° editor, procedural atmosphere, deterministic seeds, undo and redo, six-face PNG capture, and a signed-axis test sky. |
| 2 · Clouds and celestial bodies | A volumetric cloud shell with directional shading, seeded stars, and a procedurally textured moon. The Daylight, Sunset, and Moonlit Kingdom presets show the core editor. |
| 3 · Fantasy skies | An independent second cloud shell, nebula, aurora, up to four visible moons and planets, rings, ten presets, seeded variations with locks, a timeline, and project JSON. |
| 4 · Export and polish | Perspective, panorama, and cube layouts, seam guides, and quality settings. Native faces up to 4096 px, optional panorama, and cancellable ZIP exports with a Roblox manifest and Lua setup script. |
| Space layers | A Sun switch and dedicated Gas, Dust, Fog, and Galaxy settings alongside the existing Nebula controls. Cosmic Fantasy showcases the space layers. Alien Worlds and Eternal Storm include fog. |
| Day/night cycle | A time-of-day control that moves the sun and blends night, twilight, and daylight palettes, plus a cycle-pack export with a Roblox LocalScript that switches skies and blends `Lighting` with `ClockTime`. |
| Scene elements | A library of 46 procedural shapes and effects for distant scenery, magic, celestial bodies, and creatures. Isles Above and Astral Veil are ready-to-edit scenes. |
| Layered clouds | Four cloud layers, including tall mid-level towers and a cloud sea below the viewer, billowing raymarched shading, and sun rays through cloud gaps. Golden Heavens, Storm Eye, Above the Clouds, and Ember Towers show them off. |

Phase 5 is deferred. Roblox Studio checks for face orientation and full-resolution display are pending.

## Run and test

Use Node.js 20.19+ or 22.12+ and a browser with WebGL 2 enabled.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. To run the unit tests and build a production bundle, use these commands in a second terminal.

```sh
npm test
npm run build
```

For the browser integration tests, leave the editor running and pass the path to a Chromium executable.

```sh
AETHER_CHROMIUM=/path/to/chromium npm run test:browser
```

Preset thumbnails are saved images in `public/presets`. After changing a preset, leave the editor running and regenerate them. On Windows the script uses Edge unless `AETHER_CHROMIUM` is set.

```sh
npm run thumbnails
```

Set `AETHER_TEST_URL` to test a different URL. Set `AETHER_SOFTWARE_WEBGL=1` to use Chromium's SwiftShader driver in a test environment without a compatible GPU.

## Editor

Choose a preset and use the inspector's layer menu to focus on one effect. **Basic** shows the main colors, intensity, and composition controls. **Advanced** exposes fields such as cloud wind and lighting, star twinkle, and galaxy tilt and rotation.

| Layer | Controls |
| --- | --- |
| Sun | Toggle the visible disk and directional atmospheric glow together. The saved azimuth and elevation also serve as the lighting direction for clouds and celestial bodies. **Sun rays** adds light shafts that stream from the sun through gaps in the nearest cloud layer. |
| Clouds | Four independent layers: **Clouds** (low), **Mid clouds** (tall towers), **High clouds** (thin cirrus), and **Cloud sea**, a layer below the viewer for skies seen from above the clouds. Its **Depth below** sets how far under the viewer its top lies. Each layer has its own shape, palette, coverage, density, **Billows**, altitude, thickness, and wind. |
| Gas | Tint, density, glow, scale, azimuth, and elevation of a seeded emission volume. |
| Dust | Tint, density, width, scale, and orientation of the lanes that absorb background space light. |
| Fog | Color, density, height, and turbulence of a foreground layer around the horizon. |
| Galaxy | Spiral, barred spiral, and elliptical profiles with an adjustable core and disk palette, brightness, radius, placement, rotation, and tilt. The spiral profile includes an arm-count control. |
| Nebula | Highlights and shadows, density, glow, scale, warp, filaments, and band orientation. |

Enter a text or numeric seed. **Variations** makes repeatable, bounded changes using that seed and the saved variation count. Locks protect the selected groups during a roll. The scene autosaves locally. The folder and save buttons open and download versioned project JSON, including the animation time. Saved schemas 1–5 migrate to schema 6, with the day cycle off. Space and fog layers start disabled when opening projects from schemas 1–3.

Drag the perspective viewport or use the arrow keys to look around. Scroll to change the field of view. The projection menu also offers a 2:1 panorama and a labeled cube cross. The **Seam guide** shows signed axes, orientation arrows, and edge and corner markers on the cube layout. The timeline plays, pauses, or freezes cloud drift, nebula movement, twinkling, and aurora motion.

**Export skybox** renders six native square PNGs at 512, 1024, 2048, or 4096 px per face. The archive includes the frozen project, conversion manifest, a Roblox setup script, and import instructions. Enable **Include panorama** to add an equirectangular PNG. Choose **Axis guide** to export diagnostic faces. Roblox Studio's full-resolution display and orientation remain pending a Studio import check. [Roblox 4K texture rendering](https://devforum.roblox.com/t/4k-texture-rendering/4316229)

### Day/night cycle

Turn on **Inspector → Day cycle** and drag **Time of day**. The hour sets the sun's position on an equinox day at the chosen **Latitude**, rising at **Sunrise direction** at 06:00 and setting opposite at 18:00. The Atmosphere colors are the full-daylight palette. The section's twilight and night colors take over as the sun sets. Stars, nebula, gas, galaxy, and aurora fade in after dark when their layers are on. Clouds and fog darken and pick up the twilight tint. While the cycle is on, it controls the sun's elevation and azimuth.

In **Export skybox**, choose **Day cycle** to render 4, 6, or 8 skies across the day. The ZIP has one folder per phase and `AetherDayCycle.client.lua`, a LocalScript for `StarterPlayerScripts`. It shows the sky nearest to `Lighting.ClockTime` and blends `Brightness`, `Ambient`, `OutdoorAmbient`, `ColorShift_Top`, and `FogColor` between 48 keyframes. By default the sun disk and moon are left out of the images so Roblox's own sun and moon move continuously. **Paint sun and moon into the sky** bakes them instead and hides Roblox's. On start, the script compares `Lighting:GetSunDirection()` with the sun Aether rendered and warns if they differ by more than 15°. Roblox's sun model has not been checked in Studio yet.

### Scene elements

In **Inspector → Layer → Elements**, choose a category and library item, then select **Add element**. A scene can hold up to 12 elements, including multiple copies of the same kind. **Basic** sets direction, elevation, angular size, and opacity. **Advanced** sets color, rotation, depth, motion, and the procedural variant. Effects with illuminated details also have a glow control.

| Category | Options |
| --- | --- |
| Floating structures and landscapes | Vegetated islands, waterfalls, mountains and fragments, ruins, castles, crystals, bridges, celestial trees, island chains, and broken arches. |
| Magic and arcane effects | Runes, circles, sigils, rifts, portals, concentric rings, runestones, energy pillars, sky cracks, symbol constellations, and ribbons. |
| Fantasy celestial bodies | Shattered moons, glowing crescents, twin suns, moon clusters, black suns, solar and lunar eclipses, ringed and crystalline planets, orbs, debris, comets, meteors, celestial eyes, and artificial bodies. |
| Creatures and silhouettes | Sky whales, dragons, phoenixes, serpents, jellyfish, manta rays, spirits, birds, humanoids, and wings. |

Clouds and fog composite over the elements, and export bakes each element at the selected timeline position. Use smaller sizes and lower opacity for silhouettes that sit behind Roblox scenery.

## Architecture

- `src/model` validates versioned projects and derives deterministic named sub-seeds from the original seed text.
- `src/state` owns the shared project, bounded undo history and local persistence.
- `src/presets` defines parameter-only skies. `npm run thumbnails` renders their thumbnails with the shared shader and saves them, so opening the editor compiles no extra shaders.
- `src/renderer/SkyRenderer.ts` compiles shaders in the background with `KHR_parallel_shader_compile` where the browser supports it. The viewport keeps its last frame and shows **Compiling shader…** meanwhile. A scene with elements gets a shader built only for the element kinds it uses. Compiling all 46 kinds at once takes over a minute on Windows Direct3D; a few kinds add seconds.
- `src/renderer` owns the Three.js lifecycle, rotation-only camera, uniform binding and GLSL passes. The shader samples normalized world directions. Stars, gas, galaxy, and nebula sit behind up to four procedurally shaded bodies, with seeded dust attenuating the background. An animated aurora lies behind up to four independently seeded spherical cloud shells, composited from the farthest to the nearest. The clouds are raymarched with Beer–Lambert transmittance, a two-lobe phase function, a powder term for dark creases, billowing noise carved into the surface, light marched toward the sun, and aerial perspective. Sun rays sample the nearest layer toward the sun so shafts appear in its gaps. Foreground fog composites over the clouds. One exposure, tone-mapping, and sRGB pass applies to the complete image.
- `src/model/elements.ts` defines the element catalog and parameter ranges. `src/renderer/shaders/elements` draws the shapes from signed distances, seeded noise, and angular light. The renderer projects each world ray into an element's local basis, sorts elements by depth, and uses the same scene data for the viewport and each export face.
- `src/export` maps image bases to Roblox properties, flips framebuffer rows, and writes PNGs from a single frozen project and time. Large faces and panoramas sample full-image coordinates in tiles. A worker renders and encodes large exports when the browser supports offscreen WebGL. The exporter reuses one image canvas and reports progress per tile. Cancel stops the worker immediately or the main-thread fallback at its next tile boundary.

The cloud pass uses up to 14 samples during camera or parameter changes. Draft, Balanced, and High use 16, 34, and 56 settled preview samples. Export uses 64 samples per cloud shell, and thick shells take up to 72. The sample offset comes from the same world direction in every pass.

## Roblox face conversion

Directions are right-handed and Y-up. Azimuth 0° faces −Z and 90° faces +X. The values in this table describe the direction at each PNG center, its right edge and its top edge. The zero-rotation conversion uses the inward-facing Roblox orientation and the quarter-turns described by Roblox staff. [Roblox staff conversion guide](https://devforum.roblox.com/t/custom-skyboxes-101/2849003)

| PNG | Sky property | Center | Image right | Image up |
| --- | --- | --- | --- | --- |
| `skybox_ft.png` | `SkyboxFt` | −Z | +X | +Y |
| `skybox_bk.png` | `SkyboxBk` | +Z | −X | +Y |
| `skybox_lf.png` | `SkyboxLf` | +X | +Z | +Y |
| `skybox_rt.png` | `SkyboxRt` | −X | −Z | +Y |
| `skybox_up.png` | `SkyboxUp` | +Y | −Z | +X |
| `skybox_dn.png` | `SkyboxDn` | −Y | −Z | −X |

### Studio acceptance check

Import an axis guide into a Roblox Studio test place. Assign the image asset IDs to the corresponding `Sky` properties under `Lighting` using the included setup script or the Properties window. The script sets the sky orientation to zero and disables Roblox's built-in stars and celestial bodies. [Roblox skybox documentation](https://create.roblox.com/docs/environment/skybox)

1. In each of the six center directions, check the sign and letter against the table. Use the listed image-up vector when you aim the camera.
2. Aim between each adjacent pair of centers. Verify that grid lines meet across all 12 edges and that the arrows agree with the table.
3. Aim diagonally toward each of the eight corners. Check that the amber marker aligns where the three faces meet.
4. Import a regular sky using the same properties. Compare its hue, horizon and directional glow with the browser viewport.

The automated checks exercise project migration, shared world rays, PNG row order, rendered cube boundaries, the horizon transition, cloud shape and lighting, lunar occlusion, the Sun and space-layer controls, variation locks, JSON round-trips, image dimensions, tile boundaries, and repeated export on one renderer.
