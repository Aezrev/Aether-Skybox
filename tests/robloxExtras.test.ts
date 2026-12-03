import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultProject } from '../src/model/schema';
import { cyclePhaseProject, cyclePhases } from '../src/export/archive';
import { dayCycleScript } from '../src/export/dayCycleScript';
import { driftScript, driftSpeed, robloxWeather, skyDomeObj, weatherSetupScript, withoutUpperClouds } from '../src/export/robloxExtras';

const cycleProject = { ...defaultProject, dayCycle: { ...defaultProject.dayCycle, enabled: true } };

test('Roblox clouds follow the strongest upper cloud layer and its wind', () => {
  const weather = robloxWeather(defaultProject);
  assert.equal(weather.clouds.enabled, true);
  assert.ok(weather.clouds.cover > 0.4 && weather.clouds.cover < 0.6);
  assert.ok(weather.clouds.density > 0 && weather.clouds.density <= 1);
  // Wind direction 65° from −Z toward +X: mostly +X, slightly −Z.
  assert.ok(weather.wind[0] > 0 && weather.wind[2] < 0 && weather.wind[0] > -weather.wind[2]);
  const clear = robloxWeather(withoutUpperClouds(defaultProject));
  assert.equal(clear.clouds.enabled, false);
  assert.equal(clear.clouds.cover, 0);
  assert.deepEqual(clear.wind.map((value) => value + 0), [0, 0, 0]);
  const script = weatherSetupScript(defaultProject);
  assert.match(script, /clouds\.Cover = 0\.\d+/);
  assert.match(script, /workspace\.GlobalWind = Vector3\.new\(/);
});

test('native cloud phases leave out the upper layers but keep the cloud sea', () => {
  const project = { ...cycleProject, cloudSea: { ...cycleProject.cloudSea, enabled: true } };
  const phase = cyclePhaseProject(project, 12, false, true);
  assert.equal(phase.clouds.enabled, false);
  assert.equal(phase.highClouds.enabled, false);
  assert.equal(phase.cloudSea.enabled, true);
  assert.equal(cyclePhaseProject(project, 12, false).clouds.enabled, true);
});

test('drift speed comes from the lowest cloud wind', () => {
  assert.equal(driftSpeed(defaultProject), 0.06);
  assert.match(driftScript(defaultProject), /local DRIFT_SPEED = 0\.06/);
});

test('twelve phases get unique folders', () => {
  const phases = cyclePhases(cycleProject, 12);
  assert.equal(new Set(phases.map((phase) => phase.folder)).size, 12);
});

test('the day-cycle script carries the switch mode, dome IDs and atmosphere keys', () => {
  const phases = cyclePhases(cycleProject, 4);
  const plain = dayCycleScript(cycleProject, phases, false);
  assert.match(plain, /local SWITCH_MODE = "cut"/);
  assert.match(plain, /local DRIFT_SPEED = 0\n/);
  assert.doesNotMatch(plain, /AtmosphereColor = "/);
  assert.doesNotMatch(plain, /dome = ""/);
  const dome = dayCycleScript(cycleProject, phases, false, { drift: true, weather: true, switchMode: 'dome' });
  assert.equal(dome.match(/dome = "", -- \d\d_\w+_\d{4}\/panorama\.png/g)?.length, 4);
  assert.equal(dome.match(/AtmosphereColor = "#/g)?.length, 48);
  assert.match(dome, /local DRIFT_SPEED = 0\.06/);
  assert.match(dome, /local ROBLOX_WEATHER = true/);
  const haze = dayCycleScript(cycleProject, phases, false, { drift: false, weather: false, switchMode: 'haze' });
  assert.equal(haze.match(/AtmosphereColor = "#/g)?.length, 48);
});

test('the sky dome is a closed inward-facing sphere whose UVs match the panorama', () => {
  const obj = skyDomeObj(16, 8);
  const vertices = obj.split('\n').filter((line) => line.startsWith('v ')).map((line) => line.slice(2).split(' ').map(Number));
  const uvs = obj.split('\n').filter((line) => line.startsWith('vt ')).map((line) => line.slice(3).split(' ').map(Number));
  const faces = obj.split('\n').filter((line) => line.startsWith('f '));
  assert.equal(vertices.length, 17 * 9);
  assert.equal(faces.length, 16 * 8 * 2 - 32);
  vertices.forEach((v) => assert.ok(Math.abs(Math.hypot(v[0], v[1], v[2]) - 1) < 1e-5));
  // Panorama centre (u 0.5, v 0.5) faces −Z, the top row is straight up.
  const centre = uvs.findIndex(([u, v]) => u === 0.5 && v === 0.5);
  assert.deepEqual(vertices[centre].map((value) => Math.round(value)), [0, 0, -1]);
  assert.equal(Math.round(vertices[uvs.findIndex(([, v]) => v === 1)][1]), 1);
  // Every triangle faces the centre: its normal points against its position.
  for (const face of faces) {
    const [a, b, c] = face.slice(2).split(' ').map((corner) => vertices[Number(corner.split('/')[0]) - 1]);
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const centroid = [0, 1, 2].map((i) => a[i] + b[i] + c[i]);
    assert.ok(n[0] * centroid[0] + n[1] * centroid[1] + n[2] * centroid[2] < 0, face);
  }
});
