import { ChevronDown, CloudFog, Cloudy, Disc3, Wind } from 'lucide-react';
import { galaxyProfiles } from '../model/schema';
import type { GalaxyProfile } from '../model/schema';
import { useSkyStore } from '../state/skyStore';
import { ColorField, PanelSection, RangeField } from './controls';

const gasFields = ['enabled', 'color', 'density', 'glow', 'scale', 'azimuth', 'elevation'] as const;
const dustFields = ['enabled', 'color', 'density', 'width', 'scale', 'azimuth'] as const;
const fogFields = ['enabled', 'color', 'density', 'height', 'turbulence'] as const;
const galaxyFields = [
  'enabled', 'profile', 'coreColor', 'armColor', 'brightness', 'radius', 'azimuth', 'elevation', 'rotation', 'tilt', 'arms',
] as const;

const profileNames: Record<GalaxyProfile, string> = {
  spiral: 'Spiral', barred: 'Barred spiral', elliptical: 'Elliptical',
};

export function GasSection({ basic }: { basic: boolean }) {
  const active = useSkyStore((state) => state.project.gas.enabled);
  return (
    <PanelSection
      id="gas-settings" title="Gas" icon={<Cloudy size={17} />}
      active={active} onActiveChange={(value) => useSkyStore.getState().setEnabled('gas', value)}
      reset={() => useSkyStore.getState().resetFields('gas', gasFields)}
    >
      {basic && <div className="palette-grid"><ColorField layer="gas" name="color" label="Gas color" /></div>}
      <div className="range-group">
        {basic ? (
          <>
            <RangeField layer="gas" name="density" label="Gas density" description="Optical density of the glowing volume." />
            <RangeField layer="gas" name="glow" label="Gas glow" description="Light emitted by the gas." />
          </>
        ) : (
          <>
            <RangeField layer="gas" name="scale" label="Gas scale" description="Higher values create smaller billows." unit="×" />
            <RangeField layer="gas" name="azimuth" label="Gas azimuth" description="Direction of the brightest gas." unit="°" />
            <RangeField layer="gas" name="elevation" label="Gas elevation" description="Height of the brightest gas above the horizon." unit="°" />
          </>
        )}
      </div>
    </PanelSection>
  );
}

export function DustSection({ basic }: { basic: boolean }) {
  const active = useSkyStore((state) => state.project.dust.enabled);
  return (
    <PanelSection
      id="dust-settings" title="Dust" icon={<Wind size={17} />}
      active={active} onActiveChange={(value) => useSkyStore.getState().setEnabled('dust', value)}
      reset={() => useSkyStore.getState().resetFields('dust', dustFields)}
    >
      {basic && <div className="palette-grid"><ColorField layer="dust" name="color" label="Dust tint" /></div>}
      <div className="range-group">
        {basic ? (
          <>
            <RangeField layer="dust" name="density" label="Dust density" description="How strongly the dust lanes absorb light from space." />
            <RangeField layer="dust" name="width" label="Dust band width" description="Angular span on either side of the dust band." unit="°" />
          </>
        ) : (
          <>
            <RangeField layer="dust" name="scale" label="Dust scale" description="Higher values make the lanes finer." unit="×" />
            <RangeField layer="dust" name="azimuth" label="Dust azimuth" description="Rotation of the dust band around the scene." unit="°" />
          </>
        )}
      </div>
    </PanelSection>
  );
}

export function FogSection({ basic }: { basic: boolean }) {
  const active = useSkyStore((state) => state.project.fog.enabled);
  return (
    <PanelSection
      id="fog-settings" title="Fog" icon={<CloudFog size={17} />}
      active={active} onActiveChange={(value) => useSkyStore.getState().setEnabled('fog', value)}
      reset={() => useSkyStore.getState().resetFields('fog', fogFields)}
    >
      {basic && <div className="palette-grid"><ColorField layer="fog" name="color" label="Fog color" /></div>}
      <div className="range-group">
        {basic ? (
          <>
            <RangeField layer="fog" name="density" label="Fog density" description="Opacity of the fog across the horizon." />
            <RangeField layer="fog" name="height" label="Fog height" description="Angular falloff of the fog above and below the horizon." unit="°" />
          </>
        ) : (
          <RangeField layer="fog" name="turbulence" label="Fog turbulence" description="Variation between thin and dense areas of fog." />
        )}
      </div>
    </PanelSection>
  );
}

export function GalaxySection({ basic }: { basic: boolean }) {
  const active = useSkyStore((state) => state.project.galaxy.enabled);
  const profile = useSkyStore((state) => state.project.galaxy.profile);
  return (
    <PanelSection
      id="galaxy-settings" title="Galaxy" icon={<Disc3 size={17} />}
      active={active} onActiveChange={(value) => useSkyStore.getState().setEnabled('galaxy', value)}
      reset={() => useSkyStore.getState().resetFields('galaxy', galaxyFields)}
    >
      {basic && (
        <>
          <label className="select-field">
            <span>Galaxy profile</span>
            <span className="select-well">
              <select value={profile} onChange={(event) => useSkyStore.getState().setGalaxyProfile(event.currentTarget.value as GalaxyProfile)}>
                {galaxyProfiles.map((id) => <option key={id} value={id}>{profileNames[id]}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </span>
          </label>
          <div className="palette-grid">
            <ColorField layer="galaxy" name="coreColor" label="Galaxy core" />
            <ColorField layer="galaxy" name="armColor" label="Galaxy disk" />
          </div>
        </>
      )}
      <div className="range-group">
        {basic ? (
          <>
            <RangeField layer="galaxy" name="brightness" label="Galaxy brightness" description="Light emitted by the galactic disk and core." />
            <RangeField layer="galaxy" name="radius" label="Galaxy radius" description="Angular size of the galaxy." unit="°" />
            <RangeField layer="galaxy" name="azimuth" label="Galaxy azimuth" description="Horizontal direction of the galactic core." unit="°" />
            <RangeField layer="galaxy" name="elevation" label="Galaxy elevation" description="Angle of the galactic core above the horizon." unit="°" />
          </>
        ) : (
          <>
            <RangeField layer="galaxy" name="rotation" label="Galaxy rotation" description="Rotation of the disk around its center." unit="°" />
            <RangeField layer="galaxy" name="tilt" label="Galaxy tilt" description="Inclination of the disk. Higher values make it appear closer to edge-on." unit="°" />
            {profile === 'spiral' && (
              <RangeField layer="galaxy" name="arms" label="Spiral arms" description="Number of arms in the spiral profile." />
            )}
          </>
        )}
      </div>
    </PanelSection>
  );
}
