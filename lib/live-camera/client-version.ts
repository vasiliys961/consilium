import type {CameraTransport} from './transport.ts';
/** A changed document URL reloads a previously open phone page after a camera protocol update. */
export const CAMERA_CLIENT_REVISION='lc1a-status-2';
export function phoneInvitation(origin:string,invite:string,locale:string,transport:CameraTransport){
 const url=new URL('/live-camera/phone',origin);
 url.searchParams.set('client',CAMERA_CLIENT_REVISION);
 url.hash=new URLSearchParams({invite,locale,transport}).toString();
 return url.href;
}
