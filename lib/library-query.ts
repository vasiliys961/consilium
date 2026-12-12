/** Local search vocabulary. Expansions identify a subject; they are not clinical conclusions. */
const SUBJECTS:readonly {pattern:RegExp;terms:readonly string[];priority?:number}[]=[
 {pattern:/(?:жидкост[\s\S]{0,80}(?:л[её]гк|плевр)|pleural\s+effusion|fluid[\s\S]{0,35}(?:lung|pleur))/iu,terms:['pleural effusion','плевральн','выпот'],priority:3},
 {pattern:/тулярем|tular[ae]?emi|tularensis/iu,terms:['тулярем','tularemia','tularaemia','tularensis'],priority:3},
 {pattern:/пневмон|pneumoni/iu,terms:['пневмон','pneumonia'],priority:3},
 {pattern:/эндокардит|endocarditis/iu,terms:['эндокардит','endocarditis'],priority:3},
 {pattern:/менингит|meningitis/iu,terms:['менингит','meningitis'],priority:3},
 {pattern:/бруцелл|brucell/iu,terms:['бруцелл','brucellosis','brucella'],priority:3},
 {pattern:/лептоспир|leptospir/iu,terms:['лептоспир','leptospirosis','leptospira'],priority:3},
 {pattern:/боррели|болезн\S*\s+лайм|lyme|borrel/iu,terms:['боррели','лайм','lyme','borrelia','borreliosis'],priority:3},
 {pattern:/туберкул|tuberculos/iu,terms:['туберкул','tuberculosis'],priority:3},
 {pattern:/сибирск\S*\s+язв|anthrax/iu,terms:['сибирская язва','сибирской язвы','anthrax','bacillus anthracis'],priority:3},
 {pattern:/гепатит\S*\s+[cс]|hepatitis\s+c|\bhcv\b/iu,terms:['гепатит с','гепатита с','hepatitis c','hcv'],priority:3},
 {pattern:/фибрилляц\S*\s+предсерд|мерцательн\S*\s+аритми|atrial\s+fibrillation/iu,terms:['фибрилляц','мерцательн','atrial fibrillation'],priority:3},
 {pattern:/инфаркт|infarct/iu,terms:['инфаркт','infarction'],priority:3},
 {pattern:/стеноз|stenos/iu,terms:['стеноз','stenosis'],priority:3},
 {pattern:/диабет|diabet/iu,terms:['диабет','diabetes'],priority:3},
 {pattern:/плевр|pleur/iu,terms:['плевр','pleural']},
 {pattern:/выпот|effusion/iu,terms:['выпот','effusion']},
 {pattern:/сердц|сердеч|\bheart\b/iu,terms:['сердц','сердеч','heart']},
 {pattern:/л[её]гк|\blungs?\b/iu,terms:['лёгк','легк','lung','lungs']},
 {pattern:/п[её]чен|\bliver\b/iu,terms:['печен','печён','liver']},
 {pattern:/почк|kidney|renal/iu,terms:['почк','kidney','renal']},
 {pattern:/кров|\bblood\b/iu,terms:['кров','blood']},
 {pattern:/сосуд|vessel/iu,terms:['сосуд','vessel','vessels']},
 {pattern:/бактери|bacteri/iu,terms:['бактери','bacteria','bacterial'],priority:1},
 {pattern:/антибиот|антибактери|antibiotic|antimicrobial/iu,terms:['антибиот','антибактери','antibiotic','antimicrobial'],priority:1},
 {pattern:/(?:^|[^\p{L}])(?:экг|ecg|ekg)(?=$|[^\p{L}])/iu,terms:['экг','ecg','ekg','electrocardiogram'],priority:1},
];
const STOP=new Set(('что как какие какой какая для при это или нужно можно чтобы если чем когда врач пациента пациент есть в во на по из и с о об к у а не же ли от до без за ' +
 'the a an and or what how which to of in on for with is are this that from around investigate evaluation about does say says book books handbook guide source sources supplied excerpt excerpts ' +
 'лечение лечения лечении лечить лечению терапии терапия терапию тактика тактику тактике ведение ведения подход выбор данные данным сведения рекомендации рекомендаций рекомендовано лечение ' +
 'treatment treatments therapy therapies management manage diagnosis diagnostic diagnostics prevention prevent treating treat approach recommendations recommendation recommended information clinical question ' +
 'про пожалуйста расскажите покажите найдите поясни поясните болезнь болезни заболевания заболевание заболевании состояние состояния заболевание синдром симптомы symptom symptoms disease diseases condition conditions please should be considered when drug drugs ' +
 'диагностика диагностики диагностике профилактика профилактики обследование обследования план планы вопрос расскажи описать напиши найти найдите поиск книге книги книгу справочник руководстве руководства санфорд sanford ' +
 'функции функцию нарушение нарушении нарушением недостаточность недостаточности обследований изменилось динамика новое дальше следующий шаг пациентах ' +
 'table tables figure figures diagram diagrams illustration image images photo example without caption captions uncaptioned visual reference page pages ' +
 'таблица таблице таблицы рисунок рисунка изображение изображения иллюстрация иллюстрации пример странице страницы ' +
 'quel quelle quels quelles comment traitement thérapie prise charge le la les des de du dans pour avec sur un une et el los las del para con tratamiento terapia manejo qué cómo ' +
 'behandlung therapie für mit und tratamento tratamento terapêutica para como pengobatan terapi untuk dengan tedavi tedavisi için ve').split(/\s+/));
export function normalizeLibraryText(text:string){return text.normalize('NFKC').normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu,'$1').normalize('NFC').toLowerCase().replace(/\u00ad/g,'').replace(/([\p{L}])[-‐]\s*\n\s*([\p{L}])/gu,'$1$2').replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\s+/g,' ').trim();}
export function isLibraryNavigationText(content:string){
 return /^(?:\d+\s+)?(?:table of contents|contents|subject index|general index|index|оглавление|содержание|алфавитный указатель)(?:\s|$)/u.test(normalizeLibraryText(content).slice(0,200));
}
export function libraryQueryWords(query:string){return normalizeLibraryText(query).split(' ').filter(word=>word.length>=2&&!STOP.has(word)&&!/^(?:покаж|найд|расскаж|объясн|подскаж|рекоменд|использован|применени|клиническ|медицинск)/u.test(word)&&/\p{L}/u.test(word));}
function wordVariants(word:string){
 const terms=[word];
 if(/^[а-яё]+$/u.test(word)&&word.length>=6){const stem=word.replace(/(?:иями|иях|ами|ями|ии|ию|ия|ий|ие|ой|ам|ах|ых|ом|ей|и|ы|а|у|е)$/u,'');if(stem.length>=5&&stem!==word)terms.push(stem);}
 if(/^[a-z]+$/.test(word)&&word.length>=7){const stem=word.replace(/(?:ies|ing|es|s)$/,'');if(stem.length>=5&&stem!==word)terms.push(stem);}
 return terms;
}
export interface LibraryQueryPlan {groups:string[][];keywords:string[];visualRequest:boolean;requireAll:boolean}
export function libraryQueryPlan(query:string):LibraryQueryPlan{
 const words=libraryQueryWords(query);
 const recognized=SUBJECTS.filter(group=>group.pattern.test(query));
 const unknown=words.filter(word=>!recognized.some(group=>group.pattern.test(word)||group.terms.some(term=>normalizeLibraryText(term)===word)));
 // Specific conditions outrank broad helpers such as “antibiotic” or “ECG”.
 const highest=Math.max(0,...recognized.map(group=>group.priority??2),unknown.length?2:0);
 const groups=recognized.filter(group=>(group.priority??2)===highest).map(group=>[...group.terms]);
 if(highest===2)groups.push(...unknown.map(wordVariants));
 const keywords=[...new Set([...words,...recognized.flatMap(group=>group.terms),...words.flatMap(wordVariants)])];
 return {groups,keywords,requireAll:highest===2,visualRequest:/(?:diagram|figure|image|illustration|caption|диаграм|рисунк|изображени|иллюстрац)/iu.test(query)};
}
export function libraryTopicMatches(content:string,plan:LibraryQueryPlan){
 if(!plan.groups.length)return false;
 const words=normalizeLibraryText(content).split(' '),padded=' '+words.join(' ')+' ';
 const matches=plan.groups.map(group=>group.some(raw=>{
  const term=normalizeLibraryText(raw);if(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(term)&&term.length>=2)return normalizeLibraryText(content).includes(term);if(term.includes(' '))return padded.includes(' '+term+' ');
  return words.some(word=>word===term||term.length>=5&&word.startsWith(term));
 }));
 return plan.requireAll?matches.every(Boolean):matches.some(Boolean);
}
export function expandLibraryKeywords(words:string[],query:string):string[]{
 const terms=new Set([...words,...libraryQueryPlan(query).keywords]);
 if(/(?:жидкост|выпот)/i.test(query)&&/(?:л[её]гк|плевр)/i.test(query)){terms.add('pleural');terms.add('effusion');}
 if(/лечени|терапи|treatment|therapy/iu.test(query)){terms.add('treatment');terms.add('therapy');terms.add('лечени');}
 if(/внебольнич|community.acquired/iu.test(query))terms.add('community acquired');
 if(/нозокоми|госпитальн|hospital.acquired/iu.test(query)){terms.add('hospital acquired');terms.add('nosocomial');}
 return [...terms];
}
export function librarySemanticScore(similarity:number,min:number,max:number){
 if(!Number.isFinite(similarity)||similarity<0.55)return 0;
 return max>min?(similarity-min)/(max-min):Math.min(1,(similarity-0.5)/0.3);
}

/** Absolute similarity plus corpus contrast; a weak best hit is still a weak hit. */
export function confidentLibrarySemanticScores(scores:readonly number[]):boolean[]{
 const finite=scores.filter(Number.isFinite).sort((a,b)=>a-b);
 if(!finite.length)return scores.map(()=>false);
 const top=finite[finite.length-1],median=finite[Math.floor(finite.length/2)];
 const strong=top>=(finite.length<3?0.88:0.83)&&(finite.length<3||top-median>=.025);
 return scores.map(score=>strong&&Number.isFinite(score)&&score>=.83&&score>=top-.015);
}
