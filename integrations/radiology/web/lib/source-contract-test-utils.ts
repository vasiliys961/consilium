import {readFileSync as readFile} from 'node:fs';
import ts from 'typescript';
/** Preserve tokens/literal contents and gate ordering; ignore formatting only. */
export function compactContractSource(source:string){
 const parsed=ts.createSourceFile('contract.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);const tokens:string[]=[];
 function visit(node:ts.Node){const children=node.getChildren(parsed);if(children.length){children.forEach(visit);return;}if(node.kind!==ts.SyntaxKind.EndOfFileToken&&node.kind!==ts.SyntaxKind.JSDoc)tokens.push(node.getText(parsed));}
 visit(parsed);let output='';for(const token of tokens){if(/[\w$]$/.test(output)&&/^[\w$]/.test(token))output+=' ';output+=token;}return output;
}
export function readContractSource(path:URL,encoding:'utf8'){return compactContractSource(readFile(path,encoding));}
