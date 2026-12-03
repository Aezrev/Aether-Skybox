import type { RasterWindow } from '../renderer/directions';

const TILE_SIDE = 512;

interface RasterTile {
  x: number;
  y: number;
  width: number;
  height: number;
  window: RasterWindow;
}

export function rasterTiles(width: number, height: number, tileSide = TILE_SIDE) {
  const size = Math.max(width, height) <= 1024 ? Math.max(width, height) : tileSide;
  const tiles: RasterTile[] = [];
  for (let y = 0; y < height; y += size) {
    for (let x = 0; x < width; x += size) {
      const tileWidth = Math.min(size, width - x);
      const tileHeight = Math.min(size, height - y);
      const window: RasterWindow = {
        width,
        height,
        origin: [x, height - y - tileHeight],
      };
      tiles.push({ x, y, width: tileWidth, height: tileHeight, window });
    }
  }
  return tiles;
}
