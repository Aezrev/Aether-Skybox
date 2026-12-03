import { CYCLE_PHASES, formatHour, phaseName, robloxLighting, sunPosition } from '../model/dayCycle';
import type { CyclePhaseCount } from '../model/dayCycle';
import type { SkyProject } from '../model/schema';
import type { SkyRenderer } from '../renderer/SkyRenderer';
import type { RayBasis } from '../renderer/directions';
import { dayCycleScript } from './dayCycleScript';
import type { CyclePhase, CycleRuntime } from './dayCycleScript';
import { DOME_MESH_FILE, DOME_PANORAMA, driftScript, skyDomeObj, weatherSetupScript, withoutUpperClouds } from './robloxExtras';
import type { CloudMode, SwitchMode } from './robloxExtras';
import { ROBLOX_FACES, faceFileName } from './faces';
import { encodePng, makePixelContext, placePixels } from './pixels';
import { rasterTiles } from './tiles';

export const FACE_SIZES = [512, 1024, 2048, 4096] as const;
export type FaceSize = (typeof FACE_SIZES)[number];
export type CaptureKind = 'sky' | 'axes' | 'cycle';

export interface ExportOptions {
  size: FaceSize;
  kind: CaptureKind;
  panorama?: boolean;
  /** Number of sky phases in a day-cycle pack. */
  phases?: CyclePhaseCount;
  /** Paint the sun disk and moon into a day-cycle pack instead of using Roblox's own. */
  bakeSun?: boolean;
  /** Turn the sky slowly in Roblox so painted clouds drift. */
  drift?: boolean;
  /** Paint the clouds into the sky, or leave them out for Roblox's own Clouds. */
  clouds?: CloudMode;
  /** How a day-cycle pack hides each sky swap. */
  switchMode?: SwitchMode;
  signal: AbortSignal;
  onProgress: (completed: number) => void;
}

const ARCHIVE_DATE = new Date('2000-01-01T00:00:00.000Z');

function setupScript() {
  const entries = ROBLOX_FACES.map((face) => `    ${face.property} = "", -- ${faceFileName(face)}`).join('\n');
  return `-- Run in Studio's Command Bar in the target place after supplying six image asset IDs.
local Lighting = game:GetService("Lighting")
local imageIds = {
${entries}
}

-- Check every ID before editing the Sky object.
for property, id in pairs(imageIds) do
    assert(string.match(id, "^%d+$"), "Set the numeric image asset ID for " .. property)
end

local sky = Lighting:FindFirstChildOfClass("Sky") or Instance.new("Sky")
for property, id in pairs(imageIds) do
    sky[property] = "rbxassetid://" .. id
end
sky.CelestialBodiesShown = false
sky.StarCount = 0
sky.SkyboxOrientation = Vector3.zero
sky.Parent = Lighting
`;
}

function extrasReadme(drift: boolean, nativeClouds: boolean, cycle: boolean) {
  const parts: string[] = [];
  if (nativeClouds) {
    parts.push(`ROBLOX CLOUDS AND ATMOSPHERE
The sky was rendered without its cloud layers above the horizon. Run
roblox_weather_setup.lua once in Studio's Command Bar: it adds Terrain.Clouds,
a Lighting.Atmosphere and Workspace.GlobalWind matching the project. Because
they are saved in the place, a server Script can change the weather at any
time, for example by tweening Terrain.Clouds.Cover and Density.${cycle ? `
The LocalScript tints Atmosphere.Color and Decay by the hour.` : ''}`);
  }
  if (drift) {
    parts.push(`SKY DRIFT
${cycle ? 'The LocalScript turns' : 'AetherSkyDrift.client.lua (a LocalScript for StarterPlayerScripts) turns'} the Sky around the vertical axis
(Sky.SkyboxOrientation) so painted clouds drift. Anything painted into the
sky turns with it, including the sun's glow, so it suits night, overcast and
fantasy skies best. Change DRIFT_SPEED (degrees per second) to taste.`);
  }
  return parts.length ? '\n' + parts.join('\n\n') + '\n' : '';
}

function bundleReadme(kind: CaptureKind) {
  const description = kind === 'axes'
    ? 'This diagnostic archive has signed world axes, image-up and image-right arrows,\nand continuous grid references for inspecting the cubemap in Studio.'
    : 'This archive contains a static procedural sky and the project that generated it.';
  return `AETHER / ROBLOX CUBEMAP

${description}

1. Import all six PNGs as Roblox images in Studio's Asset Manager.
2. Copy their image asset IDs into roblox_setup.lua, then run it in Studio's
   Command Bar in your test place. You can also assign the files manually to
   the six Sky properties listed in manifest.json.
3. Inspect the result with SkyboxOrientation set to (0, 0, 0). The setup
   script also disables the built-in celestial bodies and stars.

The face basis in manifest.json uses right-handed Y-up coordinates.
Row 0 is the top edge of each PNG. The Roblox orientation is a
candidate mapping pending a Studio import check. Export an axis guide
from Aether to inspect the six centers, 12 edges and 8 corners before use.

Roblox documentation
https://create.roblox.com/docs/environment/skybox
`;
}

function switchReadme(switchMode: SwitchMode) {
  if (switchMode === 'haze') {
    return `
SKY SWITCH: HAZE VEIL
Each swap happens behind a brief rise of Lighting.Atmosphere Haze and
Density (VEIL_SECONDS, VEIL_HAZE, VEIL_DENSITY in the script). The veil hides
the horizon best and the zenith least. The script makes an Atmosphere if the
place has none.
`;
  }
  if (switchMode === 'dome') {
    return `
SKY SWITCH: DOME CROSSFADE (EXPERIMENTAL)
Every phase folder also has panorama.png. At a swap the script shows the old
sky's panorama on a dome around the camera, switches the Sky underneath, and
fades the dome out over DOME_FADE_SECONDS.

1. Import ${DOME_MESH_FILE} with Studio's 3D Importer. Name the MeshPart
   AetherSkyDome and put it in ReplicatedStorage.
2. Import each panorama.png and paste its image ID into the dome field of
   the matching phase in the script.

Known limits, not yet verified in Studio:
- Roblox may scale ${DOME_PANORAMA.width} x ${DOME_PANORAMA.height} images down, so the dome is softer than
  the Sky.
- The dome is a part: Lighting shades it and Fog or Atmosphere density can
  tint it, so its brightness may not match the Sky exactly.
- It hides anything farther than DOME_RADIUS (1000 studs) while it fades.
- The mesh orientation follows the same unverified mapping as the faces.
`;
  }
  return '';
}

function cycleReadme(phases: readonly CyclePhase[], bakedSun: boolean, runtime: CycleRuntime, nativeClouds: boolean) {
  return `AETHER / ROBLOX DAY-NIGHT CYCLE

This archive contains ${phases.length} skies rendered from one project at
different times of day, and a LocalScript that switches between them.

${phases.map((phase) => `  ${phase.folder}/  ${formatHour(phase.hour)}  ${phase.name}`).join('\n')}

1. Import all ${phases.length * (runtime.switchMode === 'dome' ? 7 : 6)} PNGs as Roblox images in Studio's Asset Manager.
2. Copy their image asset IDs into AetherDayCycle.client.lua.
3. Add it as a LocalScript in StarterPlayer > StarterPlayerScripts.
4. Advance Lighting.ClockTime from a server Script. Every client shows the
   sky nearest to the current hour and blends Lighting colors and brightness
   between 48 keyframes.

${bakedSun
    ? 'The sun and moon are painted into the images. The script hides Roblox\'s\nown sun and moon, so the painted sun moves only when the sky switches.'
    : 'The sky images contain the sun\'s glow but not its disk. The script keeps\nRoblox\'s own sun and moon, which move continuously with ClockTime.'}
The script sets Lighting.GeographicLatitude to the latitude the skies were
rendered for. On start it compares Lighting:GetSunDirection() with the
direction Aether used and warns in the Output window if they differ by more
than 15 degrees. If so, change Sunrise direction in Aether's Day cycle
section and export again.

The lighting values are starting points. Set BLEND_LIGHTING to false in the
script to keep your own Lighting settings.
${switchReadme(runtime.switchMode)}${extrasReadme(runtime.drift, nativeClouds, true)}
Roblox documentation
https://create.roblox.com/docs/environment/skybox
https://create.roblox.com/docs/environment/lighting
`;
}

/** The project as it is rendered for one phase of a day-cycle pack. */
export function cyclePhaseProject(project: SkyProject, hour: number, bakeSun: boolean, nativeClouds = false): SkyProject {
  return {
    ...(nativeClouds ? withoutUpperClouds(project) : project),
    atmosphere: bakeSun ? project.atmosphere : { ...project.atmosphere, sunIntensity: 0 },
    moon: bakeSun ? project.moon : { ...project.moon, enabled: false },
    dayCycle: { ...project.dayCycle, enabled: true, hour },
  };
}

export function cyclePhases(project: SkyProject, count: CyclePhaseCount): CyclePhase[] {
  return CYCLE_PHASES[count].map((hour, index) => {
    const name = phaseName({ ...project, dayCycle: { ...project.dayCycle, enabled: true } }, hour);
    return { hour, name, folder: `${String(index + 1).padStart(2, '0')}_${name}_${formatHour(hour).replace(':', '')}` };
  });
}

function manifest(
  project: SkyProject, size: FaceSize, kind: CaptureKind, panoramaWidth: number,
  cycle?: { phases: readonly CyclePhase[]; bakedSun: boolean; switchMode: SwitchMode },
  extras?: { drift: boolean; clouds: CloudMode },
) {
  return {
    schemaVersion: project.schemaVersion,
    generatorVersion: project.generatorVersion,
    seed: project.seed,
    timeSeconds: project.time,
    size,
    kind,
    format: 'png',
    colorSpace: 'sRGB',
    alpha: 'opaque',
    projection: '90-degree cubemap',
    coordinates: 'right-handed, Y-up, +azimuth turns from -Z toward +X',
    rowOrder: 'top-to-bottom',
    studioOrientationVerified: false,
    ...(cycle && {
      dayCycle: {
        latitude: project.dayCycle.latitude,
        sunriseAzimuth: project.dayCycle.sunriseAzimuth,
        bakedSun: cycle.bakedSun,
        switchMode: cycle.switchMode,
        phases: cycle.phases.map((phase) => {
          const sun = sunPosition(phase.hour, project.dayCycle.latitude, project.dayCycle.sunriseAzimuth);
          return {
            ...phase,
            sunElevation: Number(sun.elevation.toFixed(2)),
            sunAzimuth: Number(sun.azimuth.toFixed(2)),
            sunDirection: sun.direction.map((value) => Number(value.toFixed(5))),
            lighting: robloxLighting(project, phase.hour),
          };
        }),
      },
    }),
    ...(extras && { roblox: { drift: extras.drift, clouds: extras.clouds } }),
    ...(panoramaWidth > 0 && {
      panorama: { file: 'panorama.png', width: panoramaWidth, height: panoramaWidth / 2, projection: 'equirectangular' },
    }),
    faces: ROBLOX_FACES.map((face) => ({
      file: faceFileName(face),
      label: face.label,
      robloxProperty: face.property,
      axis: face.axis,
      ...face.basis,
    })),
  };
}

export async function renderArchive(renderer: SkyRenderer, project: SkyProject, options: ExportOptions) {
  const snapshot = structuredClone(project);
  const { size, kind, signal, onProgress } = options;
  const { default: JSZip } = await import('jszip');
  signal.throwIfAborted();

  const panoramaWidth = options.panorama && kind === 'sky' ? (size === 512 ? 2048 : 4096) : 0;
  const bakeSun = options.bakeSun ?? false;
  const roblox = kind !== 'axes';
  const drift = roblox && (options.drift ?? false);
  const clouds: CloudMode = roblox ? options.clouds ?? 'painted' : 'painted';
  const nativeClouds = clouds === 'native';
  const switchMode: SwitchMode = kind === 'cycle' ? options.switchMode ?? 'cut' : 'cut';
  const rendered = nativeClouds && kind === 'sky' ? withoutUpperClouds(snapshot) : snapshot;
  const phases = kind === 'cycle' ? cyclePhases(snapshot, options.phases ?? 4) : [];
  const faceJobs = (project: SkyProject, folder = '') => ROBLOX_FACES.map((face) => ({
    name: folder + faceFileName(face), project, basis: face.basis as RayBasis,
    width: Number(size), height: Number(size), projection: 'perspective' as const,
  }));
  const captures = kind === 'cycle'
    ? phases.flatMap((phase) => {
      const project = cyclePhaseProject(snapshot, phase.hour, bakeSun, nativeClouds);
      return [
        ...faceJobs(project, `${phase.folder}/`),
        ...(switchMode === 'dome' ? [{
          name: `${phase.folder}/panorama.png`,
          project,
          basis: ROBLOX_FACES[0].basis as RayBasis,
          width: DOME_PANORAMA.width,
          height: DOME_PANORAMA.height,
          projection: 'panorama' as const,
        }] : []),
      ];
    })
    : [
      ...faceJobs(rendered),
      ...(panoramaWidth > 0 ? [{
        name: 'panorama.png',
        project: rendered,
        basis: ROBLOX_FACES[0].basis as RayBasis,
        width: panoramaWidth,
        height: panoramaWidth / 2,
        projection: 'panorama' as const,
      }] : []),
    ];
  const archive = new JSZip();
  const entryOptions = { date: ARCHIVE_DATE };
  const context = makePixelContext(size, size);
  try {
    for (const [index, capture] of captures.entries()) {
      signal.throwIfAborted();
      if (context.canvas.width !== capture.width) context.canvas.width = capture.width;
      if (context.canvas.height !== capture.height) context.canvas.height = capture.height;
      const mainThread = typeof document !== 'undefined';
      const tiles = rasterTiles(capture.width, capture.height, mainThread ? 256 : 512);
      for (const [tileIndex, tile] of tiles.entries()) {
        signal.throwIfAborted();
        const pixels = renderer.capture(
          capture.project, capture.basis, [1, 1], tile.width, tile.height, kind === 'axes', 'export',
          { projection: capture.projection, window: tiles.length > 1 ? tile.window : undefined },
        );
        placePixels(context, pixels, tile.width, tile.height, tile.x, tile.y);
        onProgress(index + (tileIndex + 1) / (tiles.length + 1));
        if (mainThread) await new Promise((resolve) => setTimeout(resolve, tiles.length > 1 ? 18 : 0));
      }
      signal.throwIfAborted();
      const png = await encodePng(context.canvas);
      const bytes = await png.arrayBuffer();
      signal.throwIfAborted();
      archive.file(capture.name, bytes, entryOptions);
      onProgress(index + 1);
    }
  } finally {
    context.canvas.width = 0;
    context.canvas.height = 0;
  }
  signal.throwIfAborted();

  archive.file('project.json', JSON.stringify(snapshot, null, 2) + '\n', entryOptions);
  const cycle = kind === 'cycle' ? { phases, bakedSun: bakeSun, switchMode } : undefined;
  const extras = roblox ? { drift, clouds } : undefined;
  archive.file('manifest.json', JSON.stringify(manifest(snapshot, size, kind, panoramaWidth, cycle, extras), null, 2) + '\n', entryOptions);
  if (cycle) {
    const runtime: CycleRuntime = { drift, weather: nativeClouds, switchMode };
    archive.file('AetherDayCycle.client.lua', dayCycleScript(snapshot, phases, bakeSun, runtime), entryOptions);
    archive.file('README.txt', cycleReadme(phases, bakeSun, runtime, nativeClouds), entryOptions);
    if (switchMode === 'dome') archive.file(DOME_MESH_FILE, skyDomeObj(), entryOptions);
  } else {
    archive.file('roblox_setup.lua', setupScript(), entryOptions);
    archive.file('README.txt', bundleReadme(kind) + (roblox ? extrasReadme(drift, nativeClouds, false) : ''), entryOptions);
    if (drift) archive.file('AetherSkyDrift.client.lua', driftScript(snapshot), entryOptions);
  }
  if (nativeClouds) archive.file('roblox_weather_setup.lua', weatherSetupScript(snapshot), entryOptions);

  const blob = await archive.generateAsync({ type: 'blob', compression: 'STORE' });
  signal.throwIfAborted();
  const safeSeed = snapshot.seed.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
  return {
    blob,
    filename: kind === 'axes' ? 'aether_axis_guide.zip' : `aether_${safeSeed || 'sky'}${kind === 'cycle' ? '_day_cycle' : ''}.zip`,
  };
}
