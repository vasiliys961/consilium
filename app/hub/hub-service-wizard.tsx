'use client';
import {useState} from 'react';
import type {HubService} from '@/packages/intelligence-hub/services';
import styles from './workbench.module.css';

export default function HubServiceWizard({service,language,onResult}:{service:HubService;language:string;onResult:()=>void}){
 const [step,setStep]=useState(0),[opened,setOpened]=useState(false),[access,setAccess]=useState(false);
 const ru=language==='ru';
 const headings=ru?['Открыть сервис','Войти или зарегистрироваться','Проверить доступ','Вернуть результат в Hub']:['Open the service','Sign in or register','Check access','Bring the result back to Hub'];
 const external=<a className={styles.primaryLink} href={service.url} target="_blank" rel="noreferrer" onClick={()=>setOpened(true)}>{ru?'Открыть':'Open'} {service.name} ↗</a>;
 return <section id="hub-service-guide" tabIndex={-1} className={styles.panel}>
  <h2>{ru?'Подключаем вместе':'Set up together'} · {service.name}</h2>
  <p role="status" aria-live="polite">{step+1} / 4 · {headings[step]}</p>
  {step===0&&<><p>{ru?'Сервис откроется в отдельной вкладке. Hub останется здесь: после каждого шага возвращайтесь в эту вкладку.':'The service opens in another tab. Keep Hub open and return here after each step.'}</p>{external}</>}
  {step===1&&<><p>{service.access==='open'?(ru?'Начните с открытого поиска. Если выбранная функция требует аккаунта, создайте его на сайте сервиса.':'Start with the public search. If the selected feature requires an account, register on the service website.'):(ru?'На сайте нажмите Sign in / Log in для входа или Sign up / Register для регистрации. Используйте свой аккаунт; сервис может попросить подтвердить почту, профессию или доступ от клиники.':'On the service website choose Sign in / Log in, or Sign up / Register. Use your own account; the service may require email, professional or clinic verification.')}</p><p>{ru?'Пароль, код подтверждения и оплату вводите только на сайте самого сервиса. Платная подписка оформляется отдельно по вашему выбору.':'Enter passwords, verification codes and payment details only on the service website. Any subscription is a separate choice.'}</p>{external}</>}
  {step===2&&<><p>{ru?'Попробуйте открыть нужную функцию с вымышленным примером без данных пациента. Если видите требование подписки или доступа от клиники, сначала решите этот вопрос в сервисе.':'Try the feature with a fictional example without patient data. Resolve any subscription or clinic access requirement with the service first.'}</p><a href={service.documentation} target="_blank" rel="noreferrer">{ru?'Официальные условия и инструкция':'Official instructions and access requirements'} ↗</a><p>{ru?'Hub не управляет страницей внешнего сайта и не может проверить вашу авторизацию там. Отметка ниже — ваша проверка доступа, а не подключение API.':'Hub cannot control the external webpage or inspect your login there. The check below records your own access check; it does not connect an API.'}</p><label><input type="checkbox" checked={access} onChange={event=>setAccess(event.target.checked)}/>{ru?'Я открыл нужную функцию и проверил доступ':'I opened the feature and checked access'}</label></>}
  {step===3&&<><p>{ru?'Скопируйте нужный текст или скачайте результат в сервисе. В Hub можно добавить текст, файл и ссылку на источник, затем проверить и внести их в выбранный клинический случай.':'Copy the text or download the result from the service. Add text, files and the source link in Hub, then review and transfer to the selected clinical case.'}</p><button type="button" onClick={onResult}>{ru?'Добавить полученный результат':'Add the result'}</button></>}
  <div className={styles.actions}><button type="button" disabled={step===0} onClick={()=>setStep(value=>value-1)}>{ru?'Назад':'Back'}</button><button type="button" disabled={step===3||(step===0&&!opened)||(step===2&&!access)} onClick={()=>setStep(value=>value+1)}>{ru?'Дальше':'Next'}</button></div>
 </section>;
}
