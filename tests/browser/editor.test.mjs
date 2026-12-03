import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import JSZip from 'jszip';
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';

const appUrl = process.env.AETHER_TEST_URL ?? 'http://localhost:3000';
const executablePath = process.env.AETHER_CHROMIUM;
const sizeNames = ['ft', 'bk', 'lf', 'rt', 'up', 'dn'];

async function download(page, resolution, axes = false, panorama = false) {
  await page.getByRole('button', { name: 'Export skybox' }).click();
  await page.getByRole('radio', { name: `${resolution} × ${resolution}` }).check();
  if (axes) await page.getByRole('radio', { name: 'Axis guide' }).check();
  if (panorama) await page.getByRole('checkbox', { name: /Include panorama/ }).check();
  const [artifact] = await Promise.all([
    page.waitForEvent('download', { timeout: panorama ? 240_000 : 90_000 }),
    page.getByRole('button', { name: 'Download ZIP' }).click(),
  ]);
  assert.match(artifact.suggestedFilename(), axes ? /axis_guide\.zip$/ : /^aether_.*\.zip$/);
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  return readFile(await artifact.path());
}

async function unpack(data, resolution, kind, expectedPanorama = false) {
  const zip = await JSZip.loadAsync(data);
  const expectedFiles = sizeNames.map((name) => `skybox_${name}.png`);
  assert.deepEqual(Object.keys(zip.files).sort(), [
    ...expectedFiles, 'manifest.json', 'project.json', 'roblox_setup.lua', 'README.txt',
    ...(expectedPanorama ? ['panorama.png'] : []),
  ].sort());
  const manifest = JSON.parse(await zip.file('manifest.json').async('string'));
  const project = JSON.parse(await zip.file('project.json').async('string'));
  const script = await zip.file('roblox_setup.lua').async('string');
  assert.equal(manifest.kind, kind);
  assert.equal(manifest.size, resolution);
  assert.equal(manifest.studioOrientationVerified, false);
  assert.equal(manifest.seed, project.seed);
  assert.equal(manifest.timeSeconds, project.time);
  assert.match(script, /CelestialBodiesShown = false/);
  assert.match(script, /StarCount = 0/);
  const images = new Map();
  for (const face of manifest.faces) {
    assert.ok(expectedFiles.includes(face.file));
    assert.ok(script.includes(face.robloxProperty));
    const pixels = PNG.sync.read(await zip.file(face.file).async('nodebuffer'));
    assert.equal(pixels.width, resolution);
    assert.equal(pixels.height, resolution);
    for (let offset = 3; offset < pixels.data.length; offset += 4) {
      assert.equal(pixels.data[offset], 255);
    }
    images.set(face.file, pixels);
  }
  assert.equal(images.size, 6);
  if (expectedPanorama) {
    const panorama = PNG.sync.read(await zip.file('panorama.png').async('nodebuffer'));
    assert.equal(panorama.width, 2048);
    assert.equal(panorama.height, 1024);
    assert.equal(manifest.panorama.projection, 'equirectangular');
  }
  return { manifest, project, images };
}

function dot(a, b) {
  return a.reduce((sum, component, axis) => sum + component * b[axis], 0);
}

function sample(face, pixels, ray) {
  const size = pixels.width;
  const facing = dot(ray, face.forward);
  const u = dot(ray, face.right) / facing;
  const v = dot(ray, face.up) / facing;
  // Estimate the color at the shared boundary from pixel centers on each side.
  // This extrapolates only the outer half pixel of each face.
  const x = (u + 1) * size / 2 - 0.5;
  const y = (1 - v) * size / 2 - 0.5;
  const interior = (value) => Math.max(0, Math.min(size - 2, Math.floor(value)));
  const left = interior(x);
  const top = interior(y);
  const right = left + 1;
  const bottom = top + 1;
  const pixel = (column, row, channel) => pixels.data[(row * size + column) * 4 + channel];
  return [0, 1, 2].map((channel) => {
    const upper = pixel(left, top, channel) * (1 - (x - left)) + pixel(right, top, channel) * (x - left);
    const lower = pixel(left, bottom, channel) * (1 - (x - left)) + pixel(right, bottom, channel) * (x - left);
    return upper * (1 - (y - top)) + lower * (y - top);
  });
}

function edgeDelta(first, second, images, ray) {
  const a = sample(first, images.get(first.file), ray);
  const b = sample(second, images.get(second.file), ray);
  return Math.max(...a.map((value, channel) => Math.abs(value - b[channel])));
}

function checkRenderedSeams({ manifest, images }) {
  const { faces } = manifest;
  const differences = [];
  let edges = 0;
  for (const [index, first] of faces.entries()) {
    for (const second of faces.slice(index + 1)) {
      if (dot(first.forward, second.forward) !== 0) continue;
      edges += 1;
      const unused = first.forward.findIndex((value, axis) => value === 0 && second.forward[axis] === 0);
      for (let index = -32; index <= 32; index += 1) {
        const ray = first.forward.map((value, axis) => value + second.forward[axis]);
        ray[unused] = index / 32;
        differences.push(edgeDelta(first, second, images, ray));
      }
    }
  }
  assert.equal(edges, 12);
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const ray = [x, y, z];
    const neighbors = faces.filter((face) => dot(ray, face.forward) === 1);
    assert.equal(neighbors.length, 3);
    differences.push(
      edgeDelta(neighbors[0], neighbors[1], images, ray),
      edgeDelta(neighbors[1], neighbors[2], images, ray),
      edgeDelta(neighbors[0], neighbors[2], images, ray),
    );
  }
  const maximum = Math.max(...differences);
  const average = differences.reduce((sum, delta) => sum + delta, 0) / differences.length;
  assert.ok(maximum <= 9 && average <= 2, `Unexpected RGB seam delta: max ${maximum}, average ${average}`);
  return { maximum, average };
}

async function renderedFrame(page, canvas) {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return PNG.sync.read(await canvas.screenshot({ timeout: 60_000 }));
}

function directionFromAngles(azimuth, elevation) {
  const horizontal = azimuth * Math.PI / 180;
  const vertical = elevation * Math.PI / 180;
  return [Math.sin(horizontal) * Math.cos(vertical), Math.sin(vertical), -Math.cos(horizontal) * Math.cos(vertical)];
}

function changedPixels(first, second, inclusion = () => true) {
  assert.equal(first.width, second.width);
  assert.equal(first.height, second.height);
  let count = 0;
  for (let y = 0; y < first.height; y++) {
    for (let x = 0; x < first.width; x++) {
      if (!inclusion(x, y)) continue;
      const offset = (y * first.width + x) * 4;
      if (first.data.readUInt32BE(offset) !== second.data.readUInt32BE(offset)) count++;
    }
  }
  return count;
}

async function checkMoonOcclusion(page, canvas) {
  const clouds = page.getByRole('switch', { name: 'Enable clouds', exact: true });
  const stars = page.getByRole('switch', { name: 'Enable stars' });
  const moon = page.getByRole('switch', { name: 'Enable moon' });
  assert.equal(await stars.isChecked(), true);
  assert.equal(await moon.isChecked(), true);
  await clouds.uncheck();
  await page.getByRole('button', { name: 'Reset view' }).click();

  const tab = page.getByRole('tab', { name: 'Advanced' });
  await tab.click();
  const azimuth = Number(await page.getByRole('spinbutton', { name: 'Moon azimuth value' }).inputValue());
  const elevation = Number(await page.getByRole('spinbutton', { name: 'Moon elevation value' }).inputValue());
  await page.getByRole('tab', { name: 'Basic' }).click();
  const radius = Number(await page.getByRole('spinbutton', { name: 'Moon angular radius value' }).inputValue());
  const phase = page.getByRole('spinbutton', { name: 'Moon phase value' });
  await phase.fill('0.12');
  await phase.press('Enter');

  const withBoth = await renderedFrame(page, canvas);
  const axis = directionFromAngles(azimuth, elevation);
  const viewForward = directionFromAngles(0, 8);
  const viewUp = directionFromAngles(180, 82);
  const halfHeight = Math.tan(59 * Math.PI / 360);
  const halfWidth = halfHeight * withBoth.width / withBoth.height;
  const interior = Math.cos((radius - 0.65) * Math.PI / 180);
  function withinMoon(x, y) {
    const horizontal = ((2 * x + 1) / withBoth.width - 1) * halfWidth;
    const vertical = (1 - (2 * y + 1) / withBoth.height) * halfHeight;
    const ray = viewForward.map((value, i) => value + viewUp[i] * vertical);
    ray[0] += horizontal;
    return dot(ray, axis) / Math.hypot(...ray) > interior;
  }

  await stars.uncheck();
  const moonOnly = await renderedFrame(page, canvas);
  assert.equal(changedPixels(withBoth, moonOnly, withinMoon), 0);
  assert.ok(changedPixels(withBoth, moonOnly) > 250);

  await moon.uncheck();
  const clear = await renderedFrame(page, canvas);
  await stars.check();
  const starsOnly = await renderedFrame(page, canvas);
  assert.ok(changedPixels(clear, starsOnly, withinMoon) > 10, 'The fixture needs stars behind the moon.');
}

async function checkInspectorAndClouds(page, canvas) {
  const clouds = page.getByRole('switch', { name: 'Enable clouds', exact: true });
  const cloudy = await renderedFrame(page, canvas);
  await clouds.uncheck();
  const clear = await renderedFrame(page, canvas);
  assert.ok(changedPixels(cloudy, clear) > 10_000);
  assert.equal(changedPixels(cloudy, clear, (_, y) => y > cloudy.height * 0.72), 0);

  await clouds.check();
  const basic = page.getByRole('tab', { name: 'Basic' });
  await basic.press('ArrowRight');
  const advanced = page.getByRole('tab', { name: 'Advanced' });
  assert.equal(await advanced.getAttribute('aria-selected'), 'true');
  await page.getByRole('combobox', { name: 'Shape' }).selectOption('cirrus');
  const cirrus = await renderedFrame(page, canvas);
  assert.ok(changedPixels(cloudy, cirrus) > 10_000);
  const light = page.getByRole('spinbutton', { name: 'Cloud lighting value' });
  await light.fill('0');
  await light.press('Enter');
  const unlit = await renderedFrame(page, canvas);
  assert.ok(changedPixels(cirrus, unlit) > 10_000);
  await page.getByRole('button', { name: 'Reset clouds' }).click();
  assert.equal(await light.inputValue(), '0.82');
  assert.equal(await page.getByRole('combobox', { name: 'Shape' }).inputValue(), 'cumulus');
  await advanced.press('ArrowLeft');
  assert.equal(await basic.getAttribute('aria-selected'), 'true');
}

function checkHorizon({ images }) {
  const front = images.get('skybox_ft.png');
  const centerY = front.height / 2;
  function rowDelta(x, y) {
    const above = ((y - 1) * front.width + x) * 4;
    const below = above + front.width * 4;
    return Math.max(...[0, 1, 2].map((channel) => Math.abs(front.data[above + channel] - front.data[below + channel])));
  }
  // An ordinary gradient can be steep near a cloud or sun. Compare the
  // horizon transition against the local gradient on both sides.
  const excess = [];
  for (let x = 6; x < front.width - 6; x++) {
    const adjacent = Math.max(rowDelta(x, centerY - 1), rowDelta(x, centerY + 1));
    excess.push(Math.max(0, rowDelta(x, centerY) - adjacent));
  }
  const average = excess.reduce((sum, delta) => sum + delta, 0) / excess.length;
  assert.ok(Math.max(...excess) <= 7 && average <= 1.5, `Unexpected horizon discontinuity: ${average.toFixed(2)} average excess`);
}

async function projectFile(page) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save project JSON' }).click(),
  ]);
  const path = await file.path();
  return { path, project: JSON.parse(await readFile(path, 'utf8')) };
}

async function checkFantasyWorkflow(page, canvas) {
  await page.getByRole('combobox', { name: 'Preview quality' }).selectOption('draft');
  await page.getByRole('button', { name: 'Cosmic Fantasy' }).click();
  const layer = page.getByRole('combobox', { name: 'Layer', exact: true });
  await layer.selectOption('nebula');
  const nebula = page.getByRole('switch', { name: 'Enable nebula' });
  assert.equal(await nebula.isChecked(), true);
  const cosmic = await renderedFrame(page, canvas);
  await nebula.uncheck();
  assert.ok(changedPixels(cosmic, await renderedFrame(page, canvas)) > 10_000);
  await nebula.check();

  await layer.selectOption('bodies');
  await page.getByRole('tab', { name: 'Advanced' }).click();
  const rings = page.getByRole('checkbox', { name: 'Show rings' });
  assert.equal(await rings.isChecked(), true);
  await rings.uncheck();
  assert.ok(changedPixels(cosmic, await renderedFrame(page, canvas)) > 5_000);
  await rings.check();
  await page.getByRole('button', { name: 'Add moon' }).click();
  assert.equal((await projectFile(page)).project.bodies.length, 3);
  await page.getByRole('button', { name: 'Remove selected body' }).click();

  await page.getByRole('tab', { name: 'Basic' }).click();
  await page.getByRole('button', { name: 'Alien Worlds' }).click();
  await layer.selectOption('aurora');
  assert.equal(await page.getByRole('switch', { name: 'Enable aurora' }).isChecked(), true);
  const atStart = await renderedFrame(page, canvas);
  const time = page.getByRole('spinbutton', { name: 'Time value' });
  await time.fill('24');
  await time.press('Enter');
  assert.ok(changedPixels(atStart, await renderedFrame(page, canvas)) > 8_000);
  await page.getByRole('button', { name: 'Play animation' }).click();
  await page.waitForFunction(() => Number(document.querySelector('input[aria-label="Time value"]')?.value) > 24);
  await page.getByRole('button', { name: 'Pause animation' }).click();

  const { project: saved, path } = await projectFile(page);
  assert.ok(saved.time > 24);
  await page.getByRole('button', { name: 'Enchanted Sunset' }).click();
  await page.getByLabel('Project JSON file').setInputFiles(path);
  await page.getByText(`Opened ${saved.title}`, { exact: true }).waitFor();
  const restored = await projectFile(page);
  assert.deepEqual(restored.project, saved);

  await page.getByRole('button', { name: 'Variations', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Lock aurora' }).check();
  await page.getByRole('checkbox', { name: 'Lock celestial bodies' }).check();
  await page.getByRole('button', { name: 'Generate variation' }).click();
  const { project: varied } = await projectFile(page);
  assert.deepEqual(varied.aurora, saved.aurora);
  assert.deepEqual(varied.bodies, saved.bodies);
  assert.notDeepEqual(varied.atmosphere, saved.atmosphere);
  assert.equal(varied.variation, saved.variation + 1);

  const projection = page.getByRole('combobox', { name: 'Viewport projection' });
  await projection.selectOption('panorama');
  const panorama = await renderedFrame(page, canvas);
  await projection.selectOption('faces');
  assert.equal(await page.getByText('SkyboxUp', { exact: true }).count(), 1);
  assert.ok(changedPixels(panorama, await renderedFrame(page, canvas)) > 10_000);
  await page.getByRole('button', { name: 'Seam guide' }).click();
  assert.equal(await page.getByRole('button', { name: 'Seam guide' }).getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: 'Seam guide' }).click();

  // The worker check isolates export scheduling from the expensive cloud raymarch.
  await layer.selectOption('clouds');
  await page.getByRole('switch', { name: 'Enable clouds', exact: true }).uncheck();
  await page.getByRole('button', { name: 'Export skybox' }).click();
  await page.getByRole('radio', { name: '4096 × 4096' }).check();
  const [worker] = await Promise.all([
    page.waitForEvent('worker'),
    page.getByRole('button', { name: 'Download ZIP' }).click(),
  ]);
  await page.waitForFunction(() => Number(document.querySelector('.export-progress progress')?.value) > 0);
  await Promise.all([
    new Promise((resolve) => worker.once('close', resolve)),
    page.getByRole('button', { name: 'Cancel', exact: true }).click(),
  ]);
  await page.getByRole('dialog').waitFor({ state: 'hidden' });

  const withPanorama = await unpack(await download(page, 512, false, true), 512, 'sky', true);
  assert.equal(withPanorama.project.time, varied.time);
  assert.equal(withPanorama.project.aurora.enabled, true);
  assert.equal(withPanorama.project.fog.enabled, true);
}

test('editor, layer composition and six-face WebGL exports', { timeout: 600_000 }, async (t) => {
  const software = process.env.AETHER_SOFTWARE_WEBGL === '1';
  const browser = await chromium.launch({
    executablePath,
    args: software ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
  });
  t.after(() => browser.close());

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(appUrl);
  await page.getByText('WebGL 2', { exact: true }).waitFor({ timeout: 30_000 });
  await page.locator('.preset-image img').nth(3).waitFor({ timeout: 60_000 });
  if (process.env.AETHER_SCREENSHOT) await page.screenshot({ path: process.env.AETHER_SCREENSHOT });

  const canvas = page.locator('.viewport-stage canvas');
  const bounds = await canvas.boundingBox();
  assert.ok(bounds && bounds.width > 500 && bounds.height > 400);
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  const initialSky = await canvas.screenshot();
  const frame = PNG.sync.read(initialSky);
  const colors = new Set();
  for (let offset = 0; offset < frame.data.length; offset += 256) {
    colors.add(frame.data.readUInt32BE(offset));
  }
  assert.ok(colors.size > 200, 'The viewport should contain a rendered sky.');

  await page.mouse.move(centerX, centerY);
  await page.mouse.down();
  await page.mouse.move(centerX + 200, centerY + 45, { steps: 5 });
  await page.mouse.up();
  const orientation = await page.locator('.view-readout').innerText();
  assert.doesNotMatch(orientation, /000°/);
  assert.notDeepEqual(await canvas.screenshot(), initialSky);

  await page.mouse.wheel(0, -100);
  await page.waitForFunction(() => document.querySelector('.fov-controls strong')?.textContent === '53°');
  await page.getByRole('button', { name: 'Reset view' }).click();
  assert.match(await page.locator('.view-readout').innerText(), /000°/);
  assert.match(await page.locator('.fov-controls').innerText(), /59°/);

  const haze = page.getByRole('spinbutton', { name: 'Haze value' });
  await haze.fill('0.2');
  await haze.press('Enter');
  assert.equal(await haze.inputValue(), '0.20');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  assert.equal(await haze.inputValue(), '0.23');
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  assert.equal(await haze.inputValue(), '0.20');
  await page.getByRole('button', { name: 'Reset atmosphere' }).click();
  assert.equal(await haze.inputValue(), '0.23');

  await page.getByRole('button', { name: 'Moonlit Kingdom' }).click();
  assert.equal(await page.getByRole('textbox', { name: 'Seed', exact: true }).inputValue(), '83721');
  assert.notDeepEqual(await canvas.screenshot(), initialSky);
  await checkMoonOcclusion(page, canvas);

  await page.getByRole('button', { name: 'Enchanted Sunset' }).click();
  await checkInspectorAndClouds(page, canvas);
  await page.getByRole('button', { name: 'Collapse presets' }).click();
  await page.getByRole('button', { name: 'Expand presets' }).click();
  await page.getByRole('button', { name: 'Collapse inspector' }).click();
  await page.getByRole('button', { name: 'Expand inspector' }).click();

  await page.getByRole('button', { name: 'Axes', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'Axes', exact: true }).getAttribute('aria-pressed'), 'true');
  assert.notDeepEqual(await canvas.screenshot(), initialSky);

  const firstZip = await download(page, 512);
  const first = await unpack(firstZip, 512, 'sky');
  assert.equal(first.project.seed, '42819');
  assert.equal(first.project.time, 0);
  assert.equal(first.project.schemaVersion, 5);
  assert.equal(first.project.generatorVersion, '0.4.2');
  assert.equal(first.project.clouds.enabled, true);
  assert.equal(first.project.clouds.coverage, 0.53);
  assert.equal(first.project.stars.enabled, false);
  assert.equal(first.project.moon.enabled, false);
  checkHorizon(first);
  const { maximum, average } = checkRenderedSeams(first);
  t.diagnostic(`12 edges and 8 corners: peak RGB delta ${maximum.toFixed(2)}, average ${average.toFixed(2)}`);
  const secondZip = await download(page, 512);
  assert.deepEqual(secondZip, firstZip, 'Exports with the same renderer and project should be identical.');

  const axisZip = await download(page, 1024, true);
  const axes = await unpack(axisZip, 1024, 'axes');
  const faceCenters = new Set();
  for (const pixels of axes.images.values()) {
    faceCenters.add(pixels.data.readUInt32BE((512 * 1024 + 512) * 4));
  }
  assert.equal(faceCenters.size, 6);
  if (process.env.AETHER_AXIS_ARCHIVE) {
    const { writeFile } = await import('node:fs/promises');
    await writeFile(process.env.AETHER_AXIS_ARCHIVE, axisZip);
  }

  const seed = page.getByRole('textbox', { name: 'Seed', exact: true });
  await seed.fill('snow dusk');
  await seed.press('Enter');
  await page.reload();
  await page.getByText('WebGL 2', { exact: true }).waitFor();
  assert.equal(await seed.inputValue(), 'snow dusk');
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual(errors, []);
  t.diagnostic('A rendered dark lunar disk fully occluded stars that were visible with the moon switched off.');
});

test('fantasy workflow, tiled panorama and worker cancellation', { timeout: 420_000 }, async (t) => {
  const software = process.env.AETHER_SOFTWARE_WEBGL === '1';
  const browser = await chromium.launch({
    executablePath,
    args: software ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(appUrl);
  await page.getByText('WebGL 2', { exact: true }).waitFor({ timeout: 45_000 });
  await page.locator('.preset-image img').nth(3).waitFor({ timeout: 60_000 });
  await checkFantasyWorkflow(page, page.locator('.viewport-stage canvas'));
  assert.deepEqual(errors, []);
  t.diagnostic('A 4K worker canceled during rendering, followed by a successful cubemap and panorama export.');
});

test('sun, gas, dust, fog, galaxy and nebula render and save independently', { timeout: 180_000 }, async (t) => {
  const software = process.env.AETHER_SOFTWARE_WEBGL === '1';
  const browser = await chromium.launch({
    executablePath,
    args: software ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1240, height: 760 }, acceptDownloads: true });
  const canvas = page.locator('.viewport-stage canvas');
  await page.goto(appUrl);
  await page.getByText('WebGL 2', { exact: true }).waitFor({ timeout: 45_000 });
  await page.getByRole('combobox', { name: 'Preview quality' }).selectOption('draft');
  await page.getByRole('switch', { name: 'Enable clouds', exact: true }).uncheck();

  const layer = page.getByRole('combobox', { name: 'Layer', exact: true });
  await layer.selectOption('atmosphere');
  const sun = page.getByRole('switch', { name: 'Enable sun', exact: true });
  const lit = await renderedFrame(page, canvas);
  await sun.uncheck();
  assert.ok(changedPixels(lit, await renderedFrame(page, canvas)) > 10_000);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  assert.ok(await sun.isChecked());

  await page.getByRole('button', { name: 'Cosmic Fantasy' }).click();
  assert.equal(await sun.isChecked(), false);
  const cosmic = await renderedFrame(page, canvas);
  for (const effect of ['gas', 'dust', 'galaxy', 'nebula']) {
    await layer.selectOption(effect);
    const enabled = page.getByRole('switch', { name: `Enable ${effect}`, exact: true });
    await enabled.uncheck();
    assert.ok(changedPixels(cosmic, await renderedFrame(page, canvas)) > 3_000, `${effect} should visibly change the sky`);
    await enabled.check();
  }
  await layer.selectOption('galaxy');
  await page.getByRole('combobox', { name: 'Galaxy profile' }).selectOption('elliptical');
  assert.ok(changedPixels(cosmic, await renderedFrame(page, canvas)) > 3_000);
  await layer.selectOption('fog');
  await page.getByRole('switch', { name: 'Enable fog', exact: true }).check();
  const foggy = await renderedFrame(page, canvas);
  assert.ok(changedPixels(cosmic, foggy, (_, y) => y > foggy.height * 0.60) > 3_000);

  const { path, project } = await projectFile(page);
  assert.equal(project.atmosphere.sunEnabled, false);
  assert.equal(project.galaxy.profile, 'elliptical');
  assert.ok(['gas', 'dust', 'fog', 'galaxy', 'nebula'].every((name) => project[name].enabled));
  await page.getByRole('button', { name: 'Enchanted Sunset' }).click();
  await page.getByLabel('Project JSON file').setInputFiles(path);
  await page.getByText(`Opened ${project.title}`, { exact: true }).waitFor();
  assert.deepEqual((await projectFile(page)).project, project);
  assert.equal(changedPixels(foggy, await renderedFrame(page, canvas)), 0);
});

test('scene elements can be composed, saved, reopened and exported', { timeout: 360_000 }, async (t) => {
  const software = process.env.AETHER_SOFTWARE_WEBGL === '1';
  const browser = await chromium.launch({
    executablePath,
    args: software ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1240, height: 760 }, acceptDownloads: true });
  page.setDefaultTimeout(90_000);
  await page.goto(appUrl);
  await page.getByText('WebGL 2', { exact: true }).waitFor();
  await page.getByRole('combobox', { name: 'Preview quality' }).selectOption('draft');
  await page.getByRole('switch', { name: 'Enable clouds', exact: true }).uncheck();
  const haze = page.getByRole('spinbutton', { name: 'Haze value', exact: true });
  await haze.fill('0');
  await haze.press('Enter');
  await page.getByRole('combobox', { name: 'Layer', exact: true }).selectOption('elements');
  const canvas = page.locator('.viewport-stage canvas');
  const examples = [
    ['landscapes', 'waterfall'], ['arcane', 'portal'], ['celestial', 'solarEclipse'], ['creatures', 'whale'],
  ];
  for (const [category, kind] of examples) {
    await page.getByRole('combobox', { name: 'Element category' }).selectOption(category);
    await page.getByRole('combobox', { name: 'Element to add' }).selectOption(kind);
    const before = await renderedFrame(page, canvas);
    await page.getByRole('button', { name: 'Add element', exact: true }).click();
    assert.ok(changedPixels(before, await renderedFrame(page, canvas)) > 1_000, `${kind} should modify the viewport`);
  }
  const azimuth = page.getByRole('spinbutton', { name: 'Element azimuth value' });
  await azimuth.fill('43');
  await azimuth.press('Enter');
  await page.getByRole('tab', { name: 'Advanced' }).click();
  const motion = page.getByRole('spinbutton', { name: 'Element motion value' });
  await motion.fill('0.45');
  await motion.press('Enter');
  assert.equal(await motion.inputValue(), '0.45');
  const { project, path } = await projectFile(page);
  assert.deepEqual(project.elements.map((item) => item.kind), examples.map((entry) => entry[1]));
  assert.equal(project.elements[3].motion, 0.45);
  assert.equal(project.elements[3].azimuth, 43);
  await page.getByRole('button', { name: 'Remove selected element' }).click();
  assert.equal((await projectFile(page)).project.elements.length, 3);
  await page.getByLabel('Project JSON file').setInputFiles(path);
  await page.getByText(`Opened ${project.title}`, { exact: true }).waitFor();
  assert.deepEqual((await projectFile(page)).project, project);

  const result = await unpack(await download(page, 512, false, true), 512, 'sky', true);
  assert.deepEqual(result.project.elements, project.elements);
  const seam = checkRenderedSeams(result);
  t.diagnostic(`Element sky cubemap: peak edge delta ${seam.maximum.toFixed(2)}, average ${seam.average.toFixed(2)}.`);
});
