import type {MedicationContext} from './drug-interaction-rules.ts';
import type {AllergyStatus,PregnancyStatus} from './medication-patient-factors.ts';

export type MedicationReviewDetails={stopped:string;alternatives:string;context:MedicationContext;allergyStatus:AllergyStatus;allergenNames:string;pregnancyStatus:PregnancyStatus};
/** Preserve physician-entered safety fields on both review routes. Unknown remains unknown. */
export function medicationReviewFacts(details:MedicationReviewDetails){
 return {
  egfr:details.context.egfr??null,potassium:details.context.potassium??null,
  ageYears:details.context.ageYears??null,qtcMs:details.context.qtcMs??null,
  activeBleeding:details.context.activeBleeding===true,
  decompensatedCirrhosis:details.context.decompensatedCirrhosis===true,
  severeHepaticImpairment:details.context.severeHepaticImpairment===true,
  allergyStatus:details.allergyStatus,allergenNames:details.allergenNames,
  pregnancyStatus:details.pregnancyStatus,
  interpretation:'Unknown is not absent. A false clinical flag means not confirmed here, not a documented negative finding.',
 };
}
