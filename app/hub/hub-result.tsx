'use client';
import { hubText, type HubCopyKey } from '@/packages/intelligence-hub/i18n';
import type { HubResult } from '@/packages/intelligence-hub/types';
import styles from './hub.module.css';
export default function HubResultView({ result, language }: {
    result: HubResult;
    language: string;
}) {
    const t = (key: HubCopyKey) => hubText(language, key);
    const ecg = result.payload.kind === 'ecg' ? result.payload.ecg : null;
    let path = '';
    if (ecg?.preview.length) {
        const max = Math.max(...ecg.preview.map(p => Math.abs(p.value)), 0.1);
        const start = ecg.preview[0].timeMs, end = ecg.preview[ecg.preview.length - 1].timeMs;
        path = ecg.preview.map((p, i) => `${i ? 'L' : 'M'}${((p.timeMs - start) / Math.max(end - start, 1) * 700).toFixed(2)},${(65 - p.value / max * 48).toFixed(2)}`).join(' ');
    }
    return <section className={styles.result} aria-label={t('result')}>
    <div className={styles.resultHeading}><h2>{t('result')}</h2><span className={styles.badge}>{t(result.capabilityId)}</span></div>
    {result.synthetic && <p className={styles.warning}>{t('synthetic')}</p>}
    <p>{t('noDiagnosis')}</p>
    {ecg ? <>
      <dl className={styles.metrics}>
        <div><dt>{t('sampling')}</dt><dd>{ecg.samplingRateHz} Hz</dd></div>
        <div><dt>{t('samples')}</dt><dd>{ecg.samples}</dd></div>
        <div><dt>{t('duration')}</dt><dd>{Number(ecg.durationSeconds.toFixed(5))}</dd></div>
      </dl>
      <p dir="ltr">{ecg.leads.join(' · ')} · {ecg.unit}</p>
      <figure className={styles.wave}><svg viewBox="0 0 700 130" role="img" aria-label={`${t('preview')} · ${ecg.previewLead}`}><path d="M0 65H700" stroke="#d5e5e0"/><path d={path} fill="none" stroke="#167060" strokeWidth="1.8"/></svg><figcaption>{t('preview')} · {ecg.previewLead}</figcaption></figure>
    </> : result.payload.kind === 'observations' ? <>
      <p>{t('subject')}: <bdi>{result.payload.subjectReference}</bdi></p>
      {result.warnings.some(w => !['not-diagnostic', 'synthetic'].includes(w)) && <p className={styles.warning}>{t('caution')}</p>}
      <div className={styles.observations}>{result.payload.observations.map((o, index) => <article key={o.id ?? index}>
        <h3>{o.label}</h3><p className={styles.observationValue}><bdi>{o.comparator}{o.value} {o.unit || o.unitCode || t('missing')}</bdi></p>
        <p>{t('status')}: <bdi>{o.status}</bdi>{o.effective && <> · <bdi>{o.effective}</bdi></>}</p>
        <p>{t('reference')}: <bdi>{o.referenceRanges.join(' | ') || t('missing')}</bdi></p>
        <details><summary>{t('details')}</summary><p dir="ltr">{o.system} · {o.code}</p><p dir="ltr">{o.unitSystem} · {o.unitCode}</p></details>
      </article>)}</div>
    </> : null}
    <details className={styles.provenance}><summary>{t('details')}</summary><p><bdi>{result.source.name}</bdi> · {result.source.bytes} B</p><p dir="ltr">SHA-256: {result.source.sha256}</p><p dir="ltr">{result.capabilityId} · {result.adapterVersion} · {result.createdAt}</p><p>{t('notClinical')}</p></details>
  </section>;
}
