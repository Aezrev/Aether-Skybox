export const MAX_ELEMENTS = 12;

export const elementGroups = {
  landscapes: 'Floating structures and landscapes',
  arcane: 'Magic and arcane effects',
  celestial: 'Fantasy celestial bodies',
  creatures: 'Creatures and silhouettes',
} as const;

export type ElementGroup = keyof typeof elementGroups;

export const elementCatalog = {
  island: ['landscapes', 'Floating islands with vegetation'],
  waterfall: ['landscapes', 'Waterfalls into clouds'],
  mountains: ['landscapes', 'Floating mountains and fragments'],
  ruins: ['landscapes', 'Ancient temples and ruins'],
  castle: ['landscapes', 'Floating castles and kingdoms'],
  crystals: ['landscapes', 'Levitating crystals'],
  bridges: ['landscapes', 'Floating bridges'],
  tree: ['landscapes', 'Celestial trees'],
  chains: ['landscapes', 'Suspended island chains'],
  arches: ['landscapes', 'Broken stone arches'],
  runes: ['arcane', 'Glowing runes'],
  circle: ['arcane', 'Arcane circles'],
  sigil: ['arcane', 'Celestial sigils'],
  rift: ['arcane', 'Dimensional rifts'],
  portal: ['arcane', 'Magical portals'],
  concentric: ['arcane', 'Concentric celestial rings'],
  runestones: ['arcane', 'Floating runestones'],
  pillars: ['arcane', 'Pillars of magical energy'],
  cracks: ['arcane', 'Glowing sky cracks'],
  constellation: ['arcane', 'Symbol constellations'],
  ribbons: ['arcane', 'Ethereal energy ribbons'],
  shattered: ['celestial', 'Shattered moons'],
  crescent: ['celestial', 'Glowing crescent moons'],
  suns: ['celestial', 'Twin suns'],
  moons: ['celestial', 'Moon clusters'],
  blackSun: ['celestial', 'Black suns'],
  solarEclipse: ['celestial', 'Solar eclipses'],
  lunarEclipse: ['celestial', 'Lunar eclipses'],
  ringed: ['celestial', 'Ringed planets'],
  crystalline: ['celestial', 'Crystalline planets'],
  orb: ['celestial', 'Celestial orbs'],
  debris: ['celestial', 'Planetary debris'],
  comet: ['celestial', 'Comets'],
  meteors: ['celestial', 'Meteor showers'],
  eye: ['celestial', 'Celestial eyes'],
  artificial: ['celestial', 'Artificial celestial bodies'],
  whale: ['creatures', 'Sky whales'],
  dragon: ['creatures', 'Dragons'],
  phoenix: ['creatures', 'Phoenixes'],
  serpent: ['creatures', 'Celestial serpents'],
  jellyfish: ['creatures', 'Floating jellyfish'],
  manta: ['creatures', 'Giant manta rays'],
  spirit: ['creatures', 'Ethereal spirits'],
  birds: ['creatures', 'Distant mythical birds'],
  colossus: ['creatures', 'Colossal humanoids'],
  wings: ['creatures', 'Giant celestial wings'],
} as const satisfies Record<string, readonly [ElementGroup, string]>;

export type ElementKind = keyof typeof elementCatalog;
export const elementKinds = Object.keys(elementCatalog) as ElementKind[];

export interface SkyElement {
  id: string;
  kind: ElementKind;
  enabled: boolean;
  color: string;
  accent: string;
  azimuth: number;
  elevation: number;
  radius: number;
  opacity: number;
  rotation: number;
  depth: number;
  glow: number;
  motion: number;
  variant: number;
}

export const elementRanges = {
  azimuth: { min: 0, max: 360, step: 0.1 },
  elevation: { min: -90, max: 90, step: 0.1 },
  radius: { min: 0.5, max: 38, step: 0.1 },
  opacity: { min: 0, max: 1, step: 0.01 },
  rotation: { min: -180, max: 180, step: 0.1 },
  depth: { min: 0, max: 10, step: 1 },
  glow: { min: 0, max: 2, step: 0.01 },
  motion: { min: 0, max: 1, step: 0.01 },
  variant: { min: 0, max: 9999, step: 1 },
};

export type ElementNumberKey = keyof typeof elementRanges;

const defaultStyles = {
  landscapes: { color: '#453650', accent: '#A8A36E', radius: 11, opacity: 0.88, glow: 0.12 },
  arcane: { color: '#7B65CD', accent: '#FFE0B4', radius: 12, opacity: 0.72, glow: 0.8 },
  celestial: { color: '#697FA4', accent: '#FFD4A0', radius: 10, opacity: 0.88, glow: 0.47 },
  creatures: { color: '#3A3150', accent: '#B1A2C0', radius: 8, opacity: 0.71, glow: 0.15 },
};

type ElementStyle = Partial<Pick<SkyElement, 'color' | 'accent' | 'glow' | 'opacity'>>;
const elementStyles: Partial<Record<ElementKind, ElementStyle>> = {
  crystals: { color: '#4D4F85', accent: '#9ADCEB', glow: 0.62 },
  tree: { color: '#463956', accent: '#B1BD7C' },
  blackSun: { opacity: 1 },
  solarEclipse: { opacity: 1 },
  phoenix: { color: '#763C51', accent: '#F1AF7F', glow: 0.32 },
  jellyfish: { color: '#515881', accent: '#BDD5F6', glow: 0.48 },
};

const startingAzimuths = [0, 331, 27, 345, 14, 312, 49, 78, 280, 105, 253, 137];

export function makeElement(kind: ElementKind, id: string, index = 0): SkyElement {
  const [group] = elementCatalog[kind];
  return {
    ...defaultStyles[group], ...elementStyles[kind], kind, id, enabled: true,
    azimuth: startingAzimuths[index % startingAzimuths.length],
    elevation: group === 'landscapes' ? 11 : 15, rotation: 0, depth: 5, motion: 0, variant: 0,
  };
}
