import type {WorkspaceLanguage} from './workspace-i18n';
/** One entry route. Locale always travels with the existing native editor. */
export function stationProtocolHref(language:WorkspaceLanguage,caseId?:string){
 const query=new URLSearchParams({edition:language==='ru'?'ru':'en',locale:language});
 if(caseId)query.set('case',caseId);
 return '/protocol?'+query;
}
export const STATION_TOOLS=[
 ['ЭКГ','/ecg'],['Opus Radiology','/radiology'],['Медицинские калькуляторы','/calculators'],
 ['Клинические рекомендации','/guidelines'],['Личная библиотека','/library'],
 ['Поиск источников и коллекция ссылок','/link-collection'],['Медицинские изображения','/images'],
 ['УЗИ','/ultrasound'],['УЗИ с аппарата · SonOpus','/sonopus'],['Генетика','/genetics'],['Проверка лекарств и опасных сочетаний','/drug-checker'],
 ['Сканер документов','/scanner'],['Медицинский перевод','/translator'],['Intelligence Hub','/hub'],
] as const;
