import {readVaultDraftVersioned,writeVaultDraftVersioned} from './local-vault.ts';
import type {TemplateSearchInput,TemplateSearchResult} from './protocol-template-search.ts';
const key=(input:TemplateSearchInput)=>'protocol-template-search:v1:'+JSON.stringify([input.country,input.locale,input.kind]);
export async function readTemplateSearchCache(input:TemplateSearchInput){return (await readVaultDraftVersioned<TemplateSearchResult>(key(input))).value??null;}
export async function saveTemplateSearchCache(input:TemplateSearchInput,result:TemplateSearchResult|null){const stored=await readVaultDraftVersioned(key(input));await writeVaultDraftVersioned(key(input),result,stored.revision);}
