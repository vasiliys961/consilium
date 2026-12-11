/** A title-level mismatch filter, not proof that a source applies clinically. */
export type SourcePopulation='adult'|'child'|'unknown';
export function sourcePopulation(context:string):SourcePopulation{
 const ages=[...context.matchAll(/(?<![\d])([1-9]\d?|1[01]\d|120)\s*(?:лет|года?|years?[- ]old|years? of age|yo)(?![\p{L}])/giu)].map(match=>Number(match[1]));
 const unique=[...new Set(ages)];if(unique.length===1)return unique[0]>=18?'adult':'child';
 const adult=/взросл|\badults?\b/iu.test(context),child=/реб[её]нок|детск|\b(?:child|children|infant|neonatal|p(?:ae|e)diatric)\b/iu.test(context);
 return adult&&!child?'adult':child&&!adult?'child':'unknown';
}
export function sourcePopulationMatches(title:string,population:SourcePopulation):boolean{
 const adult=/\badults?\b|взросл/iu.test(title),child=/\b(?:child|children|infants?|neonat\w*|p(?:ae|e)diatric)\b|детск|новорожд/iu.test(title);
 if(population==='unknown')return true;
 return population==='adult'?!child||adult:!adult||child;
}
