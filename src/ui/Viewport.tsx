import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, RefObject } from 'react';
import {
  Box, ChevronDown, Compass, Hand, Maximize, Minimize, Minus, Mouse, Plus, RotateCcw, ScanLine, TriangleAlert,
} from 'lucide-react';
import type { SkyProject } from '../model/schema';
import { presets } from '../presets/atmospheres';
import { renderThumbnail } from '../presets/thumbnails';
import { DEFAULT_VIEW, MAX_FOV, MIN_FOV, updateView } from '../renderer/directions';
import type { CameraView, Projection } from '../renderer/directions';
import { SkyRenderer } from '../renderer/SkyRenderer';
import { useSkyStore } from '../state/skyStore';
import { IconButton } from './controls';
import { Timeline } from './Timeline';

export type RendererStatus =
  | { state: 'starting' | 'ready' | 'lost' }
  | { state: 'error'; message: string };

interface ViewportProps {
  project: SkyProject;
  rendererRef: RefObject<SkyRenderer | null>;
  status: RendererStatus;
  onStatus: (status: RendererStatus) => void;
  onThumbnail: (id: string, image: string) => void;
  playing: boolean;
  speed: number;
  onPlay: () => void;
  onTime: (time: number) => void;
  onSpeed: (speed: number) => void;
}

const previewQuality = {
  draft: { label: 'Draft', scale: 0.63, steps: 16 },
  balanced: { label: 'Balanced', scale: 1, steps: 34 },
  high: { label: 'High', scale: 1, steps: 56 },
};
type Quality = keyof typeof previewQuality;

const crossLabels = [
  { text: 'SkyboxUp', column: 2, row: 1 },
  { text: 'SkyboxRt', column: 1, row: 2 },
  { text: 'SkyboxFt', column: 2, row: 2 },
  { text: 'SkyboxLf', column: 3, row: 2 },
  { text: 'SkyboxBk', column: 4, row: 2 },
  { text: 'SkyboxDn', column: 2, row: 3 },
];

function renderDimensions(canvas: HTMLCanvasElement, isDragging: boolean, qualityScale: number) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const limit = 1920 / Math.max(width, height, 1);
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.65, limit);
  const factor = pixelRatio * qualityScale * (isDragging ? 0.62 : 1);
  return { width: Math.round(width * factor), height: Math.round(height * factor) };
}

function orientationText(view: CameraView) {
  const azimuth = String(Math.round(view.yaw) % 360).padStart(3, '0');
  const elevation = `${view.pitch < 0 ? '−' : '+'}${String(Math.abs(Math.round(view.pitch))).padStart(2, '0')}`;
  return { azimuth, elevation };
}

export function Viewport({
  project, rendererRef, status, onStatus, onThumbnail, playing, speed, onPlay, onTime, onSpeed,
}: ViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const projectRef = useRef(project);
  const viewRef = useRef(DEFAULT_VIEW);
  const axesRef = useRef(false);
  const projectionRef = useRef<Projection>('perspective');
  const qualityRef = useRef<Quality>('balanced');
  const playingRef = useRef(playing);
  const isReady = useRef(false);
  const frame = useRef<number | null>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const thumbnailIds = useRef(new Set<string>());
  const adjusting = useRef(false);
  const editing = useSkyStore((state) => state.editStart !== null);

  const [view, setView] = useState(DEFAULT_VIEW);
  const [axes, setAxes] = useState(false);
  const [projection, setProjection] = useState<Projection>('perspective');
  const [quality, setQuality] = useState<Quality>('balanced');
  const [dragging, setDragging] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  const schedule = useCallback(() => {
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const canvas = canvasRef.current;
      const renderer = rendererRef.current;
      if (!canvas || !renderer || renderer.contextLost) return;

      const interactive = Boolean(drag.current) || adjusting.current || playingRef.current;
      const quality = previewQuality[qualityRef.current];
      const next = renderDimensions(canvas, interactive, quality.scale);
      if (!next.width || !next.height) return;
      try {
        renderer.preview(projectRef.current, viewRef.current, next.width, next.height, axesRef.current, interactive, projectionRef.current, quality.steps);
        setDimensions((size) => size.width === next.width && size.height === next.height ? size : next);
        if (!isReady.current) {
          isReady.current = true;
          onStatus({ state: 'ready' });
        }
      } catch (error) {
        renderer.dispose();
        rendererRef.current = null;
        isReady.current = false;
        onStatus({ state: 'error', message: (error as Error).message });
      }
    });
  }, [onStatus, rendererRef]);

  useEffect(() => {
    const changed = projectRef.current !== project;
    projectRef.current = project;
    playingRef.current = playing;
    adjusting.current = editing && changed;
    schedule();
    if (!adjusting.current) return;
    const refine = setTimeout(() => {
      adjusting.current = false;
      schedule();
    }, 190);
    return () => clearTimeout(refine);
  }, [editing, playing, project, schedule]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: SkyRenderer;
    try {
      renderer = new SkyRenderer(canvas);
    } catch (error) {
      onStatus({ state: 'error', message: (error as Error).message });
      return;
    }
    rendererRef.current = renderer;

    function handleLost(event: Event) {
      event.preventDefault();
      isReady.current = false;
      if (rendererRef.current === renderer) onStatus({ state: 'lost' });
    }

    canvas.addEventListener('webglcontextlost', handleLost);
    canvas.addEventListener('webglcontextrestored', schedule);
    const resize = new ResizeObserver(schedule);
    resize.observe(canvas);
    window.addEventListener('resize', schedule);
    schedule();

    return () => {
      canvas.removeEventListener('webglcontextlost', handleLost);
      canvas.removeEventListener('webglcontextrestored', schedule);
      window.removeEventListener('resize', schedule);
      resize.disconnect();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      isReady.current = false;
      if (rendererRef.current === renderer) {
        rendererRef.current = null;
        renderer.dispose();
      }
    };
  }, [attempt, onStatus, rendererRef, schedule]);

  useEffect(() => {
    if (status.state !== 'ready' || playing) return;
    const queue = presets.filter((preset) => !thumbnailIds.current.has(preset.id));
    if (!queue.length) return;
    let timer: ReturnType<typeof setTimeout>;
    function nextThumbnail() {
      const preset = queue.shift();
      const renderer = rendererRef.current;
      if (!preset || !renderer || renderer.contextLost) return;
      try {
        const image = renderThumbnail(renderer, preset);
        thumbnailIds.current.add(preset.id);
        onThumbnail(preset.id, image);
      } catch (error) {
        console.warn('Aether could not generate a preset thumbnail.', error);
      }
      if (queue.length) timer = setTimeout(nextThumbnail, 60);
    }
    timer = setTimeout(nextThumbnail, 120);
    return () => clearTimeout(timer);
  }, [status.state, onThumbnail, playing, rendererRef]);

  const changeView = useCallback((patch: Partial<CameraView>) => {
    const next = updateView({ ...viewRef.current, ...patch });
    viewRef.current = next;
    setView(next);
    schedule();
  }, [schedule]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    function handleWheel(event: WheelEvent) {
      if (projectionRef.current !== 'perspective') return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1;
      const amount = Math.max(-180, Math.min(180, event.deltaY * unit));
      changeView({ fov: viewRef.current.fov + amount * 0.06 });
    }
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [changeView]);

  useEffect(() => {
    function handleFullscreen() {
      setFullscreen(document.fullscreenElement === stageRef.current);
      schedule();
    }
    document.addEventListener('fullscreenchange', handleFullscreen);
    return () => document.removeEventListener('fullscreenchange', handleFullscreen);
  }, [schedule]);

  function selectAxes(enabled: boolean) {
    axesRef.current = enabled;
    setAxes(enabled);
    schedule();
  }

  function startDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0 || drag.current || status.state !== 'ready' || projection !== 'perspective') return;
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    setDragging(true);
  }

  function moveDrag(event: PointerEvent<HTMLCanvasElement>) {
    const previous = drag.current;
    if (!previous || previous.id !== event.pointerId) return;
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    previous.x = event.clientX;
    previous.y = event.clientY;
    const { yaw, pitch, fov } = viewRef.current;
    const sensitivity = fov / Math.max(160, event.currentTarget.clientHeight);
    changeView({ yaw: yaw - dx * sensitivity, pitch: pitch + dy * sensitivity });
  }

  function finishDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    schedule();
  }

  function handleKeyboard(event: KeyboardEvent<HTMLCanvasElement>) {
    if (projection !== 'perspective') return;
    const { yaw, pitch, fov } = viewRef.current;
    const increment = event.shiftKey ? 15 : 5;
    const views: Record<string, Partial<CameraView>> = {
      ArrowLeft: { yaw: yaw - increment },
      ArrowRight: { yaw: yaw + increment },
      ArrowUp: { pitch: pitch + increment },
      ArrowDown: { pitch: pitch - increment },
      '+': { fov: fov - 5 },
      '=': { fov: fov - 5 },
      '-': { fov: fov + 5 },
      Home: DEFAULT_VIEW,
    };
    if (views[event.key]) {
      event.preventDefault();
      changeView(views[event.key]);
    }
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === stageRef.current) await document.exitFullscreen();
      else await stageRef.current?.requestFullscreen();
    } catch {
      canvasRef.current?.focus();
    }
  }

  const orientation = orientationText(view);
  const ready = status.state === 'ready';

  return (
    <main className="viewport-panel" aria-label="Sky viewport">
      <header className="panel-heading viewport-heading">
        <h2><Box size={17} /> Viewport</h2>
        <div className="viewport-actions">
          <span className="select-well view-select">
            <select aria-label="Viewport projection" value={projection} onChange={(event) => {
              const next = event.currentTarget.value as Projection;
              projectionRef.current = next;
              setProjection(next);
              schedule();
            }}>
              <option value="perspective">Perspective</option>
              <option value="panorama">Panorama</option>
              <option value="faces">Cube faces</option>
            </select>
            <ChevronDown size={14} aria-hidden="true" />
          </span>
          <IconButton label={projection === 'faces' ? 'Seam guide' : 'Axes'} pressed={axes} onClick={() => selectAxes(!axes)}>
            <ScanLine size={16} />
          </IconButton>
          <IconButton label="Enter fullscreen" onClick={toggleFullscreen} disabled={!ready}>
            <Maximize size={16} />
          </IconButton>
        </div>
      </header>

      <div className="viewport-content">
        <div className={`viewport-stage ${dragging ? 'is-dragging' : ''}`} ref={stageRef} data-projection={projection}>
          <canvas
            ref={canvasRef}
            tabIndex={0}
            aria-label="Interactive sky. Use arrow keys to look around, plus and minus to zoom, or Home to reset."
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onLostPointerCapture={finishDrag}
            onKeyDown={handleKeyboard}
          />
          {ready && (
            <>
              {projection === 'perspective' && <div className="view-readout" aria-hidden="true">
                <Compass size={15} />
                <span>{orientation.azimuth}°</span>
                <span className="readout-divider" />
                <span>{orientation.elevation}°</span>
              </div>}
              {projection === 'perspective' && <div className="view-hints" aria-hidden="true">
                <span><Hand size={14} /> Drag to look</span>
                <span><Mouse size={14} /> Scroll to zoom</span>
              </div>}
              {projection === 'faces' && (
                <div className="cross-labels">
                  {crossLabels.map(({ text, column, row }) => <span key={text} style={{ gridColumn: column, gridRow: row }}>{text}</span>)}
                </div>
              )}
              {fullscreen && (
                <IconButton label="Exit fullscreen" className="exit-fullscreen" onClick={toggleFullscreen}>
                  <Minimize size={17} />
                </IconButton>
              )}
            </>
          )}
          {!ready && (
            <div className="renderer-message" role="status">
              {status.state === 'error' ? (
                <>
                  <TriangleAlert size={27} />
                  <strong>Sky renderer unavailable</strong>
                  <span>{status.message}</span>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => {
                      onStatus({ state: 'starting' });
                      setAttempt((value) => value + 1);
                    }}
                  >
                    Retry renderer
                  </button>
                </>
              ) : (
                <span>{status.state === 'lost' ? 'Restoring the WebGL context…' : 'Rendering the sky…'}</span>
              )}
            </div>
          )}
        </div>

        <div className="viewport-controls">
          <button className="text-button reset-view" type="button" onClick={() => changeView(DEFAULT_VIEW)} disabled={projection !== 'perspective'}>
            <RotateCcw size={15} /> Reset view
          </button>
          <span className="viewport-resolution">{ready ? `${dimensions.width} × ${dimensions.height}` : ''}</span>
          <div className="camera-controls">
            <span className="select-well quality-select">
              <select aria-label="Preview quality" value={quality} onChange={(event) => {
                const next = event.currentTarget.value as Quality;
                qualityRef.current = next;
                setQuality(next);
                schedule();
              }}>
                {Object.entries(previewQuality).map(([id, option]) => <option key={id} value={id}>{option.label}</option>)}
              </select>
              <ChevronDown size={12} aria-hidden="true" />
            </span>
            {projection === 'perspective' && <div className="fov-controls" aria-label="Field of view">
            <IconButton label="Zoom out" disabled={view.fov >= MAX_FOV} onClick={() => changeView({ fov: view.fov + 5 })}><Minus size={15} /></IconButton>
            <span>FOV <strong>{Math.round(view.fov)}°</strong></span>
            <IconButton label="Zoom in" disabled={view.fov <= MIN_FOV} onClick={() => changeView({ fov: view.fov - 5 })}><Plus size={15} /></IconButton>
            </div>}
          </div>
        </div>
        <Timeline time={project.time} speed={speed} playing={playing} onPlay={onPlay} onTime={onTime} onSpeed={onSpeed} />
      </div>
    </main>
  );
}
