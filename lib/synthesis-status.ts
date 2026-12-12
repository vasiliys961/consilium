import type {CaseResult} from './conductor.ts';
export function synthesisStatus(result:CaseResult){
 if(result.clinicalDraft==='generated'||!result.synthesisFailure)return '';
 return result.synthesisFailure.reason==='truncated'?'Итог не завершён: достигнут лимит ответа. Автоматического повтора нет.':result.synthesisFailure.reason==='schema_rejected'?'Итог не получен: провайдер отклонил формат ответа. Автоматического повтора нет.':'Итог не прошёл проверку или запрос не завершился. Автоматического повтора нет.';
}
