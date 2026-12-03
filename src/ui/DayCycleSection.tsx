import { Clock } from 'lucide-react';
import { formatHour, phaseName, sunPosition } from '../model/dayCycle';
import { useSkyStore } from '../state/skyStore';
import { ColorField, PanelSection, RangeField } from './controls';

const dayCycleFields = [
  'enabled', 'hour', 'latitude', 'sunriseAzimuth', 'nightZenith', 'nightHorizon', 'twilightZenith', 'twilightHorizon',
] as const;

export function DayCycleReadout() {
  const project = useSkyStore((state) => state.project);
  const { hour, latitude, sunriseAzimuth } = project.dayCycle;
  const sun = sunPosition(hour, latitude, sunriseAzimuth);
  return (
    <p className="section-note" role="status">
      {formatHour(hour)} · {phaseName(project, hour)} · sun {sun.elevation.toFixed(1)}° elevation, {sun.azimuth.toFixed(1)}° azimuth
    </p>
  );
}

export function DayCycleSection({ basic }: { basic: boolean }) {
  const active = useSkyStore((state) => state.project.dayCycle.enabled);
  return (
    <PanelSection
      id="day-cycle-settings" title="Day cycle" icon={<Clock size={17} />}
      active={active} onActiveChange={(value) => useSkyStore.getState().setEnabled('dayCycle', value)}
      reset={() => useSkyStore.getState().resetFields('dayCycle', dayCycleFields)}
    >
      <DayCycleReadout />
      <div className="range-group">
        <RangeField layer="dayCycle" name="hour" label="Time of day" description="Hour on a 24-hour clock. It sets the sun position, sky palette and night layers." unit="h" />
        {!basic && (
          <>
            <RangeField layer="dayCycle" name="latitude" label="Latitude" description="Matches Roblox Lighting.GeographicLatitude. Like Roblox, the noon sun is highest at 23.5° and lower toward either pole." unit="°" />
            <RangeField layer="dayCycle" name="sunriseAzimuth" label="Sunrise direction" description="Azimuth where the sun rises at 06:00. It sets in the opposite direction at 18:00." unit="°" />
          </>
        )}
      </div>
      {basic && (
        <>
          <div className="palette-grid">
            <ColorField layer="dayCycle" name="twilightZenith" label="Twilight zenith" />
            <ColorField layer="dayCycle" name="twilightHorizon" label="Twilight horizon" />
            <ColorField layer="dayCycle" name="nightZenith" label="Night zenith" />
            <ColorField layer="dayCycle" name="nightHorizon" label="Night horizon" />
          </div>
          <p className="section-note">Atmosphere colors are the full-daylight palette. Stars, nebula, gas, galaxy, dust and aurora fade in as the sun sets, first in the darker upper sky, when their layers are on.</p>
        </>
      )}
    </PanelSection>
  );
}
