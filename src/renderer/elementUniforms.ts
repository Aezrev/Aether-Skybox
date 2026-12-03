import { Color, DataTexture, FloatType, RGBAFormat, Vector3 } from 'three';
import { elementCatalog, elementKinds, MAX_ELEMENTS } from '../model/elements';
import type { SkyProject } from '../model/schema';
import { layerSeed, mulberry32 } from '../model/seed';
import { viewBasis } from './directions';

const ROW_WIDTH = 6;
const DEGREES = Math.PI / 180;

export function makeElementUniforms() {
  const atlas = new DataTexture(new Float32Array(ROW_WIDTH * MAX_ELEMENTS * 4), ROW_WIDTH, MAX_ELEMENTS, RGBAFormat, FloatType);
  atlas.needsUpdate = true;
  return {
    uElementAtlas: { value: atlas },
    uCelestialElements: { value: 0 },
    uElementCount: { value: 0 },
  };
}

export function setElementUniforms(uniforms: ReturnType<typeof makeElementUniforms>, project: SkyProject) {
  const visible = project.elements.filter((item) => item.enabled && item.opacity > 0);
  const celestial = visible.filter((item) => elementCatalog[item.kind][0] === 'celestial');
  const scenery = visible.filter((item) => elementCatalog[item.kind][0] !== 'celestial');
  const farToNear = (first: { depth: number }, second: { depth: number }) => second.depth - first.depth;
  const ordered = [...celestial.sort(farToNear), ...scenery.sort(farToNear)];
  uniforms.uCelestialElements.value = celestial.length;
  uniforms.uElementCount.value = ordered.length;
  if (!ordered.length) return;

  const atlas = uniforms.uElementAtlas.value;
  const data = atlas.image.data as Float32Array;
  const forward = new Vector3();
  const right = new Vector3();
  const up = new Vector3();
  const tint = new Color();
  for (const [index, item] of ordered.entries()) {
    const offset = index * ROW_WIDTH * 4;
    const basis = viewBasis(item.azimuth, item.elevation);
    forward.set(...basis.forward);
    right.set(...basis.right).applyAxisAngle(forward, -item.rotation * DEGREES);
    up.set(...basis.up).applyAxisAngle(forward, -item.rotation * DEGREES);
    const radius = Math.tan(item.radius * DEGREES);
    const seed = mulberry32(layerSeed(project.seed, `element-${item.id}-${item.variant}`))() * 63;
    data.set([...basis.forward, 1 / Math.hypot(1, radius * 1.52)], offset);
    data.set([right.x, right.y, right.z, 1 / radius], offset + 4);
    data.set([up.x, up.y, up.z, elementKinds.indexOf(item.kind)], offset + 8);
    tint.set(item.color);
    data.set([tint.r, tint.g, tint.b, item.opacity], offset + 12);
    tint.set(item.accent);
    data.set([tint.r, tint.g, tint.b, item.glow], offset + 16);
    data.set([seed, item.motion, 0, 0], offset + 20);
  }
  atlas.needsUpdate = true;
}
