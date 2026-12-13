import type {ExtensionKind} from './catalog.ts';
import {readyNoteTemplate} from './ready-note-templates.ts';
import {noteSectionHeadings} from './note-templates.ts';
export const SOUTH_AMERICAN_NOTE_COUNTRIES=['AR','BO','CL','CO','EC','PE','PY','UY','VE'] as const;
export const ARAB_NOTE_COUNTRIES=['DZ','BH','KM','DJ','EG','IQ','JO','KW','LB','LY','MR','MA','OM','PS','QA','SA','SO','SD','SY','TN','AE','YE'] as const;
export const NOTE_COUNTRIES=['international',...SOUTH_AMERICAN_NOTE_COUNTRIES,...ARAB_NOTE_COUNTRIES,'BR','ID','RU','GB','US','ES'] as const;
export const NOTE_COUNTRY_GROUPS=[{label:'focusCountries',codes:['BR','ID']},{label:'southAmericaCountries',codes:SOUTH_AMERICAN_NOTE_COUNTRIES},{label:'arabCountries',codes:ARAB_NOTE_COUNTRIES},{label:'otherCountryPresets',codes:['RU','GB','US','ES']}] as const;
export type NoteCountry=typeof NOTE_COUNTRIES[number];
export const isNoteCountry=(value:unknown):value is NoteCountry=>NOTE_COUNTRIES.includes(value as NoteCountry);
export const NOTE_COUNTRY_SOURCES={
 RU:{title:'Минздрав России · приказ 274н, форма025/у',year:'2025',url:'https://www.consultant.ru/document/cons_doc_LAW_506684/'},
 GB:{title:'NHS England / PRSB · Outpatient Letter Standard',year:null,url:'https://standards.nhs.uk/published-standards/outpatient-letter'},
 US:{title:'CMS · Evaluation & Management Services: Medical Record Documentation',year:null,url:'https://www.cms.gov/training-education/medicare-learning-networkr-mln/compliance/medicare-provider-compliance-tips/evaluation-management-services'},
 BR:{title:'Conselho Federal de Medicina · Resolução CFM1.638/2002',year:'2002',url:'https://sistemas.cfm.org.br/normas/arquivos/resolucoes/BR/2002/1638_2002.pdf'},
 ID:{title:'Kementerian Kesehatan RI · Permenkes24/2022, Rekam Medis',year:'2022',url:'https://jdih.kemkes.go.id/documents/peraturan-menteri-kesehatan-nomor-24-tahun-2022'},
 ES:{title:'BOE · Real Decreto1093/2010, datos mínimos de los informes clínicos',year:'2010 · consolidated',url:'https://www.boe.es/buscar/act.php?id=BOE-A-2010-14199'},
} as const;
export function noteCountrySource(country:NoteCountry){return Object.hasOwn(NOTE_COUNTRY_SOURCES,country)?NOTE_COUNTRY_SOURCES[country as keyof typeof NOTE_COUNTRY_SOURCES]:null;}
export function noteCountryName(country:NoteCountry,locale:string){return country==='international'?'':new Intl.DisplayNames([locale],{type:'region'}).of(country)??country;}
/** Original clinical drafts using published documentation structures; not reproductions of complete official forms. */
export function countryNoteTemplate(kind:ExtensionKind,locale:string,country:NoteCountry){
 const text=readyNoteTemplate(kind,locale);if(!text||country!=='GB'&&country!=='ES')return text;
 const ids=noteSectionHeadings(kind,locale).filter(section=>section.id!=='consent'&&section.id!=='missing');const blocks=text.split('\n\n');
 const order:readonly string[]=country==='GB'?['recipient','assessment','diagnoses','plan','testsPlan','treatment','recommendations','requestedAction','followup','complaint','reason','question','history','illness','background','interval','medicines','allergies','examination','results']:['recipient','complaint','reason','question','background','history','illness','interval','medicines','allergies','examination','results','assessment','diagnoses','testsPlan','plan','treatment','recommendations','followup'];
 return ids.map((section,index)=>({text:blocks[index],rank:order.indexOf(section.id)<0?100+index:order.indexOf(section.id),index})).sort((a,b)=>a.rank-b.rank||a.index-b.index).map(block=>block.text).join('\n\n');
}
