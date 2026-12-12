'use client';
import HubDeviceHelp from './hub-device-help';
import { useEffect, useRef, useState } from 'react';
import { pairHubDeviceBridge, receiveHubDeviceExport, disconnectHubDeviceBridge, cancelHubDeviceBridge, type HubBridgeSession } from '@/lib/hub-device-bridge';
import { hubConnectionText, type HubConnectionCopy } from '@/packages/intelligence-hub/connection-copy';
import { hubWorkspaceText } from '@/packages/intelligence-hub/workspace-copy';
import type { DeviceFamily } from '@/packages/intelligence-hub/services';
import type { HubExternalResult } from '@/packages/intelligence-hub/external-result';
import styles from './workbench.module.css';
import {hubBridgeDownloads,type HubBridgeDownload} from '@/packages/intelligence-hub/bridge-protocol';
export default function HubDeviceBridge({ language, caseId, family, model, blocked, onResult }: {
    language: string;
    caseId: string | null;
    family: DeviceFamily;
    model: string;
    blocked: boolean;
    onResult: (result: HubExternalResult) => boolean;
}) {
    const t = (key: HubConnectionCopy) => hubConnectionText(language, key);
    const [code, setCode] = useState(''), [session, setSession] = useState<HubBridgeSession | null>(null), [busy, setBusy] = useState(false), [message, setMessage] = useState<HubConnectionCopy | null>(null), [received, setReceived] = useState<HubExternalResult | null>(null);
    const [downloads,setDownloads]=useState<HubBridgeDownload[]>([]);
    useEffect(()=>{const abort=new AbortController();void fetch('/downloads/opus-hub-bridge-universal.json',{signal:abort.signal,cache:'no-store'}).then(response=>response.ok?response.json():null).then(value=>setDownloads(hubBridgeDownloads(value))).catch(()=>{});return()=>abort.abort();},[]);
    const controller = useRef<AbortController | null>(null);
    useEffect(() => () => controller.current?.abort(), []);
    async function pair() {
        const abort = new AbortController();
        controller.current = abort;
        setBusy(true);
        setMessage(null);
        try {
            setSession(await pairHubDeviceBridge(code.trim(), abort.signal));
            setCode('');
            setMessage('connected');
        }
        catch (error) {
            if (!abort.signal.aborted) {
                console.warn('Hub bridge pairing failed:', error instanceof TypeError ? 'transport' : error instanceof Error ? error.message : 'unknown');
                setMessage('bridgeFailed');
            }
        }
        finally {
            setCode('');
            setBusy(false);
            controller.current = null;
        }
    }
    async function receive() {
        if (!session || !model.trim() || blocked)
            return;
        const abort = new AbortController();
        controller.current = abort;
        setBusy(true);
        setMessage(null);
        try {
            const value = await receiveHubDeviceExport(session, { caseId, family, model, title: hubWorkspaceText(language, family) + ' · ' + model }, abort.signal);
            setSession({ ...session, expires: Date.now() + 900000 });
            if (!onResult(value)) {
                setReceived(value);
                setMessage('draftFirst');
            }
        }
        catch (error) {
            if(error instanceof Error&&error.message==='pair_again')setSession(null);
            if (!abort.signal.aborted)
                setMessage('bridgeFailed');
        }
        finally {
            setBusy(false);
            controller.current = null;
        }
    }
    return <section className={styles.panel}><h2>{t('bridgeTitle')}</h2><p>{t('bridgeHelp')}</p><HubDeviceHelp language={language}/><div className={styles.actions}>{downloads.map(item=><a key={item.os} href={item.url} download>{t('download')} · {item.os==='windows'?'Windows':'macOS'}</a>)}</div><p>{t('bridgeSteps')}</p><p>{t('previewBuild')}</p>{!session ? <><label>{t('pairingCode')}<input type="password" autoComplete="off" maxLength={43} value={code} disabled={busy} onChange={event => setCode(event.target.value)}/></label><button disabled={busy || !(/^(?:\d{8}|[A-Za-z0-9_-]{43})$/).test(code.trim())} onClick={() => void pair()}>{t('pair')}</button></> : <div className={styles.actions}><button disabled={busy || blocked || !model.trim()} onClick={() => void receive()}>{t('receive')}</button><button className={styles.secondary} disabled={busy} onClick={() => { const previous = session; setSession(null); setCode(''); setMessage(null); void disconnectHubDeviceBridge(previous).catch(() => { }); }}>{t('disconnect')}</button></div>}<p role="status">{busy ? t('waiting') : message ? t(message) : ''}</p>{!model.trim() && <p>{t('modelNeeded')}</p>}{blocked && <p>{t('draftFirst')}</p>}{busy && <button className={styles.secondary} onClick={() => {controller.current?.abort();if(session)void cancelHubDeviceBridge(session).catch(()=>{});}}>{t('cancel')}</button>}{received && <button onClick={() => { if (onResult(received)) {
        setReceived(null);
        setMessage(null);
    } }}>{hubWorkspaceText(language, 'results')}</button>}</section>;
}
