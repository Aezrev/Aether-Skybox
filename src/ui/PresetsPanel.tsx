import { useState } from 'react';
import type { VariationGroup, VariationTarget } from '../model/variations';
import { Dices, Layers, PanelLeftClose, PanelLeftOpen, Check } from 'lucide-react';
import { MAX_SEED_LENGTH } from '../model/schema';
import { presets } from '../presets/atmospheres';
import { useSkyStore } from '../state/skyStore';
import { CommitInput, IconButton } from './controls';
import { VariationDialog } from './VariationDialog';

// Saved images: rendering them live would compile extra shaders on every first visit.
// Regenerate with `npm run thumbnails` after changing a preset.
const thumbnailUrl = (id: string) => `${import.meta.env.BASE_URL}presets/${id}.webp`;

interface PresetsPanelProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function PresetsPanel({ collapsed, onToggle }: PresetsPanelProps) {
  const [variationOpen, setVariationOpen] = useState(false);
  const [settings, setSettings] = useState({ strength: 0.45, target: 'all' as VariationTarget, locks: [] as VariationGroup[] });
  const current = useSkyStore((state) => state.project.presetId);
  const seed = useSkyStore((state) => state.project.seed);
  const selectPreset = useSkyStore((state) => state.selectPreset);
  const setSeed = useSkyStore((state) => state.setSeed);
  const randomize = useSkyStore((state) => state.randomizeSeed);

  return (
    <aside className={`presets-panel sidebar ${collapsed ? 'collapsed' : ''}`} aria-label="Presets">
      <header className="panel-heading">
        <h2><Layers size={17} /> Presets</h2>
        <IconButton label={collapsed ? 'Expand presets' : 'Collapse presets'} onClick={onToggle}>
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </IconButton>
      </header>
      {!collapsed && (
        <>
          <div className="preset-list">
            {presets.map((preset) => (
              <button
                type="button"
                key={preset.id}
                className={`preset-card ${current === preset.id ? 'selected' : ''}`}
                aria-pressed={current === preset.id}
                onClick={() => selectPreset(preset)}
              >
                <span className="preset-image">
                  <img src={thumbnailUrl(preset.id)} alt="" draggable={false} loading="lazy"
                    onError={(event) => { event.currentTarget.hidden = true; }} />
                </span>
                <span className="preset-name">
                  {preset.name}
                  {current === preset.id && <Check size={14} aria-hidden="true" />}
                </span>
              </button>
            ))}
          </div>
          <div className="seed-control">
            <label htmlFor="project-seed">Seed</label>
            <div className="seed-group">
              <CommitInput id="project-seed" label="Seed" value={seed} onCommit={setSeed} maxLength={MAX_SEED_LENGTH} />
              <IconButton label="Generate a new seed" onClick={randomize}><Dices size={16} /></IconButton>
            </div>
            <button type="button" className="secondary-button variation-button" onClick={() => setVariationOpen(true)}>
              <Dices size={15} /> Variations
            </button>
          </div>
        </>
      )}
      {variationOpen && (
        <VariationDialog
          settings={settings}
          onSettings={setSettings}
          onClose={() => setVariationOpen(false)}
          onRoll={() => useSkyStore.getState().rollVariation(settings.strength, settings.target, settings.locks)}
        />
      )}
    </aside>
  );
}
