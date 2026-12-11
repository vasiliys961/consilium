'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CaseToolTarget } from '@/app/components/case-tool-target';
import { LanguageSwitcher } from '@/app/components/language-switcher';
import { useWorkspaceLanguage } from '@/app/components/workspace-language';
import { readCases, persistCaseHubImport, caseTitle, type ClinicalCase } from '@/lib/casebook';
import { confirmCaseModuleSaved } from '@/lib/case-module-window';
import { HUB_CATALOG } from '@/packages/intelligence-hub/catalog';
import { ecgExample, fhirExample } from '@/packages/intelligence-hub/fixtures';
import { hubText, type HubCopyKey } from '@/packages/intelligence-hub/i18n';
import { runHubImport } from '@/packages/intelligence-hub/module';
import { hubImportNote } from '@/packages/intelligence-hub/report';
import { HUB_MAX_BYTES, HubError, type HubCapabilityId, type HubResult } from '@/packages/intelligence-hub/types';
import HubResultView from './hub-result';
import styles from './hub.module.css';
type Loaded = {
    result: HubResult;
    sourceText: string;
    saved: boolean;
};
const help = (id: HubCapabilityId): HubCopyKey => id === 'ecg-csv' ? 'ecgHelp' : id === 'fhir-file' ? 'fhirHelp' : id === 'biomcp' ? 'biomcpHelp' : id === 'device' ? 'deviceHelp' : id === 'torchxrayvision' || id === 'lungmask' ? 'detectorHelp' : 'clinicHelp';
function download(name: string, text: string, type = 'application/json') {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function HubWorkspace() {
    const { language, ready } = useWorkspaceLanguage();
    const t = (key: HubCopyKey) => hubText(language, key);
    const [selected, setSelected] = useState<HubCapabilityId>('ecg-csv');
    const [filter, setFilter] = useState(''), [availability, setAvailability] = useState('all');
    const [caseId, setCaseId] = useState(''), [cases, setCases] = useState<ClinicalCase[]>([]);
    const [loaded, setLoaded] = useState<Loaded | null>(null), [busy, setBusy] = useState(false), [saving, setSaving] = useState(false);
    const [reviewed, setReviewed] = useState(false), [message, setMessage] = useState<HubCopyKey | null>(null);
    const controller = useRef<AbortController | null>(null);
    const capability = HUB_CATALOG.find(c => c.id === selected)!;
    const current = cases.find(c => c.id === caseId);
    const owner = cases.find(c => c.id === loaded?.result.caseId);
    const history = current?.hubImports ?? [];
    useEffect(() => {
        let active = true;
        void readCases(true).then(records => { if (active)
            setCases(records); }).catch(() => { if (active)
            setMessage('unknown'); });
        return () => { active = false; };
    }, [caseId]);
    useEffect(() => () => { controller.current?.abort(); }, []);
    useEffect(() => { setReviewed(false); }, [caseId]);
    async function importSource(source: File | {
        name: string;
        text: string;
    }, synthetic = false) {
        if (busy || saving)
            return;
        if (!synthetic && !caseId) {
            setMessage('chooseCase');
            return;
        }
        const originalCaseId = caseId || null;
        const operationId = crypto.randomUUID(), capabilityId = selected;
        const abort = new AbortController();
        controller.current = abort;
        setBusy(true);
        setMessage(null);
        try {
            if ('size' in source && (!source.size || source.size > HUB_MAX_BYTES))
                throw new HubError('too-large');
            const bytes = 'text' in source && typeof source.text === 'string' ? new TextEncoder().encode(source.text) : new Uint8Array(await (source as File).arrayBuffer());
            // Let the pending state paint before the bounded local parser begins.
            await new Promise<void>(resolve => setTimeout(resolve, 0));
            const result = await runHubImport({ operationId, caseId: originalCaseId, capabilityId, name: source.name, bytes, synthetic }, { signal: abort.signal });
            if (controller.current !== abort || abort.signal.aborted)
                return;
            setLoaded({ ...result, saved: false });
            setReviewed(false);
        }
        catch (error) {
            setMessage(error instanceof HubError && error.code === 'too-large' ? 'tooLarge' : error instanceof HubError && ['cancelled', 'timeout'].includes(error.code) ? 'stopped' : 'invalid');
        }
        finally {
            if (controller.current === abort) {
                setBusy(false);
                controller.current = null;
            }
        }
    }
    async function save() {
        if (!loaded?.result.caseId || !reviewed || saving)
            return;
        const captured = loaded;
        setSaving(true);
        setMessage(null);
        try {
            const updated = await persistCaseHubImport(captured.result, captured.sourceText, hubImportNote(captured.result, language));
            setCases(previous => previous.map(c => c.id === updated.id ? updated : c));
            setLoaded(previous => previous?.result.operationId === captured.result.operationId ? { ...previous, saved: true } : previous);
            confirmCaseModuleSaved(updated.id);
            setMessage('saved');
        }
        catch {
            setMessage('saveFailed');
        }
        finally {
            setSaving(false);
        }
    }
    function showHistory(result: HubResult) {
        const source = current?.files.find(file => file.sha256 === result.source.sha256);
        if (source?.text === undefined) {
            setMessage('unknown');
            return;
        }
        setLoaded({ result, sourceText: source.text, saved: true });
        setReviewed(false);
        setMessage(null);
    }
    const example = selected === 'ecg-csv' ? ecgExample : fhirExample;
    const matching = HUB_CATALOG.filter(c => (availability === 'all' || c.availability === availability) && `${t(c.id)} ${t(help(c.id))} ${c.formats.join(' ')}`.toLocaleLowerCase().includes(filter.toLocaleLowerCase()));
    if (!ready)
        return <main className={styles.page} aria-busy="true"><p role="status">…</p></main>;
    return <main className={styles.page} lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
    <div className={styles.toolbar}><Link href={caseId ? `/workspace?case=${encodeURIComponent(caseId)}` : '/workspace'}>{t('back')}</Link><LanguageSwitcher /></div>
    <header className={styles.header}><div><p className={styles.eyebrow}>DOCTOR OPUS</p><h1>Intelligence Hub</h1><p>{t('intro')}</p></div><span className={styles.localNotice}>{t('localOnly')}</span></header>
    <CaseToolTarget value={caseId} onChange={setCaseId} disabled={busy || saving}/>
    {!caseId && <p className={styles.notice}>{t('chooseCase')}</p>}
    <div className={styles.layout}><aside className={styles.catalog}>
      <h2>{t('catalog')}</h2><label>{t('search')}<input type="search" value={filter} onChange={event => setFilter(event.target.value)}/></label>
      <label>{t('status')}<select value={availability} onChange={event => setAvailability(event.target.value)}>{(['all', 'local', 'setup', 'planned'] as const).map(value => <option key={value} value={value}>{t(value)}</option>)}</select></label>
      <nav aria-label={t('catalog')}>{matching.map(c => <button type="button" className={styles.card} key={c.id} aria-pressed={selected === c.id} disabled={busy || saving} onClick={() => { setSelected(c.id); setMessage(null); }}><span className={styles.cardTitle}>{t(c.id)}</span><span className={`${styles.badge} ${c.availability === 'local' ? styles.available : ''}`}>{c.id==='biomcp'?'↗':t(c.availability)}</span></button>)}</nav>
      {!matching.length && <p>{t('notFound')}</p>}
    </aside><div className={styles.content}>
      <section className={styles.connection}><div className={styles.resultHeading}><h2>{t(selected)}</h2><span className={`${styles.badge} ${capability.availability === 'local' ? styles.available : ''}`}>{selected==='biomcp'?'↗':t(capability.availability)}</span></div><p>{t(help(selected))}</p>
        {selected==='biomcp'?<div className={styles.notice}><Link href={'/hub?service=biomcp'+(caseId?'&case='+encodeURIComponent(caseId):'')}>{t('biomcp')} →</Link></div>:capability.availability === 'local' ? <>
          <div className={styles.actions}><label className={styles.fileButton}>{t('file')}<input type="file" accept={selected === 'ecg-csv' ? '.csv,text/csv' : '.json,application/json'} disabled={busy || saving || !caseId} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file)
            void importSource(file); }}/></label><button type="button" disabled={busy || saving} onClick={() => void importSource(example(), true)}>{t('example')}</button><button type="button" className={styles.secondary} disabled={busy || saving} onClick={() => { const file = example(); download(file.name, file.text, selected === 'ecg-csv' ? 'text/csv' : 'application/json'); }}>{t('sampleDownload')}</button></div>
          {busy && <p role="status">{t('processing')} <button type="button" onClick={() => controller.current?.abort()}>{t('cancel')}</button></p>}
          <details><summary>{t('details')}</summary><p dir="ltr">{capability.formats.join(' · ')}</p>{selected === 'ecg-csv' && <code dir="ltr" className={styles.format}>time_ms,I,II,III,aVR,aVL,aVF,V1,V2,V3,V4,V5,V6</code>}<p>{t('notClinical')}</p></details>
        </> : <div className={styles.notice}><strong>{t(selected === 'torchxrayvision' || selected === 'lungmask' ? 'planned' : 'disconnected')}</strong><p>{t('endpoint')}</p></div>}
      </section>
      <p className={message === 'saved' ? styles.success : styles.message} role="status" aria-live="polite">{message ? t(message) : ''}</p>
      {loaded && <>
        <HubResultView result={loaded.result} language={language}/>
        <section className={styles.savePanel}>
          <p>{t('owner')}: {loaded.result.caseId ? <Link href={`/workspace?case=${encodeURIComponent(loaded.result.caseId)}`}>{owner ? caseTitle(owner, loaded.result.caseId) : loaded.result.caseId}</Link> : t('missing')}</p>
          {loaded.saved ? <p className={styles.success}>{t('saved')}</p> : <><p>{t('unsaved')}</p>{loaded.result.caseId && <label className={styles.check}><input type="checkbox" checked={reviewed} disabled={saving || busy} onChange={event => setReviewed(event.target.checked)}/>{t('reviewed')}</label>}</>}
          <div className={styles.actions}>{!loaded.saved && loaded.result.caseId && <button type="button" disabled={!reviewed || saving || busy} onClick={() => void save()}>{t(saving ? 'saving' : 'save')}</button>}<button type="button" className={styles.secondary} onClick={() => download(`hub-${loaded.result.operationId}.json`, JSON.stringify(loaded.result, null, 2))}>{t('export')}</button><button type="button" className={styles.secondary} onClick={() => download(loaded.result.source.name, loaded.sourceText, 'text/plain;charset=utf-8')}>{t('original')}</button></div>
        </section>
      </>}
      {caseId && <section className={styles.history}><h2>{t('history')}</h2>{history.length ? <ul>{[...history].reverse().map(result => <li key={result.operationId}><button className={styles.historyButton} type="button" disabled={busy || saving} onClick={() => showHistory(result)}><bdi>{result.source.name}</bdi><span>{t(result.capabilityId)} · {new Date(result.createdAt).toLocaleString(language)}</span></button></li>)}</ul> : <p>{t('emptyHistory')}</p>}</section>}
    </div></div>
  </main>;
}
