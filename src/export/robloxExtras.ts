import { dayCyclePalette, mixColor, scaleColor } from '../model/dayCycle';
import type { Clouds, SkyProject } from '../model/schema';

/** Where the clouds come from in Roblox: painted into the images, or Roblox's own `Clouds`. */
export type CloudMode = 'painted' | 'native';
/** How a day-cycle pack hides the moment it swaps one sky for the next. */
export type SwitchMode = 'cut' | 'haze' | 'dome';

export const SWITCH_MODES: readonly SwitchMode[] = ['cut', 'haze', 'dome'];

/** Panorama size rendered for each phase of a dome crossfade pack. */
export const DOME_PANORAMA = { width: 2048, height: 1024 } as const;
export const DOME_MESH_FILE = 'AetherSkyDome.obj';

const UPPER_CLOUD_LAYERS = ['clouds', 'midClouds', 'highClouds'] as const;

/** Degrees per second of sky drift for Aether wind speed 1. */
const DRIFT_PER_WIND = 1.5;
/** Studs per second of Workspace.GlobalWind for Aether wind speed 1. */
const GLOBAL_WIND_PER_WIND = 250;

export function luaNumber(value: number) {
  return Number(value.toFixed(4)).toString();
}

function upperClouds(project: SkyProject): Clouds[] {
  return UPPER_CLOUD_LAYERS.map((layer) => project[layer]).filter((clouds) => clouds.enabled);
}

/** The project as rendered when Roblox draws the clouds: the cloud layers above the viewer are removed. */
export function withoutUpperClouds(project: SkyProject): SkyProject {
  return {
    ...project,
    clouds: { ...project.clouds, enabled: false },
    midClouds: { ...project.midClouds, enabled: false },
    highClouds: { ...project.highClouds, enabled: false },
  };
}

/** Sky drift in degrees per second, from the wind of the lowest enabled cloud layer. */
export function driftSpeed(project: SkyProject) {
  const wind = upperClouds(project)[0]?.windSpeed ?? 0.04;
  return Number((Math.max(wind, 0.01) * DRIFT_PER_WIND).toFixed(4));
}

export interface RobloxWeather {
  clouds: { enabled: boolean; cover: number; density: number; color: string };
  /** Workspace.GlobalWind in studs per second. */
  wind: [number, number, number];
  atmosphere: { density: number; offset: number; color: string; decay: string; glare: number; haze: number };
}

/** Starting values for Roblox `Clouds`, `Atmosphere` and `Workspace.GlobalWind` that follow the project. */
export function robloxWeather(project: SkyProject, hour = project.dayCycle.hour): RobloxWeather {
  const layers = upperClouds(project);
  // Cirrus is thin: it covers less of a Roblox cloud deck than its coverage suggests.
  const weight = (clouds: Clouds) => clouds.coverage * (clouds.shape === 'cirrus' ? 0.6 : 1);
  const main = layers.reduce<Clouds | undefined>((best, clouds) => (!best || weight(clouds) > weight(best) ? clouds : best), undefined);
  const stormy = main?.shape === 'storm' ? 0.15 : 0;
  const cover = main ? Math.min(1, weight(main) * 0.95) : 0;
  const density = main ? Math.min(1, main.density * 0.85 + stormy) : 0;
  const direction = (main?.windDirection ?? 0) * Math.PI / 180;
  const speed = (main?.windSpeed ?? 0) * GLOBAL_WIND_PER_WIND;

  const atmosphere = project.atmosphere;
  const palette = project.dayCycle.enabled
    ? dayCyclePalette(project, hour)
    : { zenith: atmosphere.zenith, horizon: atmosphere.horizon };
  const fog = project.fog.enabled ? project.fog.density : 0;
  const round = (value: number) => Number(value.toFixed(3));
  return {
    clouds: {
      enabled: Boolean(main),
      cover: round(cover),
      density: round(density),
      // Roblox lights its clouds itself, so it takes the daylight color.
      color: main ? mixColor(main.baseColor, '#FFFFFF', 0.25) : '#FFFFFF',
    },
    wind: [round(Math.sin(direction) * speed), 0, round(-Math.cos(direction) * speed)],
    atmosphere: {
      density: round(Math.min(0.75, 0.12 + atmosphere.haze * 0.2 + fog * 0.5)),
      offset: 0.25,
      color: palette.horizon,
      decay: scaleColor(mixColor(palette.zenith, palette.horizon, 0.3), 0.8),
      // Glare and strong Haze paint over the skybox in Roblox: Glare 1.4 with a
      // low sun turned the whole sky the Atmosphere color in Studio. The
      // painted sky already carries its own sun glow and horizon haze.
      glare: 0,
      haze: round(atmosphere.haze * 1.5),
    },
  };
}

/** A Command Bar script that adds Roblox clouds, atmosphere and wind matching the project. */
export function weatherSetupScript(project: SkyProject) {
  const weather = robloxWeather(project);
  const { clouds, atmosphere, wind } = weather;
  return `-- Aether weather for "${project.title.replace(/[\\"\n]/g, '')}".
-- Run once in Studio's Command Bar. It saves Roblox Clouds, an Atmosphere and
-- Workspace.GlobalWind into the place, so any server Script can change the
-- weather later, for example by tweening Terrain.Clouds.Cover and Density.

local Lighting = game:GetService("Lighting")
local terrain = workspace:FindFirstChildOfClass("Terrain")

local clouds = terrain:FindFirstChildOfClass("Clouds") or Instance.new("Clouds")
clouds.Enabled = ${clouds.enabled}
clouds.Cover = ${luaNumber(clouds.cover)}
clouds.Density = ${luaNumber(clouds.density)}
clouds.Color = Color3.fromHex("${clouds.color}")
clouds.Parent = terrain

local atmosphere = Lighting:FindFirstChildOfClass("Atmosphere") or Instance.new("Atmosphere")
atmosphere.Density = ${luaNumber(atmosphere.density)}
atmosphere.Offset = ${luaNumber(atmosphere.offset)}
atmosphere.Color = Color3.fromHex("${atmosphere.color}")
atmosphere.Decay = Color3.fromHex("${atmosphere.decay}")
atmosphere.Glare = ${luaNumber(atmosphere.glare)}
atmosphere.Haze = ${luaNumber(atmosphere.haze)}
atmosphere.Parent = Lighting

-- GlobalWind moves the clouds. It also moves grass and particles that are
-- affected by wind: delete this line to keep your own wind.
workspace.GlobalWind = Vector3.new(${wind.map(luaNumber).join(', ')})
`;
}

/** A LocalScript that turns a static sky slowly around the vertical axis. */
export function driftScript(project: SkyProject) {
  return `-- Aether sky drift for "${project.title.replace(/[\\"\n]/g, '')}".
-- Put this LocalScript in StarterPlayer > StarterPlayerScripts. It turns the
-- Sky slowly around the vertical axis so painted clouds appear to move. Any
-- sun glow painted into the sky turns with it.

local Lighting = game:GetService("Lighting")
local RunService = game:GetService("RunService")

-- Degrees per second. Negative values turn the other way; 0 stops the drift.
local DRIFT_SPEED = ${luaNumber(driftSpeed(project))}

local sky = Lighting:WaitForChild("Sky")
local start = os.clock()
RunService.RenderStepped:Connect(function()
    sky.SkyboxOrientation = Vector3.new(0, ((os.clock() - start) * DRIFT_SPEED) % 360, 0)
end)
`;
}

/**
 * An inward-facing UV sphere for the dome crossfade. Its UVs match Aether's
 * equirectangular panorama: u = 0.5 faces −Z, u grows toward +X and v = 1 is
 * straight up. The mesh has radius 1; the script scales it.
 */
export function skyDomeObj(segments = 64, rings = 32) {
  const lines = ['# Aether sky dome: inward-facing UV sphere, radius 1, Y up.', 'o AetherSkyDome'];
  for (let ring = 0; ring <= rings; ring += 1) {
    const v = 1 - ring / rings;
    const elevation = (v * 2 - 1) * Math.PI / 2;
    for (let segment = 0; segment <= segments; segment += 1) {
      const u = segment / segments;
      const azimuth = (u * 2 - 1) * Math.PI;
      const horizontal = Math.cos(elevation);
      const position = [Math.sin(azimuth) * horizontal, Math.sin(elevation), -Math.cos(azimuth) * horizontal];
      lines.push(`v ${position.map((value) => value.toFixed(6)).join(' ')}`);
      lines.push(`vt ${u.toFixed(6)} ${v.toFixed(6)}`);
      lines.push(`vn ${position.map((value) => (-value).toFixed(6)).join(' ')}`);
    }
  }
  const index = (ring: number, segment: number) => ring * (segments + 1) + segment + 1;
  const corner = (id: number) => `${id}/${id}/${id}`;
  for (let ring = 0; ring < rings; ring += 1) {
    for (let segment = 0; segment < segments; segment += 1) {
      const a = index(ring, segment);
      const b = index(ring, segment + 1);
      const c = index(ring + 1, segment + 1);
      const d = index(ring + 1, segment);
      // Wound to face the centre, so the inside is the visible side.
      if (ring > 0) lines.push(`f ${corner(a)} ${corner(c)} ${corner(b)}`);
      if (ring < rings - 1) lines.push(`f ${corner(a)} ${corner(d)} ${corner(c)}`);
    }
  }
  return lines.join('\n') + '\n';
}
