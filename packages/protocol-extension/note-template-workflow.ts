import type {ExtensionKind,ExtensionState} from './catalog.ts';
import {applyNoteInputTemplate} from './ready-note-templates.ts';
import {noteSectionHeadings,hasNoteEvidence,detailedNoteTemplate} from './note-templates.ts';
/** An explicit acceptance treats only the retained visible clinical wording as supplied findings. It never calls a model. */
export function acceptNoteTemplate(value:ExtensionState):ExtensionState{return {...value,templateAccepted:true};}
export function noteCanFormat(value:ExtensionState){
 const template=value.template??'',input=value.singleInput?value.notes:[value.notes,value.transcript].filter(Boolean).join('\n\n');
 if(hasNoteEvidence(input,template,value.templateInput))return true;
 return Boolean(value.templateAccepted&&input.split(/\r?\n/).some(line=>line.trim().length>3&&!/[:：]$/.test(line.trim())&&!/_+|^\(.+\)$/.test(line)));
}
/** Strip only unchanged instructional text. A clinical observation in parentheses remains a fact. */
export function stripNoteTemplateHelp(input:string,template:string,kind:ExtensionKind,locale:string){
 const normalize=(line:string)=>line.trim().replace(/\s+/g,' ');
 const instruction=/^\((?:Укажите|Опишите|Запишите|Перечислите|Оформите|Напишите|Введите|Назовите|Include\b|Describe\b|Enter\b|List\b|Specify\b|Write\b|Indique\b|Describa\b|Enumere\b|Escriba\b|Registre\b|Introduzca\b|Anote\b|Incluya\b|Indiquez\b|Décrivez\b|Énumérez\b|Rédigez\b|Saisissez\b|Notez\b|Incluez\b|Descreva\b|Liste\b|Escreva\b|Inclua\b|Informe\b|Tuliskan\b|Jelaskan\b|Masukkan\b|Cantumkan\b|Sebutkan\b|Belirtin\b|Açıklayın\b|Yazın\b|Listeleyin\b|اذكر|اكتب|صف|أدخل|يرجى ذكر|يرجى وصف|लिखें|बताएँ|वर्णन करें|दर्ज करें|请填写|请描述|填写|描述|列出)|текст.*(?:абзац|полотном)|шрифтом|template instruction|служебная подсказка/iu;
 const known=detailedNoteTemplate(kind,locale).split(/\r?\n/).filter(line=>/^\(.+\)$/.test(line.trim()));
 const helpers=new Set([...known,...template.split(/\r?\n/).filter(line=>instruction.test(line.trim()))].map(normalize));
 return input.split(/\r?\n/).filter(line=>!helpers.has(normalize(line))).join('\n');
}
/** A completed example supplies headings only. No former patient's clinical statements are copied into a new note. */
export function noteStructureFromExample(text:string,kind:ExtensionKind,locale:string){
 const known=new Set(noteSectionHeadings(kind,locale).map(section=>section.title.toLocaleLowerCase()));const headings:string[]=[];
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim().replace(/^#{1,6}\s+/,'').replace(/\*\*/g,'');let heading:string|undefined;
  if(known.has(line.replace(/[:：]$/,'').toLocaleLowerCase()))heading=line.replace(/[:：]$/,'');
  else{const match=line.match(/^([^:：]{2,100})[:：]/);if(match&&!/[0-9]/.test(match[1]))heading=match[1].trim();}
  if(heading&&!headings.includes(heading)&&headings.length<30)headings.push(heading);
 }
 const selected=headings.length?headings:noteSectionHeadings(kind,locale).filter(section=>section.id!=='consent'&&section.id!=='missing').map(section=>section.title);
 return selected.map(heading=>heading+':\n___').join('\n\n');
}

/** Choosing a new format after writing never replaces the physician's source text. */
export function selectNoteTemplate(value:ExtensionState,text:string,form?:ExtensionState['form'],useForm?:boolean){
 const keep=noteCanFormat(value)||value.document.sections.some(section=>section.text.trim());
 const selected=applyNoteInputTemplate(value,text,form,useForm);
 return keep?{...selected,notes:value.notes,transcript:value.transcript,templateAccepted:true,structureFromTemplate:true}:selected;
}
