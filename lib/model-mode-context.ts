// Browser-safe access point. The server installs a request-local resolver.
let resolveTraining: () => boolean = () => false;
export function installTrainingResolver(resolve: () => boolean): void { resolveTraining = resolve; }
export function trainingModelContext(): boolean { return resolveTraining(); }
