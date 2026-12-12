import { traceCsv } from '../ecg/inspect.ts';
import { HubError, type HubEcg } from './types.ts';
const LEADS = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
const NUMERIC = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
/** A deliberately narrow import profile. Values MUST be supplied in mV; no guessed units or leads. */
export function importEcgCsv(text: string, check: () => void): HubEcg {
    const rows = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
    if (rows.length < 4 || rows.length > 120001)
        throw new HubError('invalid-file');
    const header = rows[0].split(',').map(x => x.trim());
    if (header.length !== 13 || header[0] !== 'time_ms' || new Set(header).size !== 13 || LEADS.some(lead => !header.includes(lead)))
        throw new HubError('invalid-file');
    for (let i = 1; i < rows.length; i++) {
        if (i % 512 === 0)
            check();
        const cells = rows[i].split(',').map(x => x.trim());
        if (cells.length !== 13 || cells.some(cell => !NUMERIC.test(cell) || !Number.isFinite(Number(cell))))
            throw new HubError('invalid-file');
    }
    // Reuse the workstation's waveform reader; never run ECGFounder or an LLM on import.
    const trace = traceCsv(text);
    if (!trace?.samplingRate || trace.samplingRate < 1 || trace.samplingRate > 10000)
        throw new HubError('invalid-file');
    const values = trace.leads.II;
    const firstMs = Number(rows[1].split(',')[0]);
    if (firstMs < 0)
        throw new HubError('invalid-file');
    const step = Math.max(1, Math.ceil(values.length / 300));
    const preview: HubEcg['preview'] = [];
    for (let i = 0; i < values.length; i += step)
        preview.push({ timeMs: firstMs + i * 1000 / trace.samplingRate, value: values[i] });
    return { samples: values.length, samplingRateHz: trace.samplingRate, durationSeconds: (values.length - 1) / trace.samplingRate, unit: 'mV', leads: [...LEADS], preview, previewLead: 'II' };
}
