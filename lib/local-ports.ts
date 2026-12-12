/** Local service ports are scoped by application instance.
 * This profile intentionally uses a NEXT_PUBLIC flag because both server routes
 * and browser-side iframe bridges must agree on the same child origins.
 */
const PRIMARY = Object.freeze({
  app: 3107,
  phone: 3108,
  radiology: 3110,
  protocolRu: 3111,
  protocolEn: 3112,
  translator: 3113,
});
const PREVIEW = Object.freeze({
  app: 3207,
  phone: 3208,
  radiology: 3210,
  protocolRu: 3211,
  protocolEn: 3212,
  translator: 3213,
});
const PROTOCOL_PREVIEW = Object.freeze({app:3257,phone:3258,radiology:3260,protocolRu:3261,protocolEn:3262,translator:3263});
export type LocalService = keyof typeof PRIMARY;

export function isPreviewInstance(): boolean {
  return process.env.NEXT_PUBLIC_CONCILIUM_PREVIEW === '1';
}
export function localPorts() {
  return process.env.NEXT_PUBLIC_CONCILIUM_PROTOCOL_PREVIEW==='1'?PROTOCOL_PREVIEW:isPreviewInstance()?PREVIEW:PRIMARY;
}
export function localOrigin(service: LocalService): string {
  return `http://127.0.0.1:${localPorts()[service]}`;
}
/** Require an exact loopback origin bound to this instance's app port. */
export function allowedAppOrigin(origin: string | null): boolean {
  const port = localPorts().app;
  return origin === `http://127.0.0.1:${port}` || origin === `http://localhost:${port}`;
}

/** Reserve BOTH the main and Preview port sets to avoid opening app or bridge services as standalone Radiology. */
export function reservedLocalPorts():number[]{return [...Object.values(PRIMARY),...Object.values(PREVIEW),...Object.values(PROTOCOL_PREVIEW)];}
