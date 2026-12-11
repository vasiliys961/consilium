import { HubError, type HubObservation, type HubWarning } from './types.ts';
type RecordValue = Record<string, unknown>;
function record(value: unknown): RecordValue { if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new HubError('invalid-file'); return value as RecordValue; }
function text(value: unknown, required = false): string {
    if (value === undefined && !required)
        return '';
    if (typeof value !== 'string' || value.length > 1000 || (required && !value.trim()) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))
        throw new HubError('invalid-file');
    return value;
}
function quantity(value: unknown) {
    const q = record(value);
    if (typeof q.value !== 'number' || !Number.isFinite(q.value))
        throw new HubError('invalid-file');
    const comparator = text(q.comparator);
    if (comparator && !['<', '<=', '>=', '>'].includes(comparator))
        throw new HubError('invalid-file');
    return { value: q.value, comparator, unit: text(q.unit), unitCode: text(q.code), unitSystem: text(q.system) };
}
/** Supported FHIR subset only; unsupported entries fail explicitly instead of disappearing. */
export function importFhirObservations(content: string, check: () => void): {
    subjectReference: string;
    observations: HubObservation[];
    warnings: HubWarning[];
} {
    let root: RecordValue;
    try {
        root = record(JSON.parse(content.replace(/^\uFEFF/, '')));
    }
    catch {
        throw new HubError('invalid-file');
    }
    let resources: unknown[];
    const warnings = new Set<HubWarning>();
    if (root.resourceType === 'Observation')
        resources = [root];
    else if (root.resourceType === 'Bundle') {
        if (!['collection', 'searchset'].includes(String(root.type)) || !Array.isArray(root.entry) || !root.entry.length || root.entry.length > 200)
            throw new HubError('unsupported');
        resources = root.entry.map(entry => record(entry).resource);
        if (root.link !== undefined) {
            if (!Array.isArray(root.link))
                throw new HubError('invalid-file');
            if (root.link.some(link => record(link).relation === 'next'))
                warnings.add('partial-bundle');
        }
        if (typeof root.total === 'number' && root.total > resources.length)
            warnings.add('partial-bundle');
    }
    else
        throw new HubError('unsupported');
    let subjectReference = '';
    const seen = new Set<string>();
    const observations = resources.map(resource => {
        check();
        const o = record(resource);
        if (o.resourceType !== 'Observation' || o.component !== undefined || o.dataAbsentReason !== undefined || o.modifierExtension !== undefined || o.implicitRules !== undefined)
            throw new HubError('unsupported');
        const valueFields = Object.keys(o).filter(key => /^value[A-Z]/.test(key));
        if (valueFields.length !== 1 || valueFields[0] !== 'valueQuantity')
            throw new HubError('unsupported');
        const status = text(o.status, true);
        if (!['final', 'amended', 'corrected', 'preliminary'].includes(status))
            throw new HubError('unsupported');
        if (status === 'preliminary')
            warnings.add('preliminary');
        const subject = text(record(o.subject).reference, true);
        if (subjectReference && subject !== subjectReference)
            throw new HubError('invalid-file');
        subjectReference = subject;
        const id = text(o.id) || null;
        if (id && seen.has(id))
            throw new HubError('invalid-file');
        if (id)
            seen.add(id);
        const code = record(o.code);
        if (!Array.isArray(code.coding) || !code.coding.length || code.coding.length > 20)
            throw new HubError('unsupported');
        const codings = code.coding.map(record);
        const coding = codings.find(c => c.system === 'http://loinc.org') ?? codings[0];
        const system = text(coding.system, true), codeValue = text(coding.code, true);
        if (system !== 'http://loinc.org')
            warnings.add('code-unverified');
        const q = quantity(o.valueQuantity);
        if (q.unitSystem !== 'http://unitsofmeasure.org' || !q.unitCode)
            warnings.add('units-unverified');
        const referenceRanges: string[] = [];
        if (o.referenceRange !== undefined) {
            if (!Array.isArray(o.referenceRange) || o.referenceRange.length > 10)
                throw new HubError('unsupported');
            for (const value of o.referenceRange) {
                const range = record(value);
                // Complex age/sex/population-specific ranges are kept in the source; do not flatten them.
                if (range.age !== undefined || range.appliesTo !== undefined || range.type !== undefined)
                    throw new HubError('unsupported');
                const parts: string[] = [];
                if (range.low !== undefined) {
                    const low = quantity(range.low);
                    parts.push(`low: ${low.comparator}${low.value} ${low.unit || low.unitCode}`);
                }
                if (range.high !== undefined) {
                    const high = quantity(range.high);
                    parts.push(`high: ${high.comparator}${high.value} ${high.unit || high.unitCode}`);
                }
                if (range.text !== undefined)
                    parts.push(text(range.text));
                referenceRanges.push(parts.join('; '));
            }
        }
        if (o.effectivePeriod !== undefined || o.effectiveTiming !== undefined || o.effectiveInstant !== undefined)
            throw new HubError('unsupported');
        return { id, label: text(coding.display) || text(code.text) || codeValue, code: codeValue, system, ...q, status, effective: text(o.effectiveDateTime) || null, referenceRanges };
    });
    return { subjectReference, observations, warnings: [...warnings] };
}
