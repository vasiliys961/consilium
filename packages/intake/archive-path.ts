/** Shared local archive classification; metadata never exempts unsafe paths. */
export function safeArchivePath(raw:string){const name=raw.replace(/\\/g,'/');return Boolean(name)&&!name.startsWith('/')&&!/^[a-z]:/i.test(name)&&!name.includes('\0')&&!name.split('/').some(part=>part==='..');}
export function hiddenArchivePath(raw:string){return raw.replace(/\\/g,'/').split('/').some(part=>part.startsWith('.')||part==='__MACOSX');}
export function finderMetadata(raw:string){if(!safeArchivePath(raw))return false;const parts=raw.replace(/\\/g,'/').split('/');return parts.includes('__MACOSX')||parts.some(part=>part.startsWith('._')||part==='.DS_Store');}
export function dicomSeriesMembers(entries:readonly {name:string}[]){const visible=entries.filter(entry=>!finderMetadata(entry.name));return visible.length>0&&entries.every(entry=>safeArchivePath(entry.name)&&(finderMetadata(entry.name)||!hiddenArchivePath(entry.name)&&/\.(dcm|dicom)$/i.test(entry.name)));}
