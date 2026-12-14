/** Plain clinical-document text. Only presentation syntax is removed; signs, values and URLs remain. */
function links(text:string){
 if(!text.includes(']('))return text;
 let out='',at=0;
 while(at<text.length){
  if(text[at]!=='['||text.charCodeAt(at-1)===92){out+=text[at++];continue;}
  let close=at+1,depth=1;
  for(;close<Math.min(text.length,at+513);close++){if(text.charCodeAt(close)===92){close++;continue;}if(text[close]==='[')depth++;if(text[close]===']'&&!--depth)break;}
  if(depth||text[close+1]!=='('){out+=text[at++];continue;}
  let end=close+2;depth=1;
  for(;end<Math.min(text.length,close+4098);end++){if(text.charCodeAt(end)===92){end++;continue;}if(text[end]==='(')depth++;if(text[end]===')'&&!--depth)break;}
  const destination=text.slice(close+2,end).trim();
  if(depth||!/^<?https?:\/\//i.test(destination)){out+=text[at++];continue;}
  const label=text.slice(at+1,close);out+=(/^\d+(?:,\s*\d+)*$/.test(label)?'['+label+']':label)+' ('+destination+')';at=end+1;
 }
 return out;
}
function emphasis(text:string,pattern:RegExp){
 const urls=[...text.matchAll(/https?:\/\/[^\s<>]+/g)].map(match=>({start:match.index!,end:match.index!+match[0].length}));
 return text.replace(pattern,(whole:string,prefix:string,_marker:string,inside:string,offset:number)=>{
  const start=offset+prefix.length;if(inside.trim()!==inside)return whole;if(text.charCodeAt(start-1)===92||urls.some(url=>start>=url.start&&start<url.end))return whole;
  return prefix+inside;
 });
}
export function plainNoteText(text:string){
 let value=links(text.replace(/\r\n?/g,'\n'));
 value=value.split('\n').map(line=>{
  if(/^\s*(?:`{3,}|~{3,})(?:[\w-]+)?\s*$/.test(line)||/^\s*(?:\*\s*){3,}$/.test(line)||/^\s*-{3,}\s*$/.test(line))return '';
  return line.replace(/^(\s{0,3})#{1,6}[ \t]+/,'$1').replace(/^(\s*)\*(?=[ \t]+[^\d\s+−=<>-])[ \t]+/,'$1• ');
 }).join('\n');
 value=emphasis(value,/(^|[^\p{L}\p{N}_])(\*\*|__)(?=\S)((?:(?!\2)[^\n])+?)\2(?=$|[^\p{L}\p{N}_])/gu);
 value=emphasis(value,/(^|[^\*\p{L}\p{N}_])([*_])(?=\S)((?:(?!\2)[^\n])+?)\2(?=$|[^\p{L}\p{N}_])/gu);
 return emphasis(value,/(^|[^`])(`)([^`\n]+)\2(?!`)/g);
}

/** Empty template slots become writable blank fields, never invented values or absence statements. */
export function emptyNoteFields(text:string){
 return text.replace(/([:：])[ \t]*_{3,}(?:[ \t]*(?:мм рт\. ст\.|mmHg|mg|мг|мкг|ml|мл|kg|кг|%|в минуту|\/min|次\/分|mmHg。))?[ \t]*[.;。]?/g,'$1\n').replace(/^[ \t]*_{3,}[ \t]*[.;]?[ \t]*$/gm,'').replace(/\n{3,}/g,'\n\n');
}

/** Initial protocol: a model may remove underscores but leave an empty measurement unit or dot. */
export function emptyInitialNoteFields(text:string){
 return emptyNoteFields(text).replace(/([:：])[ \t]*(?:мм[ \t]+рт\.?[ \t]+ст\.?|mmHg|в минуту|\/min|%)[ \t]*[.;。]?(?=[ \t]*(?:[\p{L}][^\n:：]{0,69}[:：]|\n|$))/gu,'$1\n').replace(/([:：])[ \t]*[.;。](?![0-9])(?=[ \t]*(?:[\p{L}][^\n:：]{0,69}[:：]|\n|$))/gu,'$1\n').replace(/\n{3,}/g,'\n\n');
}
