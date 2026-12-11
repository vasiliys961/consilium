import type { ClinicalCase } from './casebook.ts';
import { HUB_MAX_BYTES, HUB_VERSION, HubError, type HubResult } from '../packages/intelligence-hub/types.ts';
/** Prepare one atomic native case update. The caller runs this inside the existing case write queue. */
export async function mergeHubImport(current: ClinicalCase, result: HubResult, sourceText: string, note: string): Promise<ClinicalCase> {
    if (current.id !== result.caseId)
        throw new HubError('result-mismatch');
    if (current.status !== 'active' || current.deletedAt)
        throw new HubError('case-unavailable');
    if (result.contractVersion !== HUB_VERSION || !['ecg-csv', 'fhir-file'].includes(result.capabilityId) || !result.operationId || !note.trim())
        throw new HubError('result-mismatch');
    const bytes = new TextEncoder().encode(sourceText);
    if (bytes.length > HUB_MAX_BYTES || bytes.length !== result.source.bytes)
        throw new HubError('result-mismatch');
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x => x.toString(16).padStart(2, '0')).join('');
    if (hash !== result.source.sha256)
        throw new HubError('result-mismatch');
    const records = current.hubImports ?? [];
    const sameOperation = records.find(item => item.operationId === result.operationId);
    if (sameOperation) {
        if (JSON.stringify(sameOperation) !== JSON.stringify(result))
            throw new HubError('result-mismatch');
        return current;
    }
    // A repeated import is a save retry, not a second clinical observation.
    if (records.some(item => item.source.sha256 === hash && item.capabilityId === result.capabilityId && item.adapterVersion === result.adapterVersion))
        return current;
    const hashes = new Set([...records.map(item => item.source.sha256), hash]);
    const total = current.files.filter(file => hashes.has(file.sha256 ?? '')).reduce((n, file) => n + (file.bytes ?? 0), 0);
    const hasSource = current.files.some(file => file.sha256 === hash);
    if (records.length >= 20 || total + (hasSource ? 0 : bytes.length) > 8 * 1024 * 1024)
        throw new HubError('capacity');
    const at = new Date().toISOString();
    return { ...current, updated: current.updated > at ? current.updated : at,
        hubImports: [...records, structuredClone(result)],
        files: hasSource ? current.files : [...current.files, { name: result.source.name, sha256: hash, bytes: bytes.length, text: sourceText, intakeNote: `Intelligence Hub · ${result.capabilityId} ${result.adapterVersion} · ${result.synthetic ? 'SYNTHETIC · ' : ''}import only; source units preserved; no diagnosis` }],
        events: [...current.events, { id: `hub-${result.operationId}`, at, kind: 'note', text: note }],
    };
}
