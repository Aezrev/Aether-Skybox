import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Download, FolderOpen, HardDrive, PencilLine, Redo2, Save, TriangleAlert, Undo2 } from 'lucide-react';
import { downloadArchive } from '../export/cubemap';
import { MAX_TITLE_LENGTH, parseProject } from '../model/schema';
import type { SkyRenderer } from '../renderer/SkyRenderer';
import { saveLocalProject, useSkyStore } from '../state/skyStore';
import { CommitInput, IconButton } from '../ui/controls';
import { ExportDialog } from '../ui/ExportDialog';
import { Inspector } from '../ui/Inspector';
import { PresetsPanel } from '../ui/PresetsPanel';
import { Viewport } from '../ui/Viewport';
import type { RendererStatus } from '../ui/Viewport';

export function App() {
  const project = useSkyStore((state) => state.project);
  const canUndo = useSkyStore((state) =>
    state.past.length > 0 || (state.editStart !== null && state.editStart.project !== state.project),
  );
  const canRedo = useSkyStore((state) =>
    state.future.length > 0 && (!state.editStart || state.editStart.project === state.project),
  );
  const setTitle = useSkyStore((state) => state.setTitle);
  const undo = useSkyStore((state) => state.undo);
  const redo = useSkyStore((state) => state.redo);

  const renderer = useRef<SkyRenderer | null>(null);
  const [presetsCollapsed, setPresetsCollapsed] = useState(false);
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [status, setStatus] = useState<RendererStatus>({ state: 'starting' });
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [localStorageAvailable, setLocalStorageAvailable] = useState(true);
  const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const openFile = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!playing) return;
    let previous = performance.now();
    let frame = 0;
    function tick(now: number) {
      if (now - previous >= 32) {
        const elapsed = Math.min(0.25, (now - previous) / 1000);
        previous = now;
        const state = useSkyStore.getState();
        state.setTime((state.project.time + elapsed * speed) % 600, false);
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed]);

  function setTime(time: number) {
    setPlaying(false);
    useSkyStore.getState().setTime(time);
  }

  function saveProjectFile() {
    const current = useSkyStore.getState().project;
    const filename = (current.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'aether-sky') + '.json';
    downloadArchive(new Blob([JSON.stringify(current, null, 2) + '\n'], { type: 'application/json' }), filename);
    setNotice({ message: `Saved ${filename}` });
  }

  async function importProjectFile(file: File | undefined) {
    if (!file) return;
    try {
      const imported = parseProject(JSON.parse(await file.text()));
      setPlaying(false);
      useSkyStore.getState().replaceProject(imported);
      setNotice({ message: `Opened ${imported.title}` });
    } catch (error) {
      setNotice({ message: error instanceof SyntaxError ? 'This file is not valid project JSON.' : (error as Error).message, error: true });
    }
  }

  const storeThumbnail = useCallback((id: string, image: string) => {
    setThumbnails((existing) => ({ ...existing, [id]: image }));
  }, []);

  useEffect(() => {
    setLocalStorageAvailable(saveLocalProject(useSkyStore.getState().project));
    let timer: ReturnType<typeof setTimeout>;
    const unsubscribe = useSkyStore.subscribe((state, previous) => {
      if (state.project === previous.project) return;
      clearTimeout(timer);
      timer = setTimeout(() => setLocalStorageAvailable(saveLocalProject(state.project)), 160);
    });
    function flushProject() {
      saveLocalProject(useSkyStore.getState().project);
    }
    window.addEventListener('pagehide', flushProject);
    return () => {
      unsubscribe();
      clearTimeout(timer);
      window.removeEventListener('pagehide', flushProject);
    };
  }, []);

  useEffect(() => {
    function handleUndo(event: KeyboardEvent) {
      if (exportOpen || !(event.metaKey || event.ctrlKey) || event.altKey) return;
      const input = event.target;
      if (input instanceof HTMLInputElement && ['text', 'number'].includes(input.type)) return;
      const key = event.key.toLowerCase();
      if (key === 'z' || key === 'y') {
        event.preventDefault();
        if (key === 'y' || event.shiftKey) redo();
        else undo();
      }
    }
    window.addEventListener('keydown', handleUndo);
    return () => window.removeEventListener('keydown', handleUndo);
  }, [exportOpen, redo, undo]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), notice.error ? 7500 : 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  const rendererLabel = {
    starting: 'Starting WebGL 2',
    ready: 'WebGL 2',
    lost: 'WebGL context lost',
    error: 'WebGL unavailable',
  }[status.state];

  return (
    <div className="studio">
      <header className="studio-bar">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}aether.svg`} width="36" height="36" alt="" />
          <div className="brand-type">
            <h1>Aether</h1>
            <span>Skybox Studio</span>
          </div>
        </div>

        <div className="project-tools">
          <div className="project-name">
            <CommitInput label="Project name" value={project.title} onCommit={setTitle} maxLength={MAX_TITLE_LENGTH} />
            <PencilLine size={14} aria-hidden="true" />
          </div>
          <div className="history-tools">
            <IconButton label="Undo" disabled={!canUndo} onClick={undo}><Undo2 size={18} /></IconButton>
            <IconButton label="Redo" disabled={!canRedo} onClick={redo}><Redo2 size={18} /></IconButton>
          </div>
          <div className="history-tools project-file-tools">
            <IconButton label="Open project JSON" onClick={() => openFile.current?.click()}><FolderOpen size={17} /></IconButton>
            <IconButton label="Save project JSON" onClick={saveProjectFile}><Save size={17} /></IconButton>
            <input ref={openFile} type="file" aria-label="Project JSON file" accept=".json,application/json" hidden
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                void importProjectFile(file);
              }} />
          </div>
        </div>

        <button className="primary-button top-export" type="button" disabled={status.state !== 'ready'} onClick={() => { setPlaying(false); setExportOpen(true); }}>
          <Download size={17} /> Export skybox
        </button>
      </header>

      <div className={`workspace ${presetsCollapsed ? 'presets-collapsed' : ''} ${inspectorCollapsed ? 'inspector-collapsed' : ''}`}>
        <PresetsPanel thumbnails={thumbnails} collapsed={presetsCollapsed} onToggle={() => setPresetsCollapsed(!presetsCollapsed)} />
        <Viewport project={project} rendererRef={renderer} status={status} onStatus={setStatus} onThumbnail={storeThumbnail}
          playing={playing} speed={speed} onPlay={() => setPlaying(!playing)} onTime={setTime} onSpeed={setSpeed} />
        <Inspector collapsed={inspectorCollapsed} onToggle={() => setInspectorCollapsed(!inspectorCollapsed)} />
      </div>

      <footer className="status-bar">
        <span className="engine-status"><span className={`engine-dot ${status.state}`} /> {rendererLabel}</span>
        <span className="storage-status"><HardDrive size={13} /> {localStorageAvailable ? 'Saved locally' : 'Local storage unavailable'}</span>
      </footer>

      {notice && (
        <div role={notice.error ? 'alert' : 'status'} className={`download-toast ${notice.error ? 'notice-error' : ''}`}>
          {notice.error ? <TriangleAlert size={18} /> : <Check size={18} />}
          {notice.message}
        </div>
      )}
      {exportOpen && (
        <ExportDialog project={project} rendererRef={renderer} onClose={() => setExportOpen(false)} onDownload={(filename) => setNotice({ message: `Downloaded ${filename}` })} />
      )}
    </div>
  );
}
