import { ChevronDown, Cloud, Layers } from 'lucide-react';
import { cloudShapes, colorFields } from '../model/schema';
import type { CloudShape } from '../model/schema';
import { useSkyStore } from '../state/skyStore';
import { ColorField, PanelSection, RangeField } from './controls';

const cloudFields = [
  'enabled', 'shape', ...colorFields.clouds, 'coverage', 'density', 'scale', 'softness', 'erosion', 'altitude',
  'thickness', 'lighting', 'windDirection', 'windSpeed',
] as const;

export function CloudSection({ layer, basic }: { layer: 'clouds' | 'highClouds'; basic: boolean }) {
  const enabled = useSkyStore((state) => state.project[layer].enabled);
  const shape = useSkyStore((state) => state.project[layer].shape);
  const high = layer === 'highClouds';

  return (
    <PanelSection
      id={`${layer}-settings`}
      title={high ? 'High clouds' : 'Clouds'}
      icon={high ? <Layers size={17} /> : <Cloud size={17} />}
      reset={() => useSkyStore.getState().resetFields(layer, cloudFields)}
      active={enabled}
      onActiveChange={(active) => useSkyStore.getState().setEnabled(layer, active)}
    >
      {basic ? (
        <div className="range-group">
          <RangeField layer={layer} name="coverage" label={high ? 'High cloud coverage' : 'Coverage'} description="How much of the sky the cloud field occupies." />
          <RangeField layer={layer} name="density" label={high ? 'High cloud density' : 'Cloud density'} description="Optical density of the clouds." />
        </div>
      ) : (
        <>
          <label className="select-field">
            <span>{high ? 'High cloud shape' : 'Shape'}</span>
            <span className="select-well">
              <select value={shape} onChange={(event) => useSkyStore.getState().setCloudShape(event.currentTarget.value as CloudShape, layer)}>
                {cloudShapes.map((profile) => <option key={profile} value={profile}>{profile[0].toUpperCase() + profile.slice(1)}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </span>
          </label>
          <div className="palette-grid cloud-palette">
            <ColorField layer={layer} name="baseColor" label="Cloud body" />
            <ColorField layer={layer} name="shadowColor" label="Shadow" />
            <ColorField layer={layer} name="edgeColor" label="Silver lining" />
          </div>
          <div className="range-group">
            <RangeField layer={layer} name="scale" label="Cloud scale" description="Higher values create smaller forms in the same shell." />
            <RangeField layer={layer} name="softness" label="Softness" description="Width of the transition between clear air and dense cloud." />
            <RangeField layer={layer} name="erosion" label="Erosion" description="Amount of small pockets carved into the cloud edges." />
            <RangeField layer={layer} name="altitude" label="Base altitude" description="Height of the bottom of the cloud shell." unit="km" />
            <RangeField layer={layer} name="thickness" label="Thickness" description="Vertical depth of the cloud shell." unit="km" />
            <RangeField layer={layer} name="lighting" label="Cloud lighting" description="Strength of shading and edge highlights." />
            <RangeField layer={layer} name="windDirection" label="Wind direction" description="Direction clouds travel in the preview." unit="°" />
            <RangeField layer={layer} name="windSpeed" label="Wind speed" description="Distance the cloud field moves per second." unit="km/s" />
          </div>
        </>
      )}
    </PanelSection>
  );
}
