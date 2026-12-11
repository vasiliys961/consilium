import type { HubCapability } from './types.ts';
/** Descriptor registration follows the existing DeviceHub pattern. No adapter connects on registration. */
export const HUB_CATALOG: readonly HubCapability[] = [
    { id: 'ecg-csv', availability: 'local', location: 'browser', formats: ['Opus ECG CSV v1 · 12 leads · mV'], adapterVersion: '1.0', clinicalValidation: 'not-validated' },
    { id: 'fhir-file', availability: 'local', location: 'browser', formats: ['FHIR R4 Observation.valueQuantity', 'Bundle: collection / searchset'], adapterVersion: '1.0', clinicalValidation: 'not-validated' },
    { id: 'pacs', availability: 'setup', location: 'clinic', formats: ['DICOM', 'DICOMweb'], adapterVersion: null, clinicalValidation: 'not-validated' },
    { id: 'fhir-server', availability: 'setup', location: 'clinic', formats: ['FHIR / REST'], adapterVersion: null, clinicalValidation: 'not-validated' },
    { id: 'biomcp', availability: 'setup', location: 'external', formats: ['MCP · selected open sources'], adapterVersion: null, clinicalValidation: 'not-validated' },
    { id: 'device', availability: 'setup', location: 'clinic', formats: ['Documented file export / device protocol'], adapterVersion: null, clinicalValidation: 'not-validated' },
    { id: 'torchxrayvision', availability: 'planned', location: 'unassigned', formats: ['Chest X-ray'], adapterVersion: null, clinicalValidation: 'not-validated' },
    { id: 'lungmask', availability: 'planned', location: 'unassigned', formats: ['CT · R231'], adapterVersion: null, clinicalValidation: 'not-validated' },
];
