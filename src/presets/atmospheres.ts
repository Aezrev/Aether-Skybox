import { defaultLayers, defaultProject } from '../model/schema';
import type { SkyBody, SkyLayers, SkyProject } from '../model/schema';
import { makeElement } from '../model/elements';
import type { ElementKind, SkyElement } from '../model/elements';

export interface SkyPreset {
  id: string;
  name: string;
  seed: string;
  layers: SkyLayers;
  bodies?: readonly SkyBody[];
  elements?: readonly SkyElement[];
}

const nightStars = { ...defaultLayers.stars, enabled: true, density: 0.72, brightness: 0.86, sparkle: 0.45, twinkle: 0.18 };

function presetPlanet(id: string, patch: Partial<SkyBody>): SkyBody {
  return {
    ...defaultLayers.moon, id, kind: 'planet', enabled: true,
    radius: 5.2, glow: 0.33, rings: true, ringTilt: 29, depth: 4, ...patch,
  };
}

function presetElement(kind: ElementKind, id: string, patch: Partial<Omit<SkyElement, 'id' | 'kind'>>): SkyElement {
  return { ...makeElement(kind, id), ...patch };
}

export const presets: readonly SkyPreset[] = [
  {
    id: 'enchanted-sunset',
    name: 'Enchanted Sunset',
    seed: defaultProject.seed,
    layers: defaultLayers,
  },
  {
    id: 'moonlit-kingdom',
    name: 'Moonlit Kingdom',
    seed: '83721',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere,
        zenith: '#050B19',
        midSky: '#14274C',
        horizon: '#6581AE',
        lowerSky: '#101A34',
        horizonWidth: 0.29,
        haze: 0.29,
        exposure: -0.17,
        sunElevation: 22,
        sunAzimuth: 344,
        scattering: 0.16,
        sunIntensity: 0,
      },
      clouds: {
        ...defaultLayers.clouds,
        baseColor: '#617398',
        shadowColor: '#121B37',
        edgeColor: '#B3CDEF',
        coverage: 0.36,
        density: 0.71,
        scale: 1.05,
        altitude: 1.15,
        thickness: 0.9,
        lighting: 0.67,
      },
      stars: { ...defaultLayers.stars, enabled: true, density: 0.8, brightness: 0.9, size: 1.05 },
      moon: { ...defaultLayers.moon, enabled: true },
    },
  },
  {
    id: 'celestial-daylight',
    name: 'Celestial Daylight',
    seed: '76305',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere,
        zenith: '#1655B6',
        midSky: '#419CE4',
        horizon: '#A5E1F7',
        lowerSky: '#3E6497',
        horizonWidth: 0.48,
        haze: 0.15,
        exposure: 0.03,
        sunElevation: 27,
        sunAzimuth: 334,
        scattering: 0.38,
        sunRadius: 0.65,
        sunIntensity: 1.3,
      },
      clouds: {
        ...defaultLayers.clouds,
        baseColor: '#F6F5FF',
        shadowColor: '#7389B1',
        edgeColor: '#FFF8E9',
        coverage: 0.51,
        density: 0.7,
        scale: 0.94,
        altitude: 1.45,
        thickness: 1.5,
        lighting: 0.72,
      },
      stars: defaultLayers.stars,
      moon: defaultLayers.moon,
    },
  },
  {
    id: 'cosmic-fantasy',
    name: 'Cosmic Fantasy',
    seed: 'violet-orbit',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere, zenith: '#0A061B', midSky: '#18112F', horizon: '#261840', lowerSky: '#0C071F',
        haze: 0.08, sunEnabled: false, scattering: 0.26, sunAzimuth: 22, sunElevation: 19, sunIntensity: 0.95,
      },
      clouds: { ...defaultLayers.clouds, enabled: false },
      stars: { ...nightStars, band: 0.78, density: 0.85, sparkle: 0.7 },
      nebula: {
        ...defaultLayers.nebula, enabled: true, primaryColor: '#D463EC', secondaryColor: '#5370ED',
        strength: 1.04, density: 0.62, warp: 0.74, scale: 2.75, azimuth: 346,
      },
      gas: { ...defaultLayers.gas, enabled: true, color: '#A652CA', glow: 0.63 },
      dust: { ...defaultLayers.dust, enabled: true, density: 0.34, width: 31, azimuth: 336 },
      galaxy: { ...defaultLayers.galaxy, enabled: true, azimuth: 24, elevation: 12, radius: 14 },
    },
    bodies: [
      presetPlanet('violet-giant', { color: '#D6B0E8', azimuth: 333, elevation: 19, radius: 6.1, ringTilt: 24 }),
      presetPlanet('amber-moon', { kind: 'moon', rings: false, color: '#FFDCAD', azimuth: 33, elevation: 28, radius: 1.65, depth: 3 }),
    ],
  },
  {
    id: 'alien-worlds',
    name: 'Alien Worlds',
    seed: 'jade-frontier',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere, zenith: '#031321', midSky: '#092B3C', horizon: '#185360', lowerSky: '#04141F',
        haze: 0.18, sunIntensity: 0, scattering: 0.14, sunAzimuth: 344, sunElevation: 19,
      },
      clouds: {
        ...defaultLayers.clouds, baseColor: '#225668', shadowColor: '#071A27', edgeColor: '#64B8AD',
        coverage: 0.31, density: 0.59, shape: 'cirrus',
      },
      stars: { ...nightStars, density: 0.76, band: 0.39 },
      aurora: {
        ...defaultLayers.aurora, enabled: true, baseColor: '#4AF5AB', tipColor: '#82A0FF',
        height: 32, width: 0.57, strength: 0.97, ripple: 0.7, azimuth: 9,
      },
      fog: { ...defaultLayers.fog, enabled: true, color: '#226273', density: 0.32, height: 10 },
    },
    bodies: [presetPlanet('jade-planet', { color: '#84DCDB', azimuth: 338, elevation: 25, radius: 5.4, ringTilt: -27 })],
  },
  {
    id: 'heavenly-realm',
    name: 'Heavenly Realm',
    seed: '827641',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere,
        zenith: '#514479',
        midSky: '#AB7BA4',
        horizon: '#F5CF9D',
        lowerSky: '#4C355A',
        horizonWidth: 0.48,
        haze: 0.22,
        exposure: 0.12,
        sunElevation: 4.5,
        sunAzimuth: 337,
        scattering: 0.55,
        sunIntensity: 0.8,
      },
      clouds: {
        ...defaultLayers.clouds,
        shape: 'cirrus',
        baseColor: '#E4BDB9',
        shadowColor: '#755D8A',
        edgeColor: '#FFF4D5',
        coverage: 0.58,
        density: 0.61,
        scale: 1.25,
        altitude: 1.8,
        thickness: 0.75,
      },
      stars: defaultLayers.stars,
      moon: defaultLayers.moon,
    },
  },
  {
    id: 'dark-fantasy',
    name: 'Dark Fantasy',
    seed: 'cobalt-night',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere, zenith: '#080C19', midSky: '#142548', horizon: '#254C89', lowerSky: '#090D21',
        haze: 0.15, sunAzimuth: 338, sunElevation: 18, sunIntensity: 0, scattering: 0.1, exposure: -0.07,
      },
      clouds: {
        ...defaultLayers.clouds, baseColor: '#4D6C9D', shadowColor: '#0A1028', edgeColor: '#97CBFF',
        coverage: 0.43, density: 0.83, altitude: 1.1, shape: 'storm',
      },
      stars: { ...nightStars, density: 0.62, band: 0.41, sparkle: 0.85 },
      moon: { ...defaultLayers.moon, enabled: true, color: '#AFCFFF', azimuth: 335, elevation: 22, radius: 1.1, phase: 0.92 },
    },
  },
  {
    id: 'dreamscape',
    name: 'Dreamscape',
    seed: 'orchid-tide',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere, zenith: '#6465C0', midSky: '#AE8BD8', horizon: '#F6AACB', lowerSky: '#534177',
        haze: 0.23, scattering: 0.48, sunAzimuth: 329, sunElevation: 12, sunIntensity: 0.4,
      },
      clouds: {
        ...defaultLayers.clouds, baseColor: '#F1AAD8', shadowColor: '#68528D', edgeColor: '#FFE5EC',
        coverage: 0.58, density: 0.7, altitude: 1.25, thickness: 1.45, shape: 'layered',
      },
      highClouds: {
        ...defaultLayers.highClouds, enabled: true, baseColor: '#E8B1E3', shadowColor: '#9B6FBB', edgeColor: '#FFE5EC',
      },
      moon: { ...defaultLayers.moon, enabled: true, color: '#FFE8EE', azimuth: 14, elevation: 27, radius: 3.2, phase: 0.62 },
    },
  },
  {
    id: 'blood-moon',
    name: 'Blood Moon',
    seed: 'ember-eclipse',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere, zenith: '#100910', midSky: '#3A111E', horizon: '#91262D', lowerSky: '#130913',
        sunAzimuth: 11, sunElevation: 16, sunRadius: 2.4, sunIntensity: 0.72, scattering: 0.55, haze: 0.25,
      },
      clouds: {
        ...defaultLayers.clouds, baseColor: '#A23E4B', shadowColor: '#190C19', edgeColor: '#FF8E53',
        coverage: 0.34, density: 0.85, shape: 'storm',
      },
      stars: { ...nightStars, brightness: 0.6, density: 0.51 },
      moon: {
        ...defaultLayers.moon, enabled: true, color: '#EA614A', azimuth: 10, elevation: 16,
        radius: 5.4, phase: 0.18, glow: 0.86,
      },
    },
  },
  {
    id: 'eternal-storm',
    name: 'Eternal Storm',
    seed: 'thunderbank',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere, zenith: '#10151E', midSky: '#273C55', horizon: '#64798F', lowerSky: '#141D2B',
        sunAzimuth: 26, sunElevation: 21, sunIntensity: 0.15, scattering: 0.22, exposure: -0.25, haze: 0.27,
      },
      clouds: {
        ...defaultLayers.clouds, baseColor: '#7D8AA2', shadowColor: '#131D32', edgeColor: '#D6E8FF',
        coverage: 0.69, density: 0.95, altitude: 0.95, thickness: 2.1, shape: 'towering', windSpeed: 0.11,
      },
      highClouds: {
        ...defaultLayers.highClouds, enabled: true, baseColor: '#8D98A9', shadowColor: '#2F3D55', edgeColor: '#C8D6EA',
        coverage: 0.48, density: 0.52, windDirection: 80, windSpeed: 0.16,
      },
      fog: { ...defaultLayers.fog, enabled: true, color: '#7C91AB', density: 0.35, height: 8.5 },
    },
  },
  {
    id: 'golden-heavens',
    name: 'Golden Heavens',
    seed: 'gilded-ascent',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere, zenith: '#16313A', midSky: '#58776A', horizon: '#F0CF7C', lowerSky: '#1B2A2D',
        haze: 0.12, horizonWidth: 0.42, sunAzimuth: 0, sunElevation: 30, sunRadius: 1.1, sunIntensity: 1.7,
        scattering: 0.92, sunRays: 0.95,
      },
      clouds: {
        ...defaultLayers.clouds, shape: 'cumulus', coverage: 0.56, density: 0.9, scale: 1.1, erosion: 0.85,
        altitude: 1.1, thickness: 1.5, lighting: 1, baseColor: '#FFE29A', shadowColor: '#24393B', edgeColor: '#FFF4CC',
      },
      midClouds: {
        ...defaultLayers.midClouds, enabled: true, coverage: 0.42, density: 0.85, scale: 0.75, erosion: 0.8,
        altitude: 2.9, thickness: 2.2, lighting: 1, baseColor: '#F6D684', shadowColor: '#2C4442', edgeColor: '#FFF0C0',
      },
    },
  },
  {
    id: 'storm-eye',
    name: 'Storm Eye',
    seed: 'eye-of-the-gale',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere, zenith: '#A9C3E6', midSky: '#4F668C', horizon: '#2F3E58', lowerSky: '#121826',
        haze: 0.08, horizonWidth: 0.3, sunAzimuth: 20, sunElevation: 68, sunRadius: 1.4, sunIntensity: 2.2,
        scattering: 0.85, sunRays: 0.65,
      },
      clouds: {
        ...defaultLayers.clouds, shape: 'storm', coverage: 0.74, density: 1, scale: 0.9, erosion: 0.9, softness: 0.35,
        altitude: 0.9, thickness: 2.3, lighting: 1, baseColor: '#BCCAE0', shadowColor: '#121A29', edgeColor: '#F4F8FF',
        windSpeed: 0.09,
      },
      midClouds: {
        ...defaultLayers.midClouds, enabled: true, coverage: 0.58, density: 0.9, scale: 0.65, erosion: 0.85,
        altitude: 3.4, thickness: 2, lighting: 0.95, baseColor: '#A3B1D0', shadowColor: '#192234', edgeColor: '#EAF1FF',
      },
    },
  },
  {
    id: 'above-the-clouds',
    name: 'Above the Clouds',
    seed: 'summit-dusk',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere, zenith: '#1B3B52', midSky: '#3D8790', horizon: '#F4B06C', lowerSky: '#2A2236',
        haze: 0.1, horizonWidth: 0.4, sunAzimuth: 340, sunElevation: 4, sunRadius: 0.9, sunIntensity: 1.4,
        scattering: 0.9, sunRays: 0.45,
      },
      clouds: { ...defaultLayers.clouds, enabled: false },
      midClouds: {
        ...defaultLayers.midClouds, enabled: true, shape: 'cirrus', coverage: 0.4, density: 0.5, scale: 1.4,
        altitude: 4, thickness: 0.6, lighting: 1, baseColor: '#F7C49A', shadowColor: '#4A4466', edgeColor: '#FFE1B6',
      },
      highClouds: {
        ...defaultLayers.highClouds, enabled: true, coverage: 0.34, density: 0.38, baseColor: '#F2C6A8',
        shadowColor: '#5A4E70', edgeColor: '#FFE6C4',
      },
      cloudSea: {
        ...defaultLayers.cloudSea, enabled: true, shape: 'cumulus', coverage: 0.78, density: 0.9, scale: 1.3, erosion: 0.85,
        altitude: 0.18, thickness: 1.1, lighting: 1, baseColor: '#F0B08A', shadowColor: '#4A3A5C', edgeColor: '#FFD9A6',
      },
    },
  },
  {
    id: 'ember-towers',
    name: 'Ember Towers',
    seed: 'ember-cathedral',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere, zenith: '#251B38', midSky: '#7E3548', horizon: '#F48A48', lowerSky: '#181833',
        haze: 0.14, horizonWidth: 0.46, sunAzimuth: 0, sunElevation: 9, sunRadius: 1, sunIntensity: 1.1,
        scattering: 1, sunRays: 0.35,
      },
      clouds: {
        ...defaultLayers.clouds, shape: 'cumulus', coverage: 0.44, density: 0.95, scale: 0.7, erosion: 0.9,
        altitude: 1.3, thickness: 2.2, lighting: 1, baseColor: '#FF9E6A', shadowColor: '#35366A', edgeColor: '#FFD08A',
        windSpeed: 0.03,
      },
      midClouds: {
        ...defaultLayers.midClouds, enabled: true, shape: 'towering', coverage: 0.4, density: 0.9, scale: 0.6,
        altitude: 3.8, thickness: 2.4, lighting: 1, baseColor: '#E9787A', shadowColor: '#2E3364', edgeColor: '#FFC08A',
      },
    },
  },
  {
    id: 'isles-above',
    name: 'Isles Above',
    seed: 'amber-archipelago',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere, zenith: '#534D83', midSky: '#B0819C', horizon: '#F6AE82', lowerSky: '#503653',
        haze: 0.18, sunAzimuth: 11, sunElevation: 5.1, scattering: 0.53, sunIntensity: 1.17,
      },
      clouds: {
        ...defaultLayers.clouds, shape: 'cumulus', coverage: 0.42, density: 0.46, altitude: 1.65, thickness: 1.05,
        baseColor: '#CE929B', shadowColor: '#705478', edgeColor: '#FFE0B5', lighting: 0.75,
      },
    },
    elements: [
      presetElement('waterfall', 'amber-waterfalls', { azimuth: 342, elevation: 10, radius: 11, color: '#594456', accent: '#D5B989' }),
      presetElement('castle', 'ivory-keep', { azimuth: 20, elevation: 14, radius: 7.6, color: '#594767', accent: '#DDB6A3', depth: 8 }),
      presetElement('mountains', 'far-crags', { azimuth: 357, elevation: 6, radius: 5.1, color: '#977081', accent: '#DCB494', opacity: 0.43, depth: 9 }),
      presetElement('whale', 'distant-whale', { azimuth: 6, elevation: 22, radius: 7.5, color: '#4C405B', accent: '#B8A0B1', opacity: 0.64, motion: 0.28 }),
    ],
  },
  {
    id: 'astral-veil',
    name: 'Astral Veil',
    seed: 'cinder-transit',
    layers: {
      ...defaultLayers,
      atmosphere: {
        ...defaultLayers.atmosphere, zenith: '#091328', midSky: '#252849', horizon: '#5E3F62', lowerSky: '#18182F',
        haze: 0.10, sunEnabled: false, sunAzimuth: 12,
      },
      clouds: {
        ...defaultLayers.clouds, shape: 'cirrus', coverage: 0.24, density: 0.46, altitude: 2.4, thickness: 0.8,
        baseColor: '#69517D', shadowColor: '#282541', edgeColor: '#A391C6', lighting: 0.43,
      },
      stars: { ...nightStars, density: 0.78, band: 0.32 },
      nebula: { ...defaultLayers.nebula, enabled: true, strength: 0.64, density: 0.51, azimuth: 340 },
    },
    elements: [
      presetElement('solarEclipse', 'cinder-sun', { azimuth: 339, elevation: 20, radius: 13, opacity: 1, glow: 0.96, accent: '#FFCC92' }),
      presetElement('circle', 'astral-seal', { azimuth: 17, elevation: 13, radius: 10, rotation: -12, accent: '#AED8FF', glow: 0.67 }),
      presetElement('meteors', 'cinder-trails', { azimuth: 12, elevation: 30, radius: 13, opacity: 0.52, motion: 0.28 }),
    ],
  },
];

export function applyPreset(project: SkyProject, preset: SkyPreset): SkyProject {
  return {
    ...project,
    seed: preset.seed,
    time: 0,
    presetId: preset.id,
    ...preset.layers,
    // The day cycle describes how a sky changes over time, so it survives a preset change.
    dayCycle: project.dayCycle,
    bodies: (preset.bodies ?? []).map((body) => ({ ...body })),
    elements: (preset.elements ?? []).map((item) => ({ ...item })),
    variation: 0,
  };
}

export function getPresetLayers(id: string | null) {
  return presets.find((preset) => preset.id === id)?.layers ?? defaultLayers;
}
