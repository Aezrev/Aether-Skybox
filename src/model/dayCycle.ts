import type { SkyProject } from './schema';

const DEGREES = Math.PI / 180;

export type Vec3 = [number, number, number];

export interface SunPosition {
  elevation: number;
  azimuth: number;
  direction: Vec3;
}

/** Roblox offsets the sun's daily circle by this many degrees from its latitude. */
export const ROBLOX_SUN_TILT = 23.5;

/**
 * Sun direction for an hour of the day, following Roblox's own sun so painted
 * skies line up with Lighting:GetSunDirection(). Roblox moves the sun on a
 * circle around the east-west axis: it rises due east at 06:00, sets due west
 * at 18:00, and the whole circle leans toward the south (north for negative
 * values) by latitude − 23.5°. Noon elevation is 90° − |latitude − 23.5°|.
 * `sunriseAzimuth` is the east direction; Roblox's is 90°. Azimuth uses the
 * editor's convention: 0° faces −Z and 90° faces +X.
 */
export function sunPosition(hour: number, latitude: number, sunriseAzimuth: number): SunPosition {
  const hourAngle = hour * 15 * DEGREES;
  const lean = (latitude - ROBLOX_SUN_TILT) * DEGREES;
  const rise = sunriseAzimuth * DEGREES;
  const east: Vec3 = [Math.sin(rise), 0, -Math.cos(rise)];
  // South is 90° clockwise from east when viewed from above.
  const south: Vec3 = [Math.cos(rise), 0, Math.sin(rise)];
  const across = Math.sin(hourAngle) * Math.cos(lean);
  const toward = Math.sin(lean);
  const direction: Vec3 = [
    across * east[0] + toward * south[0],
    -Math.cos(hourAngle) * Math.cos(lean),
    across * east[2] + toward * south[2],
  ];
  const elevation = Math.asin(Math.max(-1, Math.min(1, direction[1]))) / DEGREES;
  const azimuth = ((Math.atan2(direction[0], -direction[2]) / DEGREES) + 360) % 360;
  return { elevation, azimuth, direction };
}

function smoothstep(edge0: number, edge1: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function channels(hex: string) {
  return [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
}

function toHex(values: number[]) {
  return '#' + values.map((value) => Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function mixColor(first: string, second: string, amount: number) {
  const a = channels(first);
  const b = channels(second);
  return toHex(a.map((value, index) => value + (b[index] - value) * amount));
}

export function scaleColor(color: string, amount: number) {
  return toHex(channels(color).map((value) => value * amount));
}

/** How far the sky has moved from night (0) through twilight to full day (1). */
export function lightAmounts(elevation: number) {
  const dusk = smoothstep(-16, -4, elevation);
  const day = smoothstep(-1, 16, elevation);
  return {
    dusk,
    day,
    twilight: dusk * (1 - day),
    night: 1 - smoothstep(-10, 2, elevation),
    sunDisk: smoothstep(-1.5, 0.5, elevation),
    glow: smoothstep(-12, -1, elevation),
    light: 0.14 + 0.86 * smoothstep(-12, 8, elevation),
  };
}

export function dayCyclePalette(project: SkyProject, hour = project.dayCycle.hour) {
  const cycle = project.dayCycle;
  const sun = sunPosition(hour, cycle.latitude, cycle.sunriseAzimuth);
  const amounts = lightAmounts(sun.elevation);
  const a = project.atmosphere;
  const blend = (night: string, twilight: string, day: string) =>
    mixColor(mixColor(night, twilight, amounts.dusk), day, amounts.day);
  const zenith = blend(cycle.nightZenith, cycle.twilightZenith, a.zenith);
  const horizon = blend(cycle.nightHorizon, cycle.twilightHorizon, a.horizon);
  const nightMid = mixColor(cycle.nightZenith, cycle.nightHorizon, 0.45);
  const twilightMid = mixColor(cycle.twilightZenith, cycle.twilightHorizon, 0.45);
  const midSky = blend(nightMid, twilightMid, a.midSky);
  const nightLower = scaleColor(mixColor(cycle.nightZenith, cycle.nightHorizon, 0.2), 0.7);
  const twilightLower = scaleColor(mixColor(cycle.twilightZenith, cycle.twilightHorizon, 0.2), 0.7);
  const lowerSky = blend(nightLower, twilightLower, a.lowerSky);
  return { sun, amounts, zenith, midSky, horizon, lowerSky };
}

/**
 * Returns the project as it looks at the day cycle's hour. The result only
 * feeds the renderer: the stored project keeps the daylight palette the user
 * edits in the Atmosphere section.
 */
export function evaluateDayCycle(project: SkyProject, hour = project.dayCycle.hour): SkyProject {
  if (!project.dayCycle.enabled) return project;
  const { sun, amounts, zenith, midSky, horizon, lowerSky } = dayCyclePalette(project, hour);
  const { twilightHorizon } = project.dayCycle;
  const light = amounts.light;
  const cloudTint = (clouds: SkyProject['clouds']) => ({
    ...clouds,
    baseColor: scaleColor(mixColor(clouds.baseColor, twilightHorizon, amounts.twilight * 0.3), light),
    shadowColor: scaleColor(clouds.shadowColor, 0.35 + 0.65 * light),
    edgeColor: scaleColor(mixColor(clouds.edgeColor, twilightHorizon, amounts.twilight * 0.6), light),
  });
  // Space layers fade in as daylight drops; the shader still hides them where the sky is bright.
  const space = 1 - amounts.day;
  return {
    ...project,
    clouds: cloudTint(project.clouds),
    midClouds: cloudTint(project.midClouds),
    highClouds: cloudTint(project.highClouds),
    cloudSea: cloudTint(project.cloudSea),
    atmosphere: {
      ...project.atmosphere,
      zenith, midSky, horizon, lowerSky,
      sunElevation: sun.elevation,
      sunAzimuth: sun.azimuth,
      sunIntensity: project.atmosphere.sunIntensity * amounts.sunDisk,
      scattering: project.atmosphere.scattering * amounts.glow,
      sunRays: project.atmosphere.sunRays * amounts.sunDisk,
    },
    stars: { ...project.stars, brightness: project.stars.brightness * space },
    moon: { ...project.moon, glow: project.moon.glow * (0.35 + 0.65 * space) },
    nebula: { ...project.nebula, strength: project.nebula.strength * space },
    gas: { ...project.gas, glow: project.gas.glow * space },
    galaxy: { ...project.galaxy, brightness: project.galaxy.brightness * space },
    aurora: { ...project.aurora, strength: project.aurora.strength * space },
    fog: { ...project.fog, color: scaleColor(mixColor(project.fog.color, horizon, 0.35), 0.3 + 0.7 * light) },
  };
}

export interface RobloxLighting {
  hour: number;
  brightness: number;
  ambient: string;
  outdoorAmbient: string;
  colorShiftTop: string;
  fogColor: string;
}

/** Starting values for Roblox `Lighting` that follow the sky at an hour. */
export function robloxLighting(project: SkyProject, hour: number): RobloxLighting {
  const { amounts, zenith, midSky, horizon } = dayCyclePalette(project, hour);
  const sunlight = mixColor(project.dayCycle.twilightHorizon, '#FFF4E2', amounts.day);
  return {
    hour,
    brightness: Number((0.08 + 2 * smoothstep(-6, 12, sunPosition(hour, project.dayCycle.latitude, project.dayCycle.sunriseAzimuth).elevation)).toFixed(2)),
    ambient: scaleColor(mixColor(zenith, midSky, 0.5), 0.45),
    outdoorAmbient: scaleColor(mixColor(zenith, horizon, 0.5), 0.55 + 0.35 * amounts.day),
    colorShiftTop: scaleColor(sunlight, amounts.glow),
    fogColor: horizon,
  };
}

export function formatHour(hour: number) {
  const minutes = Math.round(hour * 60) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function phaseName(project: SkyProject, hour: number) {
  const { elevation } = sunPosition(hour, project.dayCycle.latitude, project.dayCycle.sunriseAzimuth);
  if (elevation < -8) return 'night';
  if (elevation < 6) return hour < 12 ? 'dawn' : 'dusk';
  if (hour >= 11 && hour <= 13) return 'noon';
  return hour < 12 ? 'morning' : 'afternoon';
}

export const CYCLE_PHASES = {
  4: [0, 6, 12, 18],
  6: [0, 5.5, 7, 12, 17, 18.5],
  8: [0, 4.5, 6, 8, 12, 16, 18, 19.5],
  12: [0, 3.5, 5, 6, 7, 9, 12, 15, 17, 18, 19, 20.5],
} as const;

export type CyclePhaseCount = keyof typeof CYCLE_PHASES;
