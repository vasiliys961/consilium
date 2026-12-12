/** Localize only application-generated locators; preserve real chapter titles verbatim. */
export function citationLocatorText(value:string|null|undefined,t:(text:string)=>string):string{
 const page=value?.match(/^(?:страница PDF|PDF page) (\d+)$/i);
 if(page)return t('Страница PDF')+' '+page[1];
 if(value==='Abstract only; full text not read')return t('Доступна только аннотация');
 return value??'';
}
