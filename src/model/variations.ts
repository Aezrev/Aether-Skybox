import { normalizeNumber, numericRanges } from './schema';
import type { Clouds, NumericRange, SkyProject } from './schema';
import { elementRanges } from './elements';
import { layerSeed, mulberry32 } from './seed';

export const variationGroups = {
  palette: 'Sky palette',
  composition: 'Atmosphere and composition',
  clouds: 'Cloud layers',
  stars: 'Stars',
  bodies: 'Celestial bodies',
  nebula: 'Nebula',
  space: 'Gas, dust, fog and galaxy',
  elements: 'Scene elements',
  aurora: 'Aurora',
} as const;

export type VariationGroup = keyof typeof variationGroups;
export type VariationTarget = 'all' | VariationGroup;

function tint(hex: string, color: string, amount: number) {
  const channels = [1, 3, 5].map((start) => {
    const source = Number.parseInt(hex.slice(start, start + 2), 16);
    const target = Number.parseInt(color.slice(start, start + 2), 16);
    return Math.round(source + (target - source) * amount).toString(16).padStart(2, '0');
  });
  return `#${channels.join('').toUpperCase()}`;
}

export function varyProject(project: SkyProject, amount: number, target: VariationTarget, locks: readonly VariationGroup[]): SkyProject {
  const allowed = (group: VariationGroup) => !locks.includes(group) && (target === 'all' || group === target);
  if (amount <= 0 || !Object.keys(variationGroups).some((group) => allowed(group as VariationGroup))) return project;
  const variation = (project.variation + 1) >>> 0;
  const key = `${project.seed}:${variation}`;
  function adjustment(group: string) {
    const random = mulberry32(layerSeed(key, group));
    return (value: number, delta: number, range: NumericRange) =>
      normalizeNumber(range, value + (random() * 2 - 1) * delta * amount);
  }

  const next = { ...project, variation };
  if (allowed('palette')) {
    const colors = ['#EA8978', '#9B72D8', '#62BCC8', '#DDB9FF', '#F3CB85'];
    const random = mulberry32(layerSeed(key, 'palette'));
    const accent = colors[Math.floor(random() * colors.length)];
    next.atmosphere = {
      ...next.atmosphere,
      zenith: tint(project.atmosphere.zenith, accent, amount * 0.17),
      midSky: tint(project.atmosphere.midSky, accent, amount * 0.29),
      horizon: tint(project.atmosphere.horizon, accent, amount * 0.38),
      lowerSky: tint(project.atmosphere.lowerSky, accent, amount * 0.14),
    };
  }
  if (allowed('composition')) {
    const adjust = adjustment('composition');
    const r = numericRanges.atmosphere;
    next.atmosphere = {
      ...next.atmosphere,
      sunAzimuth: adjust(project.atmosphere.sunAzimuth, 42, r.sunAzimuth),
      sunElevation: adjust(project.atmosphere.sunElevation, 13, r.sunElevation),
      horizonWidth: adjust(project.atmosphere.horizonWidth, 0.22, r.horizonWidth),
      exposure: adjust(project.atmosphere.exposure, 0.48, r.exposure),
    };
  }
  if (allowed('clouds')) {
    for (const layer of ['clouds', 'highClouds'] as const) {
      const current: Clouds = project[layer];
      const adjust = adjustment(layer);
      const r = numericRanges[layer];
      next[layer] = {
        ...current,
        coverage: adjust(current.coverage, 0.18, r.coverage),
        density: adjust(current.density, 0.16, r.density),
        scale: adjust(current.scale, 0.56, r.scale),
        erosion: adjust(current.erosion, 0.26, r.erosion),
      };
    }
  }
  if (allowed('stars')) {
    const adjust = adjustment('stars');
    const r = numericRanges.stars;
    const stars = project.stars;
    next.stars = {
      ...stars, density: adjust(stars.density, 0.24, r.density), brightness: adjust(stars.brightness, 0.22, r.brightness),
      sparkle: adjust(stars.sparkle, 0.35, r.sparkle), band: adjust(stars.band, 0.3, r.band),
    };
  }
  if (allowed('bodies')) {
    const adjust = adjustment('bodies');
    const r = numericRanges.moon;
    next.moon = {
      ...project.moon, phase: adjust(project.moon.phase, 0.3, r.phase), glow: adjust(project.moon.glow, 0.23, r.glow),
      radius: adjust(project.moon.radius, 2.2, r.radius),
    };
    next.bodies = project.bodies.map((body) => ({
      ...body, phase: adjust(body.phase, 0.27, r.phase), glow: adjust(body.glow, 0.2, r.glow),
      radius: adjust(body.radius, 1.8, r.radius),
    }));
  }
  if (allowed('nebula')) {
    const adjust = adjustment('nebula');
    const r = numericRanges.nebula;
    next.nebula = {
      ...project.nebula, density: adjust(project.nebula.density, 0.2, r.density),
      warp: adjust(project.nebula.warp, 0.26, r.warp), filament: adjust(project.nebula.filament, 0.23, r.filament),
    };
  }
  if (allowed('space')) {
    const gas = adjustment('gas');
    const dust = adjustment('dust');
    const fog = adjustment('fog');
    const galaxy = adjustment('galaxy');
    next.gas = {
      ...project.gas,
      density: gas(project.gas.density, 0.21, numericRanges.gas.density),
      scale: gas(project.gas.scale, 0.55, numericRanges.gas.scale),
    };
    next.dust = {
      ...project.dust,
      density: dust(project.dust.density, 0.24, numericRanges.dust.density),
      width: dust(project.dust.width, 8, numericRanges.dust.width),
    };
    next.fog = {
      ...project.fog,
      density: fog(project.fog.density, 0.19, numericRanges.fog.density),
      height: fog(project.fog.height, 5, numericRanges.fog.height),
    };
    next.galaxy = {
      ...project.galaxy,
      brightness: galaxy(project.galaxy.brightness, 0.36, numericRanges.galaxy.brightness),
      radius: galaxy(project.galaxy.radius, 4, numericRanges.galaxy.radius),
    };
  }
  if (allowed('elements')) {
    next.elements = project.elements.map((item) => {
      const adjust = adjustment(`element-${item.id}`);
      return {
        ...item,
        elevation: adjust(item.elevation, 5, elementRanges.elevation),
        radius: adjust(item.radius, 3.2, elementRanges.radius),
        opacity: adjust(item.opacity, 0.13, elementRanges.opacity),
      };
    });
  }
  if (allowed('aurora')) {
    const adjust = adjustment('aurora');
    const r = numericRanges.aurora;
    next.aurora = {
      ...project.aurora, strength: adjust(project.aurora.strength, 0.4, r.strength),
      height: adjust(project.aurora.height, 9, r.height), ripple: adjust(project.aurora.ripple, 0.3, r.ripple),
    };
  }
  return next;
}
