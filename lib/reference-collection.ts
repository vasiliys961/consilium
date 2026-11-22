import {validReference,uniqueReferences,type Reference} from './reference-types.ts';
const KEY='doctor-opus-reference-collection-v1';
export function readReferenceCollection():Reference[]{const raw=localStorage.getItem(KEY);if(!raw)return [];const parsed:unknown=JSON.parse(raw);if(!Array.isArray(parsed))throw Error('collection');return uniqueReferences(parsed.map(validReference).filter((x):x is Reference=>Boolean(x)));}
export function writeReferenceCollection(items:Reference[]):Reference[]{const valid=uniqueReferences(items.map(validReference).filter((x):x is Reference=>Boolean(x)));localStorage.setItem(KEY,JSON.stringify(valid));return valid;}
