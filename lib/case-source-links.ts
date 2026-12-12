/** Display a source once even when several preserved answers cite it. */
export function caseSourceLinks(events:readonly {text:string}[]){
 const links=new Set<string>();
 for(const event of events)for(const match of event.text.match(/https?:\/\/[^\s<>]+/g)??[]){
  let url=match.replace(/[.,;]+$/,'');
  if(url.endsWith(')')&&(url.match(/\)/g)?.length??0)>(url.match(/\(/g)?.length??0))url=url.slice(0,-1);
  links.add(url);
 }
 return [...links];
}
