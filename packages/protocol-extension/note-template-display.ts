export function noteTemplateLines(input:string,template:string){
 const originals=new Set(template.replace(/\r\n?/g,'\n').split('\n').filter(line=>line.trim()));
 return input.split('\n').map(text=>({text,template:Boolean(text.trim())&&originals.has(text)}));
}
