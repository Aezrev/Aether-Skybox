import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateDayCycle, formatHour, robloxLighting, sunPosition } from '../src/model/dayCycle';
import { defaultProject, GENERATOR_VERSION, parseProject, SCHEMA_VERSION } from '../src/model/schema';
import { cyclePhaseProject, cyclePhases } from '../src/export/archive';
import { dayCycleScript } from '../src/export/dayCycleScript';
import { applyPreset, presets } from '../src/presets/atmospheres';
import { viewBasis } from '../src/renderer/directions';

const near = (actual: number, expected: number, tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

const cycleProject = { ...defaultProject, stars: { ...defaultProject.stars, enabled: true }, dayCycle: { ...defaultProject.dayCycle, enabled: true } };

test('the sun follows Roblox: due east at 06:00, highest at noon, leaning south by latitude − 23.5°', () => {
  const lean = 41.7 - 23.5;
  const rise = sunPosition(6, 41.7, 90);
  near(rise.elevation, 0);
  near(rise.azimuth, 90 + lean);
  const noon = sunPosition(12, 41.7, 90);
  near(noon.elevation, 90 - lean);
  near(noon.azimuth, 180);
  const set = sunPosition(18, 41.7, 90);
  near(set.elevation, 0);
  near(set.azimuth, 270 - lean);
  assert.ok(sunPosition(0, 41.7, 90).elevation < -40);
  near(sunPosition(12, -30, 90).azimuth, 0);
  near(sunPosition(9, 20, 33).azimuth, (sunPosition(9, 20, 0).azimuth + 33) % 360, 1e-6);
});

test('sun directions match Lighting:GetSunDirection() measured in Roblox Studio', () => {
  // [latitude, hour, Roblox direction]
  const samples: [number, number, [number, number, number]][] = [
    [65, 0, [0, -0.749, 0.663]],
    [65, 6, [0.749, 0, 0.663]],
    [65, 9, [0.530, 0.530, 0.663]],
    [65, 15, [-0.530, 0.530, 0.663]],
    [0, 12, [0, 0.917, -0.399]],
    [0, 9, [0.648, 0.648, -0.399]],
    [41.7, 4.59, [0.886, -0.343, 0.312]],
  ];
  for (const [latitude, hour, expected] of samples) {
    sunPosition(hour, latitude, 90).direction.forEach((value, index) => near(value, expected[index], 2e-3));
  }
});

test('sun directions agree with the renderer basis for the same azimuth and elevation', () => {
  for (const hour of [3, 7.25, 12, 16.5]) {
    const sun = sunPosition(hour, 25, 120);
    const forward = viewBasis(sun.azimuth, sun.elevation).forward;
    sun.direction.forEach((value, index) => near(value, forward[index], 1e-9));
  }
});

test('the day cycle drives the sun, palette and night layers only when enabled', () => {
  assert.equal(evaluateDayCycle(defaultProject), defaultProject);
  const noon = evaluateDayCycle({ ...cycleProject, dayCycle: { ...cycleProject.dayCycle, hour: 12 } });
  assert.equal(noon.atmosphere.zenith, defaultProject.atmosphere.zenith);
  assert.equal(noon.stars.brightness, 0);
  near(noon.atmosphere.sunElevation, 90 - Math.abs(cycleProject.dayCycle.latitude - 23.5));
  const midnight = evaluateDayCycle({ ...cycleProject, dayCycle: { ...cycleProject.dayCycle, hour: 0 } });
  assert.equal(midnight.atmosphere.zenith, cycleProject.dayCycle.nightZenith);
  assert.equal(midnight.atmosphere.horizon, cycleProject.dayCycle.nightHorizon);
  assert.equal(midnight.stars.brightness, cycleProject.stars.brightness);
  assert.equal(midnight.atmosphere.sunIntensity, 0);
  assert.ok(robloxLighting(cycleProject, 12).brightness > robloxLighting(cycleProject, 0).brightness);
});

test('schema 5 projects migrate with the day cycle off, and presets keep the cycle', () => {
  const { dayCycle, ...previous } = defaultProject;
  assert.deepEqual(parseProject({ ...previous, schemaVersion: 5, generatorVersion: '0.4.2' }), defaultProject);
  const saved = { ...cycleProject, dayCycle: { ...cycleProject.dayCycle, hour: 6.25, nightZenith: '#010203' } };
  assert.deepEqual(parseProject(JSON.parse(JSON.stringify(saved))), saved);
  assert.equal(saved.schemaVersion, SCHEMA_VERSION);
  assert.equal(saved.generatorVersion, GENERATOR_VERSION);
  assert.throws(() => parseProject({ ...saved, dayCycle: { ...saved.dayCycle, nightHorizon: 'blue' } }), /Invalid dayCycle/);
  assert.deepEqual(applyPreset(saved, presets[2]).dayCycle, saved.dayCycle);
});

test('cycle packs name their phases, leave the sun to Roblox by default and script every face', () => {
  assert.equal(formatHour(18.5), '18:30');
  assert.equal(formatHour(23.999), '00:00');
  const phases = cyclePhases(cycleProject, 4);
  assert.deepEqual(phases.map((phase) => phase.folder), ['01_night_0000', '02_dawn_0600', '03_noon_1200', '04_dusk_1800']);
  const unbaked = cyclePhaseProject({ ...cycleProject, moon: { ...cycleProject.moon, enabled: true } }, 6, false);
  assert.equal(unbaked.atmosphere.sunIntensity, 0);
  assert.equal(unbaked.moon.enabled, false);
  assert.equal(unbaked.dayCycle.hour, 6);
  const script = dayCycleScript(cycleProject, phases, false);
  assert.equal(script.match(/SkyboxFt = ""/g)?.length, 4);
  assert.match(script, /local BAKED_SUN = false/);
  assert.match(script, /local LATITUDE = 41\.7/);
  assert.equal(script.match(/\{ hour = /g)?.length, 48);
});

test('schema 6 projects migrate with sun rays off and the new cloud layers disabled', () => {
  const current = structuredClone(defaultProject);
  const { midClouds, cloudSea, ...rest } = current;
  const { sunRays, ...atmosphere } = current.atmosphere;
  const legacy = { ...rest, atmosphere, schemaVersion: 6, generatorVersion: '0.5.0' };
  const migrated = parseProject(legacy);
  assert.equal(migrated.schemaVersion, SCHEMA_VERSION);
  assert.equal(migrated.generatorVersion, GENERATOR_VERSION);
  assert.equal(migrated.atmosphere.sunRays, 0);
  assert.equal(migrated.midClouds.enabled, false);
  assert.equal(migrated.cloudSea.enabled, false);
  assert.deepEqual(migrated.dayCycle, current.dayCycle);
  assert.deepEqual(migrated, { ...current, atmosphere: { ...current.atmosphere, sunRays: 0 }, midClouds, cloudSea });
});

test('space layers start fading in while the sun is still just above the horizon', () => {
  const project = { ...cycleProject, nebula: { ...cycleProject.nebula, enabled: true }, galaxy: { ...cycleProject.galaxy, enabled: true } };
  const dusk = evaluateDayCycle({ ...project, dayCycle: { ...project.dayCycle, hour: 17.5 } });
  assert.ok(dusk.stars.brightness > 0.5 * project.stars.brightness);
  assert.ok(dusk.nebula.strength > 0 && dusk.galaxy.brightness > 0);
  const noon = evaluateDayCycle({ ...project, dayCycle: { ...project.dayCycle, hour: 12 } });
  assert.equal(noon.galaxy.brightness, 0);
});
