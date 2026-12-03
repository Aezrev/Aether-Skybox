import { ROBLOX_FACES } from '../../export/faces';
import { elementCatalog, elementKinds } from '../../model/elements';
import type { ElementKind } from '../../model/elements';
import type { RayBasis } from '../directions';
import vertexShader from './sky.vert.glsl?raw';
import noise from './noise.glsl?raw';
import atmosphere from './atmosphere.glsl?raw';
import stars from './stars.glsl?raw';
import moon from './moon.glsl?raw';
import clouds from './clouds.glsl?raw';
import nebula from './nebula.glsl?raw';
import space from './space.glsl?raw';
import aurora from './aurora.glsl?raw';
import elementCommon from './elements/common.glsl?raw';
import landscapes from './elements/landscapes.glsl?raw';
import arcane from './elements/arcane.glsl?raw';
import celestial from './elements/celestial.glsl?raw';
import creatures from './elements/creatures.glsl?raw';
import elementComposite from './elements/composite.glsl?raw';
import evaluate from './evaluate.glsl?raw';
import axes from './axis.glsl?raw';
import compose from './compose.glsl?raw';

function axisArray(component: keyof RayBasis) {
  const vectors = ROBLOX_FACES.map(({ basis }) => `vec3(${basis[component].join(', ')})`);
  return `const vec3 AXIS_${component.toUpperCase()}[6] = vec3[6](${vectors.join(', ')});`;
}

const signedAxes = ['+X', '-X', '+Y', '-Y', '+Z', '-Z'] as const;
const faceIndices = signedAxes.map((axis) => ROBLOX_FACES.findIndex((face) => face.axis === axis));
const faceTable = [
  axisArray('forward'),
  axisArray('right'),
  axisArray('up'),
  `const int AXIS_FACES[6] = int[6](${faceIndices.join(', ')});`,
];
const elementTable = elementKinds.map((kind, index) => {
  const name = kind.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase();
  return `const int E_${name} = ${index};`;
});

const groupDrawers = {
  landscapes: 'landscapeElement',
  arcane: 'arcaneElement',
  celestial: 'celestialElement',
  creatures: 'creatureElement',
} as const;

/**
 * Draws only the listed element kinds. Each branch passes its kind as a
 * constant, so the compiler can discard every shape the scene does not use.
 * On Direct3D, compiling all 46 shapes takes over a minute; a few take seconds.
 */
function elementDispatcher(kinds: readonly ElementKind[]) {
  const branches = kinds.map((kind) => {
    const index = elementKinds.indexOf(kind);
    return `  if (kind == ${index}) return ${groupDrawers[elementCatalog[kind][0]]}(${index}, p, style);`;
  });
  return ['vec4 drawElementKind(int kind, vec2 p, ElementStyle style) {', ...branches, '  return vec4(0);', '}'].join('\n');
}

/** Unique element kinds in catalog order. Each list names one compiled shader. */
export function elementShaderKinds(kinds: Iterable<ElementKind>) {
  const used = new Set(kinds);
  return elementKinds.filter((kind) => used.has(kind));
}

export { vertexShader };

export function buildFragmentShader(kinds: readonly ElementKind[] = []) {
  const elements = kinds.length
    ? ['#define AETHER_SCENE_ELEMENTS', ...elementTable, elementCommon, landscapes, arcane, celestial, creatures, elementDispatcher(kinds), elementComposite]
    : [];
  return [noise, atmosphere, stars, moon, clouds, nebula, space, aurora, ...elements, evaluate, ...faceTable, axes, compose].join('\n');
}

export const fragmentShader = buildFragmentShader();
