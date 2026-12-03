import { create } from 'zustand';
import {
  bodyRanges,
  defaultProject,
  MAX_EXTRA_BODIES,
  layerNames,
  normalizeColor,
  normalizeNumber,
  normalizeSeed,
  normalizeTitle,
  numericRanges,
  parseProject,
} from '../model/schema';
import type { BodyKind, BodyNumberKey, CloudLayer, CloudShape, ColorKey, GalaxyProfile, LayerName, NumberKey, SkyBody, SkyLayers, SkyProject, ToggleLayer } from '../model/schema';
import { elementRanges, makeElement, MAX_ELEMENTS } from '../model/elements';
import type { ElementKind, ElementNumberKey, SkyElement } from '../model/elements';
import { createSeed } from '../model/seed';
import { varyProject } from '../model/variations';
import type { VariationGroup, VariationTarget } from '../model/variations';
import { applyPreset, getPresetLayers } from '../presets/atmospheres';
import type { SkyPreset } from '../presets/atmospheres';

const STORAGE_KEY = 'aether:project:v7';
const LEGACY_STORAGE_KEYS = ['aether:project:v6', 'aether:project:v5', 'aether:project:v4', 'aether:project:v3', 'aether:project:v2', 'aether:project:v1'];
const HISTORY_LIMIT = 60;

function loadProject(): SkyProject {
  for (const key of [STORAGE_KEY, ...LEGACY_STORAGE_KEYS]) {
    try {
      const stored = localStorage.getItem(key);
      if (stored) return parseProject(JSON.parse(stored));
    } catch {
      // A valid older project can still be recovered from the previous key.
    }
  }
  return defaultProject;
}

export type EditKey = `${LayerName | 'body' | 'element' | 'time'}.${string}`;

interface SkyState {
  project: SkyProject;
  past: SkyProject[];
  future: SkyProject[];
  editStart: { key: EditKey; project: SkyProject } | null;
  beginEdit: (key: EditKey) => void;
  commitEdit: (key?: EditKey) => void;
  setColor: <L extends LayerName>(layer: L, key: ColorKey<L>, value: string) => void;
  setNumber: <L extends LayerName>(layer: L, key: NumberKey<L>, value: number) => void;
  setEnabled: (layer: ToggleLayer, enabled: boolean) => void;
  setSunEnabled: (enabled: boolean) => void;
  setCloudShape: (value: CloudShape, layer?: CloudLayer) => void;
  setGalaxyProfile: (value: GalaxyProfile) => void;
  /** Give a cloud layer the body, shadow and lining colors of the main Clouds layer. */
  copyCloudColors: (layer: CloudLayer) => void;
  setTime: (time: number, record?: boolean) => void;
  replaceProject: (project: SkyProject) => void;
  addBody: (kind: BodyKind) => string | undefined;
  removeBody: (id: string) => void;
  editBody: (id: string, patch: Partial<Pick<SkyBody, 'color' | 'rings' | 'enabled'>>) => void;
  setBodyNumber: (id: string, key: BodyNumberKey, value: number) => void;
  addElement: (kind: ElementKind) => string | undefined;
  removeElement: (id: string) => void;
  setElementEnabled: (id: string, enabled: boolean) => void;
  setElementColor: (id: string, key: 'color' | 'accent', value: string) => void;
  setElementNumber: (id: string, key: ElementNumberKey, value: number) => void;
  rollVariation: (amount: number, group: VariationTarget, locks: readonly VariationGroup[]) => void;
  setTitle: (value: string) => void;
  setSeed: (value: string) => void;
  randomizeSeed: () => void;
  selectPreset: (preset: SkyPreset) => void;
  resetFields: <L extends LayerName>(layer: L, keys: readonly (keyof SkyLayers[L])[]) => void;
  undo: () => void;
  redo: () => void;
}

function pushHistory(history: SkyProject[], project: SkyProject) {
  return [...history.slice(1 - HISTORY_LIMIT), project];
}

function layerEquals<T extends object>(first: T, second: T) {
  return first === second || (Object.keys(first) as (keyof T)[]).every((key) => first[key] === second[key]);
}

function projectsEqual(first: SkyProject, second: SkyProject) {
  return first === second || (
    first.title === second.title &&
    first.seed === second.seed &&
    first.time === second.time &&
    first.presetId === second.presetId &&
    first.variation === second.variation &&
    first.bodies.length === second.bodies.length &&
    first.bodies.every((body, index) => layerEquals(body, second.bodies[index])) &&
    first.elements.length === second.elements.length &&
    first.elements.every((item, index) => layerEquals(item, second.elements[index])) &&
    layerNames.every((layer) => layerEquals(first[layer], second[layer]))
  );
}

export const useSkyStore = create<SkyState>((set, get) => {
  function update(project: SkyProject) {
    const state = get();
    if (projectsEqual(project, state.project)) return;
    if (state.editStart) {
      set({ project });
      return;
    }
    set({ project, past: pushHistory(state.past, state.project), future: [] });
  }

  function updateLayer(layer: LayerName, patch: object) {
    const { project } = get();
    update({ ...project, [layer]: { ...project[layer], ...patch } });
  }

  function patchBody(id: string, patch: Partial<SkyBody>) {
    const { project } = get();
    update({ ...project, bodies: project.bodies.map((body) => body.id === id ? { ...body, ...patch } : body) });
  }

  function patchElement(id: string, patch: Partial<SkyElement>) {
    const { project } = get();
    update({ ...project, elements: project.elements.map((item) => item.id === id ? { ...item, ...patch } : item) });
  }

  return {
    project: loadProject(),
    past: [],
    future: [],
    editStart: null,
    beginEdit: (key) => {
      if (get().editStart?.key === key) return;
      get().commitEdit();
      set({ editStart: { key, project: get().project } });
    },
    commitEdit: (key) => {
      const { editStart, project, past } = get();
      if (!editStart || (key && key !== editStart.key)) return;
      if (projectsEqual(editStart.project, project)) {
        set({ editStart: null });
      } else {
        set({ editStart: null, past: pushHistory(past, editStart.project), future: [] });
      }
    },
    setColor: (layer, key, value) => {
      const color = normalizeColor(value);
      if (color) updateLayer(layer, { [key]: color });
    },
    setNumber: (layer, key, value) => {
      if (Number.isFinite(value)) {
        const range = numericRanges[layer][key];
        updateLayer(layer, { [key]: normalizeNumber(range, value) });
      }
    },
    setEnabled: (layer, enabled) => {
      get().commitEdit();
      updateLayer(layer, { enabled });
    },
    setSunEnabled: (sunEnabled) => {
      get().commitEdit();
      updateLayer('atmosphere', { sunEnabled });
    },
    setCloudShape: (shape, layer = 'clouds') => {
      get().commitEdit();
      updateLayer(layer, { shape });
    },
    setGalaxyProfile: (profile) => {
      get().commitEdit();
      updateLayer('galaxy', { profile });
    },
    copyCloudColors: (layer) => {
      get().commitEdit();
      const { baseColor, shadowColor, edgeColor } = get().project.clouds;
      updateLayer(layer, { baseColor, shadowColor, edgeColor });
    },
    setTime: (time, record = true) => {
      if (!Number.isFinite(time)) return;
      const project = { ...get().project, time: Math.max(0, Math.min(time, 600)) };
      if (record) update(project);
      else set({ project });
    },
    replaceProject: (project) => {
      get().commitEdit();
      update(project);
    },
    addBody: (kind) => {
      get().commitEdit();
      const { project } = get();
      if (project.bodies.length >= MAX_EXTRA_BODIES) return;
      const id = ['body-1', 'body-2', 'body-3'].find((name) => !project.bodies.some((body) => body.id === name))
        ?? `body-${project.bodies.length + 1}`;
      const body: SkyBody = {
        ...project.moon, id, kind, enabled: true, color: kind === 'planet' ? '#E1B7EF' : '#DDE8FF',
        azimuth: (337 + project.bodies.length * 22) % 360, elevation: 21 + project.bodies.length * 6,
        radius: kind === 'planet' ? 5 : 2.4, rings: kind === 'planet', ringTilt: 26, depth: 4,
      };
      update({ ...project, bodies: [...project.bodies, body] });
      return id;
    },
    removeBody: (id) => {
      get().commitEdit();
      const { project } = get();
      update({ ...project, bodies: project.bodies.filter((body) => body.id !== id) });
    },
    editBody: (id, patch) => {
      const color = patch.color === undefined ? undefined : normalizeColor(patch.color);
      if (patch.color !== undefined && !color) return;
      patchBody(id, color ? { ...patch, color } : patch);
    },
    setBodyNumber: (id, key, value) => {
      if (Number.isFinite(value)) patchBody(id, { [key]: normalizeNumber(bodyRanges[key], value) });
    },
    addElement: (kind) => {
      get().commitEdit();
      const { project } = get();
      if (project.elements.length >= MAX_ELEMENTS) return;
      const id = Array.from({ length: MAX_ELEMENTS }, (_, index) => `element-${index + 1}`)
        .find((candidate) => !project.elements.some((item) => item.id === candidate));
      if (!id) return;
      update({ ...project, elements: [...project.elements, makeElement(kind, id, project.elements.length)] });
      return id;
    },
    removeElement: (id) => {
      get().commitEdit();
      const { project } = get();
      update({ ...project, elements: project.elements.filter((item) => item.id !== id) });
    },
    setElementEnabled: (id, enabled) => {
      get().commitEdit();
      patchElement(id, { enabled });
    },
    setElementColor: (id, key, value) => {
      const color = normalizeColor(value);
      if (color) patchElement(id, { [key]: color });
    },
    setElementNumber: (id, key, value) => {
      if (Number.isFinite(value)) patchElement(id, { [key]: normalizeNumber(elementRanges[key], value) });
    },
    rollVariation: (amount, group, locks) => {
      get().commitEdit();
      update(varyProject(get().project, Math.max(0, Math.min(1, amount)), group, locks));
    },
    setTitle: (value) => {
      get().commitEdit();
      update({ ...get().project, title: normalizeTitle(value) });
    },
    setSeed: (value) => {
      get().commitEdit();
      update({ ...get().project, seed: normalizeSeed(value) });
    },
    randomizeSeed: () => get().setSeed(createSeed(get().project.seed)),
    selectPreset: (preset) => {
      get().commitEdit();
      update(applyPreset(get().project, preset));
    },
    resetFields: (layer, keys) => {
      get().commitEdit();
      const defaults = getPresetLayers(get().project.presetId)[layer];
      const values = Object.fromEntries(keys.map((key) => [key, defaults[key]]));
      updateLayer(layer, values);
    },
    undo: () => {
      get().commitEdit();
      const { project, past, future } = get();
      const previous = past.at(-1);
      if (previous) set({ project: previous, past: past.slice(0, -1), future: [project, ...future] });
    },
    redo: () => {
      get().commitEdit();
      const { project, past, future } = get();
      const [next, ...remaining] = future;
      if (next) set({ project: next, past: pushHistory(past, project), future: remaining });
    },
  };
});

export function saveLocalProject(project: SkyProject) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    return true;
  } catch {
    return false;
  }
}
