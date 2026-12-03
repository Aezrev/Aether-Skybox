import type { SkyProject } from '../model/schema';
import type { SkyRenderer } from '../renderer/SkyRenderer';
import { renderArchive } from './archive';
import type { ExportOptions } from './archive';

export { FACE_SIZES } from './archive';
export type { CaptureKind, FaceSize } from './archive';

export type ArchiveResult = Awaited<ReturnType<typeof renderArchive>>;
export type WorkerRequest = {
  project: SkyProject;
  settings: Pick<ExportOptions, 'size' | 'kind' | 'panorama' | 'phases' | 'bakeSun' | 'drift' | 'clouds' | 'switchMode'>;
};
export type WorkerUpdate =
  | { type: 'ready' | 'unavailable' }
  | { type: 'progress'; completed: number }
  | { type: 'result'; result: ArchiveResult }
  | { type: 'error'; message: string };

function renderWithWorker(project: SkyProject, options: ExportOptions) {
  return new Promise<ArchiveResult | null>((resolve, reject) => {
    const { size, kind, panorama, phases, bakeSun, drift, clouds, switchMode, signal, onProgress } = options;
    signal.throwIfAborted();

    let worker: Worker;
    try {
      worker = new Worker(new URL('./cubemap.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      resolve(null);
      return;
    }
    let started = false;

    function cleanup() {
      signal.removeEventListener('abort', abort);
      worker.terminate();
    }

    function abort() {
      cleanup();
      reject(signal.reason);
    }

    signal.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }: MessageEvent<WorkerUpdate>) => {
      if (data.type === 'ready') started = true;
      if (data.type === 'progress') onProgress(data.completed);
      if (data.type === 'unavailable') {
        cleanup();
        resolve(null);
      }
      if (data.type === 'result') {
        cleanup();
        resolve(data.result);
      }
      if (data.type === 'error') {
        cleanup();
        reject(new Error(data.message));
      }
    };
    worker.onerror = (error) => {
      cleanup();
      if (started) reject(new Error(error.message || 'The export worker stopped unexpectedly.'));
      else resolve(null);
    };
    try {
      worker.postMessage({ project, settings: { size, kind, panorama, phases, bakeSun, drift, clouds, switchMode } } satisfies WorkerRequest);
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}

export async function exportCubemap(renderer: SkyRenderer, project: SkyProject, options: ExportOptions) {
  if (
    (options.size >= 2048 || options.panorama || options.kind === 'cycle') &&
    typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined'
  ) {
    const result = await renderWithWorker(project, options);
    if (result) return result;
  }
  return renderArchive(renderer, project, options);
}

export function downloadArchive(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
