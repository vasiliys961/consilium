// Synthetic stdio peer used only by tests. It never makes a network request.
import readline from 'node:readline';
const scenario=process.argv[2];
for await(const line of readline.createInterface({input:process.stdin})){
 const request=JSON.parse(line);if(!request.id)continue;
 if(scenario==='timeout')continue;
 let result;
 if(request.method==='initialize')result={protocolVersion:'2025-03-26',capabilities:{tools:{}}};
 else if(request.method==='tools/list')result={tools:[{name:'search',annotations:{readOnlyHint:true},inputSchema:{properties:{source:{enum:['europepmc']}}}}]};
 else if(request.method==='tools/call'){
  if(request.params.name!=='search'||request.params.arguments.source!=='europepmc'||request.params.arguments.entity!=='article'||request.params.arguments.limit!==5||request.params.arguments.json!==true)process.exit(2);
  if(scenario==='tool-error')result={isError:true,content:[{type:'text',text:'Synthetic provider failure'}]};
  else if(scenario==='oversize')result={content:[{type:'text',text:'x'.repeat(600000)}]};
  else result={isError:false,content:[{type:'text',text:JSON.stringify({query:request.params.arguments.keyword[0],source_plan:{candidate_sources:['europepmc'],enrichment_sources:[]},semantic_scholar_enabled:false,results:[{source:'europepmc',pmid:'12345678',title:'Synthetic spirometry <i>literature</i> record',date:'2025-01-02',doi:'10.1234/qa'}]})}]};
 }else process.exit(3);
 const response=JSON.stringify({jsonrpc:'2.0',id:request.id,result})+'\n';
 // Split messages to exercise framing rather than assume one message per event.
 process.stdout.write(response.slice(0,20));process.stdout.write(response.slice(20));
}
