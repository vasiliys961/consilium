import {MODELS,priceUsd} from './cost.ts';
import {imageReviewRoute} from '../packages/medical-images/routing.ts';
import {unitsForActualUsd,UNIT_ATOMS} from './billing/money.ts';
/** Local planning allowance, never a provider receipt or ledger operation. */
export function sonopusEstimate(frameCount:number,chars=0,secondOpinion=false){
 const frames=Number.isFinite(frameCount)?Math.max(0,Math.ceil(frameCount)):0;
 if(!frames)return {frames:0,usd:0,units:0};
 const textTokens=Number.isFinite(chars)?Math.ceil(Math.max(0,chars)/3):0;
 const route=imageReviewRoute('ultrasound');
 const usd=frames*(priceUsd(route.primary,8000+3000+textTokens,6000)+(secondOpinion?priceUsd(route.secondary,14000+3000+textTokens,6000):0))+priceUsd(MODELS.opus,12000+frames*6000+textTokens,9000);
 return {frames,usd,units:Number(unitsForActualUsd(usd.toFixed(6)))/Number(UNIT_ATOMS)};
}
