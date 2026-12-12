'use client';
import {confirmCaseModuleSaved} from '@/lib/case-module-window';

import Link from 'next/link';
import {useState} from 'react';
import {CaseToolTarget} from '@/app/components/case-tool-target';
import {attachCaseDrugLabels} from '@/lib/casebook';
import type {DrugLabelSelection} from '@/lib/drug-labels';
import {DrugLabelPicker} from '@/app/components/drug-label-picker';
import {DrugInteractionChecker} from '@/app/components/drug-interaction-checker';
import {useWorkspaceLanguage} from '@/app/components/workspace-language';
import styles from '@/app/components/privacy.module.css';

export default function DrugLabelsPage(){
  const {t}=useWorkspaceLanguage();
  const [caseId,setCaseId]=useState('');
  const [labels,setLabels]=useState<DrugLabelSelection[]>([]);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState('');
  async function attach(){
    if(!caseId||!labels.length||saving)return;
    setSaving(true);setNotice('');
    try{
      await attachCaseDrugLabels(caseId,labels);
      confirmCaseModuleSaved(caseId);
      setLabels([]);setNotice(t('Инструкции добавлены в выбранный случай.'));
    }catch{setNotice(t('Не удалось добавить инструкции. Проверьте, что случай открыт и в нём не больше четырёх инструкций.'));}
    finally{setSaving(false);}
  }
  return <main className={styles.vault}>
    <Link href="/">← {t('Главная')}</Link>
    <p><Link href="/drug-checker">{t('Открыть самостоятельную проверку лекарств')} ↗</Link></p><DrugInteractionChecker/>
    <CaseToolTarget value={caseId} onChange={setCaseId} disabled={saving}/>
    <DrugLabelPicker selected={labels} onChange={setLabels} disabled={saving}/>
    <button type="button" disabled={!caseId||!labels.length||saving} onClick={()=>void attach()}>{t('Добавить выбранные инструкции в случай')}</button>
    {notice&&<p role="status">{t(notice)}</p>}
  </main>;
}
