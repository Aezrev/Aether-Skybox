import { Color, Vector2, Vector3 } from 'three';
import { cloudLayers, cloudShapes, galaxyProfiles } from '../model/schema';
import { evaluateDayCycle } from '../model/dayCycle';
import type { CloudLayer, Clouds, Moon, SkyBody, SkyProject } from '../model/schema';
import { layerSeed, mulberry32 } from '../model/seed';
import { viewBasis } from './directions';
import type { ProjectionOptions, RayBasis } from './directions';
import { makeElementUniforms } from './elementUniforms';

const DEGREES = Math.PI / 180;

function cloudUniforms() {
  return {
    enabled: false, shape: 0,
    baseColor: new Color(), shadowColor: new Color(), edgeColor: new Color(),
    seedOffset: new Vector3(), wind: new Vector3(),
    coverage: 0, density: 0, scale: 0, softness: 0, erosion: 0, altitude: 0, thickness: 0, lighting: 0,
  };
}

function bodyUniforms() {
  return {
    enabled: false, color: new Color(),
    forward: new Vector3(), right: new Vector3(), up: new Vector3(), seedOffset: new Vector3(),
    radius: 0, phase: 0, glow: 0, textureScale: 0, planet: false, rings: false, ringTilt: 0,
  };
}

export function makeUniforms() {
  return {
    ...makeElementUniforms(),
    uForward: { value: new Vector3() },
    uRight: { value: new Vector3() },
    uUp: { value: new Vector3() },
    uRayScale: { value: new Vector2() },
    uRasterSize: { value: new Vector2() },
    uRasterOrigin: { value: new Vector2() },
    uProjection: { value: 0 },
    uAxes: { value: false },
    uTime: { value: 0 },
    uExposure: { value: 0 },
    uCloudSteps: { value: 24 },
    uPixelAngle: { value: 0 },
    uSky: {
      value: {
        atmosphere: {
          zenith: new Color(), midSky: new Color(), horizon: new Color(), lowerSky: new Color(),
          lightDirection: new Vector3(), seedOffset: new Vector3(),
          horizonWidth: 0, haze: 0, scattering: 0, sunEnabled: false, sunRadius: 0, sunIntensity: 0, sunRays: 0,
        },
        cloudLayers: Array.from({ length: cloudLayers.length }, cloudUniforms),
        cloudCount: 0,
        stars: {
          enabled: false, seedOffset: new Vector3(), bandAxis: new Vector3(),
          density: 0, brightness: 0, size: 0, sparkle: 0, band: 0, twinkle: 0,
        },
        bodies: Array.from({ length: 4 }, bodyUniforms),
        nebula: {
          enabled: false, primaryColor: new Color(), secondaryColor: new Color(),
          seedOffset: new Vector3(), axis: new Vector3(),
          density: 0, strength: 0, scale: 0, warp: 0, filament: 0,
        },
        gas: {
          enabled: false, color: new Color(), seedOffset: new Vector3(), forward: new Vector3(),
          density: 0, glow: 0, scale: 0,
        },
        dust: {
          enabled: false, color: new Color(), seedOffset: new Vector3(), axis: new Vector3(),
          density: 0, width: 0, scale: 0,
        },
        fog: {
          enabled: false, color: new Color(), seedOffset: new Vector3(), density: 0, height: 0, turbulence: 0,
        },
        galaxy: {
          enabled: false, profile: 0, coreColor: new Color(), armColor: new Color(), seedOffset: new Vector3(),
          forward: new Vector3(), right: new Vector3(), up: new Vector3(),
          brightness: 0, radiusScale: 0, minAlignment: 0, inclination: 0, arms: 0,
        },
        aurora: {
          enabled: false, baseColor: new Color(), tipColor: new Color(),
          forward: new Vector3(), right: new Vector3(),
          strength: 0, height: 0, width: 0, ripple: 0, speed: 0, shift: 0,
        },
      },
    },
  };
}

export type SkyUniforms = ReturnType<typeof makeUniforms>;

function setSeedOffset(vector: Vector3, seed: string, layer: string) {
  const random = mulberry32(layerSeed(seed, layer));
  vector.set(random() * 128, random() * 128, random() * 128);
}

const cloudSeedNames: Record<CloudLayer, string> = {
  clouds: 'cloud-shell', midClouds: 'mid-cloud-shell', highClouds: 'high-cloud-shell', cloudSea: 'cloud-sea',
};

/** Height of a layer's base relative to the viewer. The sea's altitude is the depth of its top. */
export function cloudBaseHeight(layer: CloudLayer, settings: Clouds) {
  return layer === 'cloudSea' ? -(settings.altitude + settings.thickness) : settings.altitude;
}

/** Enabled layers ordered from farthest to nearest along a ray: highest shell first, the sea last. */
export function orderedCloudLayers(project: SkyProject) {
  return cloudLayers
    .filter((layer) => project[layer].enabled && project[layer].coverage > 0 && project[layer].density > 0)
    .sort((first, second) => cloudBaseHeight(second, project[second]) - cloudBaseHeight(first, project[first]));
}

function setClouds(output: ReturnType<typeof cloudUniforms>, settings: Clouds, seed: string, layer: CloudLayer) {
  const { baseColor, shadowColor, edgeColor, shape, windDirection, windSpeed, ...fields } = settings;
  Object.assign(output, fields);
  output.altitude = cloudBaseHeight(layer, settings);
  output.shape = cloudShapes.indexOf(shape);
  output.baseColor.set(baseColor);
  output.shadowColor.set(shadowColor);
  output.edgeColor.set(edgeColor);
  output.wind.set(...viewBasis(windDirection, 0).forward).multiplyScalar(windSpeed);
  setSeedOffset(output.seedOffset, seed, cloudSeedNames[layer]);
}

function setBody(output: ReturnType<typeof bodyUniforms>, body: Moon | SkyBody, seed: string) {
  output.enabled = body.enabled;
  output.color.set(body.color);
  output.radius = body.radius * DEGREES;
  output.phase = body.phase;
  output.glow = body.glow;
  output.textureScale = body.textureScale;
  const basis = viewBasis(body.azimuth, body.elevation);
  output.forward.set(...basis.forward);
  output.right.set(...basis.right);
  output.up.set(...basis.up);
  output.planet = 'kind' in body && body.kind === 'planet';
  output.rings = 'rings' in body && body.rings;
  output.ringTilt = 'ringTilt' in body ? body.ringTilt * DEGREES : 0;
  setSeedOffset(output.seedOffset, seed, 'id' in body ? `celestial-${body.id}` : 'moon-surface');
}

export function setSkyUniforms(uniforms: SkyUniforms, source: SkyProject) {
  const project = evaluateDayCycle(source);
  const { atmosphere, stars, bodies, nebula, gas, dust, fog, galaxy, aurora } = uniforms.uSky.value;
  const a = project.atmosphere;
  atmosphere.zenith.set(a.zenith);
  atmosphere.midSky.set(a.midSky);
  atmosphere.horizon.set(a.horizon);
  atmosphere.lowerSky.set(a.lowerSky);
  atmosphere.horizonWidth = a.horizonWidth;
  atmosphere.haze = a.haze;
  atmosphere.scattering = a.scattering;
  atmosphere.sunEnabled = a.sunEnabled;
  atmosphere.sunRadius = a.sunRadius * DEGREES;
  atmosphere.sunIntensity = a.sunIntensity;
  atmosphere.sunRays = a.sunRays;
  atmosphere.lightDirection.set(...viewBasis(a.sunAzimuth, a.sunElevation).forward);

  const layers = orderedCloudLayers(project);
  uniforms.uSky.value.cloudCount = layers.length;
  layers.forEach((layer, index) => setClouds(uniforms.uSky.value.cloudLayers[index], project[layer], project.seed, layer));

  Object.assign(stars, project.stars);
  stars.bandAxis.set(...viewBasis(project.nebula.azimuth + 90, 51).forward);

  const orderedBodies = [
    ...project.bodies.map((body) => ({ body, depth: body.depth })),
    { body: project.moon, depth: 2 },
  ].sort((first, second) => second.depth - first.depth);
  for (const [index, output] of bodies.entries()) {
    const body = orderedBodies[index]?.body;
    if (body) setBody(output, body, project.seed);
    else output.enabled = false;
  }

  const { primaryColor, secondaryColor, azimuth: nebulaAzimuth, ...nebulaFields } = project.nebula;
  Object.assign(nebula, nebulaFields);
  nebula.primaryColor.set(primaryColor);
  nebula.secondaryColor.set(secondaryColor);
  nebula.axis.set(...viewBasis(nebulaAzimuth + 90, 59).forward);
  setSeedOffset(nebula.seedOffset, project.seed, 'nebula');

  const { color: gasColor, azimuth: gasAzimuth, elevation: gasElevation, ...gasFields } = project.gas;
  Object.assign(gas, gasFields);
  gas.color.set(gasColor);
  gas.forward.set(...viewBasis(gasAzimuth, gasElevation).forward);
  setSeedOffset(gas.seedOffset, project.seed, 'gas');

  const { color: dustColor, azimuth: dustAzimuth, width: dustWidth, ...dustFields } = project.dust;
  Object.assign(dust, dustFields);
  dust.color.set(dustColor);
  dust.axis.set(...viewBasis(dustAzimuth + 90, 62).forward);
  dust.width = Math.sin(dustWidth * DEGREES);
  setSeedOffset(dust.seedOffset, project.seed, 'dust');

  const { color: fogColor, height: fogHeight, ...fogFields } = project.fog;
  Object.assign(fog, fogFields);
  fog.color.set(fogColor);
  fog.height = Math.sin(fogHeight * DEGREES);
  setSeedOffset(fog.seedOffset, project.seed, 'fog');

  const g = project.galaxy;
  galaxy.enabled = g.enabled;
  galaxy.profile = galaxyProfiles.indexOf(g.profile);
  galaxy.coreColor.set(g.coreColor);
  galaxy.armColor.set(g.armColor);
  galaxy.brightness = g.brightness;
  const radius = Math.tan(g.radius * DEGREES);
  galaxy.radiusScale = 1 / radius;
  galaxy.minAlignment = 1 / Math.hypot(1, radius * 1.24);
  galaxy.inclination = 1 / Math.cos(g.tilt * DEGREES);
  galaxy.arms = g.arms;
  const galaxyBasis = viewBasis(g.azimuth, g.elevation);
  const angle = g.rotation * DEGREES;
  galaxy.forward.set(...galaxyBasis.forward);
  galaxy.right.set(...galaxyBasis.right).applyAxisAngle(galaxy.forward, -angle);
  galaxy.up.set(...galaxyBasis.up).applyAxisAngle(galaxy.forward, -angle);
  setSeedOffset(galaxy.seedOffset, project.seed, 'galaxy');

  const { baseColor, tipColor, azimuth: auroraAzimuth, height, ...auroraFields } = project.aurora;
  Object.assign(aurora, auroraFields);
  aurora.baseColor.set(baseColor);
  aurora.tipColor.set(tipColor);
  aurora.height = Math.sin(height * DEGREES);
  const auroraBasis = viewBasis(auroraAzimuth, 0);
  aurora.forward.set(...auroraBasis.forward);
  aurora.right.set(...auroraBasis.right);
  aurora.shift = mulberry32(layerSeed(project.seed, 'aurora'))() * 6.28;

  setSeedOffset(atmosphere.seedOffset, project.seed, 'atmospheric-haze');
  setSeedOffset(stars.seedOffset, project.seed, 'stars');
  uniforms.uExposure.value = a.exposure;
  uniforms.uTime.value = project.time;
}

export function setRayUniforms(
  uniforms: SkyUniforms,
  basis: RayBasis,
  scale: readonly [number, number],
  axes: boolean,
  height: number,
  steps: number,
  { projection, window }: ProjectionOptions = {},
) {
  uniforms.uForward.value.set(...basis.forward);
  uniforms.uRight.value.set(...basis.right);
  uniforms.uUp.value.set(...basis.up);
  uniforms.uRayScale.value.set(...scale);
  uniforms.uRasterSize.value.set(window?.width ?? 0, window?.height ?? 0);
  uniforms.uRasterOrigin.value.set(...(window?.origin ?? [0, 0]));
  const mode = projection === 'panorama' ? 1 : projection === 'faces' ? 2 : 0;
  uniforms.uProjection.value = mode;
  uniforms.uAxes.value = axes;
  uniforms.uCloudSteps.value = steps;
  const verticalAngle = mode === 1 ? Math.PI : mode === 2 ? 6 : 2;
  uniforms.uPixelAngle.value = verticalAngle * scale[1] / (window?.height ?? height);
}
