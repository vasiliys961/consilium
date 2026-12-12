'use client';
import {workspaceText} from '@/lib/workspace-i18n';
import {useEffect,useRef,useState} from 'react';
import {getAllDocuments,getDocumentSourceFile,checkLibraryFolderSource,type LibraryDocument} from '@/lib/library-db';
import {getBookVisualRegions} from '@/lib/library-visual-db';
import {embedBookImage} from '@/lib/visual-embeddings';
import {rankVisualRegions} from '@/lib/library-retrieval';
import {renderLibraryPdfPage} from '@/lib/library-import';
import {requestAnalysis} from '@/lib/analysis-stream';
import {traceCsv} from '@/packages/ecg/inspect';
import type {CaseFile} from '@/lib/conductor';
import type {Locale} from '@/lib/locale';

function surface(width:number,height:number){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvas unavailable');
  ctx.fillStyle='white';ctx.fillRect(0,0,width,height);
  ctx.fillStyle='black';
  return {canvas,ctx};
}

function tracing(file:CaseFile){
  if(file.image)return file.image;
  const wave=traceCsv(file.text??'');
  if(!wave)return null;
  const {canvas,ctx}=surface(1200,840);
  const leads=Object.entries(wave.leads);
  let peak=0;
  for(const [,samples] of leads)for(const n of samples)peak=Math.max(peak,Math.abs(n));
  if(!peak)return null;
  ctx.font='18px sans-serif';ctx.lineWidth=1.3;
  leads.forEach(([name,samples],i)=>{
    const y=35+70*i;
    ctx.fillText(name,5,y);ctx.beginPath();
    samples.forEach((n,j)=>{
      const x=50+1140*j/Math.max(1,samples.length-1),v=y-30*n/peak;
      if(j)ctx.lineTo(x,v);else ctx.moveTo(x,v);
    });
    ctx.stroke();
  });
  return canvas.toDataURL('image/png');
}

async function pairedImage(patient:string,page:string,pageNo:number,bounds:[number,number,number,number]){
  const images=await Promise.all([patient,page].map(async src=>{
    const img=new Image();img.src=src;await img.decode();return img;
  }));
  const {canvas,ctx}=surface(1800,1260);
  images.forEach((img,i)=>{
    const [x,y,w,h]=i?bounds:[0,0,1,1];
    const width=img.width*w,height=img.height*h;
    const scale=Math.min(880/width,1190/height);
    ctx.font='bold 24px sans-serif';ctx.fillText(i?'ATLAS  |  PDF '+pageNo:'PATIENT ECG',10+900*i,34);
    ctx.drawImage(img,img.width*x,img.height*y,width,height,10+i*900,52,width*scale,height*scale);
  });
  return canvas.toDataURL('image/jpeg',.86);
}

export async function findEcgAtlasReference(file: CaseFile, documentId: string, signal: AbortSignal) {
  const book = (await getAllDocuments()).find(doc => doc.id === documentId && /\.pdf$/i.test(doc.name));
  if (!book) return;
  if (book.storage === 'folder' && ['modified', 'unavailable'].includes(await checkLibraryFolderSource(book)))
    throw new Error('Подключите актуальный PDF атласа в библиотеке.');
  const regions = await getBookVisualRegions(book.id);
  if (!regions.length) throw new Error('Откройте атлас в библиотеке и запустите индекс иллюстраций.');
  const patient = tracing(file);
  if (!patient) throw new Error('Не удалось построить кривую для поиска в атласе.');
  signal.throwIfAborted();
  const match = rankVisualRegions(regions, await embedBookImage(patient), 1)[0];
  signal.throwIfAborted();
  if (!match) throw new Error('Среди индексированных рисунков похожий фрагмент не найден.');
  const source = await getDocumentSourceFile(book.id);
  if (!source) throw new Error('Исходный PDF атласа недоступен.');
  const page = match.region.pageId;
  const rendered = await renderLibraryPdfPage(source, page);
  const image = await pairedImage(patient, rendered.image, page, match.region.bounds);
  signal.throwIfAborted();
  return {
    name: 'ecg-atlas-comparison.jpg',
    image,
    text: 'Candidate for visual comparison: patient ECG on the left, atlas crop on the right. Assess whether the reference actually shows an ECG. Describe visible differences and similarities only when the traces are legible. Never infer the patient diagnosis from the reference label or measure from this resized image.',
    librarySource: {documentId, chunkId: match.region.id, title: book.name, page},
  } satisfies CaseFile;
}

export function EcgAtlas({book,files,locale,training=false,disabled=false}:{book:LibraryDocument;files:CaseFile[];locale:Locale;training?:boolean;disabled?:boolean}){
  const t=(r:string,_e:string)=>workspaceText(locale==='ms'?'en':locale,r);
  const inputs=files.filter(f=>f.image||(/\.csv$/i.test(f.name)&&f.text&&/(?:^|,)\s*(?:aVR|V1)\s*(?:,|$)/im.test(f.text.slice(0,800))));
  const [key,setKey]=useState('');
  const [status,setStatus]=useState(''),[view,setView]=useState<{src:string;title:string}|null>(null);
  const [answer,setAnswer]=useState(''),[busy,setBusy]=useState(false),controller=useRef<AbortController|null>(null);
  useEffect(()=>()=>controller.current?.abort(),[]);
  const input=inputs.find(f=>(f.sha256||f.name)===key)??inputs[0];
  async function compare(){
    if(!input||disabled||controller.current)return;
    const run=new AbortController();controller.current=run;
    setBusy(true);setView(null);setAnswer('');
    try{
      setStatus(t('Ищем похожий рисунок в атласе…','Searching atlas figures…'));
      const reference = await findEcgAtlasReference(input, book.id, run.signal);
      if (!reference) throw new Error(t('Атлас недоступен.','Atlas unavailable.'));
      const image = reference.image;
      setView({src:image,title:book.name+' · PDF '+reference.librarySource.page});
      setStatus(t('Сопоставляем признаки…','Comparing features…'));
      const body: Parameters<typeof requestAnalysis>[0]={analysisMode:training?'training':'clinical',locale,task:'interpret' as const,externalSearch:false,retain:false,
        text:'Compare the two labeled panels. Left is the patient ECG; right is an atlas reference page. The automatically retrieved example may be irrelevant. Name the visible leads and specific similarities and differences. If no convincing correspondence or illegible, say so. Never transfer a reference diagnosis to the patient. Do not measure intervals or amplitudes from the resized panels.',
        files:[{name:'ecg-atlas-comparison.jpg',image,imageProfile:'ecg' as const}]};
      const result=await requestAnalysis(body,{signal:run.signal});
      if(result.clinicalDraft!=='generated')throw Error(t('Сравнение не завершено.','Comparison incomplete.'));
      setAnswer(result.draft.summary);setStatus('');
    }catch(e){if(!run.signal.aborted)setStatus(e instanceof Error?e.message:t('Сравнение недоступно.','Comparison unavailable.'));}
    finally{controller.current=null;if(!run.signal.aborted)setBusy(false);}
  }
  if(!inputs.length||!/\.pdf$/i.test(book.name))return null;
  return <details><summary>{t('Сравнить ЭКГ с атласом','Compare ECG with an atlas')}</summary>
    {inputs.length>1&&<label>{t('Запись ЭКГ','ECG recording')}<select disabled={busy||disabled} value={input.sha256||input.name} onChange={e=>{setKey(e.target.value);setView(null);setAnswer('');setStatus('');}}>{inputs.map(f=><option key={f.sha256||f.name} value={f.sha256||f.name}>{f.name}</option>)}</select></label>}
    <button disabled={busy||disabled} onClick={()=>void compare()}>{t('Найти пример и сравнить','Find example and compare')}</button>
    {!book.imagesIndexed&&<small>{t('Поиск охватывает проиндексированные страницы.','Search covers indexed pages.')}</small>}
    <p role="status">{status}</p>{view&&<figure><img src={view.src} alt={t('Слева ЭКГ, справа страница атласа','ECG at left and reference page at right')} style={{width:'100%'}}/><figcaption>{view.title}</figcaption></figure>}
    {answer&&<p style={{whiteSpace:'pre-wrap'}}>{answer}</p>}
  </details>;
}
