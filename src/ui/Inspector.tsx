import { useRef, useState } from 'react';
import { ChevronDown, CloudSun, Moon, PanelRightClose, PanelRightOpen, SlidersHorizontal, Sparkles, Sun } from 'lucide-react';
import { colorFields } from '../model/schema';
import { useSkyStore } from '../state/skyStore';
import { ColorField, IconButton, PanelSection, RangeField } from './controls';
import { BodySection } from './BodySection';
import { CloudSection } from './CloudSection';
import { AuroraSection, NebulaSection } from './FantasySections';
import { DustSection, FogSection, GalaxySection, GasSection } from './SpaceSections';
import { ElementsSection } from './ElementsSection';
import { DayCycleReadout, DayCycleSection } from './DayCycleSection';

const toneFields = [...colorFields.atmosphere, 'horizonWidth', 'haze', 'exposure'] as const;
const lightFields = ['sunEnabled', 'sunElevation', 'sunAzimuth', 'scattering', 'sunRays', 'sunRadius', 'sunIntensity'] as const;
const starFields = ['enabled', 'density', 'brightness', 'size', 'sparkle', 'band', 'twinkle'] as const;
const moonFields = ['enabled', 'color', 'elevation', 'azimuth', 'radius', 'phase', 'glow', 'textureScale'] as const;

type InspectorTab = 'basic' | 'advanced';
const tabs = ['basic', 'advanced'] as const;

const layerFilters = {
  all: 'All layers', cycle: 'Day cycle', elements: 'Elements', atmosphere: 'Atmosphere and sun', clouds: 'Cloud layers',
  stars: 'Stars', bodies: 'Celestial bodies', nebula: 'Nebula', gas: 'Gas', dust: 'Dust', galaxy: 'Galaxy', aurora: 'Aurora', fog: 'Fog',
};

type LayerFilter = keyof typeof layerFilters;

export function Inspector({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const [tab, setTab] = useState<InspectorTab>('basic');
  const [filter, setFilter] = useState<LayerFilter>('all');
  const tabButtons = useRef<Record<InspectorTab, HTMLButtonElement | null>>({ basic: null, advanced: null });
  const reset = useSkyStore((state) => state.resetFields);
  const setEnabled = useSkyStore((state) => state.setEnabled);
  const sun = useSkyStore((state) => state.project.atmosphere.sunEnabled);
  const setSunEnabled = useSkyStore((state) => state.setSunEnabled);
  const stars = useSkyStore((state) => state.project.stars.enabled);
  const moon = useSkyStore((state) => state.project.moon.enabled);
  const cycle = useSkyStore((state) => state.project.dayCycle.enabled);
  const basic = tab === 'basic';
  const visible = (layer: LayerFilter) => filter === 'all' || filter === layer;

  return (
    <aside className={`inspector sidebar ${collapsed ? 'collapsed' : ''}`} aria-label="Inspector">
      <header className="panel-heading">
        <h2><SlidersHorizontal size={17} /> Inspector</h2>
        <IconButton label={collapsed ? 'Expand inspector' : 'Collapse inspector'} onClick={onToggle}>
          {collapsed ? <PanelRightOpen size={17} /> : <PanelRightClose size={17} />}
        </IconButton>
      </header>
      {!collapsed && (
        <>
          <div className="inspector-tabs" role="tablist" aria-label="Inspector controls">
            {tabs.map((name) => (
              <button
                key={name}
                id={`inspector-tab-${name}`}
                ref={(button) => { tabButtons.current[name] = button; }}
                type="button"
                role="tab"
                aria-selected={tab === name}
                aria-controls="inspector-panel"
                tabIndex={tab === name ? 0 : -1}
                onClick={() => setTab(name)}
                onKeyDown={(event) => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                  event.preventDefault();
                  const next = event.key === 'Home' ? 'basic' : event.key === 'End' ? 'advanced' : basic ? 'advanced' : 'basic';
                  setTab(next);
                  tabButtons.current[next]?.focus();
                }}
              >
                {name === 'basic' ? 'Basic' : 'Advanced'}
              </button>
            ))}
          </div>
          <div className="inspector-filter select-well">
            <select aria-label="Layer" value={filter} onChange={(event) => setFilter(event.currentTarget.value as LayerFilter)}>
              {Object.entries(layerFilters).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <ChevronDown size={14} aria-hidden="true" />
          </div>
          <div key={filter} className="inspector-scroll" role="tabpanel" id="inspector-panel" aria-labelledby={`inspector-tab-${tab}`}>
            {visible('cycle') && <DayCycleSection basic={basic} />}

            {basic && visible('atmosphere') && (
              <PanelSection id="atmosphere-settings" title="Atmosphere" icon={<CloudSun size={17} />} reset={() => reset('atmosphere', toneFields)}>
                <div className="palette-grid">
                  <ColorField layer="atmosphere" name="zenith" label="Zenith" />
                  <ColorField layer="atmosphere" name="midSky" label="Mid-sky" />
                  <ColorField layer="atmosphere" name="horizon" label="Horizon" />
                  <ColorField layer="atmosphere" name="lowerSky" label="Lower sky" />
                </div>
                <div className="range-group">
                  <RangeField layer="atmosphere" name="horizonWidth" label="Horizon width" description="Angular width of the color band around the horizon." />
                  <RangeField layer="atmosphere" name="haze" label="Haze" description="Strength of the seeded atmospheric streaks." />
                  <RangeField layer="atmosphere" name="exposure" label="Exposure" description="Exposure in stops, applied equally across the sky." unit="EV" />
                </div>
              </PanelSection>
            )}

            {visible('atmosphere') && <PanelSection
              id="lighting-settings" title="Sun" icon={<Sun size={17} />}
              reset={() => reset('atmosphere', lightFields)} active={sun} onActiveChange={setSunEnabled}
            >
              <div className="range-group">
                {basic && cycle ? (
                  <>
                    <DayCycleReadout />
                    <p className="section-note">The day cycle sets the sun position. Turn it off to place the sun by hand.</p>
                  </>
                ) : basic ? (
                  <>
                    <RangeField layer="atmosphere" name="sunElevation" label="Sun elevation" description="Angle of the light above or below the horizon." unit="°" />
                    <RangeField layer="atmosphere" name="sunAzimuth" label="Sun azimuth" description="Clockwise angle from front (−Z) toward right (+X)." unit="°" />
                  </>
                ) : (
                  <>
                    <RangeField layer="atmosphere" name="sunRadius" label="Sun angular radius" description="Angle from the center of the sun to its edge." unit="°" />
                    <RangeField layer="atmosphere" name="sunIntensity" label="Sun disk intensity" description="Brightness of the sun disk." />
                    <RangeField layer="atmosphere" name="scattering" label="Scattering" description="Strength of the atmospheric glow around the light." />
                  </>
                )}
                <RangeField layer="atmosphere" name="sunRays" label="Sun rays" description="Strength of light shafts streaming from the sun through gaps in the clouds." />
              </div>
            </PanelSection>}

            {visible('clouds') && (
              <>
                <CloudSection layer="clouds" basic={basic} />
                <CloudSection layer="midClouds" basic={basic} />
                <CloudSection layer="highClouds" basic={basic} />
                <CloudSection layer="cloudSea" basic={basic} />
              </>
            )}

            {visible('stars') && <PanelSection
              id="star-settings"
              title="Stars"
              icon={<Sparkles size={17} />}
              reset={() => reset('stars', starFields)}
              active={stars}
              onActiveChange={(enabled) => setEnabled('stars', enabled)}
            >
              <div className="range-group">
                {basic ? (
                  <>
                    <RangeField layer="stars" name="density" label="Star density" description="Number of visible stars in the seeded field." />
                    <RangeField layer="stars" name="brightness" label="Star brightness" description="Brightness of stars before atmospheric extinction." />
                  </>
                ) : (
                  <>
                    <RangeField layer="stars" name="size" label="Star size" description="Angular size multiplier for the star cores." unit="×" />
                    <RangeField layer="stars" name="sparkle" label="Sparkle" description="Strength of diffraction-like rays around brighter stars." />
                    <RangeField layer="stars" name="band" label="Band concentration" description="How strongly the star field is concentrated around the nebula band." />
                    <RangeField layer="stars" name="twinkle" label="Twinkle" description="Variation in star brightness during playback." />
                  </>
                )}
              </div>
            </PanelSection>}

            {visible('bodies') && <PanelSection
              id="moon-settings"
              title="Moon"
              icon={<Moon size={16} />}
              reset={() => reset('moon', moonFields)}
              active={moon}
              onActiveChange={(enabled) => setEnabled('moon', enabled)}
            >
              {!basic && (
                <div className="palette-grid"><ColorField layer="moon" name="color" label="Moon tint" /></div>
              )}
              <div className="range-group">
                {basic ? (
                  <>
                    <RangeField layer="moon" name="radius" label="Moon angular radius" description="Angle from the center of the moon to its edge." unit="°" />
                    <RangeField layer="moon" name="phase" label="Moon phase" description="Illuminated fraction of the disk, from new to full moon." />
                  </>
                ) : (
                  <>
                    <RangeField layer="moon" name="elevation" label="Moon elevation" description="Angle of the moon above or below the horizon." unit="°" />
                    <RangeField layer="moon" name="azimuth" label="Moon azimuth" description="Clockwise angle from front (−Z) toward right (+X)." unit="°" />
                    <RangeField layer="moon" name="glow" label="Moon glow" description="Strength of the angular halo around the moon." />
                    <RangeField layer="moon" name="textureScale" label="Surface detail scale" description="Frequency of craters and darker lunar plains." unit="×" />
                  </>
                )}
              </div>
            </PanelSection>}
            {visible('bodies') && <BodySection basic={basic} />}
            {visible('nebula') && <NebulaSection basic={basic} />}
            {visible('gas') && <GasSection basic={basic} />}
            {visible('dust') && <DustSection basic={basic} />}
            {visible('galaxy') && <GalaxySection basic={basic} />}
            {visible('aurora') && <AuroraSection basic={basic} />}
            {visible('fog') && <FogSection basic={basic} />}
            {visible('elements') && <ElementsSection basic={basic} />}
          </div>
        </>
      )}
    </aside>
  );
}
