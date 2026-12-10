import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {newCase,persistCase,readCases} from './casebook.ts';
import {workspaceEditorDraft,preserveWorkspaceBeforeNavigation} from './workspace-navigation.ts';

test('workspace navigation saves question, note, decision and case edits; reopening restores every editor',async()=>{
 const value=newCase();
 await persistCase(value);
 const draft={question:'Synthetic question not yet sent',note:'Synthetic observation',decision:'Unapproved physician draft',tab:'decision'};
 const edited={...value,context:'New synthetic clinical facts',updated:new Date(Date.now()+1).toISOString(),workspaceDraft:draft};
 await preserveWorkspaceBeforeNavigation(edited);
 const reopened=(await readCases()).find(c=>c.id===value.id)!;
 assert.equal(reopened.context,edited.context);
 assert.deepEqual(workspaceEditorDraft(reopened),draft);
 assert.equal(reopened.events.length,0,'Navigation must not approve a decision or submit a question');
 assert.equal(reopened.analyses.length,0,'Navigation must not perform an analysis');
 assert.deepEqual(workspaceEditorDraft(newCase()),{question:'',note:'',decision:'',tab:'context'});
});

test('workspace navigation refuses stale snapshots and retains newer clinical work',async()=>{
 const stale=newCase();
 await persistCase(stale);
 const fresh={...stale,context:'Newer physician observation',updated:new Date(Date.now()+10).toISOString()};
 await persistCase(fresh);
 await assert.rejects(preserveWorkspaceBeforeNavigation({...stale,workspaceDraft:{question:'Still visible locally',note:'',decision:'',tab:'analysis'}}),/workspace_save_conflict/);
 assert.equal((await readCases()).find(c=>c.id===stale.id)?.context,fresh.context);
});

test('workspace navigation propagates storage failure; caller must stay on the current case',async()=>{
 const value=newCase();
 value.workspaceDraft={question:'Retain on screen',note:'',decision:'',tab:'analysis'};
 await assert.rejects(preserveWorkspaceBeforeNavigation(value,async()=>{throw Error('synthetic quota failure');}),/synthetic quota failure/);
 assert.equal(value.workspaceDraft.question,'Retain on screen');
 await preserveWorkspaceBeforeNavigation(null,async()=>{throw Error('No selected case must not write');});
});

test('view-only changes settle durably; edits to clinical data stop the pending action without overwriting them',async()=>{
 const {preserveStableWorkspace,workspaceSaveError}=await import('./workspace-navigation.ts');
 let value={...newCase(),workspaceDraft:{question:'Original question',note:'',decision:'',tab:'context'}};
 const saved:string[]=[];
 await preserveStableWorkspace(()=>value,async record=>{saved.push(record.workspaceDraft!.tab);if(saved.length===1)value={...value,workspaceDraft:{...value.workspaceDraft,tab:'analysis'}};return true;});
 assert.deepEqual(saved,['context','analysis']);
 let changed=false;
 await assert.rejects(preserveStableWorkspace(()=>value,async()=>{if(!changed){changed=true;value={...value,context:'New clinical facts typed during save'};}return true;}),/workspace_changed_during_save/);
 assert.equal(value.context,'New clinical facts typed during save');
 assert.doesNotMatch(workspaceSaveError('workspace_changed_during_save'),/workspace_/);
});

test('a durable nonempty question draft does not trigger a leave warning; newer edits still do',async()=>{
 const {workspaceNeedsSave}=await import('./workspace-navigation.ts');const value=newCase();value.workspaceDraft={question:'Synthetic durable question',note:'',decision:'',tab:'analysis'};
 const flushed=JSON.stringify([value.id,value.updated,value.workspaceDraft]);assert.equal(workspaceNeedsSave(value,flushed),false);
 assert.equal(workspaceNeedsSave({...value,workspaceDraft:{...value.workspaceDraft,note:'New unsaved fact'}},flushed),true);
 assert.equal(workspaceNeedsSave(null,''),false);
});

test('a late initial list cannot clear a newly created case URL',async()=>{
 const {workspaceLoadStillCurrent}=await import('./workspace-navigation.ts');
 let path='/workspace',selected='';const requested=path;let resolve!:()=>void;const delayed=new Promise<void>(done=>resolve=done);
 const load=delayed.then(()=>{if(workspaceLoadStillCurrent(requested,path)){selected='';path='/workspace';}});
 selected='new-synthetic';path='/workspace?case='+selected;resolve();await load;
 assert.equal(selected,'new-synthetic');assert.equal(path,'/workspace?case=new-synthetic');
 assert.equal(workspaceLoadStillCurrent(path,path),true);
});
