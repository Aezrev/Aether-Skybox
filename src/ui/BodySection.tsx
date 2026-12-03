import { useState } from 'react';
import { Circle, Moon, Plus, Trash2 } from 'lucide-react';
import { bodyRanges, MAX_EXTRA_BODIES } from '../model/schema';
import type { BodyKind, BodyNumberKey, SkyBody } from '../model/schema';
import { useSkyStore } from '../state/skyStore';
import { ColorControl, IconButton, NumericControl, PanelSection } from './controls';

function BodyNumber({ body, field, label, description, unit }: {
  body: SkyBody;
  field: BodyNumberKey;
  label: string;
  description: string;
  unit?: string;
}) {
  return (
    <NumericControl
      fieldId={`${body.id}-${field}`}
      editKey={`body.${body.id}.${field}`}
      label={label}
      description={description}
      range={bodyRanges[field]}
      value={body[field]}
      unit={unit}
      onChange={(value) => useSkyStore.getState().setBodyNumber(body.id, field, value)}
    />
  );
}

export function BodySection({ basic }: { basic: boolean }) {
  const bodies = useSkyStore((state) => state.project.bodies);
  const [selectedId, setSelectedId] = useState('');
  const selected = bodies.find((body) => body.id === selectedId) ?? bodies[0];

  function addBody(kind: BodyKind) {
    const id = useSkyStore.getState().addBody(kind);
    if (id) setSelectedId(id);
  }

  return (
    <PanelSection id="body-settings" title="Celestial bodies" icon={<Circle size={16} />}>
      {bodies.length > 0 && (
        <div className="body-list" aria-label="Celestial bodies">
          {bodies.map((body, index) => (
            <button type="button" key={body.id} aria-pressed={selected?.id === body.id} onClick={() => setSelectedId(body.id)}>
              {body.kind === 'planet' ? <Circle size={13} /> : <Moon size={13} />}
              {body.kind === 'planet' ? 'Planet' : 'Moon'} {index + 1}
            </button>
          ))}
        </div>
      )}
      <div className="body-actions">
        <button type="button" className="secondary-button" aria-label="Add planet" disabled={bodies.length >= MAX_EXTRA_BODIES} onClick={() => addBody('planet')}><Plus size={14} /> Planet</button>
        <button type="button" className="secondary-button" aria-label="Add moon" disabled={bodies.length >= MAX_EXTRA_BODIES} onClick={() => addBody('moon')}><Plus size={14} /> Moon</button>
        {selected && (
          <IconButton label="Remove selected body" onClick={() => useSkyStore.getState().removeBody(selected.id)}>
            <Trash2 size={15} />
          </IconButton>
        )}
      </div>
      {selected && (
        <div key={selected.id} className="selected-body">
          <label className="export-check">
            <input type="checkbox" checked={selected.enabled} onChange={(event) => useSkyStore.getState().editBody(selected.id, { enabled: event.currentTarget.checked })} />
            Show body
          </label>
          {basic ? (
            <div className="range-group">
              <BodyNumber body={selected} field="radius" label="Body angular radius" description="Angle from the center to the edge of the disk." unit="°" />
              <BodyNumber body={selected} field="azimuth" label="Body azimuth" description="Angle from front toward the right." unit="°" />
              <BodyNumber body={selected} field="elevation" label="Body elevation" description="Angle above or below the horizon." unit="°" />
              <BodyNumber body={selected} field="phase" label="Body phase" description="Illuminated fraction of the disk." />
            </div>
          ) : (
            <>
              <div className="palette-grid">
                <ColorControl
                  label="Body tint"
                  color={selected.color}
                  editKey={`body.${selected.id}.color`}
                  onChange={(color) => useSkyStore.getState().editBody(selected.id, { color })}
                />
              </div>
              <label className="export-check">
                <input type="checkbox" checked={selected.rings} onChange={(event) => useSkyStore.getState().editBody(selected.id, { rings: event.currentTarget.checked })} />
                Show rings
              </label>
              <div className="range-group">
                {selected.rings && <BodyNumber body={selected} field="ringTilt" label="Ring tilt" description="Apparent tilt of the ring plane." unit="°" />}
                <BodyNumber body={selected} field="textureScale" label="Body texture scale" description="Frequency of bands or craters." unit="×" />
                <BodyNumber body={selected} field="glow" label="Body glow" description="Strength of the halo." />
                <BodyNumber body={selected} field="depth" label="Body depth" description="Higher values place the body behind nearer bodies." />
              </div>
            </>
          )}
        </div>
      )}
    </PanelSection>
  );
}
