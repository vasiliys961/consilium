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
