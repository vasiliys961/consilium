export const HUB_VERSION = '1.0' as const;
export const HUB_MAX_BYTES = 2 * 1024 * 1024;
export type HubCapabilityId = 'ecg-csv' | 'fhir-file' | 'pacs' | 'fhir-server' | 'biomcp' | 'device' | 'torchxrayvision' | 'lungmask';
export type HubAvailability = 'local' | 'setup' | 'planned';
export interface HubCapability {
    id: HubCapabilityId;
    availability: HubAvailability;
    location: 'browser' | 'clinic' | 'external' | 'unassigned';
    formats: readonly string[];
    adapterVersion: string | null;
    clinicalValidation: 'not-validated';
}
export interface HubSource {
    name: string;
    sha256: string;
    bytes: number;
}
export interface HubInput {
    operationId: string;
    caseId: string | null;
    capabilityId: HubCapabilityId;
    name: string;
    bytes: Uint8Array;
    synthetic?: boolean;
}
export interface HubEcg {
    samples: number;
    samplingRateHz: number;
    durationSeconds: number;
    unit: 'mV';
    leads: string[];
    preview: Array<{
        timeMs: number;
        value: number;
    }>;
    previewLead: string;
}
export interface HubObservation {
    id: string | null;
    label: string;
    code: string;
    system: string;
    value: number;
    comparator: string;
    unit: string;
    unitCode: string;
    unitSystem: string;
    status: string;
    effective: string | null;
    referenceRanges: string[];
}
export type HubWarning = 'not-diagnostic' | 'synthetic' | 'preliminary' | 'units-unverified' | 'code-unverified' | 'partial-bundle';
export interface HubResult {
    contractVersion: typeof HUB_VERSION;
    operationId: string;
    caseId: string | null;
    capabilityId: 'ecg-csv' | 'fhir-file';
    adapterVersion: string;
    source: HubSource;
    createdAt: string;
    synthetic: boolean;
    warnings: HubWarning[];
    payload: {
        kind: 'ecg';
        ecg: HubEcg;
    } | {
        kind: 'observations';
        subjectReference: string;
        observations: HubObservation[];
    };
}
/** Local audit contains identifiers and states, never source text, patient labels or credentials. */
export interface HubAudit {
    operationId: string;
    capabilityId: HubCapabilityId;
    state: 'prepared' | 'running' | 'ready' | 'saved' | 'failed' | 'cancelled';
    at: string;
}
/** Future adapters resolve identity and paid authorization on the trusted server, never from browser JSON. */
export interface HubIdentityPort {
    resolveSubject(request: Request): Promise<{
        subjectId: string;
    } | null>;
}
export interface HubPaidExecutionPort {
    authorize(subjectId: string, operationId: string): Promise<{
        allowed: boolean;
    }>;
}
type HubErrorCode = 'too-large' | 'invalid-file' | 'unsupported' | 'cancelled' | 'timeout' | 'case-unavailable' | 'result-mismatch' | 'capacity';
export class HubError extends Error {
    readonly code: HubErrorCode;
    constructor(code: HubErrorCode) { super(code); this.code = code; }
}
