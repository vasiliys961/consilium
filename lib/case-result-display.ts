import {analysisQuestion,type Analysis,type Event} from './casebook.ts';
const moduleTitles={ecg:'ЭКГ',images:'Медицинские изображения',ultrasound:'УЗИ',sonopus:'УЗИ с аппарата · SonOpus'} as const;
export function analysisDisplayTitle(analysis:Analysis){
 for(const [module,title] of Object.entries(moduleTitles))if(analysis.id.startsWith('instrument-'+module+'-')&&analysis.question===module)return title;
 return analysisQuestion(analysis);
}
export function savedModuleTitle(event:Pick<Event,'id'|'moduleResult'>){
 if(event.moduleResult)return moduleTitles[event.moduleResult.module];
 return event.id.startsWith('calculator-')?'Медицинские калькуляторы':event.id.startsWith('consult-')?'Спросить специалиста':'Сохранённые результаты модулей';
}
/** Keep the newest result first and every older source-bound result reachable. Never change the event log. */
export function savedModuleHistory(events:readonly Event[]){
 const all=events.filter(event=>event.kind==='note'&&/^(calculator-|consult-|instrument-)/.test(event.id));
 return {recent:all.slice(-3).reverse(),earlier:all.slice(0,-3).reverse()};
}
