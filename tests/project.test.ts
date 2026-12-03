import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultProject, GENERATOR_VERSION, parseProject, SCHEMA_VERSION } from '../src/model/schema';
import { elementKinds, makeElement, MAX_ELEMENTS } from '../src/model/elements';
import { hashSeed, layerSeed, mulberry32 } from '../src/model/seed';
import { varyProject } from '../src/model/variations';
import { applyPreset, presets } from '../src/presets/atmospheres';
import { useSkyStore } from '../src/state/skyStore';

test('named seeds generate repeatable independent random sequences', () => {
  assert.equal(hashSeed('042819'), 42819);
  assert.equal(hashSeed('-1'), 4294967295);
  assert.equal(hashSeed('Aether'), 4206670196);
  const numberSequence = (layer: string) => {
    const next = mulberry32(layerSeed('Aether', layer));
    return Array.from({ length: 10 }, () => next());
  };
  assert.deepEqual(numberSequence('atmospheric-haze'), numberSequence('atmospheric-haze'));
  assert.notDeepEqual(numberSequence('atmospheric-haze'), numberSequence('other'));
});

test('complete project parameters and frozen time round-trip with the schema version', () => {
  const project = {
    ...defaultProject,
    title: 'Violet sky',
    seed: 'Enchanted 7',
    time: 23.75,
    atmosphere: { ...defaultProject.atmosphere, sunEnabled: false, sunAzimuth: 344.2, exposure: -1.09 },
    gas: { ...defaultProject.gas, enabled: true, azimuth: 75.4 },
    dust: { ...defaultProject.dust, enabled: true, width: 7.5 },
    fog: { ...defaultProject.fog, enabled: true, turbulence: 0.31 },
    galaxy: { ...defaultProject.galaxy, enabled: true, profile: 'barred' as const },
  };
  assert.deepEqual(parseProject(JSON.parse(JSON.stringify(project))), project);
  assert.throws(() => parseProject({ ...project, schemaVersion: 999 }), /Unsupported/);
  assert.throws(() => parseProject({ ...project, atmosphere: { ...project.atmosphere, haze: NaN } }), /Invalid atmosphere/);
  assert.equal(parseProject({ ...project, atmosphere: { ...project.atmosphere, haze: 4 } }).atmosphere.haze, 1);
  assert.throws(() => parseProject({ ...project, clouds: { ...project.clouds, density: '#AABBCC' } }), /Invalid clouds/);
  assert.throws(() => parseProject({ ...project, galaxy: { ...project.galaxy, profile: '#AABBCC' } }), /Invalid galaxy/);
});

test('inspector edits coalesce, and undo restores the seed and palette after applying a preset', () => {
  useSkyStore.setState({ project: defaultProject, past: [], future: [], editStart: null });
  const state = useSkyStore.getState();
  state.beginEdit('atmosphere.haze');
  state.setNumber('atmosphere', 'haze', 0.21);
  state.setNumber('atmosphere', 'haze', 0.36);
  state.setNumber('atmosphere', 'haze', 0.52);
  state.commitEdit('atmosphere.haze');
  assert.equal(useSkyStore.getState().past.length, 1);
  state.undo();
  assert.equal(useSkyStore.getState().project.atmosphere.haze, defaultProject.atmosphere.haze);
  state.redo();
  assert.equal(useSkyStore.getState().project.atmosphere.haze, 0.52);

  state.setTitle('New sky');
  state.setSeed('Seed across presets');
  const previous = useSkyStore.getState().project;
  state.selectPreset(presets[2]);
  assert.equal(useSkyStore.getState().project.title, previous.title);
  assert.equal(useSkyStore.getState().project.seed, presets[2].seed);
  state.undo();
  assert.deepEqual(useSkyStore.getState().project, previous);
  state.setNumber('atmosphere', 'haze', 0.12);
  assert.equal(useSkyStore.getState().future.length, 0);
});

test('Phase 1 edits survive migration, and the untouched starter loads the updated preset', () => {
  const phaseOneProject = {
    schemaVersion: 1,
    generatorVersion: '0.1.0',
    title: 'Untitled sky',
    seed: '42819',
    presetId: 'enchanted-sunset',
    time: 0,
    atmosphere: {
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
    },
  };
  assert.deepEqual(parseProject(phaseOneProject), defaultProject);
  const oldAtmosphere = { ...phaseOneProject.atmosphere, haze: 0.47, horizon: '#FFA4AD' };
  const migrated = parseProject({ ...phaseOneProject, title: 'My sunset', atmosphere: oldAtmosphere });
  assert.equal(migrated.schemaVersion, SCHEMA_VERSION);
  assert.equal(migrated.title, 'My sunset');
  assert.equal(migrated.seed, '42819');
  assert.deepEqual(migrated.atmosphere, { ...oldAtmosphere, sunEnabled: true, sunRadius: 0.7, sunIntensity: 0, sunRays: 0 });
  assert.ok(!migrated.clouds.enabled && !migrated.stars.enabled && !migrated.moon.enabled);
});

test('effect edits and resets stay scoped to the correct layer', () => {
  useSkyStore.setState({ project: defaultProject, past: [], future: [], editStart: null });
  const state = useSkyStore.getState();
  state.beginEdit('clouds.density');
  state.setNumber('clouds', 'density', 0.31);
  state.setNumber('clouds', 'density', 0.33);
  state.commitEdit('clouds.density');
  assert.equal(useSkyStore.getState().past.length, 1);
  state.setNumber('stars', 'density', 0.94);
  state.setEnabled('moon', true);
  state.setNumber('moon', 'radius', 100);
  assert.equal(useSkyStore.getState().project.moon.radius, 45);
  state.resetFields('clouds', ['density']);
  assert.equal(useSkyStore.getState().project.clouds.density, defaultProject.clouds.density);
  assert.equal(useSkyStore.getState().project.stars.density, 0.94);
  assert.equal(useSkyStore.getState().project.moon.enabled, true);
  state.undo();
  assert.equal(useSkyStore.getState().project.clouds.density, 0.33);

  state.setSunEnabled(false);
  state.setEnabled('galaxy', true);
  state.setGalaxyProfile('elliptical');
  assert.equal(useSkyStore.getState().project.atmosphere.sunEnabled, false);
  state.undo();
  assert.equal(useSkyStore.getState().project.galaxy.profile, 'spiral');
  assert.equal(useSkyStore.getState().project.galaxy.enabled, true);
  state.undo();
  state.undo();
  assert.equal(useSkyStore.getState().project.atmosphere.sunEnabled, true);
});

test('Phase 2 sky, moon and cloud settings survive the effects migration', () => {
  const { highClouds, nebula, aurora, variation, bodies, gas, dust, fog, galaxy, ...base } = defaultProject;
  const { windDirection, windSpeed, ...legacyClouds } = base.clouds;
  const { sparkle, band, twinkle, ...legacyStars } = base.stars;
  const { sunEnabled, ...legacyAtmosphere } = base.atmosphere;
  const migrated = parseProject({
    ...base,
    schemaVersion: 2,
    generatorVersion: '0.2.0',
    time: 23.75,
    atmosphere: legacyAtmosphere,
    clouds: { ...legacyClouds, coverage: 0.53 },
    stars: { ...legacyStars, enabled: true },
  });
  assert.equal(migrated.time, 23.75);
  assert.equal(migrated.clouds.coverage, 0.53);
  assert.equal(migrated.clouds.windSpeed, 0);
  assert.equal(migrated.stars.enabled, true);
  assert.equal(migrated.stars.sparkle, 0);
  assert.ok(!migrated.highClouds.enabled && !migrated.nebula.enabled && !migrated.aurora.enabled);
  assert.deepEqual(migrated.bodies, []);
});

test('schema 3 imports retain existing fantasy layers and leave new effects disabled', () => {
  const project = applyPreset(defaultProject, presets.find((preset) => preset.id === 'cosmic-fantasy')!);
  const { gas, dust, fog, galaxy, ...base } = project;
  const { sunEnabled, ...atmosphere } = base.atmosphere;
  const legacy = { ...base, atmosphere, time: 21, variation: 2, schemaVersion: 3, generatorVersion: '0.4.0' };
  assert.deepEqual(parseProject(legacy), {
    ...legacy,
    schemaVersion: SCHEMA_VERSION,
    generatorVersion: GENERATOR_VERSION,
    atmosphere: { ...atmosphere, sunEnabled: true },
    gas: defaultProject.gas,
    dust: defaultProject.dust,
    fog: defaultProject.fog,
    galaxy: defaultProject.galaxy,
  });
});

test('scene elements persist, validate their kinds and migrate earlier projects', () => {
  const { elements, ...beforeElements } = defaultProject;
  assert.deepEqual(parseProject({ ...beforeElements, schemaVersion: 4, generatorVersion: '0.4.1' }), defaultProject);
  for (const kind of elementKinds) {
    const element = makeElement(kind, `test-${kind}`);
    const project = { ...defaultProject, elements: [{ ...element, motion: 0.41 }] };
    assert.deepEqual(parseProject(JSON.parse(JSON.stringify(project))), project);
  }
  const planet = makeElement('ringed', 'planet-with-rings');
  assert.throws(() => parseProject({ ...defaultProject, elements: [planet, planet] }), /Invalid scene element/);
  assert.throws(() => parseProject({ ...defaultProject, elements: [{ ...planet, kind: '__proto__' }] }), /Invalid scene element/);
  assert.throws(() => parseProject({ ...defaultProject, elements: [{ ...planet, radius: Infinity }] }), /Invalid element radius/);
});

test('scene elements support multiple instances, bounded settings and undo', () => {
  useSkyStore.setState({ project: defaultProject, past: [], future: [], editStart: null });
  const store = useSkyStore.getState();
  const whale = store.addElement('whale')!;
  const another = store.addElement('whale')!;
  assert.notEqual(whale, another);
  store.setElementNumber(whale, 'radius', 999);
  assert.equal(useSkyStore.getState().project.elements[0].radius, 38);
  store.setElementEnabled(whale, false);
  store.undo();
  assert.equal(useSkyStore.getState().project.elements[0].enabled, true);
  for (let index = 2; index < MAX_ELEMENTS; index++) assert.ok(store.addElement('waterfall'));
  assert.equal(store.addElement('portal'), undefined);
  store.removeElement(another);
  assert.equal(store.addElement('portal'), another);
  const project = useSkyStore.getState().project;
  assert.deepEqual(varyProject(project, 0.8, 'all', ['elements']).elements, project.elements);
  assert.notDeepEqual(varyProject(project, 0.8, 'elements', []).elements, project.elements);
});

test('derived variations are repeatable and respect layer locks', () => {
  const preset = presets.find((entry) => entry.id === 'alien-worlds')!;
  const project = applyPreset(defaultProject, preset);
  const a = varyProject(project, 0.65, 'all', ['palette', 'clouds', 'bodies', 'space']);
  const b = varyProject(project, 0.65, 'all', ['palette', 'clouds', 'bodies', 'space']);
  assert.deepEqual(a, b);
  assert.equal(a.seed, project.seed);
  assert.equal(a.atmosphere.horizon, project.atmosphere.horizon);
  assert.deepEqual(a.clouds, project.clouds);
  assert.deepEqual(a.highClouds, project.highClouds);
  assert.deepEqual(a.bodies, project.bodies);
  assert.deepEqual(a.fog, project.fog);
  assert.deepEqual(a.galaxy, project.galaxy);
  assert.notDeepEqual(a.aurora, project.aurora);
  assert.deepEqual(parseProject(JSON.parse(JSON.stringify(a))), a);
  assert.throws(() => parseProject({ ...project, bodies: [project.bodies[0], project.bodies[0]] }), /Invalid celestial body/);
});

test('adding and removing celestial bodies participates in project undo', () => {
  useSkyStore.setState({ project: defaultProject, past: [], future: [], editStart: null });
  const state = useSkyStore.getState();
  const id = state.addBody('planet')!;
  assert.equal(useSkyStore.getState().project.bodies[0].rings, true);
  state.setBodyNumber(id, 'radius', 8);
  assert.equal(useSkyStore.getState().project.bodies[0].radius, 8);
  state.removeBody(id);
  assert.equal(useSkyStore.getState().project.bodies.length, 0);
  state.undo();
  assert.equal(useSkyStore.getState().project.bodies[0].radius, 8);
});
