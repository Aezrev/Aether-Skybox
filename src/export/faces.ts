import { rayDirection } from '../renderer/directions';
import type { RayBasis } from '../renderer/directions';

type FaceSuffix = 'ft' | 'bk' | 'lf' | 'rt' | 'up' | 'dn';
type Axis = 'X' | 'Y' | 'Z';

interface RobloxFace {
  suffix: FaceSuffix;
  property: `Skybox${Capitalize<FaceSuffix>}`;
  axis: `${'+' | '-'}${Axis}`;
  label: string;
  basis: RayBasis;
}

// Roblox's panorama conversion uses inward-viewed side faces and quarter-turns
// on the poles. Keep image right/up explicit for the pending Studio import test.
// https://devforum.roblox.com/t/custom-skyboxes-101/2849003
export const ROBLOX_FACES: readonly RobloxFace[] = [
  { suffix: 'ft', property: 'SkyboxFt', axis: '-Z', label: 'Front', basis: { forward: [0, 0, -1], right: [1, 0, 0], up: [0, 1, 0] } },
  { suffix: 'bk', property: 'SkyboxBk', axis: '+Z', label: 'Back', basis: { forward: [0, 0, 1], right: [-1, 0, 0], up: [0, 1, 0] } },
  { suffix: 'lf', property: 'SkyboxLf', axis: '+X', label: 'Left', basis: { forward: [1, 0, 0], right: [0, 0, 1], up: [0, 1, 0] } },
  { suffix: 'rt', property: 'SkyboxRt', axis: '-X', label: 'Right', basis: { forward: [-1, 0, 0], right: [0, 0, -1], up: [0, 1, 0] } },
  { suffix: 'up', property: 'SkyboxUp', axis: '+Y', label: 'Up', basis: { forward: [0, 1, 0], right: [0, 0, -1], up: [1, 0, 0] } },
  { suffix: 'dn', property: 'SkyboxDn', axis: '-Y', label: 'Down', basis: { forward: [0, -1, 0], right: [0, 0, -1], up: [-1, 0, 0] } },
];

export type ExportFace = (typeof ROBLOX_FACES)[number];

export function faceFileName(face: ExportFace) {
  return `skybox_${face.suffix}.png`;
}

export function pngPixelDirection(face: ExportFace, x: number, y: number, size: number) {
  return rayDirection(face.basis, (2 * x + 1) / size - 1, 1 - (2 * y + 1) / size);
}
