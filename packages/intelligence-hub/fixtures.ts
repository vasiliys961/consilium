export function ecgExample() {
    const header = 'time_ms,I,II,III,aVR,aVL,aVF,V1,V2,V3,V4,V5,V6';
    const rows = Array.from({ length: 501 }, (_, i) => {
        const a = 0.15 * Math.sin(i / 15) + 0.6 * Math.exp(-(((i % 125 - 30) / 3) ** 2));
        return [i * 4, ...Array.from({ length: 12 }, (_, lead) => (a * (0.6 + lead * 0.06)).toFixed(5))].join(',');
    });
    return { name: 'synthetic-ecg.csv', text: [header, ...rows].join('\n') };
}
export function fhirExample() {
    return { name: 'synthetic-observations.json', text: JSON.stringify({ resourceType: 'Bundle', type: 'collection', entry: [{ resource: { resourceType: 'Observation', id: 'synthetic-glucose', status: 'final', code: { coding: [{ system: 'http://loinc.org', code: '2345-7', display: 'Glucose [Mass/volume] in Serum or Plasma' }] }, subject: { reference: 'Patient/synthetic-example' }, effectiveDateTime: '2026-12-03T09:00:00+03:00', valueQuantity: { value: 95, unit: 'mg/dL', system: 'http://unitsofmeasure.org', code: 'mg/dL' }, referenceRange: [{ low: { value: 70, unit: 'mg/dL' }, high: { value: 100, unit: 'mg/dL' } }] } }] }, null, 2) };
}
