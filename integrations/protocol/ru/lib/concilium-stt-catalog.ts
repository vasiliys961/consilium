/** OpenRouter STT catalog; prices are published tariffs, never a usage receipt. */
export const STANDARD_STT='microsoft/mai-transcribe-2.5';
export const MEDICAL_STT='elevenlabs/scribe-v2-medical';
export const STT_MODELS=[STANDARD_STT,MEDICAL_STT] as const;
export type SttModel=typeof STT_MODELS[number];
export function sttModel(value:unknown):SttModel{if(value===undefined||value===null||value===''||value==='standard')return STANDARD_STT;if(value==='medical')return MEDICAL_STT;if(STT_MODELS.includes(value as SttModel))return value as SttModel;throw Error('Unsupported STT model');}
export const STT_TARIFF={standardHourlyUsd:0.10,medicalSecondUsd:0.0000611111111111};
const terms:Record<string,string[]>={
 en:['dyspnoea','auscultation','wheeze','creatinine','glomerular filtration rate','atrial fibrillation','QTc','SpO2','amoxicillin','metformin','apixaban','bisoprolol','mg','micrograms','millilitres','no allergy','not prescribed'],
 ru:['одышка','аускультация','сухие хрипы','крепитация','креатинин','скорость клубочковой фильтрации','фибрилляция предсердий','QTc','SpO2','амоксициллин','метформин','апиксабан','бисопролол','миллиграмм','микрограмм','миллилитр','аллергии нет','не назначен'],
 es:['disnea','auscultación','sibilancias','creatinina','filtrado glomerular','fibrilación auricular','amoxicilina','metformina','miligramos','no prescrito'],
 fr:['dyspnée','auscultation','sibilants','créatinine','filtration glomérulaire','fibrillation auriculaire','amoxicilline','metformine','milligrammes'],
 ar:['ضيق التنفس','أصوات التنفس','كرياتينين','الترشيح الكبيبي','رجفان أذيني','أموكسيسيلين','ميتفورمين','ميليغرام'],
 hi:['सांस फूलना','क्रिएटिनिन','ग्लोमेरुलर निस्पंदन','अमोक्सिसिलिन','मेटफॉर्मिन','मिलीग्राम'],
 pt:['dispneia','ausculta','sibilos','creatinina','filtração glomerular','fibrilação atrial','amoxicilina','metformina','miligramas'],
 id:['sesak napas','auskultasi','mengi','kreatinin','filtrasi glomerulus','fibrilasi atrium','amoksisilin','metformin','miligram'],
 tr:['nefes darlığı','oskültasyon','hışıltı','kreatinin','glomerüler filtrasyon','atriyal fibrilasyon','amoksisilin','metformin','miligram'],
 zh:['呼吸困难','听诊','哮鸣音','肌酐','肾小球滤过率','房颤','阿莫西林','二甲双胍','毫克']};
/** Vocabulary is fixed public terminology; never patient text, names or a prior note. */
export function medicalTerms(language='en'){return [...new Set([...(terms[language.split('-')[0]]??terms.en),'ECG','MRI','CT','HbA1c','INR','mmHg'])];}
