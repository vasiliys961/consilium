/** An application tour is local navigation. It never calls a model or starts a clinical action. */
export const TOUR_KEY='doctor-opus-guided-tour-v1';
export const TOUR_EVENT='concilium-guided-tour-changed';
export const TOUR_PATHS=['/workspace','/workbench','/consult','/drug-checker','/guidelines','/genetics','/protocol/structured','/library','/workspace'] as const;
export type GuidedTourState={version:1;step:number;caseId?:string};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function isTourRequest(value:string):boolean{
 const text=value.trim().toLowerCase();
 if(/не\s+(?:надо|нужно|хочу|проводи)|(?:don't|do not)\s+(?:start|give|show)|no\s+tour/.test(text))return false;
 return /^(?:экскурсия|экскурсию|tour)[.!?\s]*$/.test(text)
  || /(?:проведи|провед[её]шь|покажи|показывай|начни|запусти|хочу|давай|хотел бы).{0,65}экскурси/.test(text)
  || /(?:покажи|познакомь|проведи).{0,40}(?:приложени|станци|интерфейс)/.test(text)
  || /show me around|walk me through (?:the |this |your )?(?:app|application|workstation)|(?:start|give me|show me).{0,30}(?:guided |app |application )?tour/.test(text);
}
export function tourHref(step:number,caseId?:string):string{
 if(!Number.isInteger(step)||step<0||step>=TOUR_PATHS.length)throw Error('invalid_tour_step');
 return TOUR_PATHS[step]+(caseId&&UUID.test(caseId)?'?case='+encodeURIComponent(caseId):'');
}
export function parseTourState(raw:string|null):GuidedTourState|null{
 if(!raw)return null;
 try{const value=JSON.parse(raw);if(value?.version!==1||!Number.isInteger(value.step)||value.step<0||value.step>=TOUR_PATHS.length||value.caseId!==undefined&&(typeof value.caseId!=='string'||!UUID.test(value.caseId)))return null;return {version:1,step:value.step,...(value.caseId?{caseId:value.caseId}:{})};}catch{return null;}
}
export function storeTour(state:GuidedTourState|null):void{
 if(state)sessionStorage.setItem(TOUR_KEY,JSON.stringify(state));else sessionStorage.removeItem(TOUR_KEY);
 window.dispatchEvent(new Event(TOUR_EVENT));
}
