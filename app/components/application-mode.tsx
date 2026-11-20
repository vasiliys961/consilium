'use client';
import {useEffect,useState} from 'react';
import {usePathname} from 'next/navigation';
import {useWorkspaceLanguage} from './workspace-language';
import {GeminiModelChoice} from './gemini-model-choice';
import {flushVault} from '@/lib/local-vault';
import {storeTour,tourHref} from '@/lib/guided-tour';
import {useRouter} from 'next/navigation';

/** One subscription, one workstation; the cookie scopes every supported server model request. */
export function ApplicationMode(){
 const {language}=useWorkspaceLanguage(),pathname=usePathname(),router=useRouter();
 const [training,setTraining]=useState(false),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const ru=language==='ru';
 useEffect(()=>{setTraining(/(?:^|;\s*)consilium-training=1(?:;|$)/.test(document.cookie));setReady(true);},[]);
 async function toggle(){setBusy(true);setError(false);try{await flushVault();document.cookie=`consilium-training=${training?'0':'1'}; Path=/; SameSite=Strict; Max-Age=31536000`;window.location.reload();}catch{setError(true);setBusy(false);}}
 async function tour(){setBusy(true);setError(false);try{await flushVault();storeTour({version:1,step:0});router.push(tourHref(0));}catch{setError(true);}finally{setBusy(false);}}
 if(!ready||pathname.startsWith('/phone/'))return null;
 return <><section aria-label={ru?'Режим приложения':'Application mode'} style={{maxWidth:1120,margin:'12px auto',padding:'12px 20px',border:'1px solid #b9cebf',borderRadius:12,background:training?'#fff7df':'#f7fbf8',color:'#173b2e'}}>
 <div style={{display:'flex',gap:16,alignItems:'center',justifyContent:'space-between',flexWrap:'wrap'}}><div><strong>{training?(ru?'Учебная версия · Haiku 5.5':'Learning version · Haiku 5.5'):(ru?'Клиническая версия':'Clinical version')}</strong><div style={{fontSize:14}}>{ru?'Опция внутри вашей подписки · то же приложение и рабочие сценарии':'An option within your subscription · the same application and workflows'}</div></div>
 <button type="button" disabled={busy} aria-pressed={training} onClick={()=>void toggle()}>{training?(ru?'Вернуться к клинической версии':'Return to clinical version'):(ru?'Включить учебную версию · Haiku 5.5':'Enable learning version · Haiku 5.5')}</button></div>
 {error&&<p role="alert">{ru?'Не удалось сохранить изменения. Повторите переключение.':'Changes could not be saved. Please try again.'}</p>}
 {training&&<><p role="status">{ru?'Учебный режим включён для всего приложения. Поддерживаемые запросы к моделям выполняет только Haiku 5.5 через OpenRouter, без перехода на дорогие модели. Результаты помечаются как учебные.':'Learning mode is active across the application. Supported model requests use only Haiku 5.5 through OpenRouter, without switching to expensive models. Outputs are marked as training material.'}</p>
 <details><summary>{ru?'Как тренироваться · вымышленный пример':'How to practise · fictional example'}</summary><ol>
 <li>{ru?'Создайте отдельный учебный случай. Не смешивайте тренировочные материалы с реальными случаями.':'Create a separate learning case. Keep practice materials separate from real cases.'}</li>
 <li>{ru?'Пример для вопроса: «Вымышленный пациент, 45 лет. Кашель 3 дня, температура 37,8 °C. Сатурация, осмотр и анализы неизвестны. Какие сведения уточнить? Составь дифференциальный ряд и укажи признаки, требующие срочной оценки. Не придумывай отсутствующие данные».':'Example question: “Fictional patient, 45 years old. Cough for 3 days, temperature 37.8 °C. Oxygen saturation, examination and tests are unknown. What should be clarified? Give a differential and signs requiring urgent assessment. Do not invent missing data.”'}</li>
 <li>{ru?'Пройдите путь: материалы → вопрос → разбор → проверка источников → черновик документа. Сравните ответ с исходными данными и отметьте ошибки.':'Practise the workflow: materials → question → analysis → source review → document draft. Compare the answer with the supplied facts and identify mistakes.'}</li>
 </ol><p>{ru?'Консилиум по вашему запросу здесь показывает разные перспективы одной Haiku, а не независимые модели. Старые внешние модули пока недоступны в учебном режиме. Учебные ответы требуют проверки врачом.':'An explicitly requested council presents perspectives from one Haiku model, rather than independent models. Legacy external modules are currently unavailable in learning mode. Training answers require physician review.'}</p>
 <button type="button" disabled={busy} onClick={()=>void tour()}>{ru?'Начать экскурсию по приложению':'Start the application tour'}</button></details></>}
 </section>{!training&&<GeminiModelChoice/>}</>;
}
