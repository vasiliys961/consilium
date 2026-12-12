import {persistCaseAutosave,type ClinicalCase} from './casebook.ts';

export function workspaceEditorDraft(value:ClinicalCase|null):NonNullable<ClinicalCase['workspaceDraft']>{
 return value?.workspaceDraft??{question:'',note:'',decision:'',tab:'context'};
}

/** Navigation succeeds only after the entire visible case and editor are durable.
 * A rejected stale snapshot is a conflict, never a successful silent save.
 */
export async function preserveWorkspaceBeforeNavigation(
 value:ClinicalCase|null,
 save:(record:ClinicalCase)=>Promise<boolean>=persistCaseAutosave,
):Promise<void>{
 if(value&&value.status==='active'&&!value.deletedAt&&!(await save(value)))throw Error('workspace_save_conflict');
}

/** Only view changes may settle while saving. Clinical edits always stop the pending action. */
export async function preserveStableWorkspace(
 read:()=>ClinicalCase|null,
 save:(record:ClinicalCase)=>Promise<boolean>=persistCaseAutosave,
):Promise<void>{
 const clinical=(value:ClinicalCase|null)=>JSON.stringify(value&&{...value,updated:undefined,workspaceDraft:value.workspaceDraft&&{...value.workspaceDraft,tab:undefined}});
 for(let attempt=0;attempt<3;attempt++){
  const value=read(),signature=JSON.stringify(value);
  await preserveWorkspaceBeforeNavigation(value,save);
  const latest=read();if(JSON.stringify(latest)===signature)return;
  if(clinical(latest)!==clinical(value))throw Error('workspace_changed_during_save');
 }
 throw Error('workspace_changed_during_save');
}
export function workspaceSaveError(message:string){return /^workspace_(changed_during_save|save_conflict)$/.test(message)?'Данные изменились во время сохранения. Последние правки остаются на экране. Повторите действие.':message;}

export function workspaceNeedsSave(value:ClinicalCase|null,flushed:string){
 return Boolean(value&&value.status==='active'&&!value.deletedAt&&JSON.stringify([value.id,value.updated,value.workspaceDraft])!==flushed);
}

/** A late initial read must never replace a case selected or created meanwhile. */
export function workspaceLoadStillCurrent(requestedPath:string,currentPath:string){return requestedPath===currentPath;}
