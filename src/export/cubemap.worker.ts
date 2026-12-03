import { SkyRenderer } from '../renderer/SkyRenderer';
import { renderArchive } from './archive';
import type { WorkerRequest, WorkerUpdate } from './cubemap';

function send(update: WorkerUpdate) {
  self.postMessage(update);
}

self.onmessage = async ({ data }: MessageEvent<WorkerRequest>) => {
  let renderer: SkyRenderer;
  try {
    renderer = new SkyRenderer(new OffscreenCanvas(1, 1));
  } catch {
    send({ type: 'unavailable' });
    return;
  }
  send({ type: 'ready' });
  try {
    const result = await renderArchive(renderer, data.project, {
      ...data.settings,
      signal: new AbortController().signal,
      onProgress: (completed) => send({ type: 'progress', completed }),
    });
    send({ type: 'result', result });
  } catch (error) {
    send({ type: 'error', message: (error as Error).message });
  } finally {
    renderer.dispose();
  }
};
