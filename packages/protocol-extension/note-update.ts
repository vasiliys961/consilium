import type {ExtensionState} from './catalog.ts';
import type {ProtocolDocument} from '../protocol/document.ts';
import {noteText,noteSource,defaultNoteTemplate,editNote} from './note.ts';
import {noteFinalSource} from './note-final.ts';
import {applyGeneratedExtension} from './versions.ts';
export type NoteChange={before:string;after:string;conflict:boolean;choice?:'current'|'proposed'};
export type NotePiece={text:string}|NoteChange;
export type NoteProposal={operation?:'clinical'|'finalize';clinical?:import('./note-clinical.ts').NoteClinical;documentId:string;source:string;currentText:string;generatedText:string;document:ProtocolDocument;usage:ExtensionState['usage'];pieces:NotePiece[]};
type Edit={start:number;end:number;lines:string[];side:'manual'|'model'};
const lines=(text:string)=>text.match(/[^\n]*\n|[^\n]+$/g)??[];
function edits(base:string[],next:string[],side:Edit['side']):Edit[]{
 const table=Array.from({length:base.length+1},()=>new Uint16Array(next.length+1));
 for(let i=base.length-1;i>=0;i--)for(let j=next.length-1;j>=0;j--)table[i][j]=base[i]===next[j]?table[i+1][j+1]+1:Math.max(table[i+1][j],table[i][j+1]);
 const result:Edit[]=[];let i=0,j=0,edit:Edit|undefined;const flush=()=>{if(edit){result.push(edit);edit=undefined;}};
 while(i<base.length||j<next.length){if(i<base.length&&j<next.length&&base[i]===next[j]){flush();i++;j++;continue;}edit??={start:i,end:i,lines:[],side};if(j<next.length&&(i===base.length||table[i][j+1]>=table[i+1][j]))edit.lines.push(next[j++]);else edit.end=++i;}flush();return result;
}
const overlaps=(a:Edit,b:Edit)=>a.start===a.end||b.start===b.end?a.start<=b.end&&b.start<=a.end:a.start<b.end&&b.start<a.end;
function variant(base:string[],start:number,end:number,changes:Edit[]){let at=start,text='';for(const edit of changes.sort((a,b)=>a.start-b.start)){text+=base.slice(at,edit.start).join('')+edit.lines.join('');at=edit.end;}return text+base.slice(at,end).join('');}
/** Conservative three-way merge: independent manual edits survive; overlapping changes require an explicit choice. */
export function noteChanges(baseline:string|undefined,current:string,proposed:string):NotePiece[]{
 if(current===proposed)return [{text:current}];
 if(baseline===undefined)return [{before:current,after:proposed,conflict:true}];
 const base=lines(baseline),manual=lines(current),model=lines(proposed);
 if(base.length*Math.max(manual.length,model.length)>250000)return [{before:current,after:proposed,conflict:true}];
 const pending=[...edits(base,manual,'manual'),...edits(base,model,'model')].sort((a,b)=>a.start-b.start||a.end-b.end);
 const pieces:NotePiece[]=[];let at=0;
 while(pending.length){const group=[pending.shift()!];let changed=true;while(changed){changed=false;for(let i=pending.length-1;i>=0;i--)if(group.some(edit=>overlaps(edit,pending[i]))){group.push(...pending.splice(i,1));changed=true;}}
  const start=Math.min(...group.map(edit=>edit.start)),end=Math.max(...group.map(edit=>edit.end));pieces.push({text:base.slice(at,start).join('')});
  const mine=group.filter(edit=>edit.side==='manual'),theirs=group.filter(edit=>edit.side==='model'),before=variant(base,start,end,mine),after=variant(base,start,end,theirs);
  if(!theirs.length||before===after)pieces.push({text:before});else pieces.push({before,after,conflict:mine.length>0,...(!mine.length?{choice:'proposed' as const}:{})});at=end;
 }
 pieces.push({text:base.slice(at).join('')});return pieces;
}
export function proposalText(proposal:NoteProposal){return proposal.pieces.map(piece=>'text' in piece?piece.text:piece.choice==='current'?piece.before:piece.after).join('');}
export function prepareNoteResult(current:ExtensionState,generated:Pick<ExtensionState,'document'|'usage'>,source:string):ExtensionState{
 const generatedText=noteText(generated.document),currentText=noteText(current.document);
 if(!currentText.trim())return {...applyGeneratedExtension(current,generated,source),noteBaseline:generatedText,noteProposal:undefined};
 return {...current,noteProposal:{documentId:current.document.id,source,currentText,generatedText,document:generated.document,usage:generated.usage,pieces:noteChanges(current.noteBaseline,currentText,generatedText)}};
}
/** Review a final editorial revision before replacing the right document. Left notes remain independent. */
export function prepareFinalNoteResult(current:ExtensionState,generated:Pick<ExtensionState,'document'|'usage'>,source:string):ExtensionState{
 if(current.noteProposal||noteFinalSource(current)!==source)throw Error('proposal_changed');
 const currentText=noteText(current.document),generatedText=noteText(generated.document);if(!generatedText.trim())throw Error('final_note_empty');
 return {...current,noteProposal:{operation:'finalize',documentId:current.document.id,source,currentText,generatedText,document:generated.document,usage:generated.usage,pieces:noteChanges(currentText,currentText,generatedText)}};
}
export function applyNoteProposal(current:ExtensionState):ExtensionState{
 const proposal=current.noteProposal;if(!proposal||proposal.documentId!==current.document.id||noteText(current.document)!==proposal.currentText||(proposal.operation==='finalize'?noteFinalSource(current):noteSource(current,current.template??defaultNoteTemplate(current.kind,current.locale)))!==proposal.source)throw Error('proposal_changed');
 if(proposal.pieces.some(piece=>!('text' in piece)&&piece.conflict&&!piece.choice))throw Error('proposal_conflict');
 const text=proposalText(proposal),document=text===proposal.generatedText?proposal.document:editNote(proposal.document,text,proposal.document.sections[0].title);
 return {...applyGeneratedExtension({...current,noteProposal:undefined},{document,usage:proposal.usage},proposal.source),noteBaseline:proposal.operation==='clinical'||proposal.operation==='finalize'?current.noteBaseline:proposal.generatedText,noteProposal:undefined,...(proposal.operation==='clinical'?{generatedFrom:current.generatedFrom,noteClinical:proposal.clinical}:proposal.operation==='finalize'?{generatedFrom:current.generatedFrom}:{})};
}
