import { clamp } from '../model/schema';

export type Vec3 = readonly [number, number, number];

export interface RayBasis {
  forward: Vec3;
  right: Vec3;
  up: Vec3;
}

export type Projection = 'perspective' | 'panorama' | 'faces';

export interface RasterWindow {
  width: number;
  height: number;
  origin: readonly [number, number];
}

export interface ProjectionOptions {
  projection?: Projection;
  window?: RasterWindow;
}

export interface CameraView {
  yaw: number;
  pitch: number;
  fov: number;
}

export const DEFAULT_VIEW: CameraView = { yaw: 0, pitch: 8, fov: 59 };
export const MIN_FOV = 25;
export const MAX_FOV = 95;

const TO_RADIANS = Math.PI / 180;

export function wrapDegrees(degrees: number) {
  return ((degrees % 360) + 360) % 360;
}

export function updateView(view: CameraView): CameraView {
  return {
    yaw: wrapDegrees(view.yaw),
    pitch: clamp(view.pitch, -90, 90),
    fov: clamp(view.fov, MIN_FOV, MAX_FOV),
  };
}

export function viewBasis(yaw: number, pitch: number): RayBasis {
  const horizontal = yaw * TO_RADIANS;
  const vertical = pitch * TO_RADIANS;
  const sinYaw = Math.sin(horizontal);
  const cosYaw = Math.cos(horizontal);
  const sinPitch = Math.sin(vertical);
  const cosPitch = Math.cos(vertical);
  return {
    forward: [sinYaw * cosPitch, sinPitch, -cosYaw * cosPitch],
    right: [cosYaw, 0, sinYaw],
    up: [-sinYaw * sinPitch, cosPitch, cosYaw * sinPitch],
  };
}

export function rayScale(verticalFov: number, aspect: number): readonly [number, number] {
  const height = Math.tan(verticalFov * TO_RADIANS / 2);
  return [height * aspect, height];
}

export function dot(a: Vec3, b: Vec3) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function rayDirection(basis: RayBasis, x: number, y: number): Vec3 {
  const { forward, right, up } = basis;
  const dx = forward[0] + x * right[0] + y * up[0];
  const dy = forward[1] + x * right[1] + y * up[1];
  const dz = forward[2] + x * right[2] + y * up[2];
  const length = Math.hypot(dx, dy, dz);
  return [dx / length, dy / length, dz / length];
}
