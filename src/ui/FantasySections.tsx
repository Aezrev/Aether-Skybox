import { Orbit, Waves } from 'lucide-react';
import { useSkyStore } from '../state/skyStore';
import { ColorField, PanelSection, RangeField } from './controls';

const nebulaFields = ['enabled', 'primaryColor', 'secondaryColor', 'density', 'strength', 'scale', 'warp', 'filament', 'azimuth'] as const;
const auroraFields = ['enabled', 'baseColor', 'tipColor', 'strength', 'height', 'width', 'azimuth', 'ripple', 'speed'] as const;

export function NebulaSection({ basic }: { basic: boolean }) {
  const active = useSkyStore((state) => state.project.nebula.enabled);
  return (
    <PanelSection
      id="nebula-settings" title="Nebula" icon={<Orbit size={17} />}
      active={active} onActiveChange={(value) => useSkyStore.getState().setEnabled('nebula', value)}
      reset={() => useSkyStore.getState().resetFields('nebula', nebulaFields)}
    >
      {basic && (
        <div className="palette-grid">
          <ColorField layer="nebula" name="primaryColor" label="Nebula highlights" />
          <ColorField layer="nebula" name="secondaryColor" label="Nebula shadows" />
        </div>
      )}
      <div className="range-group">
        {basic ? (
          <>
            <RangeField layer="nebula" name="density" label="Nebula density" description="Amount of gas in the directional band." />
            <RangeField layer="nebula" name="strength" label="Nebula glow" description="Radiance emitted by the gas." />
          </>
        ) : (
          <>
            <RangeField layer="nebula" name="scale" label="Nebula scale" description="Frequency of the three-dimensional nebula field." />
            <RangeField layer="nebula" name="warp" label="Warp" description="Strength of the distortion in the dust lanes." />
            <RangeField layer="nebula" name="filament" label="Filaments" description="Amount of bright detail in thin strands." />
            <RangeField layer="nebula" name="azimuth" label="Band direction" description="Orientation of the gas band." unit="°" />
          </>
        )}
      </div>
    </PanelSection>
  );
}

export function AuroraSection({ basic }: { basic: boolean }) {
  const active = useSkyStore((state) => state.project.aurora.enabled);
  return (
    <PanelSection
      id="aurora-settings" title="Aurora" icon={<Waves size={17} />}
      active={active} onActiveChange={(value) => useSkyStore.getState().setEnabled('aurora', value)}
      reset={() => useSkyStore.getState().resetFields('aurora', auroraFields)}
    >
      {basic && (
        <div className="palette-grid">
          <ColorField layer="aurora" name="baseColor" label="Curtain base" />
          <ColorField layer="aurora" name="tipColor" label="Curtain tips" />
        </div>
      )}
      <div className="range-group">
        {basic ? (
          <>
            <RangeField layer="aurora" name="strength" label="Aurora strength" description="Light emitted by the curtains." />
            <RangeField layer="aurora" name="height" label="Curtain height" description="Angular height of the light ribbons." unit="°" />
          </>
        ) : (
          <>
            <RangeField layer="aurora" name="width" label="Curtain width" description="Softness and width of the glowing ribbon edges." />
            <RangeField layer="aurora" name="azimuth" label="Aurora direction" description="Direction of the curtain arc." unit="°" />
            <RangeField layer="aurora" name="ripple" label="Ripple" description="Amount of folding in the ribbons." />
            <RangeField layer="aurora" name="speed" label="Drift speed" description="Speed of the procedural ripple over time." />
          </>
        )}
      </div>
    </PanelSection>
  );
}
