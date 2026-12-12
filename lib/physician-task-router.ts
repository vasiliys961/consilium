import {suggestClinicalDestination} from './copilot-clinical-routing.ts';
/** C13 lightweight, offline and deterministic assistant for clinical TOOL routing.
 * Not a diagnostic engine: it never launches modules or sends clinical data.
 */
export type PhysicianTool='radiology'|'ecg'|'ultrasound'|'genetics'|'medications'|'guidelines'|'clinical'|'specialist'|'protocol'|'ambient'|'documents'|'calculators'|'references'|'hub';
export interface PhysicianStep {tool:PhysicianTool;title:string;reason:string;}
export interface PhysicianTaskPlan {intent:'welcome'|'help'|'route';steps:PhysicianStep[];message:string;}

const catalog:Record<PhysicianTool,Omit<PhysicianStep,'tool'>>={
 hub:{title:'Intelligence Hub',reason:'Подключение медицинских сервисов и приборов, перенос результатов в исходный случай.'},
 calculators:{title:'Медицинские калькуляторы',reason:'Локальный расчёт с единицами, источником и сохранением результата в случай.'},
 references:{title:'Поиск источников и коллекция ссылок',reason:'Поиск публикаций, сохранение ссылок и добавление источников в случай без модельного запроса.'},
 radiology:{title:'Opus Radiology',reason:'Просмотр и анализ имеющихся КТ, МРТ или DICOM. Итог проверяет врач и сохраняет в случай.'},
 ecg:{title:'ЭКГ',reason:'Открыть запись или изображение ЭКГ, проверить измерения и интерпретацию.'},
 ultrasound:{title:'УЗИ',reason:'Открыть инструмент анализа ультразвукового исследования.'},
 genetics:{title:'Генетика',reason:'Использовать VCF и обсуждать генетические результаты с привязкой к случаю.'},
 medications:{title:'Проверка лекарств',reason:'Проверить взаимодействия и клинические ограничения до назначения.'},
 guidelines:{title:'Клинические рекомендации',reason:'Найти применимые рекомендации и источники; проверить их актуальность.'},
 clinical:{title:'Клинический разбор',reason:'Сопоставить симптомы и уже полученные результаты в истории случая.'},
 specialist:{title:'Спросить специалиста',reason:'Открыть отдельную клиническую консультацию; она не запускается автоматически.'},
 protocol:{title:'Протокол осмотра',reason:'Открыть существующий редактор RU или Global и оформить документ.'},
 ambient:{title:'Запись беседы в протоколе',reason:'Использовать существующую запись/расшифровку RU или Global; микрофон и платное распознавание включаются только отдельно в редакторе.'},
 documents:{title:'Документы и лаборатория',reason:'Открыть выписку, таблицу или документ в рабочей станции.'},
};
/** Whitelisted module steps for conversational LLM output. No executable tool calls. */
export function physicianToolSteps(ids:readonly PhysicianTool[]):PhysicianStep[]{
 const steps:PhysicianStep[]=[];
 for(const tool of ids){
  if(Object.prototype.hasOwnProperty.call(catalog,tool)&&!steps.some(step=>step.tool===tool))
   steps.push({tool,...catalog[tool]});
  if(steps.length>=4)break;
 }
 return steps;
}
const word=(s:string)=>new RegExp('(?:^|[^a-zа-яё])(?:'+s+')(?![a-zа-яё])','i');
const RAD=word('кт|мрт|кт\\/мрт|рентген(?:ография|ограммы?|овские? снимки)?|radiology|dicom|ct|mri|xray|x-ray|tomografía|tomografia|scanner|irm|tomografia|tomografi');
const ECG=/экг|электрокарди|ecg|ekg/i;
const US=word('узи|сонограф|эхокардиограф|эхокг|ultrasound|echo');
const GEN=/генет|геном|vcf|фармакогеном|вариантов.*днк/i;
const MED=/medicamentos|medicamento|medicación|médicaments|médicament|medication|medicamentos|medicamento|farmaci|obat|ilaç|دواء|दवा|药物|лекарств|препарат|полипрагмаз|взаимодейств|дозиров|назначен|антикоагуля|совместимост|побочн.*эффект/i;
const GUIDE=/guías? clínicas?|recommandations?|diretrizes|panduan klinis|kılavuz|الإرشادات|指南|रिशानिर्देश|рекомендаци|гайдлайн|guideline|руководств|источник|литератур|доказательн|публикаци/i;
const SPECIALIST=/especialista|spécialiste|specialist|especialista|spesialis|uzman|اختصاصي|विशेषज्ञ|专家|специалист|консультаци|консультант|врач.*консультаци|consult specialist|ask specialist/i;
const CLIN=/консилиум|комплексн|дифференциал|разбор|тактик|диагноз|сопостав|клиническ.*случай|second opinion/i;
const PROTO=/protocolo|compte rendu|clinical note|nota clínica|relatório clínico|catatan klinis|klinik not|تقرير طبي|临床记录|प्रोटोकॉल|протокол|soap|(?:подготов|созд|состав|оформ|напис|сгенер|сдел).{0,35}заключен|документир|оформлен.*прием|запис.*в карт/i;
const AMBIENT=/ambient|grabar (?:la )?consulta|enregistrer (?:la )?consultation|record (?:the )?(?:visit|encounter)|gravar (?:a )?consulta|rekam konsultasi|muayeneyi kaydet|تسجيل الزيارة|录制问诊|परामर्श रिकॉर्ड|запис.*при[её]м|запис.*бесед|расшифров|транскриб|диктов|микрофон|запис.*разговор/i;
const DOC=word('pdf|xlsx|docx|выписк|лаборатор|анализ(?:ы|ов)?|документ(?:ы|ов|а)?|таблиц|laboratorio|documentos|document|documents|lab|bloodwork');
const RESPIRATORY=/(?:кашел|кашель|кашл|одышк|диспноэ|cough|dyspn|shortness of breath|breathlessness)/i;
const CARDIAC=/(?:болит\s+сердц|боль\s+(?:в|за)\s+(?:груд|грудин|сердц)|бол[ьи]\s+(?:в\s+)?груд|давит\s+(?:в\s+)?груд|дискомфорт\s+(?:в\s+)?груд|chest\s+(?:pain|tightness|discomfort)|heart\s+pain)/i;
export const isCardiacPresentation=(value:string)=>CARDIAC.test(value)&&!PROTO.test(value)&&!AMBIENT.test(value);
export const isCopilotHelpQuery=(value:string)=>{
 const query=value.trim().replace(/^[¿¡؟\s]+/u,'');
 return /^(?:что (?:ты |вы )?умеешь|что умеет|чем (?:ты |вы |doctor opus )?може(?:шь|те|т) помочь|что может doctor opus|возможност|покажи (?:все )?(?:функции|возможности)|help|what can you do|what can doctor opus do|(?:найди|подбери|покажи) (?:мне )?(?:нужный )?инструмент\??$|find (?:a )?tool\??$|(?:qué|que) puede hacer doctor opus|que peut faire doctor opus|o que (?:o )?doctor opus pode fazer|apa yang bisa dilakukan doctor opus|doctor opus neler yapabilir|ماذا يمكن أن يفعل|doctor opus क्या|doctor opus 能做什么)/i.test(query);
};


export function planPhysicianTask(task:string):PhysicianTaskPlan {
 const value=task.trim().slice(0,4000);
 if(!value)return {intent:'welcome',steps:[],message:'Опишите задачу или выберите пример. Помощник предложит инструменты, не выполняя анализ автоматически.'};
 if(/(?:biomcp|integration\s*hub|\bintelligence\b|хаб|\bhub\b|подключ.{0,30}(?:прибор|устройств|сервис)|connect.{0,30}(?:device|service))/i.test(value))return {intent:'route',steps:physicianToolSteps(['hub']),message:'Intelligence Hub'};
 if(/(?:удал(?:и|ить|яй).*(?:вс[её]|случа|пациент)|delete.*(?:all|case|patient))/i.test(value))return {intent:'welcome',steps:[],message:'Удаление выполняется в списке случаев. Случаи из корзины можно восстановить.'};
 if(/^(?:open|открой(?:те)?|открыть)\s+(?:opus\s+)?(?:radiology|радиологи[яю]|рентген)[.!?]?$/i.test(value))return {intent:'route',steps:physicianToolSteps(['radiology']),message:'Opus Radiology'};
 if(/калькулятор|calculators?|рассчита[йть].*(?:имт|скф|bmi|gfr|qtc)|计算器|calculadora|calculateur/i.test(value))return {intent:'route',steps:physicianToolSteps(['calculators']),message:'Медицинские калькуляторы'};
 if(/коллекци.*ссыл|link collection|pubmed|europe ?pmc|arxiv|doaj|поиск.*публикац|найди.*стать|文献检索/i.test(value))return {intent:'route',steps:physicianToolSteps(['references']),message:'Поиск источников и коллекция ссылок'};
 if(isCopilotHelpQuery(value))
  return {intent:'help',steps:(['clinical','specialist','radiology','ecg','medications','guidelines','ambient','protocol','genetics','ultrasound','documents','calculators','references','hub'] as const).map(tool=>({tool,...catalog[tool]})),message:'Могу помочь выбрать инструмент Doctor Opus. Выберите модуль ниже или напишите, что хотите сделать.'};
 const specialty=suggestClinicalDestination(value);
 if(specialty&&!PROTO.test(value)&&!AMBIENT.test(value)){
  const available=[...physicianToolSteps(['specialist','clinical'])];
  return {intent:'route',steps:available,message:specialty.urgentHint
    ? 'Рекомендую специалиста: '+specialty.label+'. '+specialty.urgentHint
    : 'По этому вопросу могу предложить специалиста: '+specialty.label+'. Можно также открыть клинический разбор.'};
 }
 const tools:PhysicianTool[]=[];
 const add=(tool:PhysicianTool)=>{if(!tools.includes(tool))tools.push(tool);};
 if(RAD.test(value))add('radiology');
 if(ECG.test(value))add('ecg');
 if(US.test(value))add('ultrasound');
 if(GEN.test(value))add('genetics');
 if(DOC.test(value))add('documents');
 if(MED.test(value))add('medications');
 if(GUIDE.test(value))add('guidelines');
 if(SPECIALIST.test(value))add('specialist');
 if(CLIN.test(value))add('clinical');
 // If clinical intent is recognized, the earlier specialty router offers General
 // Internal Medicine. Completely unrecognized app tasks stay with Copilot so a
 // navigation question is not automatically misclassified as a medical complaint.
 if(!tools.length&&!(PROTO.test(value)||AMBIENT.test(value)))add('clinical');
 if(AMBIENT.test(value))add('ambient');
 if(PROTO.test(value))add('protocol');
 if(tools.length>1&&!tools.includes('clinical')&&tools.some(x=>['ecg','radiology','ultrasound','genetics'].includes(x)))tools.splice(tools.findIndex(x=>x==='protocol'||x==='ambient')<0?tools.length:tools.findIndex(x=>x==='protocol'||x==='ambient'),0,'clinical');
 // Ambient already uses an original protocol editor: do not suggest duplicate editor.
 if(tools.includes('ambient')&&tools.includes('protocol'))tools.splice(tools.indexOf('protocol'),1);
 const respiratoryOnly=RESPIRATORY.test(value)&&!PROTO.test(value)&&!AMBIENT.test(value);
 if(respiratoryOnly&&!tools.includes('clinical'))tools.unshift('clinical');
 if(/сначала|затем|потом|после|\bthen\b|\bfirst\b|\bbefore\b/i.test(value)){
  const patterns:Partial<Record<PhysicianTool,RegExp>>={radiology:RAD,ecg:ECG,ultrasound:US,genetics:GEN,medications:MED,guidelines:GUIDE,specialist:SPECIALIST,clinical:CLIN,protocol:PROTO,ambient:AMBIENT,documents:DOC};
  tools.sort((a,b)=>(value.search(patterns[a]!)<0?Infinity:value.search(patterns[a]!))-(value.search(patterns[b]!)<0?Infinity:value.search(patterns[b]!)));
 }
 const message=respiratoryOnly
  ? 'При кашле с одышкой сначала оцените срочность: SpO₂, ЧДД, пульс, АД, температуру, давность симптомов и боль в груди. При выраженной дыхательной недостаточности, гипоксемии или нестабильности требуется срочная очная оценка. Каковы SpO₂, ЧДД и начало симптомов? После этого можно открыть клинический разбор.'
  : 'Предлагаю последовательность по вашему запросу. Это навигация, а не диагностическое заключение. Каждый инструмент запускается только по вашему нажатию.';
 return {intent:'route',steps:tools.map(tool=>({tool,...catalog[tool]})),message};
}

/** A physician's explicit navigation instruction is permission to OPEN a page,
 * never to perform a paid analysis or edit a case. LLM text is not accepted here.
 */
export function copilotRequestedOpen(task:string):PhysicianTool|null{
 const phrase=task.trim();
 if(!/^(?:открой|открыть|перейди|перейти|покажи|open|go to|abre|abrir|ouvre|ouvrir|ouvrir|abra|abrir|buka|aç|فتح|افتح|खोलें|打开)\s+/i.test(phrase))return null;
 if(!/(?:\b(?:hub|ecg|ekg|ct|mri|radiology|protocol|ambient|ultrasound|genetics|guidelines|documents)\b|хаб|экг|кт|мрт|специалист|консультаци|протокол|при[её]м|разбор|консилиум|радиологи|рентген|узи|генетик|лекарств|рекомендаци|документ)/i.test(phrase))
  return null;
 const plan=planPhysicianTask(phrase);
 return plan.intent==='route'&&plan.steps.length===1?plan.steps[0].tool:null;
}

export function physicianTaskHref(tool:PhysicianTool,caseId?:string,locale='ru'):string{
 const path:Record<PhysicianTool,string>={
  radiology:'/radiology',ecg:'/ecg',ultrasound:'/ultrasound',genetics:'/genetics',
  medications:'/drug-checker',guidelines:'/guidelines',clinical:'/workspace',specialist:'/consult',
  protocol:'/protocol/case',ambient:'/protocol/case',documents:'/workbench',calculators:'/calculators',references:'/link-collection',hub:'/hub'};
 const params=new URLSearchParams();
 if(caseId&&tool!=='protocol'&&tool!=='ambient')params.set('case',caseId);
 if(tool==='protocol'||tool==='ambient')params.set('locale',locale);
 if(tool==='ambient')params.set('ambient','1');
 return path[tool]+(params.size?'?'+params.toString():'');
}
