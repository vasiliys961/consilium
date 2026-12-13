import {readVaultDraftVersioned,writeVaultDraftVersioned} from './local-vault.ts';
import {isNoteCountry,type NoteCountry} from '../packages/protocol-extension/country-note-templates.ts';
import {LIVE_LANGS} from './live-camera/copy.ts';
export type NotePractice={country:NoteCountry;locale:string;organisation:string};
const key='protocol-note-practice:v1';
export async function readNotePractice():Promise<NotePractice|null>{const value=(await readVaultDraftVersioned<NotePractice>(key)).value;return value&&isNoteCountry(value.country)&&LIVE_LANGS.includes(value.locale as typeof LIVE_LANGS[number])&&typeof value.organisation==='string'&&value.organisation.length<=80?value:null;}
export async function saveNotePractice(value:NotePractice){if(!isNoteCountry(value.country)||!LIVE_LANGS.includes(value.locale as typeof LIVE_LANGS[number])||typeof value.organisation!=='string'||value.organisation.length>80)throw Error('practice');const stored=await readVaultDraftVersioned(key);await writeVaultDraftVersioned(key,value,stored.revision);}
