import type {CaseFile} from '../conductor.ts';
export type CameraFileMetadata=Pick<CaseFile,'liveCapture'|'intakeNote'>;
const metadata=new WeakMap<File,CameraFileMetadata>();
export function rememberCameraFile(file:File,value:CameraFileMetadata){metadata.set(file,value);return file;}
export function cameraFileMetadata(file:File):CameraFileMetadata{return metadata.get(file)??{};}
