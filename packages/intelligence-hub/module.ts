import { HUB_CATALOG } from './catalog.ts';
import { importEcgCsv } from './ecg-csv.ts';
import { importFhirObservations } from './fhir-file.ts';
import { ecgExample, fhirExample } from './fixtures.ts';
import { HUB_MAX_BYTES, HUB_VERSION, HubError, type HubAudit, type HubInput, type HubResult } from './types.ts';
/** No network, cookies, payment runtime, database, device permission or model dependencies. */
export async function runHubImport(input: HubInput, options: {
    signal?: AbortSignal;
    timeoutMs?: number;
    audit?: (entry: HubAudit) => void;
} = {}): Promise<{
    result: HubResult;
    sourceText: string;
}> {
    const started = Date.now();
    const emit = (state: HubAudit['state']) => options.audit?.({ operationId: input.operationId, capabilityId: input.capabilityId, state, at: new Date().toISOString() });
    const check = () => { if (options.signal?.aborted)
        throw new HubError('cancelled'); if (Date.now() - started > (options.timeoutMs ?? 10000))
        throw new HubError('timeout'); };
    try {
        emit('prepared');
        check();
        if (!/^[a-zA-Z0-9_-]{1,100}$/.test(input.operationId) || input.caseId !== null && !/^[a-zA-Z0-9_-]{1,200}$/.test(input.caseId))
            throw new HubError('invalid-file');
        if (!input.bytes.byteLength || input.bytes.byteLength > HUB_MAX_BYTES)
            throw new HubError('too-large');
        if (!input.name || input.name.length > 240 || /[\u0000-\u001f/\\]/.test(input.name))
            throw new HubError('invalid-file');
        const capability = HUB_CATALOG.find(c => c.id === input.capabilityId);
        if (capability?.availability !== 'local')
            throw new HubError('unsupported');
        if (!input.name.toLowerCase().endsWith(input.capabilityId === 'ecg-csv' ? '.csv' : '.json'))
            throw new HubError('invalid-file');
        // Work on an owned byte copy: callers cannot mutate the source between hashing and parsing.
        const bytes = Uint8Array.from(input.bytes);
        const hash = await crypto.subtle.digest('SHA-256', bytes);
        check();
        emit('running');
        let sourceText: string;
        try {
            sourceText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
        }
        catch {
            throw new HubError('invalid-file');
        }
        const source = { name: input.name, bytes: bytes.length, sha256: [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('') };
        // Downloading and re-importing the shipped example must not turn it into apparent patient data.
        const normalize = (text: string) => text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
        const knownExample = input.capabilityId === 'ecg-csv' ? ecgExample() : fhirExample();
        const synthetic = input.synthetic === true || normalize(sourceText) === normalize(knownExample.text);
        const base = { contractVersion: HUB_VERSION, operationId: input.operationId, caseId: input.caseId, source, adapterVersion: '1.0', createdAt: new Date().toISOString(), synthetic };
        let result: HubResult;
        if (input.capabilityId === 'ecg-csv')
            result = { ...base, capabilityId: 'ecg-csv', warnings: ['not-diagnostic'], payload: { kind: 'ecg', ecg: importEcgCsv(sourceText, check) } };
        else {
            const { warnings, ...payload } = importFhirObservations(sourceText, check);
            result = { ...base, capabilityId: 'fhir-file', warnings: ['not-diagnostic', ...warnings], payload: { kind: 'observations', ...payload } };
        }
        if (synthetic)
            result.warnings.push('synthetic');
        check();
        emit('ready');
        return { result, sourceText };
    }
    catch (error) {
        emit(error instanceof HubError && error.code === 'cancelled' ? 'cancelled' : 'failed');
        throw error;
    }
}
