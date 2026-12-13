import {priceUsd,MODELS} from './cost.ts';
import type { Citation } from './literature.ts';

export const CONSULT_MODELS = [
  { id: MODELS.sonnet, label: 'Claude Sonnet 5.5' },
  { id: MODELS.opus, label: 'Claude Opus 5.5' },
] as const;
export type ConsultModel = 'auto' | (typeof CONSULT_MODELS)[number]['id'] | typeof MODELS.haiku;
export type ConsultDepth = 'auto' | 'brief' | 'detailed';
export type ConsultStage = 'planning' | 'searching' | 'answering';
export type ConsultReply = {
  text: string;
  model: string;
  cost: number;
  usageComplete: boolean;
  depth?: Exclude<ConsultDepth, 'auto'>;
  sources: Citation[];
  searched: boolean;
};
export const REVIEW_MARKER = '\n\n[DRAFT TO REVIEW]\n';
export const REVIEW_LIMIT = 64_000;

/** Deepening is an explicit Opus action, never a consequence of answer length. */
export function reviewModelFor(_model:string):Exclude<ConsultModel,'auto'>{return MODELS.opus;}
export function specialistAnswerModel(review:boolean,selected:ConsultModel='auto'){return review||selected===MODELS.opus?MODELS.opus:MODELS.sonnet;}
export function consultationEstimate(model:string,chars:number,search:boolean,depth:ConsultDepth){return priceUsd(model,Math.ceil(Math.max(0,chars)/3)+12000,depth==='brief'?3200:6500)+(search?priceUsd(model===MODELS.haiku?MODELS.haiku:MODELS.sonnet,Math.ceil(Math.max(0,chars)/3),700):0);}
export function deepeningEstimate(chars:number,search:boolean){const tokens=Math.ceil(Math.max(0,chars)/3)+12000;return priceUsd(MODELS.opus,tokens,6500)+(search?priceUsd(MODELS.sonnet,tokens,1800):0);}
