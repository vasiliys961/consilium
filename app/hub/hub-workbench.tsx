'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LanguageSwitcher } from '@/app/components/language-switcher';
import { CaseToolTarget } from '@/app/components/case-tool-target';
import { useWorkspaceLanguage } from '@/app/components/workspace-language';
import { prepareChatSend } from '@/lib/privacy-client';
import { cleanChatText } from '@/lib/privacy-chat';
import { hubContainsCredential } from '@/lib/hub-assistant-guard';
import { persistCaseHubExternalResult, readCases, type ClinicalCase } from '@/lib/casebook';
import { confirmCaseModuleSaved } from '@/lib/case-module-window';
import { HUB_SERVICES, HF_SETUP_LINKS, DEVICE_FAMILIES, deviceSteps, hubDeviceEnvironment, recommendHubServices, recommendHubDevice, hubService, type HubServiceId, type HubTask, type DeviceFamily } from '@/packages/intelligence-hub/services';
import { bindHubResult, parseHubTransfer, validateHubExternalResult, HUB_EXTERNAL_LIMIT, type HubExternalResult } from '@/packages/intelligence-hub/external-result';
import { hubWorkspaceText, type WorkspaceCopyKey } from '@/packages/intelligence-hub/workspace-copy';
import type { Reference, SearchReply } from '@/lib/reference-types';
import styles from './workbench.module.css';
import HubBioMcpSearch from './hub-biomcp-search';
import HubDeviceBridge from './hub-device-bridge';
import HubServiceWizard from './hub-service-wizard';
import HubSetupGuide from './hub-setup-guide';
import { hubSetupGuide } from '@/packages/intelligence-hub/setup-guide-copy';
type Section = 'services' | 'devices' | 'results';
type SerialPort = {
    getInfo(): {
        usbVendorId?: number;
        usbProductId?: number;
    };
};
type DeviceNavigator = Navigator & {
    serial?: {
        requestPort(): Promise<SerialPort>;
    };
    usb?: {
        requestDevice(options: {
            filters: unknown[];
        }): Promise<{
            vendorId: number;
            productId: number;
        }>;
    };
};
const taskKeys: readonly HubTask[] = ['evidence', 'guidance', 'documentation', 'calculators', 'interactions', 'ecgAnalysis', 'skin', 'imaging', 'genetics', 'medicines'];
function download(name: string, data: unknown) { const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
export default function HubWorkbench({ standalone = false }: {
    standalone?: boolean;
}) {
    const { language, ready,t:stationText } = useWorkspaceLanguage();
    const guideCopy = hubSetupGuide(language);
    const [guideActionId,setGuideActionId] = useState<number|null>(null);
    const t = (key: WorkspaceCopyKey) => hubWorkspaceText(language, key);
    const [section, setSection] = useState<Section>('services'), [caseId, setCaseId] = useState(''), [cases, setCases] = useState<ClinicalCase[]>([]);
    const [query, setQuery] = useState(''), [filter, setFilter] = useState(''), [task, setTask] = useState<HubTask | 'all'>('all');
    const [selected, setSelected] = useState<HubServiceId>('amboss'), [recommended, setRecommended] = useState<HubServiceId[]>([]);
    const [ai, setAi] = useState(false), [reply, setReply] = useState(''), [busy, setBusy] = useState(false), [notice, setNotice] = useState<WorkspaceCopyKey | null>(null);
    const [family, setFamily] = useState<DeviceFamily>('ecg'), [deviceModel, setDeviceModel] = useState(''), [step, setStep] = useState(0), [marks, setMarks] = useState<string[]>([]), [environment, setEnvironment] = useState<ReturnType<typeof hubDeviceEnvironment> | null>(null);
    const [key, setKey] = useState(''), [keyStatus, setKeyStatus] = useState<WorkspaceCopyKey | null>(null);
    const [topic, setTopic] = useState(''), [searchConsent, setSearchConsent] = useState(false), [references, setReferences] = useState<Reference[]>([]);
    const [draft, setDraft] = useState<HubExternalResult | null>(null), [reviewed, setReviewed] = useState(false), [saved, setSaved] = useState(false);
    const controller = useRef<AbortController | null>(null);
    const resultState = useRef({draft,saved});resultState.current={draft,saved};
    const chooseCase = useCallback((id: string) => { setCaseId(id); setReviewed(false); }, []);
    const service = hubService(selected)!;
    const steps = deviceSteps(family);
    const currentStep = steps[Math.min(step, steps.length - 1)] as WorkspaceCopyKey;
    const capturedCase = draft?.caseId ?? caseId;
    const owner = cases.find(c => c.id === capturedCase);
    useEffect(() => { setEnvironment(hubDeviceEnvironment({ isSecureContext: window.isSecureContext, navigator })); return () => controller.current?.abort(); }, []);
    useEffect(() => { if (!standalone) {
        const id = new URLSearchParams(window.location.search).get('case');
        if (id)
            setCaseId(id);
        const source=new URLSearchParams(window.location.search).get('service');if(source&&hubService(source))setSelected(source as HubServiceId);
    } }, [standalone]);
    useEffect(() => { if (standalone)
        return; let active = true; void readCases(true).then(values => { if (active)
        setCases(values); }).catch(() => { if (active)
        setNotice('failed'); }); return () => { active = false; }; }, [standalone, caseId, saved]);
    function edit(changes: Partial<HubExternalResult>) { setSaved(false); setReviewed(false); setDraft(previous => ({ ...((saved ? null : previous) ?? { version: 1, id: crypto.randomUUID(), caseId: standalone ? null : caseId || null, serviceId: selected, sourceUrl: service.url, title: '', text: '', files: [], createdAt: new Date().toISOString() }), ...changes })); }
    function beginResult(changes: Partial<HubExternalResult>) {
        setSection('results');
        if (draft && !saved && (draft.text.trim() || draft.files.length)) {
            setNotice('draftPending');
            return;
        }
        setDraft({ version: 1, id: crypto.randomUUID(), caseId: standalone ? null : caseId || null, serviceId: selected, sourceUrl: service.url, title: '', text: '', files: [], createdAt: new Date().toISOString(), ...changes });
        setReviewed(false);
        setSaved(false);
        setNotice(null);
    }
    function acceptConnectionResult(result:HubExternalResult):boolean {
        const previous=resultState.current;
        if(previous.draft&&!previous.saved&&(previous.draft.text.trim()||previous.draft.files.length)){setNotice('draftPending');return false;}
        setDraft(result);setReviewed(false);setSaved(false);setNotice(null);setSection('results');return true;
    }
    function reveal(id:string) { requestAnimationFrame(()=>{const target=document.getElementById(id);target?.focus({preventScroll:true});target?.scrollIntoView({block:'start'});}); }
    function guideAction(index:number) {
        setGuideActionId(index);
        if(index===1){reveal('hub-question');return;}
        setSection('services');
        if(index===0){setFilter('');setTask('all');reveal('hub-service-catalog');}
        else reveal('hub-service-guide');
    }
    async function suggest() {
        if (!query.trim() || busy)
            return;
        setNotice(null);
        setReply('');
        const device = recommendHubDevice(query);
        const wantsDevice = Boolean(device) || /прибор|устройств|device/i.test(query);
        const ids = wantsDevice ? [] : recommendHubServices(query);
        setRecommended(ids);
        if(!wantsDevice)setSection('services');
        if (ids[0])
            setSelected(ids[0]);
        if (wantsDevice) {
            setSection('devices');
            if (device) {
                setFamily(device);
                setStep(0);
                setMarks([]);
            }
        }
        if (!ai) {
            setNotice('localGuide');
            return;
        }
        if (hubContainsCredential(query)) {
            setNotice('aiNotice');
            return;
        }
        const abort = new AbortController();
        controller.current = abort;
        setBusy(true);
        try {
            const reviewed = await prepareChatSend({ text: cleanChatText(query).text + '\nSelected service: ' + selected, locale: language, externalSearch: false }, abort.signal);
            const response = await fetch('/api/hub/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reviewed, allowAi: true }), signal: abort.signal });
            const value = await response.json();
            if (!response.ok || !value.usedModel)
                throw Error();
            if (typeof value.message !== 'string' || !Array.isArray(value.services))
                throw Error();
            setReply(value.message);
            const matched = value.services.filter((id: string) => hubService(id)) as HubServiceId[];
            setRecommended(matched);
            if (matched[0])
                setSelected(matched[0]);
            if (value.device)
                setSection('devices');
        }
        catch {
            if (!abort.signal.aborted)
                setNotice('aiUnavailable');
        }
        finally {
            setBusy(false);
            controller.current = null;
        }
    }
    async function checkKey() {
        if (!key || busy)
            return;
        setBusy(true);
        setKeyStatus(null);
        try {
            const response = await fetch('/api/hub/connections/huggingface', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: key, consent: true }) });
            const value = await response.json();
            if (!response.ok || !value.identityVerified)
                throw Error();
            setKeyStatus('keyOk');
        }
        catch {
            setKeyStatus('failed');
        }
        finally {
            setKey('');
            setBusy(false);
        }
    }
    async function chooseDevice() {
        try {
            const nav = navigator as DeviceNavigator;
            if (nav.serial) {
                await nav.serial.requestPort();
            }
            else if (nav.usb) {
                await nav.usb.requestDevice({ filters: [] });
            }
            else {
                setNotice('unavailableDevice');
                return;
            }
            setNotice('selectedDevice');
        }
        catch {
            setNotice('failed');
        }
    }
    async function search() {
        if (!searchConsent || !topic.trim() || busy || hubContainsCredential(topic))
            return;
        const abort = new AbortController();
        controller.current = abort;
        setBusy(true);
        setReferences([]);
        setNotice(null);
        try {
            const response = await fetch('/api/reference-search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: topic, source: 'europepmc' }), signal: abort.signal });
            const value = await response.json() as SearchReply;
            if (!response.ok || !Array.isArray(value.results) || value.failures.length)
                throw Error();
            setReferences(value.results);
        }
        catch {
            if (!abort.signal.aborted)
                setNotice('failed');
        }
        finally {
            setBusy(false);
            controller.current = null;
        }
    }
    async function attach(files: FileList | null) {
        if (!files || busy)
            return;
        const initial = draft ?? { version: 1 as const, id: crypto.randomUUID(), caseId: standalone ? null : caseId || null, serviceId: selected, sourceUrl: service.url, title: '', text: '', files: [], createdAt: new Date().toISOString() };
        setBusy(true);
        setNotice(null);
        try {
            if (files.length + initial.files.length > 8)
                throw Error();
            let total = initial.files.reduce((n, f) => n + (f.bytes ?? 0), 0);
            const incoming = [];
            for (const file of Array.from(files)) {
                total += file.size;
                if (!file.size || total > HUB_EXTERNAL_LIMIT || !/^.+\.(pdf|txt|md|csv|json|xml|dcm|dicom|zip|png|jpe?g|webp)$/i.test(file.name))
                    throw Error();
                const bytes = new Uint8Array(await file.arrayBuffer());
                const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x => x.toString(16).padStart(2, '0')).join('');
                let raw = '';
                for (let i = 0; i < bytes.length; i += 0x8000)
                    raw += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
                const binary = btoa(raw);
                const text = /\.(txt|md|csv|json|xml)$/i.test(file.name) ? new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) : undefined;
                const image = /\.(png|jpe?g|webp)$/i.test(file.name) ? `data:image/${/\.png$/i.test(file.name) ? 'png' : /\.webp$/i.test(file.name) ? 'webp' : 'jpeg'};base64,${binary}` : undefined;
                incoming.push({ name: file.name, bytes: file.size, sha256: hash, binary, ...(text === undefined ? {} : { text }), ...(image ? { image } : {}) });
            }
            setDraft({ ...initial, files: [...initial.files, ...incoming] });
            setReviewed(false);
            setSaved(false);
        }
        catch {
            setNotice('failed');
        }
        finally {
            setBusy(false);
        }
    }
    async function save() {
        if (!draft || !reviewed || !capturedCase || standalone)
            return;
        setBusy(true);
        setNotice(null);
        try {
            const bound = bindHubResult(draft, capturedCase);
            await persistCaseHubExternalResult(bound, [t('results'), bound.title, bound.sourceUrl, bound.text, t('reviewed')].join('\n'));
            setDraft(bound);
            setSaved(true);
            setNotice('saved');
            confirmCaseModuleSaved(capturedCase);
        }
        catch {
            setNotice('failed');
        }
        finally {
            setBusy(false);
        }
    }
    const matches = HUB_SERVICES.filter(s => (task === 'all' || s.task === task) && `${s.name} ${t(s.task)}`.toLowerCase().includes(filter.toLowerCase()));
    if (!ready)
        return <main className={styles.page} aria-busy="true">…</main>;
    return <main className={styles.page} lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
  <div className={styles.toolbar}><Link href={standalone ? '/hub' : '/workspace'}>Doctor Opus</Link><div><Link href={standalone ? '/hub' : '/hub/standalone'} target={standalone ? '_self' : '_blank'} rel="noreferrer">{t(standalone ? 'module' : 'standalone')}</Link><LanguageSwitcher /></div></div>
  <header className={styles.header}><p>OPUS HUB</p><h1>{guideCopy[19]}</h1><p>{t('subtitle')}</p></header>
  {standalone && <p className={styles.notice}>{t('standaloneNote')}</p>}
  <section className={styles.assistant}><h2>{t('assistant')}</h2><label>{t('question')}<textarea id="hub-question" rows={2} maxLength={4000} value={query} disabled={busy} onChange={event => setQuery(event.target.value)}/></label><div className={styles.actions}><button disabled={busy || !query.trim()} onClick={() => void suggest()}>{t(busy ? 'preparing' : 'propose')}</button><label className={styles.check}><input type="checkbox" checked={ai} disabled={busy} onChange={event => setAi(event.target.checked)}/>{t('ai')}</label></div><p>{t('aiNotice')}</p>{reply && <p className={styles.reply}>{reply}</p>}{recommended.length > 0 && <div className={styles.actions}>{recommended.map(id => <button type="button" className={styles.secondary} key={id} onClick={() => { setSelected(id); setSection('services');reveal('hub-service-guide'); }}>{hubService(id)!.name}</button>)}</div>}</section>
  <HubSetupGuide language={language} onAction={guideAction} message={guideActionId===null?'':guideCopy[16+guideActionId]} />
  <nav className={styles.tabs} aria-label="Opus Hub">{(['services', 'devices', 'results'] as const).map(id => <button type="button" key={id} aria-pressed={section === id} onClick={() => { setSection(id); setNotice(null); }}>{t(id)}</button>)}<Link href={caseId ? '/hub/files?case=' + encodeURIComponent(caseId) : '/hub/files'}>{t('files')}</Link></nav>
  <p role="status" aria-live="polite">{notice ? t(notice) : ''}</p>
  {section === 'services' && <div id="hub-service-catalog" tabIndex={-1} className={styles.layout}><aside><label>{t('search')}<input type="search" value={filter} onChange={event => setFilter(event.target.value)}/></label><select aria-label={t('services')} value={task} onChange={event => setTask(event.target.value as HubTask | 'all')}><option value="all">{t('services')}</option>{taskKeys.map(id => <option key={id} value={id}>{t(id)}</option>)}</select><div className={styles.cards}>{matches.map(s => <button type="button" key={s.id} aria-pressed={selected === s.id} onClick={() => { setSelected(s.id); setKey(''); setKeyStatus(null); }}><strong>{t(s.task)}</strong><span>{s.name}</span></button>)}</div></aside><div>
   <section className={styles.panel}><p className={styles.eyebrow}>{t(service.task)}</p><h2>{service.name}</h2>{service.description && <p>{t(service.description)}</p>}<p>{guideCopy[selected==='biomcp'?20:selected==='pubmed'?21:22]}</p><p>{t(service.access === 'open' ? 'openAccess' : service.access === 'model-dependent' ? 'modelAccess' : 'personal')}</p>{service.route === 'partner' && <p>{t('partner')}</p>}<div className={styles.actions}><a className={styles.primaryLink} href={service.url} target="_blank" rel="noreferrer">{t('open')}</a><a href={service.documentation} target="_blank" rel="noreferrer">{t('docs')}</a>{service.integrationUrl && <a href={service.integrationUrl} target="_blank" rel="noreferrer">{t('integrationAccess')}</a>}</div><button type="button" className={styles.secondary} onClick={() => { beginResult({ serviceId: service.id, sourceUrl: service.url, title: service.name }); }}>{t('results')}</button></section>
   {selected === 'huggingface' ? <section id="hub-service-guide" tabIndex={-1} className={styles.panel}><h2>{t('guide')}</h2><ol><li><a href={HF_SETUP_LINKS.join} target="_blank" rel="noreferrer">{t('register')}</a></li><li><p>{t('tokenHelp')}</p><a href={HF_SETUP_LINKS.tokens} target="_blank" rel="noreferrer">{t('token')}</a></li><li><p>{t('keyHelp')}</p><label>{t('token')}<input type="password" autoComplete="off" value={key} maxLength={205} onChange={event => setKey(event.target.value)}/></label><button type="button" disabled={busy || !key} onClick={() => void checkKey()}>{t('checkKey')}</button><p role="status">{keyStatus ? t(keyStatus) : ''}</p></li><li><a href={HF_SETUP_LINKS.models} target="_blank" rel="noreferrer">{t('imaging')}</a><p>{t('modelAccess')}</p></li><li>{t('return')}</li></ol></section> : <HubServiceWizard key={service.id} service={service} language={language} onResult={()=>beginResult({serviceId:service.id,sourceUrl:service.url,title:service.name})}/>}
   {selected === 'biomcp' && <HubBioMcpSearch language={language} onResult={(ref,text,file)=>beginResult({title:ref.title.slice(0,200),sourceUrl:ref.url,serviceId:'biomcp',text,files:[file]})}/>}
   {selected === 'pubmed' && <section className={styles.panel}><h2>{t('findArticles')}</h2><label>{t('question')}<input value={topic} maxLength={300} onChange={event => setTopic(event.target.value)}/></label><label className={styles.check}><input type="checkbox" checked={searchConsent} onChange={event => setSearchConsent(event.target.checked)}/>{t('searchConsent')}</label><button disabled={busy || !searchConsent || topic.trim().length < 2} onClick={() => void search()}>{t(busy ? 'preparing' : 'findArticles')}</button><ul>{references.map(ref => <li key={ref.id}><a href={ref.url} target="_blank" rel="noreferrer">{ref.title}</a><p>{ref.year}</p><button className={styles.secondary} onClick={() => { beginResult({ title: ref.title.slice(0, 200), sourceUrl: ref.url, serviceId: 'pubmed', text: [ref.title, ref.url, ref.doi ?? '', ref.pmid ?? ''].filter(Boolean).join('\n') }); }}>{t('results')}</button></li>)}</ul></section>}
  </div></div>}
  <section className={styles.panel} hidden={section !== 'devices'}><h2>{t('devices')}</h2><p><Link href={caseId?'/sonopus?case='+encodeURIComponent(caseId)+'&returnCase='+encodeURIComponent(caseId):'/sonopus'}>{stationText('УЗИ с аппарата · SonOpus')}</Link></p><div className={styles.deviceTypes}>{DEVICE_FAMILIES.map(id => <button key={id} aria-pressed={family === id} onClick={() => { setFamily(id); setStep(0); setMarks([]); }}>{t(id)}</button>)}</div><label>{t('model')}<input value={deviceModel} onChange={event => setDeviceModel(event.target.value)} maxLength={200}/></label><p>{environment ? `USB: ${environment.usb ? '✓' : '—'} · Serial: ${environment.serial ? '✓' : '—'} · Video: ${environment.camera ? '✓' : '—'}` : ''}</p><div className={styles.guideStep}><p>{t('progress')} {step + 1} / {steps.length}</p><h3>{t(family)}</h3><p>{t(currentStep)}</p>{currentStep === 'permissions' && <button type="button" onClick={() => void chooseDevice()}>{t('chooseDevice')}</button>}{currentStep === 'exportFile' && <button type="button" onClick={() => beginResult({ serviceId: 'device:' + family, sourceUrl: '', title: [t(family), deviceModel].filter(Boolean).join(' · ').slice(0, 200) })}>{t('attach')}</button>}{currentStep === 'return' && <button onClick={() => beginResult({ serviceId: 'device:' + family, sourceUrl: '', title: [t(family), deviceModel].filter(Boolean).join(' · ').slice(0, 200) })}>{t('results')}</button>}{marks.includes(currentStep) && <p>{t('completed')}</p>}</div><div className={styles.actions}><button disabled={!step} onClick={() => setStep(value => value - 1)}>{t('previous')}</button><button className={styles.secondary} onClick={() => setMarks(previous => [...new Set([...previous, currentStep])])}>{t('mark')}</button><button disabled={step === steps.length - 1} onClick={() => setStep(value => value + 1)}>{t('next')}</button></div><HubDeviceBridge language={language} caseId={standalone?null:caseId||null} family={family} model={deviceModel} blocked={Boolean(draft&&!saved&&(draft.text.trim()||draft.files.length))} onResult={acceptConnectionResult}/></section>
  {section === 'results' && <section className={styles.panel}><h2>{t('results')}</h2><p>{t('externalNotice')}</p>{!standalone && <CaseToolTarget value={caseId} onChange={chooseCase} disabled={busy || Boolean(draft?.caseId)}/>}<label>{t('reportTitle')}<input value={draft?.title ?? ''} maxLength={200} disabled={busy || saved} onChange={event => edit({ title: event.target.value })}/></label><label>{t('source')}<input type="url" value={draft?.sourceUrl ?? ''} maxLength={2000} disabled={busy || saved} onChange={event => edit({ sourceUrl: event.target.value })}/></label><label>{t('reportText')}<textarea rows={8} maxLength={120000} value={draft?.text ?? ''} disabled={busy || saved} onChange={event => edit({ text: event.target.value })}/></label><label className={styles.fileButton}>{t('attach')}<input type="file" multiple disabled={busy || saved} accept=".pdf,.txt,.md,.csv,.json,.xml,.dcm,.dicom,.zip,.png,.jpg,.jpeg,.webp" onChange={event => { void attach(event.target.files); event.target.value = ''; }}/></label><ul>{draft?.files.map(file => <li key={file.sha256}>{file.name} · {file.bytes} B</li>)}</ul>
   {draft?.caseId && <p>{t('owner')}: {owner?.title || draft.caseId}</p>}
   {!standalone && <label className={styles.check}><input type="checkbox" checked={reviewed} disabled={busy || saved} onChange={event => setReviewed(event.target.checked)}/>{t('reviewed')}</label>}
   <div className={styles.actions}>{!standalone && <button disabled={busy || !reviewed || !capturedCase || saved || !draft?.title.trim()} onClick={() => void save()}>{t(saved ? 'saved' : 'save')}</button>}<button disabled={busy || !draft?.title.trim()} className={styles.secondary} onClick={() => { try {
            download('opus-hub-' + draft!.id + '.json', validateHubExternalResult(draft));
        }
        catch {
            setNotice('failed');
        } }}>{t('export')}</button><label className={styles.fileButton}>{t('import')}<input type="file" accept=".json,application/json" disabled={busy} onChange={async (event) => { const file = event.target.files?.[0]; event.target.value = ''; if (!file)
            return; try {
            if (file.size > HUB_EXTERNAL_LIMIT * 2)
                throw Error();
            setDraft(parseHubTransfer(await file.text()));
            setReviewed(false);
            setSaved(false);
            setNotice(null);
        }
        catch {
            setNotice('failed');
        } }}/></label><button className={styles.secondary} disabled={busy} onClick={() => { setDraft(null); setReviewed(false); setSaved(false); setNotice(null); }}>{t('newResult')}</button></div>{standalone && <p>{t('exportOnly')}</p>}
   {!standalone && caseId && <section><h3>{t('results')}</h3>{cases.find(c => c.id === caseId)?.hubExternalResults?.map(record => <p key={record.id}><button className={styles.secondary} onClick={() => { setDraft(record); setSaved(true); setReviewed(true); }}>{record.title}</button></p>)}</section>}
  </section>}
 </main>;
}
