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
 const {t}=useWorkspaceLanguage(),pathname=usePathname(),router=useRouter();
 const [training,setTraining]=useState(false),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 useEffect(()=>{setTraining(/(?:^|;\s*)consilium-training=1(?:;|$)/.test(document.cookie));setReady(true);},[]);
 async function toggle(){setBusy(true);setError(false);try{await flushVault();document.cookie=`consilium-training=${training?'0':'1'}; Path=/; SameSite=Strict; Max-Age=31536000`;window.location.reload();}catch{setError(true);setBusy(false);}}
 async function tour(){setBusy(true);setError(false);try{await flushVault();storeTour({version:1,step:0});router.push(tourHref(0));}catch{setError(true);}finally{setBusy(false);}}
 if(!ready||pathname.startsWith('/phone/'))return null;
 return <details open={training||undefined} style={{maxWidth:1120,margin:'8px auto',padding:'8px 20px',border:'1px solid #b9cebf',borderRadius:8}}><summary>{t(training?'Учебная версия · Haiku 5.5':'Клиническая версия')}</summary><section aria-label={t('Режим приложения')} style={{maxWidth:1120,margin:'12px auto',padding:'12px 20px',border:'1px solid #b9cebf',borderRadius:12,background:training?'#fff7df':'#f7fbf8',color:'#173b2e'}}>
 <div style={{display:'flex',gap:16,alignItems:'center',justifyContent:'space-between',flexWrap:'wrap'}}><div><strong>{training?(t('Учебная версия · Haiku 5.5')):(t('Клиническая версия'))}</strong><div style={{fontSize:14}}>{t('Опция внутри вашей подписки · то же приложение и рабочие сценарии')}</div></div>
 <button type="button" disabled={busy} aria-pressed={training} onClick={()=>void toggle()}>{training?(t('Вернуться к клинической версии')):(t('Включить учебную версию · Haiku 5.5'))}</button></div>
 {error&&<p role="alert">{t('Не удалось сохранить изменения. Повторите переключение.')}</p>}
 {training&&<><p role="status">{t('Учебный режим включён для всего приложения. Поддерживаемые запросы к моделям выполняет только Haiku 5.5 через OpenRouter, без перехода на дорогие модели. Результаты помечаются как учебные.')}</p>
 <details><summary>{t('Как тренироваться · вымышленный пример')}</summary><ol>
 <li>{t('Создайте отдельный учебный случай. Не смешивайте тренировочные материалы с реальными случаями.')}</li>
 <li>{t('Пример для вопроса: «Вымышленный пациент, 45 лет. Кашель 3 дня, температура 37,8 °C. Сатурация, осмотр и анализы неизвестны. Какие сведения уточнить? Составь дифференциальный ряд и укажи признаки, требующие срочной оценки. Не придумывай отсутствующие данные».')}</li>
 <li>{t('Пройдите путь: материалы → вопрос → разбор → проверка источников → черновик документа. Сравните ответ с исходными данными и отметьте ошибки.')}</li>
 </ol><p>{t('Консилиум по вашему запросу здесь показывает разные перспективы одной Haiku, а не независимые модели. Старые внешние модули пока недоступны в учебном режиме. Учебные ответы требуют проверки врачом.')}</p>
 <button type="button" disabled={busy} onClick={()=>void tour()}>{t('Начать экскурсию по приложению')}</button></details></>}
 </section>{!training&&<GeminiModelChoice/>}</details>;
}
