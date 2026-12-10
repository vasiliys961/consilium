'use client';
import {stationHelpSections,stationHelpTasks} from '@/lib/station-help';
import {useEffect,useRef} from 'react';
import {useWorkspaceLanguage} from './workspace-language';
import styles from './physician-help.module.css';
export function PhysicianHelp({open,onClose}:{open:boolean;onClose:()=>void}){
 const {t,language}=useWorkspaceLanguage();const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;if(!dialog)return;if(open&&!dialog.open)dialog.showModal();if(!open&&dialog.open)dialog.close();return()=>{if(dialog.open)dialog.close();};},[open]);
 return <dialog ref={ref} className={styles.dialog} aria-labelledby="physician-help-title" onCancel={event=>{event.preventDefault();onClose();}}>
  <header className={styles.dialogHeader}><div><h2 id="physician-help-title">{t('Инструкция для врача')}</h2><small>{t('Как задать вопрос, добавить файлы и получить ответ')}</small></div><button autoFocus type="button" onClick={onClose}>{t('Вернуться к работе')}</button></header>
  <div className={styles.body}>
   <p className={styles.intro}>{t('Для быстрого вопроса, протокола и самостоятельного инструмента случай не нужен. Для сложного разбора откройте клинический случай. Copilot находится в разделе помощи.')}</p>
   {stationHelpSections.map(item=><section className={styles.section} key={item.title}><h3>{t(item.title)}</h3><p>{item.en}{language!=='en'&&<><br/>{t(item.ru)}</>}</p></section>)}
   <a href="/help">{t('Инструкция для врача')} →</a>
  </div>
 </dialog>;
}
export function FirstCaseIntro({onStart,onHelp}:{onStart:()=>void;onHelp:()=>void}){
 const {t}=useWorkspaceLanguage();
 return <section className={styles.quick} aria-label={t('Первое знакомство')}><div className={styles.quickHeader}><div><h2>{t('Впервые в Concilium? Начните здесь')}</h2><p>{t('В клиническом случае собраны вопрос врача, исследования, результаты разбора и решение врача.')}</p><p>{t('Для быстрого вопроса, протокола и самостоятельного инструмента случай не нужен. Для сложного разбора откройте клинический случай. Copilot находится в разделе помощи.')}</p></div><button type="button" onClick={onHelp}>{t('Инструкция для врача')}</button></div><ol className={styles.steps}>{stationHelpTasks.map((step,i)=><li key={step.title}><strong><span className={styles.stepNumber}>{i+1}</span>{t(step.title)}</strong><p>{t(step.ru)}</p></li>)}</ol><div className={styles.quickLinks}><button type="button" onClick={onStart}>{t('Создать случай и начать')}</button><button type="button" onClick={onHelp}>{t('Как выбрать задачу и пользоваться помощником')}</button></div></section>;
}
export function CaseTabHint({text}:{text:string}){const {t}=useWorkspaceLanguage();return <p className={styles.hint}>{t(text)}</p>;}
