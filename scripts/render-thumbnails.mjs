// Renders every preset thumbnail to public/presets/<id>.webp.
// Start the editor first (npm run dev), then run: npm run thumbnails
// Set AETHER_CHROMIUM to a Chromium executable; on Windows, Edge is used by default.
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const appUrl = process.env.AETHER_TEST_URL ?? 'http://localhost:3000';
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const executablePath = process.env.AETHER_CHROMIUM ?? (existsSync(edge) ? edge : undefined);
if (!executablePath) throw new Error('Set AETHER_CHROMIUM to the path of a Chromium executable.');

const output = new URL('../public/presets/', import.meta.url);
await mkdir(output, { recursive: true });

const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  await page.goto(appUrl);
  // Element shaders compile slowly the first time, so allow several minutes.
  page.setDefaultTimeout(600_000);
  const images = await page.evaluate(async () => {
    const { SkyRenderer } = await import('/src/renderer/SkyRenderer.ts');
    const { presets } = await import('/src/presets/atmospheres.ts');
    const { renderThumbnail } = await import('/src/presets/thumbnails.ts');
    const renderer = new SkyRenderer(document.createElement('canvas'));
    const results = {};
    for (const preset of presets) {
      const png = renderThumbnail(renderer, preset);
      const image = new Image();
      image.src = png;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext('2d').drawImage(image, 0, 0);
      results[preset.id] = canvas.toDataURL('image/webp', 0.86);
    }
    renderer.dispose();
    return results;
  });
  for (const [id, dataUrl] of Object.entries(images)) {
    const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
    await writeFile(new URL(`${id}.webp`, output), bytes);
    console.log(`public/presets/${id}.webp  ${(bytes.length / 1024).toFixed(1)} KB`);
  }
} finally {
  await browser.close();
}
