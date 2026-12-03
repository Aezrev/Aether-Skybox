import { elementCatalog, elementRanges, MAX_ELEMENTS } from './elements';
import type { ElementKind, SkyElement } from './elements';

export const SCHEMA_VERSION = 7;
export const GENERATOR_VERSION = '0.6.0';
export const MAX_SEED_LENGTH = 80;
export const MAX_TITLE_LENGTH = 60;

export interface Atmosphere {
  zenith: string;
  midSky: string;
  horizon: string;
  lowerSky: string;
  horizonWidth: number;
  haze: number;
  exposure: number;
  sunEnabled: boolean;
  sunElevation: number;
  sunAzimuth: number;
  scattering: number;
  sunRadius: number;
  sunIntensity: number;
  sunRays: number;
}

export const cloudShapes = ['cumulus', 'cirrus', 'storm', 'towering', 'layered'] as const;
export type CloudShape = (typeof cloudShapes)[number];

export interface Clouds {
  enabled: boolean;
  shape: CloudShape;
  baseColor: string;
  shadowColor: string;
  edgeColor: string;
  coverage: number;
  density: number;
  scale: number;
  softness: number;
  erosion: number;
  altitude: number;
  thickness: number;
  lighting: number;
  windDirection: number;
  windSpeed: number;
}

export interface Stars {
  enabled: boolean;
  density: number;
  brightness: number;
  size: number;
  sparkle: number;
  band: number;
  twinkle: number;
}

export interface Moon {
  enabled: boolean;
  color: string;
  elevation: number;
  azimuth: number;
  radius: number;
  phase: number;
  glow: number;
  textureScale: number;
}

export interface Nebula {
  enabled: boolean;
  primaryColor: string;
  secondaryColor: string;
  density: number;
  strength: number;
  scale: number;
  warp: number;
  filament: number;
  azimuth: number;
}

export interface Gas {
  enabled: boolean;
  color: string;
  density: number;
  glow: number;
  scale: number;
  azimuth: number;
  elevation: number;
}

export interface Dust {
  enabled: boolean;
  color: string;
  density: number;
  width: number;
  scale: number;
  azimuth: number;
}

export interface Fog {
  enabled: boolean;
  color: string;
  density: number;
  height: number;
  turbulence: number;
}

export const galaxyProfiles = ['spiral', 'barred', 'elliptical'] as const;
export type GalaxyProfile = (typeof galaxyProfiles)[number];

export interface Galaxy {
  enabled: boolean;
  profile: GalaxyProfile;
  coreColor: string;
  armColor: string;
  brightness: number;
  radius: number;
  azimuth: number;
  elevation: number;
  rotation: number;
  tilt: number;
  arms: number;
}

export interface Aurora {
  enabled: boolean;
  baseColor: string;
  tipColor: string;
  strength: number;
  height: number;
  width: number;
  azimuth: number;
  ripple: number;
  speed: number;
}

export interface DayCycle {
  enabled: boolean;
  hour: number;
  latitude: number;
  sunriseAzimuth: number;
  nightZenith: string;
  nightHorizon: string;
  twilightZenith: string;
  twilightHorizon: string;
}

export type BodyKind = 'moon' | 'planet';

export interface SkyBody extends Moon {
  id: string;
  kind: BodyKind;
  rings: boolean;
  ringTilt: number;
  depth: number;
}

export const MAX_EXTRA_BODIES = 3;

export interface SkyLayers {
  atmosphere: Atmosphere;
  clouds: Clouds;
  midClouds: Clouds;
  highClouds: Clouds;
  cloudSea: Clouds;
  stars: Stars;
  moon: Moon;
  nebula: Nebula;
  gas: Gas;
  dust: Dust;
  fog: Fog;
  galaxy: Galaxy;
  aurora: Aurora;
  dayCycle: DayCycle;
}

export const layerNames = [
  'atmosphere', 'clouds', 'midClouds', 'highClouds', 'cloudSea', 'stars', 'moon', 'nebula', 'gas', 'dust', 'fog', 'galaxy', 'aurora', 'dayCycle',
] as const satisfies readonly (keyof SkyLayers)[];
export type LayerName = (typeof layerNames)[number];
export type ToggleLayer = Exclude<LayerName, 'atmosphere'>;

/** Cloud layers, from the lowest above the viewer to the highest, then the sea below. */
export const cloudLayers = ['clouds', 'midClouds', 'highClouds', 'cloudSea'] as const;
export type CloudLayer = (typeof cloudLayers)[number];

export const colorFields = {
  atmosphere: ['zenith', 'midSky', 'horizon', 'lowerSky'],
  clouds: ['baseColor', 'shadowColor', 'edgeColor'],
  midClouds: ['baseColor', 'shadowColor', 'edgeColor'],
  highClouds: ['baseColor', 'shadowColor', 'edgeColor'],
  cloudSea: ['baseColor', 'shadowColor', 'edgeColor'],
  stars: [],
  moon: ['color'],
  nebula: ['primaryColor', 'secondaryColor'],
  gas: ['color'],
  dust: ['color'],
  fog: ['color'],
  galaxy: ['coreColor', 'armColor'],
  aurora: ['baseColor', 'tipColor'],
  dayCycle: ['nightZenith', 'nightHorizon', 'twilightZenith', 'twilightHorizon'],
} as const;

export type ColorKey<L extends LayerName> = (typeof colorFields)[L][number] & keyof SkyLayers[L];
export type NumberKey<L extends LayerName> = {
  [K in keyof SkyLayers[L]]: SkyLayers[L][K] extends number ? K : never;
}[keyof SkyLayers[L]] & string;

export interface NumericRange {
  min: number;
  max: number;
  step: number;
}

const fraction = { min: 0, max: 1, step: 0.01 };
const elevation = { min: -90, max: 90, step: 0.1 };
const azimuth = { min: 0, max: 360, step: 0.1 };

const cloudRanges = {
  coverage: fraction,
  density: fraction,
  scale: { min: 0.1, max: 10, step: 0.05 },
  softness: fraction,
  erosion: fraction,
  altitude: { min: 0.3, max: 8, step: 0.05 },
  thickness: { min: 0.15, max: 3, step: 0.05 },
  lighting: fraction,
  windDirection: azimuth,
  windSpeed: { min: 0, max: 0.5, step: 0.01 },
};

const moonRanges = {
  elevation,
  azimuth,
  radius: { min: 0.25, max: 45, step: 0.05 },
  phase: fraction,
  glow: fraction,
  textureScale: { min: 0.25, max: 4, step: 0.05 },
};

export const bodyRanges = {
  ...moonRanges,
  ringTilt: { min: -75, max: 75, step: 0.1 },
  depth: { min: 0, max: 10, step: 1 },
};

export type BodyNumberKey = keyof typeof bodyRanges;

export const numericRanges: { [L in LayerName]: Record<NumberKey<L>, NumericRange> } = {
  atmosphere: {
    horizonWidth: fraction,
    haze: fraction,
    exposure: { min: -3, max: 3, step: 0.01 },
    sunElevation: elevation,
    sunAzimuth: azimuth,
    scattering: fraction,
    sunRadius: { min: 0.1, max: 8, step: 0.05 },
    sunIntensity: { min: 0, max: 4, step: 0.05 },
    sunRays: fraction,
  },
  clouds: cloudRanges,
  midClouds: cloudRanges,
  highClouds: cloudRanges,
  // The sea lies below the viewer: altitude is the depth of its top.
  cloudSea: { ...cloudRanges, altitude: { min: 0.02, max: 3, step: 0.01 } },
  stars: {
    density: fraction,
    brightness: fraction,
    size: { min: 0.35, max: 2, step: 0.05 },
    sparkle: fraction,
    band: fraction,
    twinkle: fraction,
  },
  moon: moonRanges,
  nebula: {
    density: fraction,
    strength: { min: 0, max: 2, step: 0.01 },
    scale: { min: 0.25, max: 8, step: 0.05 },
    warp: fraction,
    filament: fraction,
    azimuth,
  },
  gas: {
    density: fraction,
    glow: { min: 0, max: 2, step: 0.01 },
    scale: { min: 0.35, max: 6, step: 0.05 },
    azimuth,
    elevation,
  },
  dust: {
    density: fraction,
    width: { min: 2, max: 65, step: 0.5 },
    scale: { min: 0.5, max: 8, step: 0.05 },
    azimuth,
  },
  fog: {
    density: fraction,
    height: { min: 1, max: 45, step: 0.5 },
    turbulence: fraction,
  },
  galaxy: {
    brightness: { min: 0, max: 2, step: 0.01 },
    radius: { min: 1, max: 55, step: 0.1 },
    azimuth,
    elevation,
    rotation: azimuth,
    tilt: { min: 0, max: 80, step: 0.5 },
    arms: { min: 2, max: 6, step: 1 },
  },
  aurora: {
    strength: { min: 0, max: 2, step: 0.01 },
    height: { min: 5, max: 65, step: 0.5 },
    width: fraction,
    azimuth,
    ripple: fraction,
    speed: { min: 0, max: 2, step: 0.01 },
  },
  dayCycle: {
    hour: { min: 0, max: 24, step: 0.05 },
    latitude: { min: -80, max: 80, step: 0.1 },
    sunriseAzimuth: azimuth,
  },
};

export interface SkyProject extends SkyLayers {
  schemaVersion: typeof SCHEMA_VERSION;
  generatorVersion: typeof GENERATOR_VERSION;
  title: string;
  seed: string;
  time: number;
  presetId: string | null;
  bodies: SkyBody[];
  elements: SkyElement[];
  variation: number;
}

const phaseOneAtmosphere = {
  zenith: '#29204E',
  midSky: '#8B427D',
  horizon: '#F27D71',
  lowerSky: '#211B3C',
  horizonWidth: 0.38,
  haze: 0.68,
  exposure: 0,
  sunElevation: 5.2,
  sunAzimuth: 17,
  scattering: 0.76,
};

const initialClouds: Clouds = {
  enabled: true,
  shape: 'cumulus',
  baseColor: '#D68A99',
  shadowColor: '#2E2043',
  edgeColor: '#FFD4A0',
  coverage: 0.53,
  density: 0.8,
  scale: 1,
  softness: 0.46,
  erosion: 0.53,
  altitude: 1.25,
  thickness: 1.35,
  lighting: 0.82,
  windDirection: 65,
  windSpeed: 0.04,
};

export const defaultLayers: SkyLayers = {
  atmosphere: {
    ...phaseOneAtmosphere,
    midSky: '#784577',
    horizon: '#EC8276',
    haze: 0.23,
    sunEnabled: true,
    sunElevation: 2.8,
    sunAzimuth: 14,
    scattering: 0.72,
    sunRadius: 0.7,
    sunIntensity: 1.15,
    sunRays: 0,
  },
  clouds: initialClouds,
  midClouds: {
    ...initialClouds,
    enabled: false,
    shape: 'towering',
    coverage: 0.42,
    density: 0.7,
    scale: 0.8,
    altitude: 2.3,
    thickness: 1.6,
    windDirection: 80,
    windSpeed: 0.05,
  },
  highClouds: {
    ...initialClouds,
    enabled: false,
    shape: 'cirrus',
    baseColor: '#CD9AB9',
    shadowColor: '#6A4274',
    edgeColor: '#FFE0B7',
    coverage: 0.46,
    density: 0.42,
    scale: 1.65,
    altitude: 3.8,
    thickness: 0.55,
    windDirection: 115,
    windSpeed: 0.08,
  },
  cloudSea: {
    ...initialClouds,
    enabled: false,
    shape: 'layered',
    coverage: 0.7,
    density: 0.85,
    scale: 1.2,
    altitude: 0.12,
    thickness: 0.9,
    windDirection: 40,
    windSpeed: 0.02,
  },
  stars: { enabled: false, density: 0.7, brightness: 0.68, size: 1, sparkle: 0, band: 0, twinkle: 0 },
  moon: {
    enabled: false,
    color: '#DDE8FF',
    elevation: 22,
    azimuth: 344,
    radius: 5.1,
    phase: 0.76,
    glow: 0.54,
    textureScale: 1,
  },
  nebula: {
    enabled: false, primaryColor: '#B65DF2', secondaryColor: '#435EFF',
    density: 0.57, strength: 0.92, scale: 2.4, warp: 0.62, filament: 0.6, azimuth: 18,
  },
  gas: { enabled: false, color: '#A67AF0', density: 0.55, glow: 0.82, scale: 1.55, azimuth: 338, elevation: 25 },
  dust: { enabled: false, color: '#2A1938', density: 0.53, width: 23, scale: 2.45, azimuth: 348 },
  fog: { enabled: false, color: '#A9AFC9', density: 0.48, height: 12, turbulence: 0.44 },
  galaxy: {
    enabled: false, profile: 'spiral', coreColor: '#FFE0B5', armColor: '#9EAAFF', brightness: 1.2,
    azimuth: 22, elevation: 17, radius: 16, rotation: 28, tilt: 41, arms: 3,
  },
  aurora: {
    enabled: false, baseColor: '#58F4B2', tipColor: '#9E7CFF',
    strength: 0.88, height: 24, width: 0.44, azimuth: 12, ripple: 0.62, speed: 0.34,
  },
  dayCycle: {
    enabled: false, hour: 17.5, latitude: 41.7, sunriseAzimuth: 90,
    nightZenith: '#03060F', nightHorizon: '#16203A', twilightZenith: '#2A2F63', twilightHorizon: '#F0895E',
  },
};

export const defaultProject: SkyProject = {
  schemaVersion: SCHEMA_VERSION,
  generatorVersion: GENERATOR_VERSION,
  title: 'Untitled sky',
  seed: '42819',
  time: 0,
  presetId: 'enchanted-sunset',
  bodies: [],
  elements: [],
  variation: 0,
  ...defaultLayers,
};

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function normalizeNumber(range: NumericRange, value: number) {
  const { min, max, step } = range;
  const clamped = clamp(value, min, max);
  return Number((Math.round(clamped / step) * step).toFixed(2));
}

export function normalizeColor(value: string) {
  return /^#[0-9a-f]{6}$/i.test(value) ? value.toUpperCase() : undefined;
}

export function normalizeSeed(seed: string) {
  return seed.trim().slice(0, MAX_SEED_LENGTH) || defaultProject.seed;
}

export function normalizeTitle(title: string) {
  return title.trim().slice(0, MAX_TITLE_LENGTH) || defaultProject.title;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Fields added after their layer existed. Older projects take the default.
const laterFields: Partial<Record<LayerName, readonly string[]>> = { atmosphere: ['sunRays'] };

function parseLayer<L extends LayerName>(layer: L, input: unknown): SkyLayers[L] {
  if (!isRecord(input)) throw new Error(`Invalid ${layer} settings.`);
  const result: Record<string, unknown> = {};
  const defaults = defaultLayers[layer];
  const ranges = numericRanges[layer] as Record<string, NumericRange>;
  for (const [field, fallback] of Object.entries(defaults)) {
    const value = input[field] === undefined && laterFields[layer]?.includes(field) ? fallback : input[field];
    if (typeof fallback === 'number' && typeof value === 'number' && Number.isFinite(value)) {
      result[field] = normalizeNumber(ranges[field], value);
      continue;
    }
    if (typeof fallback === 'boolean' && typeof value === 'boolean') {
      result[field] = value;
      continue;
    }
    if (typeof fallback === 'string' && typeof value === 'string') {
      if (field === 'shape' && cloudShapes.some((shape) => shape === value)) {
        result[field] = value;
        continue;
      }
      if (field === 'profile' && galaxyProfiles.some((profile) => profile === value)) {
        result[field] = value;
        continue;
      }
      if ((colorFields[layer] as readonly string[]).includes(field)) {
        const color = normalizeColor(value);
        if (color) {
          result[field] = color;
          continue;
        }
      }
    }
    throw new Error(`Invalid ${layer} value for ${field}.`);
  }
  return result as unknown as SkyLayers[L];
}

function parseBodies(input: unknown): SkyBody[] {
  if (!Array.isArray(input) || input.length > MAX_EXTRA_BODIES) {
    throw new Error('Invalid celestial bodies.');
  }
  const ids = new Set<string>();
  return input.map((body) => {
    if (
      !isRecord(body) || typeof body.id !== 'string' || !/^[a-z0-9_-]{1,30}$/i.test(body.id) ||
      ids.has(body.id) || (body.kind !== 'moon' && body.kind !== 'planet') || typeof body.rings !== 'boolean'
    ) {
      throw new Error('Invalid celestial body.');
    }
    const { ringTilt, depth } = body;
    if (typeof ringTilt !== 'number' || typeof depth !== 'number' || !Number.isFinite(ringTilt) || !Number.isFinite(depth)) {
      throw new Error('Invalid ring or depth settings.');
    }
    ids.add(body.id);
    return {
      ...parseLayer('moon', body),
      id: body.id,
      kind: body.kind,
      rings: body.rings,
      ringTilt: normalizeNumber(bodyRanges.ringTilt, ringTilt),
      depth: normalizeNumber(bodyRanges.depth, depth),
    };
  });
}

function parseElements(input: unknown): SkyElement[] {
  if (!Array.isArray(input) || input.length > MAX_ELEMENTS) throw new Error('Invalid scene elements.');
  const ids = new Set<string>();
  return input.map((item) => {
    if (
      !isRecord(item) || typeof item.id !== 'string' || !/^[a-z0-9_-]{1,30}$/i.test(item.id) ||
      ids.has(item.id) || typeof item.kind !== 'string' || !Object.hasOwn(elementCatalog, item.kind) ||
      typeof item.enabled !== 'boolean'
    ) {
      throw new Error('Invalid scene element.');
    }
    const color = typeof item.color === 'string' ? normalizeColor(item.color) : undefined;
    const accent = typeof item.accent === 'string' ? normalizeColor(item.accent) : undefined;
    if (!color || !accent) throw new Error('Invalid scene element color.');

    const fields = Object.entries(elementRanges).map(([field, range]) => {
      const value = item[field];
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`Invalid element ${field}.`);
      return [field, normalizeNumber(range, value)];
    });
    ids.add(item.id);
    return {
      ...Object.fromEntries(fields) as Pick<SkyElement, keyof typeof elementRanges>,
      id: item.id, kind: item.kind as ElementKind, enabled: item.enabled, color, accent,
    };
  });
}

export function parseProject(value: unknown): SkyProject {
  if (
    !isRecord(value) ||
    typeof value.title !== 'string' ||
    typeof value.seed !== 'string' ||
    typeof value.time !== 'number' ||
    !Number.isFinite(value.time) ||
    (value.presetId !== null && typeof value.presetId !== 'string')
  ) {
    throw new Error('Unsupported or invalid Aether project.');
  }

  const metadata = {
    schemaVersion: SCHEMA_VERSION,
    generatorVersion: GENERATOR_VERSION,
    title: normalizeTitle(value.title),
    seed: normalizeSeed(value.seed),
    time: value.time,
    presetId: value.presetId,
  } as const;

  if (value.schemaVersion === 1 && value.generatorVersion === '0.1.0' && isRecord(value.atmosphere)) {
    const atmosphere = parseLayer('atmosphere', {
      ...value.atmosphere,
      sunEnabled: true,
      sunRadius: defaultLayers.atmosphere.sunRadius,
      sunIntensity: 0,
    });
    const wasUntouched =
      metadata.title === defaultProject.title &&
      metadata.seed === defaultProject.seed &&
      metadata.time === 0 &&
      metadata.presetId === defaultProject.presetId &&
      (Object.keys(phaseOneAtmosphere) as (keyof typeof phaseOneAtmosphere)[]).every(
        (field) => phaseOneAtmosphere[field] === atmosphere[field],
      );
    if (wasUntouched) return { ...defaultProject };
    return {
      ...defaultProject,
      ...metadata,
      atmosphere,
      clouds: { ...defaultLayers.clouds, enabled: false, windSpeed: 0 },
    };
  }

  if (value.schemaVersion === 2 && value.generatorVersion === '0.2.0') {
    if (!isRecord(value.clouds) || !isRecord(value.stars) || !isRecord(value.atmosphere)) {
      throw new Error('Invalid Phase 2 layers.');
    }
    return {
      ...defaultProject,
      ...metadata,
      atmosphere: parseLayer('atmosphere', { ...value.atmosphere, sunEnabled: true }),
      clouds: parseLayer('clouds', { ...value.clouds, windDirection: 0, windSpeed: 0 }),
      stars: parseLayer('stars', { ...value.stars, sparkle: 0, band: 0, twinkle: 0 }),
      moon: parseLayer('moon', value.moon),
    };
  }

  const atmosphere = value.atmosphere;
  const beforeSpaceLayers = value.schemaVersion === 3 && value.generatorVersion === '0.4.0' && isRecord(atmosphere);
  const beforeElements = value.schemaVersion === 4 && value.generatorVersion === '0.4.1';
  const beforeDayCycle = value.schemaVersion === 5 && value.generatorVersion === '0.4.2';
  const beforeCloudLayers = value.schemaVersion === 6 && value.generatorVersion === '0.5.0';
  const current = value.schemaVersion === SCHEMA_VERSION && value.generatorVersion === GENERATOR_VERSION;
  if (
    (!beforeSpaceLayers && !beforeElements && !beforeDayCycle && !beforeCloudLayers && !current) ||
    typeof value.variation !== 'number' || !Number.isInteger(value.variation) || value.variation < 0 ||
    value.variation > 0xffffffff
  ) {
    throw new Error('Unsupported or invalid Aether project.');
  }

  return {
    ...metadata,
    atmosphere: parseLayer('atmosphere', beforeSpaceLayers ? { ...atmosphere, sunEnabled: true } : atmosphere),
    clouds: parseLayer('clouds', value.clouds),
    midClouds: current ? parseLayer('midClouds', value.midClouds) : defaultLayers.midClouds,
    highClouds: parseLayer('highClouds', value.highClouds),
    cloudSea: current ? parseLayer('cloudSea', value.cloudSea) : defaultLayers.cloudSea,
    stars: parseLayer('stars', value.stars),
    moon: parseLayer('moon', value.moon),
    nebula: parseLayer('nebula', value.nebula),
    gas: beforeSpaceLayers ? defaultLayers.gas : parseLayer('gas', value.gas),
    dust: beforeSpaceLayers ? defaultLayers.dust : parseLayer('dust', value.dust),
    fog: beforeSpaceLayers ? defaultLayers.fog : parseLayer('fog', value.fog),
    galaxy: beforeSpaceLayers ? defaultLayers.galaxy : parseLayer('galaxy', value.galaxy),
    aurora: parseLayer('aurora', value.aurora),
    bodies: parseBodies(value.bodies),
    elements: current || beforeDayCycle || beforeCloudLayers ? parseElements(value.elements) : [],
    dayCycle: current || beforeCloudLayers ? parseLayer('dayCycle', value.dayCycle) : defaultLayers.dayCycle,
    variation: value.variation,
  };
}
