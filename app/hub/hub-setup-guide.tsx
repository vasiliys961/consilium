import { hubSetupGuide } from '@/packages/intelligence-hub/setup-guide-copy';
import styles from './workbench.module.css';
export default function HubSetupGuide({language,onAction,message}:{language:string;onAction:(index:number)=>void;message:string}) {
 const t=hubSetupGuide(language);
 return <section className={styles.panel}><h2>{t[0]}</h2><p>{t[1]}</p>
 <div className={styles.actions}>{t.slice(13,16).map((question,index)=><button type="button" className={styles.secondary} key={question} onClick={()=>onAction(index)}>{question}</button>)}</div>
 <p role="status" aria-live="polite">{message}</p>
 <ul>{t.slice(3,6).map(text=><li key={text}>{text}</li>)}</ul>
 <details><summary>{t[2]}</summary><ol>{t.slice(6,12).map(text=><li key={text}><p>{text.replace(/^[0-9١-٦]+\.\s*/, '')}</p></li>)}</ol><p>{t[12]}</p></details></section>;
}
