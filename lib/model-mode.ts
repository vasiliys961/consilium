import {installTrainingResolver} from "./model-mode-context.ts";
import {AsyncLocalStorage} from 'node:async_hooks';

const modes = new AsyncLocalStorage<boolean>();
export function trainingRequest(): boolean { return modes.getStore() === true; }
installTrainingResolver(trainingRequest);
export function requestUsesTraining(request: Request): boolean {
  return /(?:^|;\s*)consilium-training=1(?:;|$)/.test(request.headers.get('cookie') ?? '');
}
/** Per-request scope: concurrent clinical and training requests cannot change each other. */
export function withModelMode(handler: (request: Request) => Promise<Response>) {
  return (request: Request): Promise<Response> => modes.run(requestUsesTraining(request), () => handler(request));
}
