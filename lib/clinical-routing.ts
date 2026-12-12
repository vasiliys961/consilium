import { MODELS } from './cost.ts';

export type ClinicalModelChoice = 'auto' | 'sonnet' | 'opus';
export interface ClinicalRoute {
  mode: 'clinical' | 'training';
  model: string;
  reason: string;
}

/** Conservative routing hints, not a diagnostic or emergency assessment. */
export function clinicalRoute(text: string, choice: ClinicalModelChoice = 'auto', training = false): ClinicalRoute {
  if (training) return {mode: 'training', model: MODELS.haiku, reason: 'Учебный разбор одной Haiku'};
  if (choice === 'sonnet') return {mode: 'clinical', model: MODELS.sonnet, reason: 'Sonnet выбран врачом'};
  if (choice === 'opus') return {mode: 'clinical', model: MODELS.opus, reason: 'Opus выбран врачом'};
  const context = text.toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  const signals: Array<[RegExp, string]> = [
    [/шок|нестабильн\S* гемодинами|hemodynamic instability|haemodynamic instability|shock\b|жизнеугрожа|life.threatening/, 'Признаки высокого риска во входном контексте'],
    [/противореч\S* (?:данн|результат)|conflicting (?:findings|data)|diagnostic uncertainty|неясн\S* диагноз|полипрагмаз|polypharmacy/, 'Противоречивые данные или сложность клинического решения'],
    [/беремен|pregnan|тяж[её]л\S* (?:почечн|печ[её]ночн)|severe (?:renal|hepatic)|реб[её]нок|педиатр|pediatric|paediatric/, 'Особый контекст безопасности требует расширенной проверки'],
    [/сложн\S* (?:случай|разбор)|подробн\S* сложн|complex case|advanced reasoning|углубл[её]нн\S* разбор/, 'Запрошен углублённый разбор'],
  ];
  for (const [pattern, reason] of signals) {
    if (pattern.test(context)) return {mode: 'clinical', model: MODELS.opus, reason};
  }
  // Preserve short numerical red flags instead of using note length as complexity.
  const potassium = [...context.matchAll(/(?:\bk\+?|калий|potassium)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(?:mmol\/l|ммоль\/л|meq\/l)/g)];
  const qtc = [...context.matchAll(/qtc\s*[:=]?\s*(\d+)\s*(?:ms|мс)/g)];
  const lowPressure = /(?:\bbp|blood pressure|ад)\s*[:=]?\s*(?:7\d|8\d)\s*\/\s*\d{2,3}/i.test(context);
  if (lowPressure || potassium.some(match => Number(match[1]) >= 6.5) || qtc.some(match => Number(match[1]) >= 500)) {
    return {mode: 'clinical', model: MODELS.opus, reason: 'Потенциально опасное числовое значение в контексте; требуется проверка врачом'};
  }
  return {mode: 'clinical', model: MODELS.sonnet, reason: 'Стандартный клинический разбор'};
}
