import { hubText, type HubCopyKey } from './i18n.ts';
import type { HubResult } from './types.ts';
/** Factual import note only. Values and units are copied, never converted or interpreted. */
export function hubImportNote(result: HubResult, language: string) {
    const t = (key: HubCopyKey) => hubText(language, key);
    const lines = [`Intelligence Hub · ${t('result')}`, result.synthetic ? t('synthetic') : '', t('noDiagnosis'), result.source.name, `SHA-256: ${result.source.sha256}`, `${t('owner')}: ${result.caseId ?? '—'}`];
    if (result.payload.kind === 'ecg') {
        const e = result.payload.ecg;
        lines.push(`${t('sampling')}: ${e.samplingRateHz} Hz`, `${t('samples')}: ${e.samples}`, `${t('duration')}: ${e.durationSeconds}`, `${e.leads.join(', ')} · ${e.unit}`);
    }
    else {
        lines.push(`${t('subject')}: ${result.payload.subjectReference}`);
        for (const o of result.payload.observations)
            lines.push(`${o.label}: ${o.comparator}${o.value} ${o.unit || o.unitCode || t('missing')} · ${t('status')}: ${o.status} · ${o.effective ?? t('missing')}\n${o.system} | ${o.code}\n${t('reference')}: ${o.referenceRanges.join(' | ') || t('missing')}`);
        if (result.warnings.some(w => !['not-diagnostic', 'synthetic'].includes(w)))
            lines.push(t('caution'));
    }
    return lines.filter(Boolean).join('\n');
}
