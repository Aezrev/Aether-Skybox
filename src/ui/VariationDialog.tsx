import { useEffect, useRef } from 'react';
import { ChevronDown, Dices, Lock, X } from 'lucide-react';
import { variationGroups } from '../model/variations';
import type { VariationGroup, VariationTarget } from '../model/variations';
import { IconButton } from './controls';

interface VariationSettings {
  strength: number;
  target: VariationTarget;
  locks: VariationGroup[];
}

export function VariationDialog({ settings, onSettings, onClose, onRoll }: {
  settings: VariationSettings;
  onSettings: (settings: VariationSettings) => void;
  onClose: () => void;
  onRoll: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const groups = Object.entries(variationGroups) as [VariationGroup, string][];
  useEffect(() => { dialog.current?.showModal(); }, []);

  function close() {
    dialog.current?.close();
    onClose();
  }

  return (
    <dialog
      className="export-dialog variation-dialog"
      ref={dialog}
      aria-labelledby="variation-title"
      onCancel={(event) => { event.preventDefault(); close(); }}
    >
      <div className="export-heading">
        <div className="export-mark"><Dices size={22} /></div>
        <IconButton label="Close variations" onClick={close}><X size={19} /></IconButton>
      </div>
      <h2 id="variation-title">Seed variations</h2>
      <p>Roll a variation using this project’s seed.</p>
      <label className="select-field">
        <span>Vary</span>
        <span className="select-well">
          <select value={settings.target} onChange={(event) => onSettings({ ...settings, target: event.currentTarget.value as VariationTarget })}>
            <option value="all">All unlocked groups</option>
            {groups.map(([group, label]) => <option value={group} key={group} disabled={settings.locks.includes(group)}>{label}</option>)}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </span>
      </label>
      <label className="variation-strength">
        <span>Variation strength <output>{Math.round(settings.strength * 100)}%</output></span>
        <input aria-label="Variation strength" type="range" min={0.05} max={1} step={0.05} value={settings.strength}
          onChange={(event) => onSettings({ ...settings, strength: event.currentTarget.valueAsNumber })} />
      </label>
      <fieldset className="variation-locks">
        <legend><Lock size={14} /> Keep settings fixed</legend>
        {groups.map(([group, label]) => (
          <label className="export-check" key={group}>
            <input
              type="checkbox"
              aria-label={`Lock ${label.toLowerCase()}`}
              checked={settings.locks.includes(group)}
              onChange={(event) => {
                const locks = event.currentTarget.checked ? [...settings.locks, group] : settings.locks.filter((item) => item !== group);
                const target = locks.includes(settings.target as VariationGroup) ? 'all' : settings.target;
                onSettings({ ...settings, locks, target });
              }}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <footer className="export-footer">
        <button type="button" className="secondary-button" onClick={close}>Cancel</button>
        <button type="button" className="primary-button" disabled={settings.locks.length === groups.length} onClick={() => { onRoll(); close(); }}>
          <Dices size={16} /> Generate variation
        </button>
      </footer>
    </dialog>
  );
}
