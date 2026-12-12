import assert from 'node:assert/strict';
import test from 'node:test';
import {CASE_MODULE_SAVED,caseModuleWindowHref,closeCaseModuleWindow,confirmCaseModuleSaved,keepCaseModuleWindow} from './case-module-window.ts';

test('only a saved result for the originating case returns directly to the same case; standalone visits are untouched', t=>{
 const windowMock=new EventTarget();
 const calls:string[]=[];
 const location={
  origin:'http://localhost:3207',
  search:'?case=case-one&returnCase=case-one',
  replace(url:string){calls.push(url);},
  assign(url:string){calls.push(url);},
 };
 Object.assign(windowMock,{location,closed:false,close(){calls.push('close');},setTimeout(callback:()=>void){callback();}});
 const broadcast=Object.getOwnPropertyDescriptor(globalThis,'BroadcastChannel')!;
 Object.defineProperty(globalThis,'BroadcastChannel',{configurable:true,value:class{
  postMessage(type:string){calls.push(type);}
  close(){}
 }});
 t.after(()=>Object.defineProperty(globalThis,'BroadcastChannel',broadcast));
 const previous=Object.getOwnPropertyDescriptor(globalThis,'window');
 Object.defineProperty(globalThis,'window',{value:windowMock,configurable:true});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,'window',previous);else Reflect.deleteProperty(globalThis,'window');});
 windowMock.addEventListener(CASE_MODULE_SAVED,event=>calls.push((event as CustomEvent<string>).detail));
 assert.equal(caseModuleWindowHref('/ecg?case=case-one&material=a','case-one'),'/ecg?case=case-one&material=a&returnCase=case-one');
 assert.equal(keepCaseModuleWindow('/protocol/structured?case=case-one'),'/protocol/structured?case=case-one&returnCase=case-one');
 assert.equal(confirmCaseModuleSaved('case-two'),false);
 assert.equal(confirmCaseModuleSaved('case-one'),true);
 assert.deepEqual(calls,['saved','/workspace?case=case-one#saved-results']);
 assert.equal(confirmCaseModuleSaved('case-one','case-discussion'),true);
 assert.deepEqual(calls.slice(-2),['saved','/workspace?case=case-one#case-discussion']);
 calls.splice(-2);
 closeCaseModuleWindow('case-one');
 assert.deepEqual(calls,['saved','/workspace?case=case-one#saved-results','close','/workspace?case=case-one']);
});
