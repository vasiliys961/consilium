/** Candidates only: never infer a current regimen from arbitrary clinical prose. */
export function caseMedicationCandidates(narrative:string):string {
 const lines=narrative.split(/\r?\n/), found:string[]=[];
 const heading=/^\s*(?:текущие препараты|принимаемые препараты|постоянная терапия|current medications|current medicines|medications|лекарства|препараты)\s*[:：]\s*(.*)$/iu;
 for(let i=0;i<lines.length;i++){
  const match=lines[i].match(heading); if(!match)continue;
  if(match[1].trim())found.push(match[1].trim());
  else for(let j=i+1;j<lines.length;j++){
   const bullet=lines[j].match(/^\s*(?:[-*•]|\d+[.)])\s+(.+)$/u);
   if(!bullet)break;
   found.push(bullet[1].trim());
  }
 }
 return found.join('\n');
}
export function mergeConfirmedMedications(current:string,candidate:string):string {
 const lines=current.split(/\r?\n/).filter(line=>line.trim());
 const seen=new Set(lines.map(line=>line.trim().toLocaleLowerCase()));
 for(const line of candidate.split(/\r?\n/)){
  const text=line.trim(),key=text.toLocaleLowerCase();
  if(text&&!seen.has(key)){lines.push(text);seen.add(key);}
 }
 return lines.join('\n');
}

/** Extract explicit candidates from the treatment section, without assigning current-use status. */
export function proposedTreatmentBlock(narrative:string):string {
 const lines=narrative.split(/\r?\n/);
 const heading=/^\s*(?:лечение|план лечения|предлагаемое лечение|treatment(?: plan)?)\s*[:：]\s*/iu;
 const index=lines.findIndex(line=>heading.test(line));
 if(index<0)return '';
 const names=new Set<string>();
 for(const raw of [lines[index].replace(heading,''),...lines.slice(index+1)]){
  const line=raw.trim().replace(/^[-*•]\s+|^\d+[.)]\s+/u,'');
  if(/^[\p{L}][\p{L}\s-]{1,45}[:：]/u.test(line)||/^(?:(?:рекомендована?\s+)?госпитализац|мне\s+была\s+предоставлена|я\s+соглас|информированное согласие)/iu.test(line))break;
  if(/^(?:рассмотреть\s+)?(?:жаропонижающ|антибиотик|стероид|глюкокортикоид|анальгетик|нпвс|дезинтоксикац)/iu.test(line))continue;
  const match=line.match(/^(?<name>[\p{L}][\p{L}\p{N}-]*(?:\s*\+\s*[\p{L}][\p{L}\p{N}-]*)*)\s+(?:\d+(?:[.,]\d+)?\s*(?:мкг|мг|г|мл|ме|ед|mcg|mg|g|ml|iu)(?![\p{L}])|ингаляционно|внутривенно|внутримышечно|перорально)/iu);
  if(match?.groups?.name)names.add(match.groups.name.replace(/\s*\+\s*/gu,' + '));
 }
 return [...names].join('\n').slice(0,1000);
}
