import type {ExtensionKind} from './catalog.ts';
import {readyNoteTemplate} from './ready-note-templates.ts';
import {noteSectionHeadings} from './note-templates.ts';
export const NOTE_COUNTRIES=['international','RU','GB','US','ES'] as const;
export type NoteCountry=typeof NOTE_COUNTRIES[number];
export const isNoteCountry=(value:unknown):value is NoteCountry=>NOTE_COUNTRIES.includes(value as NoteCountry);
export const NOTE_COUNTRY_SOURCES={
 RU:{title:'Минздрав России · приказ 274н, форма025/у',year:'2025',url:'https://www.consultant.ru/document/cons_doc_LAW_506684/'},
 GB:{title:'NHS England / PRSB · Outpatient Letter Standard',year:null,url:'https://standards.nhs.uk/published-standards/outpatient-letter'},
 US:{title:'CMS · Evaluation & Management Services: Medical Record Documentation',year:null,url:'https://www.cms.gov/training-education/medicare-learning-networkr-mln/compliance/medicare-provider-compliance-tips/evaluation-management-services'},
 ES:{title:'BOE · Real Decreto1093/2010, datos mínimos de los informes clínicos',year:'2010 · consolidated',url:'https://www.boe.es/buscar/act.php?id=BOE-A-2010-14199'},
} as const;
export function noteCountryName(country:NoteCountry,locale:string){return country==='international'?'':new Intl.DisplayNames([locale],{type:'region'}).of(country)??country;}
/** Original clinical drafts using published documentation structures; not reproductions of complete official forms. */
export function countryNoteTemplate(kind:ExtensionKind,locale:string,country:NoteCountry){
 const text=readyNoteTemplate(kind,locale);if(!text||country==='international'||country==='RU'||country==='US')return text;
 const ids=noteSectionHeadings(kind,locale).filter(section=>section.id!=='consent'&&section.id!=='missing');const blocks=text.split('\n\n');
 const order:readonly string[]=country==='GB'?['recipient','assessment','diagnoses','plan','testsPlan','treatment','recommendations','requestedAction','followup','complaint','reason','question','history','illness','background','interval','medicines','allergies','examination','results']:['recipient','complaint','reason','question','background','history','illness','interval','medicines','allergies','examination','results','assessment','diagnoses','testsPlan','plan','treatment','recommendations','followup'];
 return ids.map((section,index)=>({text:blocks[index],rank:order.indexOf(section.id)<0?100+index:order.indexOf(section.id),index})).sort((a,b)=>a.rank-b.rank||a.index-b.index).map(block=>block.text).join('\n\n');
}
