import { useState } from 'react';
import { ChevronDown, Plus, Shapes, Trash2 } from 'lucide-react';
import { elementCatalog, elementGroups, elementKinds, elementRanges, MAX_ELEMENTS } from '../model/elements';
import type { ElementGroup, ElementKind, ElementNumberKey, SkyElement } from '../model/elements';
import { useSkyStore } from '../state/skyStore';
import { ColorControl, IconButton, NumericControl, PanelSection } from './controls';

const basicFields = {
  azimuth: ['Element azimuth', 'Direction around the sky, measured clockwise from front.', '°'],
  elevation: ['Element elevation', 'Angle above or below the horizon.', '°'],
  radius: ['Element size', 'Angular scale of the element.', '°'],
  opacity: ['Element opacity', 'How strongly the element stands out against the sky.'],
} as const;

const advancedFields = {
  rotation: ['Element rotation', 'Rotate around the center of the element.', '°'],
  depth: ['Element depth', 'Higher values sit behind other elements in the same part of the sky.'],
  glow: ['Element glow', 'Strength of the element’s illuminated details.'],
  motion: ['Element motion', 'Speed of drift and internal animation during timeline playback.'],
  variant: ['Element variant', 'Seed offset for this element’s procedural details.'],
} as const;

export function ElementsSection({ basic }: { basic: boolean }) {
  const items = useSkyStore((state) => state.project.elements);
  const [category, setCategory] = useState<ElementGroup>('landscapes');
  const [kind, setKind] = useState<ElementKind>('island');
  const [selection, setSelection] = useState('');
  const selected = items.find((item) => item.id === selection) ?? items.at(-1);
  const kinds = elementKinds.filter((id) => elementCatalog[id][0] === category);

  function chooseCategory(group: ElementGroup) {
    setCategory(group);
    setKind(elementKinds.find((id) => elementCatalog[id][0] === group) ?? 'island');
  }

  function addElement() {
    const id = useSkyStore.getState().addElement(kind);
    if (id) setSelection(id);
  }

  return (
    <PanelSection id="elements-settings" title="Elements" icon={<Shapes size={17} />}>
      <label className="element-picker">
        <span>Category</span>
        <span className="select-well">
          <select aria-label="Element category" value={category} onChange={(event) => chooseCategory(event.currentTarget.value as ElementGroup)}>
            {Object.entries(elementGroups).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </span>
      </label>
      <label className="element-picker">
        <span>Library</span>
        <span className="select-well">
          <select aria-label="Element to add" value={kind} onChange={(event) => setKind(event.currentTarget.value as ElementKind)}>
            {kinds.map((id) => <option key={id} value={id}>{elementCatalog[id][1]}</option>)}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </span>
      </label>
      <div className="element-actions">
        <button type="button" className="secondary-button" disabled={items.length >= MAX_ELEMENTS} onClick={addElement}>
          <Plus size={15} /> Add element
        </button>
        <span aria-label={`${items.length} of ${MAX_ELEMENTS} elements`}>{items.length} / {MAX_ELEMENTS}</span>
      </div>
      {selected && (
        <>
          <div className="element-selection">
            <label className="element-picker">
              <span>In this sky</span>
              <span className="select-well">
                <select aria-label="Selected element" value={selected.id} onChange={(event) => setSelection(event.currentTarget.value)}>
                  {items.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {elementCatalog[item.kind][1]}</option>)}
                </select>
                <ChevronDown size={14} aria-hidden="true" />
              </span>
            </label>
            <IconButton label="Remove selected element" onClick={() => useSkyStore.getState().removeElement(selected.id)}><Trash2 size={15} /></IconButton>
          </div>
          <ElementSettings key={selected.id} element={selected} basic={basic} />
        </>
      )}
    </PanelSection>
  );
}

function ElementSettings({ element, basic }: { element: SkyElement; basic: boolean }) {
  const [group] = elementCatalog[element.kind];
  const fields = Object.entries(basic ? basicFields : advancedFields) as [ElementNumberKey, readonly [string, string, string?]][];
  const canGlow = group !== 'landscapes' || element.kind === 'crystals' || element.kind === 'castle';
  return (
    <div className="selected-body">
      <label className="export-check">
        <input type="checkbox" checked={element.enabled}
          onChange={(event) => useSkyStore.getState().setElementEnabled(element.id, event.currentTarget.checked)} />
        Show element
      </label>
      {!basic && (
        <div className="palette-grid">
          <ColorControl label="Element base" color={element.color} editKey={`element.${element.id}.color`}
            onChange={(color) => useSkyStore.getState().setElementColor(element.id, 'color', color)} />
          <ColorControl label="Element accent" color={element.accent} editKey={`element.${element.id}.accent`}
            onChange={(color) => useSkyStore.getState().setElementColor(element.id, 'accent', color)} />
        </div>
      )}
      <div className="range-group">
        {fields.filter(([field]) => field !== 'glow' || canGlow).map(([field, [label, description, unit]]) => (
          <NumericControl key={field} fieldId={`${element.id}-${field}`} editKey={`element.${element.id}.${field}`}
            label={label} description={description} unit={unit} range={elementRanges[field]} value={element[field]}
            onChange={(value) => useSkyStore.getState().setElementNumber(element.id, field, value)} />
        ))}
      </div>
    </div>
  );
}
