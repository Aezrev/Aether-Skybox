export function hashSeed(seed: string): number {
  if (/^[+-]?\d+$/.test(seed) && Number.isSafeInteger(Number(seed))) {
    return Number(seed) >>> 0;
  }
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(index), 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function layerSeed(seed: string, layer: string) {
  return hashSeed(`${hashSeed(seed)}:${layer}`);
}

export function createSeed(previous: string) {
  const [value] = crypto.getRandomValues(new Uint32Array(1));
  return String(value === hashSeed(previous) ? (value + 1) >>> 0 : value);
}
