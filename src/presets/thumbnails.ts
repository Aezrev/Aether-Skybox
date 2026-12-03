import { defaultProject } from '../model/schema';
import { pixelsToCanvas } from '../export/pixels';
import { rayScale, viewBasis } from '../renderer/directions';
import type { SkyRenderer } from '../renderer/SkyRenderer';
import { applyPreset } from './atmospheres';
import type { SkyPreset } from './atmospheres';

const WIDTH = 344;
const HEIGHT = 136;

export function renderThumbnail(renderer: SkyRenderer, preset: SkyPreset) {
  const project = applyPreset(defaultProject, preset);
  const body = project.moon.enabled ? project.moon : project.bodies[0];
  const focus = body?.azimuth ?? project.atmosphere.sunAzimuth;
  const pitch = body ? body.elevation - 3 : 9;
  const direction = viewBasis(focus - 12, pitch);
  const colors = renderer.capture(project, direction, rayScale(44, WIDTH / HEIGHT), WIDTH, HEIGHT, false, 'thumbnail');
  return pixelsToCanvas(colors, WIDTH, HEIGHT).toDataURL('image/png');
}
