import {CASE_FILE_LIMIT} from './case-material-limits.ts';
/** Read digital traces to the same bounded size as case intake; never truncate samples. */
export async function workbenchText(file:Pick<File,'name'|'type'|'size'|'text'>):Promise<string|null>{
 const lower=file.name.toLowerCase();
 const supported=/\.(csv|vcf|txt|xml|json)$/.test(lower)||file.type.startsWith('text/')||/csv|xml/.test(file.type);
 const limit=/\.(csv|xml)$/.test(lower)?CASE_FILE_LIMIT:200_000;
 return supported&&file.size<=limit?file.text():null;
}
