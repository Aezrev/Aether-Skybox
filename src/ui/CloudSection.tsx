import { ChevronDown, Cloud, Cloudy, Copy, Layers, Waves } from 'lucide-react';
import { cloudShapes, colorFields } from '../model/schema';
import type { ReactNode } from 'react';
import type { CloudLayer, CloudShape } from '../model/schema';
import { useSkyStore } from '../state/skyStore';
import { ColorField, PanelSection, RangeField } from './controls';

const cloudFields = [
  'enabled', 'shape', ...colorFields.clouds, 'coverage', 'density', 'scale', 'softness', 'erosion', 'altitude',
  'thickness', 'lighting', 'windDirection', 'windSpeed',
] as const;

const layerInfo: Record<CloudLayer, { title: string; icon: ReactNode }> = {
  clouds: { title: 'Clouds', icon: <Cloud size={17} /> },
  midClouds: { title: 'Mid clouds', icon: <Cloudy size={17} /> },
  highClouds: { title: 'High clouds', icon: <Layers size={17} /> },
  cloudSea: { title: 'Cloud sea', icon: <Waves size={17} /> },
};

export function CloudSection({ layer, basic }: { layer: CloudLayer; basic: boolean }) {
  const enabled = useSkyStore((state) => state.project[layer].enabled);
  const shape = useSkyStore((state) => state.project[layer].shape);
  const { title, icon } = layerInfo[layer];
  const sea = layer === 'cloudSea';
  const prefix = layer === 'clouds' ? '' : `${title}: `;
  const copyButton = layer === 'midClouds' || layer === 'highClouds' ? (
    <button type="button" className="secondary-button copy-cloud-colors"
      title="Use the Cloud body, Shadow and Silver lining colors of the Clouds layer"
      onClick={() => useSkyStore.getState().copyCloudColors(layer)}>
      <Copy size={14} /> Copy colors from Clouds
    </button>
  ) : null;

  return (
    <PanelSection
      id={`${layer}-settings`}
      title={title}
      icon={icon}
      reset={() => useSkyStore.getState().resetFields(layer, cloudFields)}
      active={enabled}
      onActiveChange={(active) => useSkyStore.getState().setEnabled(layer, active)}
    >
      {basic ? (
        <div className="range-group">
          <RangeField layer={layer} name="coverage" label={`${prefix}coverage`.replace(/^c/, 'C')} description="How much of the sky the cloud field occupies." />
          <RangeField layer={layer} name="density" label={`${prefix}density`.replace(/^d/, 'D')} description="Optical density of the clouds." />
          {copyButton}
        </div>
      ) : (
        <>
          <label className="select-field">
            <span>Shape</span>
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
          {copyButton}
          <div className="range-group">
            <RangeField layer={layer} name="scale" label="Cloud scale" description="Higher values create smaller forms in the same shell." />
            <RangeField layer={layer} name="softness" label="Softness" description="Width of the transition between clear air and dense cloud." />
            <RangeField layer={layer} name="erosion" label="Billows" description="How strongly rolling billows are carved into the cloud surface." />
            {sea
              ? <RangeField layer={layer} name="altitude" label="Depth below" description="How far below the viewer the top of the cloud sea lies." unit="km" />
              : <RangeField layer={layer} name="altitude" label="Base altitude" description="Height of the bottom of the cloud shell." unit="km" />}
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
