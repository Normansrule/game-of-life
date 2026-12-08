/// <reference lib="webworker" />
// Deep time's Hashlife, off the main thread.
import { DeepCore, type DeepRequest } from '../engine/deepCore';

const core = new DeepCore();
self.onmessage = (e: MessageEvent<DeepRequest>) => {
  const snap = core.handle(e.data);
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(snap, [snap.squares.buffer]);
};
