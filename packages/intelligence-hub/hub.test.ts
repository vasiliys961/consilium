import assert from 'node:assert/strict';
import test from 'node:test';
import { runHubImport } from './module.ts';
import { ecgExample, fhirExample } from './fixtures.ts';
import { HUB_CATALOG } from './catalog.ts';
import { HUB_MAX_BYTES, type HubCapabilityId, type HubAudit } from './types.ts';
import { HUB_LANGUAGES, hubRows, hubText } from './i18n.ts';
const input = (id: HubCapabilityId = 'ecg-csv', source = id === 'ecg-csv' ? ecgExample() : fhirExample()) => ({ operationId: crypto.randomUUID(), caseId: 'case-a', capabilityId: id, name: source.name, bytes: new TextEncoder().encode(source.text) });
test('ECG imports through the existing waveform reader, with exact byte provenance and content-free audit', async () => {
    const entries: HubAudit[] = [];
    const file = input();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => { throw Error('Hub import must not access the network'); };
    try {
        const { result, sourceText } = await runHubImport(file, { audit: entry => entries.push(entry) });
        assert.equal(result.caseId, 'case-a');
        assert.equal(sourceText, ecgExample().text);
        assert.equal(result.payload.kind, 'ecg');
        if (result.payload.kind !== 'ecg')
            return;
        assert.equal(result.payload.ecg.samplingRateHz, 250);
        assert.equal(result.payload.ecg.durationSeconds, 2);
        assert.equal(result.payload.ecg.samples, 501);
        assert.equal(result.payload.ecg.leads.length, 12);
        assert.ok(result.payload.ecg.preview.length <= 300);
        assert.equal(result.source.bytes, file.bytes.length);
        assert.equal(result.source.sha256, Buffer.from(await crypto.subtle.digest('SHA-256', Uint8Array.from(file.bytes))).toString('hex'));
        assert.deepEqual(entries.map(e => e.state), ['prepared', 'running', 'ready']);
        assert.doesNotMatch(JSON.stringify(entries), /synthetic-ecg|sourceText|Patient|case-a/);
    }
    finally {
        globalThis.fetch = originalFetch;
    }
});
test('ECG refuses missing/duplicate leads, blank/invalid samples and nonuniform or reversed time', async () => {
    const file = ecgExample();
    const mutations = [file.text.replace('V6', 'V5'), file.text.replace(',V6', ''), file.text.replace('4,', '-4,'), file.text.replace('4,', '5,'), file.text.replace('0.00000', ''), file.text.replace('0.00000', 'NaN')];
    for (const text of mutations)
        await assert.rejects(() => runHubImport(input('ecg-csv', { ...file, text })), /invalid-file/);
});
test('FHIR preserves comparators, source units, codes, subject and preliminary status without conversion', async () => {
    const f = fhirExample();
    const json = JSON.parse(f.text);
    const o = json.entry[0].resource;
    o.valueQuantity.comparator = '<';
    o.valueQuantity.value = 0.1;
    o.valueQuantity.unit = 'raw unit';
    o.valueQuantity.code = 'RAW';
    o.valueQuantity.system = 'urn:vendor:units';
    o.status = 'preliminary';
    const { result } = await runHubImport(input('fhir-file', { ...f, text: JSON.stringify(json) }));
    assert.equal(result.payload.kind, 'observations');
    if (result.payload.kind !== 'observations')
        return;
    assert.equal(result.payload.subjectReference, 'Patient/synthetic-example');
    assert.equal(result.payload.observations[0].value, 0.1);
    assert.equal(result.payload.observations[0].comparator, '<');
    assert.equal(result.payload.observations[0].unit, 'raw unit');
    assert.equal(result.payload.observations[0].status, 'preliminary');
    assert.ok(result.warnings.includes('preliminary'));
    assert.ok(result.warnings.includes('units-unverified'));
});
test('FHIR refuses mixed patients, missing subjects, duplicate observations and unsupported records', async () => {
    for (const mutation of ['mixed', 'missing', 'duplicate', 'component', 'wrong-resource', 'absent', 'error', 'rules', 'quantity'] as const) {
        const f = fhirExample();
        const json = JSON.parse(f.text);
        const o = json.entry[0].resource;
        if (mutation === 'mixed')
            json.entry.push({ resource: { ...o, id: 'another', subject: { reference: 'Patient/another' } } });
        if (mutation === 'missing')
            delete o.subject;
        if (mutation === 'duplicate')
            json.entry.push({ resource: o });
        if (mutation === 'component')
            o.component = [];
        if (mutation === 'wrong-resource')
            json.entry.push({ resource: { resourceType: 'Patient' } });
        if (mutation === 'absent')
            o.dataAbsentReason = { text: 'not measured' };
        if (mutation === 'error')
            o.status = 'entered-in-error';
        if (mutation === 'rules')
            o.modifierExtension = [];
        if (mutation === 'quantity')
            o.valueString = 'not numeric';
        await assert.rejects(() => runHubImport(input('fhir-file', { ...f, text: JSON.stringify(json) })), /invalid-file|unsupported/);
    }
});
test('FHIR search pagination is marked incomplete and a single Observation is accepted', async () => {
    const f = fhirExample();
    const bundle = JSON.parse(f.text);
    bundle.type = 'searchset';
    bundle.total = 5;
    bundle.link = [{ relation: 'next', url: 'https://clinic.invalid/fhir?page=2' }];
    const { result } = await runHubImport(input('fhir-file', { ...f, text: JSON.stringify(bundle) }));
    assert.ok(result.warnings.includes('partial-bundle'));
    const single = await runHubImport(input('fhir-file', { ...f, text: JSON.stringify(bundle.entry[0].resource) }));
    assert.equal(single.result.payload.kind, 'observations');
});
test('bounded input, strict UTF-8, cancellation and timeout fail explicitly; unavailable adapters never execute', async () => {
    await assert.rejects(() => runHubImport({ ...input(), bytes: new Uint8Array(HUB_MAX_BYTES + 1) }), /too-large/);
    await assert.rejects(() => runHubImport({ ...input(), bytes: new Uint8Array([0xff]) }), /invalid-file/);
    await assert.rejects(() => runHubImport({ ...input(), name: '../source.csv' }), /invalid-file/);
    const abort = new AbortController();
    abort.abort();
    await assert.rejects(() => runHubImport(input(), { signal: abort.signal }), /cancelled/);
    await assert.rejects(() => runHubImport(input(), { timeoutMs: -1 }), /timeout/);
    for (const c of HUB_CATALOG.filter(c => c.availability !== 'local'))
        await assert.rejects(() => runHubImport(input(c.id)), /unsupported/);
    assert.equal(HUB_CATALOG.filter(c => c.availability === 'local').length, 2);
});
test('UTF-8 BOM is retained in the source while both importers can parse it', async () => {
    for (const id of ['ecg-csv', 'fhir-file'] as const) {
        const source = id === 'ecg-csv' ? ecgExample() : fhirExample();
        source.text = '\uFEFF' + source.text;
        const loaded = await runHubImport(input(id, source));
        assert.ok(loaded.sourceText.startsWith('\uFEFF'));
        assert.equal(new TextEncoder().encode(loaded.sourceText).length, loaded.result.source.bytes);
    }
});
test('downloaded examples retain synthetic provenance when uploaded again with another filename', async () => {
    for (const id of ['ecg-csv', 'fhir-file'] as const) {
        const source = id === 'ecg-csv' ? ecgExample() : fhirExample();
        source.name = id === 'ecg-csv' ? 'renamed.csv' : 'renamed.json';
        source.text = '\uFEFF' + source.text.replace(/\n/g, '\r\n');
        const { result } = await runHubImport(input(id, source));
        assert.equal(result.synthetic, true);
        assert.ok(result.warnings.includes('synthetic'));
    }
});
test('all supported languages cover every interface label without Russian fallback', () => {
    assert.equal(HUB_LANGUAGES.length, 10);
    for (const [key, row] of Object.entries(hubRows)) {
        assert.equal(row.length, 10, key);
        for (let i = 0; i < row.length; i++) {
            assert.ok(row[i].trim(), key);
            if (i > 0)
                assert.doesNotMatch(row[i], /\p{Script=Cyrillic}/u, key);
        }
    }
    assert.equal(hubText('unknown', 'back'), 'Workstation');
});
