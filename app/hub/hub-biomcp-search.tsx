'use client';
import { useEffect, useRef, useState } from 'react';
import { parseLocale } from '@/lib/locale';
import { prepareChatSend } from '@/lib/privacy-client';
import { cleanChatText } from '@/lib/privacy-chat';
import { hubContainsCredential } from '@/lib/hub-assistant-guard';
import { hubConnectionText } from '@/packages/intelligence-hub/connection-copy';
import { hubWorkspaceText } from '@/packages/intelligence-hub/workspace-copy';
import type { Reference } from '@/lib/reference-types';
import type { CaseFile } from '@/lib/conductor';
import styles from './workbench.module.css';
type Search = {
    results: Reference[];
    original: unknown;
    query: string;
    retrievedAt: string;
    engine: string;
    version: string;
    source: string;
};
export default function HubBioMcpSearch({ language, onResult }: {
    language: string;
    onResult: (ref: Reference, text: string, file: CaseFile) => void;
}) {
    const t = (key: Parameters<typeof hubConnectionText>[1]) => hubConnectionText(language, key);
    const w = (key: Parameters<typeof hubWorkspaceText>[1]) => hubWorkspaceText(language, key);
    const [query, setQuery] = useState(''), [consent, setConsent] = useState(false), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [reply, setReply] = useState<Search | null>(null);
    const controller = useRef<AbortController | null>(null);
    useEffect(() => () => controller.current?.abort(), []);
    async function search() {
        if (busy || !consent || query.trim().length < 2 || hubContainsCredential(query))
            return;
        const abort = new AbortController();
        controller.current = abort;
        setBusy(true);
        setFailed(false);
        setReply(null);
        try {
            const reviewed = await prepareChatSend({ text: cleanChatText(query).text, locale: parseLocale(language), externalSearch: false }, abort.signal);
            const response = await fetch('/api/hub/biomcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'search', reviewed, consent: true }), signal: abort.signal });
            const value = await response.json();
            if (!response.ok || value.engine !== 'BioMCP' || value.source !== 'europepmc' || !Array.isArray(value.results))
                throw Error();
            setReply(value);
        }
        catch {
            if (!abort.signal.aborted)
                setFailed(true);
        }
        finally {
            setBusy(false);
            controller.current = null;
        }
    }
    async function select(ref: Reference) {
        if (!reply)
            return;
        const bytes = new TextEncoder().encode(JSON.stringify({ engine: reply.engine, version: reply.version, source: reply.source, query: reply.query, retrievedAt: reply.retrievedAt, original: reply.original }, null, 2));
        const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x => x.toString(16).padStart(2, '0')).join('');
        onResult(ref, [ref.title, ref.url, ref.year ?? '', ref.pmid ? 'PMID: ' + ref.pmid : '', ref.doi ? 'DOI: ' + ref.doi : '', 'BioMCP ' + reply.version + ' · Europe PMC · ' + reply.retrievedAt].filter(Boolean).join('\n'), { name: 'biomcp-literature-response.json', bytes: bytes.length, sha256: hash, text: new TextDecoder().decode(bytes) });
    }
    return <section className={styles.panel}><h2>{t('bioTitle')}</h2><p>{t('bioHelp')}</p><label>{w('question')}<input maxLength={256} value={query} disabled={busy} onChange={event => setQuery(event.target.value)}/></label><label className={styles.check}><input type="checkbox" checked={consent} disabled={busy} onChange={event => setConsent(event.target.checked)}/>{w('searchConsent')}</label><div className={styles.actions}><button disabled={busy || !consent || query.trim().length < 2} onClick={() => void search()}>{w(busy ? 'preparing' : 'findArticles')}</button>{busy && <button className={styles.secondary} onClick={() => controller.current?.abort()}>{t('cancel')}</button>}</div><p role="status">{failed ? t('bioUnavailable') : reply && !reply.results.length ? t('noResults') : ''}</p>{failed && <a href="/link-collection">{w('findArticles')}</a>}<ul>{reply?.results.map(ref => <li key={ref.id}><a href={ref.url} target="_blank" rel="noreferrer">{ref.title}</a><p>{ref.year} · Europe PMC · BioMCP</p><button className={styles.secondary} onClick={() => void select(ref)}>{w('results')}</button></li>)}</ul></section>;
}
