import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Box, Clock, Download, ScanLine, X } from 'lucide-react';
import { downloadArchive, exportCubemap, FACE_SIZES } from '../export/cubemap';
import type { CaptureKind, FaceSize } from '../export/cubemap';
import { CYCLE_PHASES, formatHour } from '../model/dayCycle';
import type { CyclePhaseCount } from '../model/dayCycle';
import type { SkyProject } from '../model/schema';
import { SWITCH_MODES } from '../export/robloxExtras';
import type { SwitchMode } from '../export/robloxExtras';
import type { SkyRenderer } from '../renderer/SkyRenderer';
import { IconButton } from './controls';

const SWITCH_LABELS: Record<SwitchMode, string> = { cut: 'Cut', haze: 'Haze veil', dome: 'Dome fade' };
const SWITCH_TITLES: Record<SwitchMode, string> = {
  cut: 'Swap skies in a single frame.',
  haze: 'Swap behind a brief rise of Atmosphere haze.',
  dome: 'Fade the old sky out on a dome mesh. Experimental.',
};

interface ExportDialogProps {
  project: SkyProject;
  rendererRef: RefObject<SkyRenderer | null>;
  onClose: () => void;
  onDownload: (filename: string) => void;
}

export function ExportDialog({ project, rendererRef, onClose, onDownload }: ExportDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const exportTask = useRef<AbortController | null>(null);
  const [size, setSize] = useState<FaceSize>(512);
  const [kind, setKind] = useState<CaptureKind>('sky');
  const [includePanorama, setIncludePanorama] = useState(false);
  const [phaseCount, setPhaseCount] = useState<CyclePhaseCount>(4);
  const [bakeSun, setBakeSun] = useState(false);
  const [drift, setDrift] = useState(false);
  const [nativeClouds, setNativeClouds] = useState(false);
  const [switchMode, setSwitchMode] = useState<SwitchMode>('cut');
  const cycleAvailable = project.dayCycle.enabled;
  const panorama = kind === 'sky' && includePanorama;
  const outputCount = kind === 'cycle' ? phaseCount * (switchMode === 'dome' ? 7 : 6) : panorama ? 7 : 6;
  const [completed, setCompleted] = useState<number | null>(null);
  const [error, setError] = useState('');
  const pending = completed !== null;

  useEffect(() => {
    dialog.current?.showModal();
    return () => exportTask.current?.abort();
  }, []);

  function close() {
    exportTask.current?.abort();
    dialog.current?.close();
    onClose();
  }

  async function startExport() {
    const renderer = rendererRef.current;
    if (exportTask.current) return;
    if (!renderer) {
      setError('The sky renderer is unavailable.');
      return;
    }
    setError('');
    const task = new AbortController();
    exportTask.current = task;
    setCompleted(0);
    try {
      const result = await exportCubemap(renderer, project, {
        size,
        kind,
        panorama,
        phases: phaseCount,
        bakeSun,
        drift,
        clouds: nativeClouds ? 'native' : 'painted',
        switchMode,
        signal: task.signal,
        onProgress: setCompleted,
      });
      downloadArchive(result.blob, result.filename);
      onDownload(result.filename);
      dialog.current?.close();
      onClose();
    } catch (error) {
      if (!task.signal.aborted) {
        setError((error as Error).message);
        setCompleted(null);
      }
    } finally {
      exportTask.current = null;
    }
  }

  return (
    <dialog
      className={`export-dialog ${pending ? 'is-exporting' : ''}`}
      ref={dialog}
      aria-labelledby="export-heading"
      aria-describedby="export-description"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="export-heading">
        <div className="export-mark"><Box size={23} /></div>
        <IconButton label="Close export" onClick={close}><X size={19} /></IconButton>
      </div>
      <h2 id="export-heading">Export cubemap</h2>
      <p id="export-description">
        {kind === 'cycle'
          ? `${phaseCount} skies of six PNG faces each${switchMode === 'dome' ? ' plus a panorama' : ''}, and a LocalScript that switches them with Lighting.ClockTime.`
          : 'Six PNG faces and a setup script for Roblox Studio.'}
      </p>

      <fieldset disabled={pending}>
        <legend>Face resolution</legend>
        <div className="export-options">
          {FACE_SIZES.map((resolution) => (
            <label key={resolution} className={`export-option ${size === resolution ? 'selected' : ''}`}>
              <input type="radio" name="resolution" checked={size === resolution} onChange={() => setSize(resolution)} />
              <span>{resolution} × {resolution}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset disabled={pending}>
        <legend>Capture</legend>
        <div className="export-options">
          <label className={`export-option ${kind === 'sky' ? 'selected' : ''}`}>
            <input type="radio" name="capture" checked={kind === 'sky'} onChange={() => setKind('sky')} />
            <Box size={16} /> <span>Current sky</span>
          </label>
          <label className={`export-option ${kind === 'axes' ? 'selected' : ''}`}>
            <input type="radio" name="capture" checked={kind === 'axes'} onChange={() => setKind('axes')} />
            <ScanLine size={16} /> <span>Axis guide</span>
          </label>
          <label className={`export-option ${kind === 'cycle' ? 'selected' : ''}`}
            title={cycleAvailable ? undefined : 'Turn on Day cycle in the inspector first.'}>
            <input type="radio" name="capture" checked={kind === 'cycle'} disabled={!cycleAvailable} onChange={() => setKind('cycle')} />
            <Clock size={16} /> <span>Day cycle</span>
          </label>
        </div>
      </fieldset>

      {kind === 'cycle' && (
        <fieldset disabled={pending}>
          <legend>Phases</legend>
          <div className="export-options">
            {(Object.keys(CYCLE_PHASES).map(Number) as CyclePhaseCount[]).map((count) => (
              <label key={count} className={`export-option ${phaseCount === count ? 'selected' : ''}`}
                title={CYCLE_PHASES[count].map(formatHour).join(', ')}>
                <input type="radio" name="phases" checked={phaseCount === count} onChange={() => setPhaseCount(count)} />
                <span>{count} skies</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {kind === 'cycle' && (
        <fieldset disabled={pending}>
          <legend>Sky switch</legend>
          <div className="export-options">
            {SWITCH_MODES.map((mode) => (
              <label key={mode} className={`export-option ${switchMode === mode ? 'selected' : ''}`} title={SWITCH_TITLES[mode]}>
                <input type="radio" name="switch" checked={switchMode === mode} onChange={() => setSwitchMode(mode)} />
                <span>{SWITCH_LABELS[mode]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {kind === 'cycle' && (
        <label className="export-check">
          <input type="checkbox" checked={bakeSun} disabled={pending} onChange={(event) => setBakeSun(event.currentTarget.checked)} />
          Paint sun and moon into the sky <span>{bakeSun ? 'Roblox sun hidden' : 'Roblox sun moves'}</span>
        </label>
      )}

      {kind !== 'axes' && (
        <>
          <label className="export-check">
            <input type="checkbox" checked={drift} disabled={pending} onChange={(event) => setDrift(event.currentTarget.checked)} />
            Drift the sky in Roblox <span>Turns Sky slowly</span>
          </label>
          <label className="export-check">
            <input type="checkbox" checked={nativeClouds} disabled={pending} onChange={(event) => setNativeClouds(event.currentTarget.checked)} />
            Use Roblox clouds &amp; atmosphere <span>{nativeClouds ? 'Not painted' : 'Painted'}</span>
          </label>
        </>
      )}
      {kind === 'sky' && (
        <label className="export-check">
          <input type="checkbox" checked={includePanorama} disabled={pending} onChange={(event) => setIncludePanorama(event.currentTarget.checked)} />
          Include panorama <span>{size === 512 ? '2048 × 1024' : '4096 × 2048'}</span>
        </label>
      )}
      <p className="export-note">
        {kind === 'cycle' ? `Renders at ${CYCLE_PHASES[phaseCount].map(formatHour).join(', ')}. Without a painted sun, Roblox draws its own sun and moon, which move continuously.${switchMode === 'dome' ? ' Dome crossfade is experimental and adds a panorama per phase.' : ''}` : size === 4096 ? '4K renders take longer. Full 4K skybox display in Roblox Studio is unverified.' : 'Studio orientation verification is pending. Export the axis guide for an import check.'}
      </p>
      {pending && (
        <div className="export-progress" role="status">
          <span>{completed === outputCount ? 'Packing ZIP…' : kind !== 'cycle' && completed >= 6 ? 'Rendering panorama…' : `Rendering ${kind === 'cycle' && switchMode === 'dome' ? 'image' : 'face'} ${Math.floor(completed) + 1} of ${kind === 'cycle' ? outputCount : 6}…`}</span>
          <progress value={completed} max={outputCount} aria-label="Export progress" />
        </div>
      )}
      {error && <p className="export-error" role="alert">{error}</p>}
      <footer className="export-footer">
        <button type="button" className="secondary-button" onClick={close}>Cancel</button>
        <button type="button" className="primary-button" disabled={pending} onClick={startExport}>
          <Download size={17} /> Download ZIP
        </button>
      </footer>
    </dialog>
  );
}
