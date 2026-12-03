import assert from 'node:assert/strict';
import test from 'node:test';
import { ROBLOX_FACES, faceFileName, pngPixelDirection } from '../src/export/faces';
import { rasterTiles } from '../src/export/tiles';
import { reverseRows } from '../src/export/pixels';
import { dot, rayDirection, rayScale, updateView, viewBasis } from '../src/renderer/directions';
import type { Vec3 } from '../src/renderer/directions';

function near(first: Vec3, second: Vec3) {
  return first.every((value, index) => Math.abs(value - second[index]) < 1e-12);
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

test('camera looks around the full sphere from the origin', () => {
  assert.ok(near(viewBasis(0, 0).forward, [0, 0, -1]));
  assert.ok(near(viewBasis(90, 0).forward, [1, 0, 0]));
  assert.ok(near(viewBasis(450, 90).forward, [0, 1, 0]));
  assert.ok(near(viewBasis(270, -90).forward, [0, -1, 0]));
  assert.ok(near(viewBasis(-13, 65).forward, viewBasis(347, 65).forward));
  assert.deepEqual(updateView({ yaw: -1, pitch: 94, fov: 120 }), { yaw: 359, pitch: 90, fov: 95 });
  assert.ok(Math.abs(rayScale(90, 1)[0] - 1) < 1e-12);
});

test('Roblox conversion keeps all six distinct orthonormal image bases', () => {
  assert.deepEqual(ROBLOX_FACES.map(({ suffix, axis, basis }) => [suffix, axis, basis.up]), [
    ['ft', '-Z', [0, 1, 0]],
    ['bk', '+Z', [0, 1, 0]],
    ['lf', '+X', [0, 1, 0]],
    ['rt', '-X', [0, 1, 0]],
    ['up', '+Y', [1, 0, 0]],
    ['dn', '-Y', [-1, 0, 0]],
  ]);
  assert.equal(new Set(ROBLOX_FACES.map(faceFileName)).size, 6);
  for (const face of ROBLOX_FACES) {
    const { forward, right, up } = face.basis;
    assert.equal(dot(forward, right), 0);
    assert.equal(dot(right, up), 0);
    assert.equal(dot(forward, up), 0);
    assert.ok(near(cross(forward, up), right));
    assert.ok(near(pngPixelDirection(face, 2, 2, 5), forward));
    assert.ok(dot(pngPixelDirection(face, 2, 0, 5), up) > 0);
    assert.ok(dot(pngPixelDirection(face, 4, 2, 5), right) > 0);
  }
});

test('all 12 rotated edge pairs and eight corners share the same world direction', () => {
  const edges = ROBLOX_FACES.flatMap(({ basis }) => [
    (t: number) => rayDirection(basis, -1, t),
    (t: number) => rayDirection(basis, 1, t),
    (t: number) => rayDirection(basis, t, -1),
    (t: number) => rayDirection(basis, t, 1),
  ]);
  const matched = new Set<number>();
  for (const [index, edge] of edges.entries()) {
    if (matched.has(index)) continue;
    const neighbors = edges.flatMap((candidate, otherIndex) => {
      if (otherIndex === index) return [];
      if (near(edge(-1), candidate(-1)) && near(edge(1), candidate(1))) return [{ otherIndex, reversed: false }];
      if (near(edge(-1), candidate(1)) && near(edge(1), candidate(-1))) return [{ otherIndex, reversed: true }];
      return [];
    });
    assert.equal(neighbors.length, 1);
    const [{ otherIndex, reversed }] = neighbors;
    for (let step = -16; step <= 16; step += 1) {
      const t = step / 16;
      assert.ok(near(edge(t), edges[otherIndex](reversed ? -t : t)));
    }
    matched.add(index);
    matched.add(otherIndex);
  }
  assert.equal(matched.size, 24);

  const corners = new Map<string, number>();
  for (const { basis } of ROBLOX_FACES) {
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      const key = rayDirection(basis, x, y).map(Math.sign).join(',');
      corners.set(key, (corners.get(key) ?? 0) + 1);
    }
  }
  assert.equal(corners.size, 8);
  assert.ok([...corners.values()].every((count) => count === 3));
});

test('PNG rows reverse WebGL readback while preserving RGBA and column order', () => {
  const pixels = Uint8Array.from([
    1, 2, 3, 255, 4, 5, 6, 255,
    7, 8, 9, 255, 10, 11, 12, 255,
    13, 14, 15, 255, 16, 17, 18, 255,
  ]);
  assert.deepEqual([...reverseRows(pixels, 2, 3)], [
    13, 14, 15, 255, 16, 17, 18, 255,
    7, 8, 9, 255, 10, 11, 12, 255,
    1, 2, 3, 255, 4, 5, 6, 255,
  ]);
  assert.throws(() => reverseRows(pixels, 3, 3), /Invalid RGBA/);
});

test('large exports sample absolute image coordinates across every tile boundary', () => {
  for (const [width, height] of [[4096, 4096], [4096, 2048], [2048, 1024]]) {
    const tiles = rasterTiles(width, height);
    const visited = new Set<string>();
    for (const tile of tiles) {
      assert.equal(tile.width, 512);
      assert.equal(tile.height, 512);
      assert.ok(tile.x + tile.width <= width && tile.y + tile.height <= height);
      assert.equal(tile.window.width, width);
      assert.equal(tile.window.height, height);
      assert.ok(!visited.has(`${tile.x},${tile.y}`));
      visited.add(`${tile.x},${tile.y}`);
      for (const row of [0, tile.height - 1]) for (const column of [0, tile.width - 1]) {
        const shaderX = (2 * (tile.window.origin[0] + column + 0.5)) / width - 1;
        const shaderY: number = (2 * (tile.window.origin[1] + tile.height - row - 0.5)) / height - 1;
        assert.equal(shaderX, (2 * (tile.x + column + 0.5)) / width - 1);
        assert.equal(shaderY, 1 - (2 * (tile.y + row + 0.5)) / height);
      }
    }
    assert.equal(visited.size, width * height / 512 ** 2);
  }
  assert.equal(rasterTiles(1024, 1024).length, 1);
});
