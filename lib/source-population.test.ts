import test from 'node:test';import assert from 'node:assert/strict';
import {sourcePopulation,sourcePopulationMatches} from './source-population.ts';
test('explicit adult cases exclude exclusively pediatric automatic source titles, while unknown or mixed populations stay visible',()=>{
 assert.equal(sourcePopulation('SYNTHETIC: 48 лет; симптомы 4 дня'),'adult');assert.equal(sourcePopulation('SYNTHETIC 8 years old'),'child');assert.equal(sourcePopulation('Adult source discusses children; age not given'),'unknown');
 assert.equal(sourcePopulationMatches('Pediatric pneumonia guideline in children older than 3 months','adult'),false);
 assert.equal(sourcePopulationMatches('Pediatric guideline','adult'),false);assert.equal(sourcePopulationMatches('Adult pneumonia guideline','adult'),true);assert.equal(sourcePopulationMatches('Pneumonia guideline for adults and children','adult'),true);assert.equal(sourcePopulationMatches('Pediatric guideline','unknown'),true);assert.equal(sourcePopulationMatches('Adult guideline','child'),false);
});
