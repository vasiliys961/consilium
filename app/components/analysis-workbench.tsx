"use client";
import {SpeechModelChoice} from './speech-model-choice';
import {selectedStt,transcribeRecording as transcribeStt} from '@/lib/stt-client';
import {sttCopy} from '@/lib/stt-copy';
import {workbenchText} from '@/lib/workbench-text-intake';
import {MaterialThumbnail} from './material-thumbnail';
import {cameraFileMetadata} from '@/lib/live-camera/file-metadata';
import {CameraImport} from './camera-import';
import instrumentStyles from './instrument.module.css';
import {PhoneImport} from './phone-import';
import {readVaultDraftVersioned,writeVaultDraftVersioned,registerVaultFlush} from '@/lib/local-vault';
import {instrumentDraftKey,instrumentDraftSignature} from '@/lib/instrument-draft';
import {persistInstrumentResult} from '@/lib/casebook';
import EcgFormatHelp from './ecg-format-help';
import {LocalizedFileInput} from '@/app/components/localized-file-input';
import {confirmCaseModuleSaved} from '@/lib/case-module-window';
import {imageModelLabel} from "@/packages/medical-images/routing";
import RadiologyModule from './radiology-module';
import{CaseConnections}from'./case-connections';
import{materialRoute,materialKey,restoreMaterial,storeOriginal}from'@/lib/material-routing';
import { CitationContent, fullTextAnchor } from "@/app/components/citation-content";
import { StudyReports } from './study-reports';
import { studyReportsText } from '@/lib/study-report';
import { LanguageSwitcher } from './language-switcher';
import { SourceSuggestions } from './source-suggestions';
import { EcgGridRuler } from './ecg-grid-ruler';
import type { VisualEcgMeasurement } from '@/packages/ecg/visual-measure';
import { reviewBeforeSending } from '@/lib/privacy-client';
import Link from 'next/link';
import{useRouter}from'next/navigation';
import {GeneticExtraction} from "@/app/components/genetic-extraction";
import {UltrasoundCapture} from './ultrasound-capture';
import {ImageProfileSelect} from "@/app/components/image-profile";
import type {ImageProfile} from "@/packages/medical-images/profiles";
import {AnalysisProgress} from '@/app/components/analysis-progress';
import {requestAnalysis,requestStreamedJson,type AnalysisProgressEvent} from '@/lib/analysis-stream';
import {ReferenceInstructions} from '@/app/components/product-guide';
import {PhysicianHelp,CaseTabHint} from "@/app/components/physician-help";
import {downloadDocx} from "@/lib/download-docx";
import {summarizeModelCosts} from '@/lib/cost-audit';

import { prepareFile } from "@/lib/case-intake";
import {prepareImage,prepareVideo} from "@/lib/media-intake";
import { workflowGuide } from "@/lib/workflow-guide";
import { WorkflowGuideView } from "@/app/components/workflow-guide";
import {useWorkspaceLanguage} from "@/app/components/workspace-language";
import { GenomicReviewView } from "@/app/components/genomic-review";
import {MedicationReviewView} from './drug-label-picker';
import { ClinicalReportView } from "@/app/components/clinical-report";
import { useEffect, useMemo, useRef, useState } from "react";
import { readCases, persistCase, caseTitle, openNewCase, type ClinicalCase } from "@/lib/casebook";
import type { CaseTask } from "@/lib/case-plan";
import type { CaseResult } from "@/lib/conductor";
import type { ActionTag } from "@/lib/draft";
import type { PixelBox } from "@/packages/intake/burned";
import { direction, LOCALES, moduleLocale, type Locale } from "@/lib/locale";
import { text } from "@/lib/messages";
import { unpackZip } from "@/packages/intake/zip";
import { isSkinName, scorePlane, type PlaneSample } from "@/packages/skin/quality";
import { ECG_LAYOUT, inspectEcg, isEcgSheet, leadPath, traceCsv, traceScale, traceXml, type EcgTrace } from "@/packages/ecg/inspect";
import { inspectLab, labLine } from "@/packages/labs/table";
import { labTextFromXlsx } from "@/packages/labs/xlsx";
import { inspectProse } from "@/packages/docs/prose";
import { textFromDocx } from "@/packages/docs/docx";
import { textFromPdf } from "@/packages/docs/pdf";
import { textFromVcfGzip } from "@/packages/genomics/vcf";
import { measureSpan, dicomLabel, parseDicom } from "@/packages/radiology/dicom";
import { closedPhotoReason, extraTiffReason, parseTiff } from "@/packages/radiology/tiff";
import { openDicomSeries, seriesReason } from "@/packages/radiology/series";
import { openProtocol } from "@/packages/sono/protocol";
import { clipGate, clipReason } from "@/packages/sono/clip";
import { loopReason } from "@/packages/sono/loop";
import { traceBinary } from "@/packages/ecg/open";
import { traceDicom } from "@/packages/ecg/wave";
import { downsample, hearReason, hearWindow, wavBase64, wavDurationSeconds } from "@/packages/translator/wav";

type LocalFile = {
  liveCapture?:import('@/lib/conductor').CaseFile['liveCapture'];intakeNote?:string;
  originalBinary?:string;originalMime?:string;
  processingModule?:'radiology';
  original?:File;
  frames?: Array<{time:number;image:string}>;
  id: string;
  name: string;
  bytes: number;
  sha256: string;
  url: string;
  image: boolean;
  imageData: string | null;
  dicomWindow: string | null;
  dicomClosed: boolean;
  photoClosed: "heic" | "tiff" | null;
  tiffExtra: boolean;
  series: { total: number; opened: boolean } | null;
  loop: "still" | "cine" | "unread" | null;
  spacing: [number, number] | null;
  text: string | null;
  binary: string | null;
  pdf: boolean;
  video: boolean;
  audio: boolean;
  plane: PlaneSample | null;
  clip: { taken: number; image: string | null; plane: PlaneSample | null } | null;
  voice: { seconds: number; audio: string | null } | null;
};

function actionLabel(copy: ReturnType<typeof text>, action: ActionTag) {
  if (action === "now") return copy.actionNow;
  if (action === "only-if") return copy.actionOnlyIf;
  if (action === "avoid") return copy.actionAvoid;
  if (action === "defer") return copy.actionDefer;
  return copy.actionInformation;
}

function spread(values: number[]) {
  let sum = 0;
  for (const value of values) sum += value;
  const mean = values.length === 0 ? 0 : sum / values.length;
  let total = 0;
  for (const value of values) total += (value - mean) * (value - mean);
  return values.length === 0 ? 0 : total / values.length;
}

async function planeOf(file: File): Promise<PlaneSample | null> {
  if (!file.type.startsWith("image/") || !isSkinName(file.name)) return null;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  const crop = 64;
  const sampleWidth = Math.min(crop, bitmap.width);
  const sampleHeight = Math.min(crop, bitmap.height);
  const originX = Math.max(0, Math.floor((bitmap.width - sampleWidth) / 2));
  const originY = Math.max(0, Math.floor((bitmap.height - sampleHeight) / 2));
  const canvas = document.createElement("canvas");
  canvas.width = sampleWidth;
  canvas.height = sampleHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    bitmap.close();
    return null;
  }
  context.drawImage(bitmap, originX, originY, sampleWidth, sampleHeight, 0, 0, sampleWidth, sampleHeight);
  const pixels = context.getImageData(0, 0, sampleWidth, sampleHeight).data;
  const gray: number[] = [];
  const reds: number[] = [];
  const greens: number[] = [];
  const blues: number[] = [];
  let saturation = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    const red = (pixels[index] ?? 0) / 255;
    const green = (pixels[index + 1] ?? 0) / 255;
    const blue = (pixels[index + 2] ?? 0) / 255;
    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    reds.push(red);
    greens.push(green);
    blues.push(blue);
    gray.push(0.2126 * red + 0.7152 * green + 0.0722 * blue);
    saturation += max === 0 ? 0 : (max - min) / max;
  }
  const sample = {
    width: bitmap.width,
    height: bitmap.height,
    sampleWidth,
    sampleHeight,
    gray,
    edge: [reds, greens, blues].sort((left, right) => spread(right) - spread(left))[0] ?? gray,
    saturation: saturation / (pixels.length / 4),
  };
  bitmap.close();
  return sample;
}

function planeFromCanvas(canvas: HTMLCanvasElement, width: number, height: number): PlaneSample | null {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context || canvas.width < 3 || canvas.height < 3) return null;
  const sampleWidth = Math.min(64, canvas.width);
  const sampleHeight = Math.min(64, canvas.height);
  const originX = Math.max(0, Math.floor((canvas.width - sampleWidth) / 2));
  const originY = Math.max(0, Math.floor((canvas.height - sampleHeight) / 2));
  const pixels = context.getImageData(originX, originY, sampleWidth, sampleHeight).data;
  const gray: number[] = [];
  let saturation = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    const red = (pixels[index] ?? 0) / 255;
    const green = (pixels[index + 1] ?? 0) / 255;
    const blue = (pixels[index + 2] ?? 0) / 255;
    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    gray.push(0.2126 * red + 0.7152 * green + 0.0722 * blue);
    saturation += max === 0 ? 0 : (max - min) / max;
  }
  return { width, height, sampleWidth, sampleHeight, gray, saturation: saturation / (pixels.length / 4) };
}

async function sampleClip(file: File): Promise<{ taken: number; image: string | null; plane: PlaneSample | null }> {
  const empty = { taken: 0, image: null, plane: null };
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("slow")), 4000);
      video.onloadeddata = () => {
        window.clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error("closed"));
      };
    });
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const marks = duration > 0.2 ? [0.15, 0.5, 0.85].map((part) => Math.min(duration * part, Math.max(0, duration - 0.05))) : [0];
    const frames: { image: string; plane: PlaneSample; quality: number }[] = [];
    for (const at of marks) {
      if (duration > 0) {
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 700);
          video.onseeked = () => {
            window.clearTimeout(timer);
            resolve();
          };
          video.currentTime = at;
        });
      }
      const sourceWidth = video.videoWidth;
      const sourceHeight = video.videoHeight;
      if (!sourceWidth || !sourceHeight) continue;
      const scale = Math.min(1, 480 / Math.max(sourceWidth, sourceHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(sourceWidth * scale));
      canvas.height = Math.max(1, Math.round(sourceHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) continue;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = canvas.toDataURL("image/jpeg", 0.72);
      const plane = planeFromCanvas(canvas, sourceWidth, sourceHeight);
      if (!plane || image.length > 1_500_000) continue;
      frames.push({ image, plane, quality: scorePlane(plane).quality });
    }
    if (!frames.length) return empty;
    frames.sort((left, right) => right.quality - left.quality);
    const best = frames[0];
    if (!best) return empty;
    return { taken: frames.length, image: clipGate(best.plane).readable ? best.image : null, plane: best.plane };
  } catch {
    return empty;
  } finally {
    URL.revokeObjectURL(url);
    video.removeAttribute("src");
    video.load();
  }
}

async function hearFile(file: File): Promise<{ seconds: number; audio: string | null } | null> {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData((await file.arrayBuffer()).slice(0));
    const seconds = decoded.duration;
    if (hearWindow(seconds) !== "short") return { seconds, audio: null };
    const frames = Math.min(decoded.length, Math.floor(decoded.sampleRate * 20));
    const mixed = new Float32Array(frames);
    const channels = decoded.numberOfChannels;
    for (let channel = 0; channel < channels; channel += 1) {
      const data = decoded.getChannelData(channel);
      for (let index = 0; index < frames; index += 1) mixed[index] += (data[index] ?? 0) / channels;
    }
    const audio = wavBase64(downsample(mixed, decoded.sampleRate, 16000), 16000);
    return { seconds, audio: hearWindow(wavDurationSeconds(audio)) === "short" ? audio : null };
  } catch {
    return null;
  } finally {
    await context.close();
  }
}

function dicomPreview(bytes: Uint8Array) {
  try {
    const parsed = parseDicom(bytes);
    const canvas = document.createElement("canvas");
    canvas.width = parsed.window.width;
    canvas.height = parsed.window.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const image = context.createImageData(canvas.width, canvas.height);
    image.data.set(parsed.pixels);
    context.putImageData(image, 0, 0);
    const url = canvas.toDataURL("image/png");
    const windowText = parsed.window.center !== null && parsed.window.widthWindow !== null
      ? `${parsed.window.center} / ${parsed.window.widthWindow}`
      : "";
    return { url, imageData: url.length <= 1_500_000 ? url : null, window: windowText || null, spacing: parsed.window.spacing };
  } catch {
    return null;
  }
}

function seriesFrame(series: { window: { width: number; height: number; center: number | null; widthWindow: number | null; spacing: [number, number] | null }; pixels: Uint8ClampedArray }) {
  const canvas = document.createElement("canvas");
  canvas.width = series.window.width;
  canvas.height = series.window.height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const image = context.createImageData(canvas.width, canvas.height);
  image.data.set(series.pixels);
  context.putImageData(image, 0, 0);
  const url = canvas.toDataURL("image/png");
  const windowText = series.window.center !== null && series.window.widthWindow !== null
    ? `${series.window.center} / ${series.window.widthWindow}`
    : "";
  return { url, imageData: url.length <= 1_500_000 ? url : null, window: windowText || null, spacing: series.window.spacing };
}

function tiffPreview(bytes: Uint8Array) {
  try {
    const parsed = parseTiff(bytes);
    const canvas = document.createElement("canvas");
    canvas.width = parsed.width;
    canvas.height = parsed.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const image = context.createImageData(canvas.width, canvas.height);
    image.data.set(parsed.pixels);
    context.putImageData(image, 0, 0);
    const url = canvas.toDataURL("image/png");
    return { url, imageData: url.length <= 1_500_000 ? url : null, extra: parsed.extra };
  } catch {
    return null;
  }
}

function dataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function modalityLabel(copy: ReturnType<typeof text>, modality: string): string {
  if (modality === "ecg") return copy.windowEcg;
  if (modality === "radiology") return copy.windowRadiograph;
  if (modality === "ultrasound") return copy.windowUltrasound;
  if (modality === "dermatology") return copy.windowDermoscopy;
  if (modality === "histology") return copy.windowHistology;
  if (modality === "genetics") return copy.kindGenetics;
  if (modality === "document") return copy.kindDocument;
  if (modality === "audio") return copy.kindAudio;
  if (modality === "archive") return copy.kindArchive;
  return copy.kindUnknown;
}

function viewerWindow(name: string | undefined, modality: string | undefined, reading: string | undefined) {
  if (reading) return reading;
  if (modality === "dermatology") return "dermoscopy";
  if (modality === "histology") return "histology";
  if (modality === "ultrasound") return "ultrasound";
  if (modality === "document") return "document";
  if (!name) return "plain";
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf") || lower.endsWith(".docx") || lower.endsWith(".txt") || lower.endsWith(".json")) return "document";
  if (lower.includes("derm")) return "dermoscopy";
  if (/histo|slide|wsi|biops/.test(lower)) return "histology";
  if (/\.(mp4|mov|avi)$/.test(lower) || /ultrasound|sono|efast/.test(lower)) return "ultrasound";
  if (/\.(dcm|dicom|tif|tiff|heic|heif)$/.test(lower)) return "radiology";
  return "plain";
}

function findingLabel(copy: ReturnType<typeof text>, code: string) {
  if (code === "dose") return copy.findingDose;
  if (code === "number") return copy.findingNumber;
  if (code === "negation") return copy.findingNegation;
  if (code === "term") return copy.findingTerm;
  if (code === "drug") return copy.findingDrug;
  return code;
}

function checklistLabel(copy: ReturnType<typeof text>, item: string) {
  if (item === "pattern") return copy.pattern;
  if (item === "colors") return copy.colors;
  if (item === "network") return copy.network;
  if (item === "vessels") return copy.vessels;
  if (item === "architecture") return copy.architecture;
  if (item === "nuclei") return copy.nuclei;
  if (item === "stain") return copy.stain;
  return item;
}

function frameLabel(result: CaseResult | null, name: string) {
  const frameId = result?.ledger.find((entry) => entry.source === name)?.frameId;
  return frameId ? ` · ${frameId}` : "";
}

function imagePoint(image: HTMLImageElement, clientX: number, clientY: number) {
  const rect = image.getBoundingClientRect();
  if (!image.naturalWidth || !image.naturalHeight) return null;
  const scale = Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
  const drawnWidth = image.naturalWidth * scale;
  const drawnHeight = image.naturalHeight * scale;
  const offsetX = rect.left + (rect.width - drawnWidth) / 2;
  const offsetY = rect.top + (rect.height - drawnHeight) / 2;
  const x = (clientX - offsetX) / scale;
  const y = (clientY - offsetY) / scale;
  if (x < 0 || y < 0 || x > image.naturalWidth || y > image.naturalHeight) return null;
  return { x, y };
}

function drawInk(canvas: HTMLCanvasElement, image: HTMLImageElement, boxes: PixelBox[]) {
  const rect = image.getBoundingClientRect();
  canvas.width = Math.max(1, Math.round(rect.width));
  canvas.height = Math.max(1, Math.round(rect.height));
  canvas.style.left = `${image.offsetLeft}px`;
  canvas.style.top = `${image.offsetTop}px`;
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  const context = canvas.getContext("2d");
  if (!context || !image.naturalWidth) return;
  context.clearRect(0, 0, canvas.width, canvas.height);
  const scale = Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
  const offsetX = (rect.width - image.naturalWidth * scale) / 2;
  const offsetY = (rect.height - image.naturalHeight * scale) / 2;
  context.fillStyle = "black";
  for (const box of boxes) {
    context.fillRect(offsetX + box.x * scale, offsetY + box.y * scale, box.width * scale, box.height * scale);
  }
}

function drawEcg(canvas: HTMLCanvasElement, trace: EcgTrace) {
  const width = 960;
  const height = 620;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.fillStyle = "#f3f7f4";
  context.fillRect(0, 0, width, height);
  const cellWidth = width / 4;
  const cellHeight = height / 3;
  context.strokeStyle = "#d3e6dc";
  context.lineWidth = 1;
  for (let column = 1; column < 4; column += 1) {
    context.beginPath();
    context.moveTo(column * cellWidth, 0);
    context.lineTo(column * cellWidth, height);
    context.stroke();
  }
  for (let row = 1; row < 3; row += 1) {
    context.beginPath();
    context.moveTo(0, row * cellHeight);
    context.lineTo(width, row * cellHeight);
    context.stroke();
  }
  const scale = traceScale(trace.leads);
  context.fillStyle = "#1c3d32";
  context.font = "18px Iowan Old Style, Palatino, serif";
  context.strokeStyle = "#1c3d32";
  context.lineWidth = 1.5;
  ECG_LAYOUT.forEach((row, rowIndex) => {
    row.forEach((lead, columnIndex) => {
      const originX = columnIndex * cellWidth + 16;
      const originY = rowIndex * cellHeight + 12;
      context.fillText(lead, originX, originY + 16);
      const points = leadPath(trace.leads[lead], cellWidth - 36, cellHeight - 48, scale.min, scale.max);
      context.beginPath();
      points.forEach(([x, y], index) => {
        const pointX = originX + x;
        const pointY = originY + 28 + y;
        if (index === 0) context.moveTo(pointX, pointY);
        else context.lineTo(pointX, pointY);
      });
      context.stroke();
    });
  });
}

function money(usd: number) {
  if (usd === 0) return "0.00";
  return usd < 0.01 ? usd.toFixed(4) : usd.toFixed(2);
}

function base64Of(bytes: Uint8Array) {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

const seenPhoneFiles = new Set<string>();

type QrEncoder = (
  value: string,
  options: { margin: number; width: number; errorCorrectionLevel: "M" },
) => Promise<string>;

function fileFromDataUrl(name: string, dataUrl: string): File | null {
  const match = /^data:([^;,]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match) return null;
  const binary = atob(match[2].replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new File([new Uint8Array(bytes)], name, { type: match[1] });
}

async function sha256Of(file: File) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

import {useCaseSessionGuard} from './case-session-guard';
import {SonopusEstimate} from './sonopus-estimate';
import {readVaultCaseById} from '@/lib/local-vault';
import {workbenchRequestText,workbenchResultDescription} from '@/lib/workbench-context';
export default function AnalysisWorkbench({fixedProfile,imageModule=false,liveUltrasound=false}:{fixedProfile?:ImageProfile;imageModule?:boolean;liveUltrasound?:boolean}) {
  const router=useRouter();
  const compact=Boolean(fixedProfile==='ecg'||imageModule||fixedProfile==='ultrasound'||liveUltrasound);
  const instrument=liveUltrasound?'sonopus':fixedProfile==='ultrasound'?'ultrasound':fixedProfile==='ecg'?'ecg':'images';
  const [draftLoaded,setDraftLoaded]=useState(!compact),[editedDescription,setEditedDescription]=useState(''),[runId,setRunId]=useState('');
  const draftRevision=useRef<string>(),lastSavedSignature=useRef('');
  const draftKey=useRef(''),originSources=useRef<string[]>([]);
  const sourceBytes=useRef(new Map<string,{binary:string;mime:string}>());
  const [helpOpen,setHelpOpen]=useState(false);
  const [imageProfile,setImageProfile]=useState<ImageProfile>(fixedProfile??"auto");
  const [progress,setProgress]=useState<AnalysisProgressEvent[]>([]);const [preview,setPreview]=useState("");
  const {t,language,setLanguage}=useWorkspaceLanguage();

  const [casebook, setCasebook] = useState<ClinicalCase[]>([]);
  const [linkedCase, setLinkedCase] = useState("");
  useCaseSessionGuard(linkedCase);
  const [continueDiscussion,setContinueDiscussion]=useState(false);
  const [radiologyOpen,setRadiologyOpen]=useState(false);
  const importedCase=useRef('');
  const [bridgeNotice, setBridgeNotice] = useState("");
  useEffect(()=>{if(compact&&!draftLoaded)return;void readCases().then(async values=>{setCasebook(values);const id=new URLSearchParams(location.search).get('case');const value=values.find(c=>c.id===id&&c.status==='active');if(!value||importedCase.current===id)return;importedCase.current=id!;setLinkedCase(value.id);const selectedKey=new URLSearchParams(location.search).get('material');
    const materials=selectedKey?value.files.filter(file=>materialKey(file)===selectedKey&&(fixedProfile!=='ecg'||materialRoute(file)!=='radiology')):fixedProfile==='ecg'?value.files.filter(file=>materialRoute(file)==='ecg'):[];
    if(selectedKey && !materials.length){setBridgeNotice('Выбранный материал больше не доступен в случае.');return;}
    if(imageModule&&materials.length===1&&materials[0].imageProfile)setImageProfile(materials[0].imageProfile);
    originSources.current=materials.map(materialKey);const loaded=(await Promise.all(materials.map(restoreMaterial))).filter((f):f is File=>f!==null);if(loaded.length){const transfer=new DataTransfer();loaded.forEach(f=>transfer.items.add(f));await addFiles(transfer.files);setFiles(previous=>previous.map(file=>{const source=materials.find(f=>f.name===file.name);return source?{...file,sha256:source.sha256??file.sha256,processingModule:source.processingModule,text:source.text??file.text,imageData:source.image??file.imageData}:file;}));}}).catch(()=>setBridgeNotice('Локальные случаи недоступны.'));},[compact,draftLoaded]);
  async function exportMaterials(){return Promise.all(files.map(async file=>{const original=file.original&&(/\.(dcm|dicom|zip)$/i.test(file.name))?await storeOriginal(file.original):null;return {...(original??{}),name:file.name,bytes:file.bytes,sha256:file.sha256,liveCapture:file.liveCapture,intakeNote:file.intakeNote,...(file.processingModule?{processingModule:file.processingModule}:{}),...(file.text?{text:file.text}:{}),...(file.imageData?{image:file.imageData}:{}),...(file.binary?{binary:file.binary}:{}),...(file.frames?.length?{frames:file.frames}:{}),imageProfile,...(imageMeasurements[file.id]?.length?{intakeNote:[file.intakeNote,...imageMeasurements[file.id].map(item=>`${item.metric}: ${item.value} ${item.unit}; ${item.basis}`)].filter(Boolean).join('\n')}:{})};}));}
  const [transferring,setTransferring]=useState(false);
  const transferInFlight=useRef(false);

  async function openInEcg(){
    if(!selected)return;
    try{await persistInstrumentDraft();const saved=await readVaultDraftVersioned<typeof instrumentSnapshot.current>(draftKey.current);if(!saved.value)throw Error('Draft missing');
      const page=new URL('/ecg',location.origin),query=new URLSearchParams(location.search),owner=query.get('case')||linkedCase;
      if(owner){page.searchParams.set('case',owner);page.searchParams.set('returnCase',query.get('returnCase')||owner);}
      page.searchParams.set('material',selected.sha256||selected.name);page.searchParams.set('handoff',crypto.randomUUID());
      const target=instrumentDraftKey('ecg',page.searchParams);await writeVaultDraftVersioned(target,{...saved.value,files:saved.value.files.filter(f=>f.id===selected.id),imageProfile:'ecg',result:null,editedDescription:'',runId:crypto.randomUUID()},undefined);
      window.location.assign(page.pathname+page.search);
    }catch{setBridgeNotice('Черновик не сохранён. Сохраните оригинал на диске.');}
  }

  async function transferToCase(create=false) {
    if (transferInFlight.current || (!files.length && !result && !note.trim())) return;
    transferInFlight.current=true;
    setTransferring(true);
    try {
      const cases=await readCases();
      const target=create?await openNewCase(cases):cases.find(item=>item.id===linkedCase);
      if (!target || target.status==='closed') throw Error('Выберите открытый случай.');
      const materials=await exportMaterials();
      if(compact){await persistInstrumentDraft();await persistInstrumentResult(target.id,{module:instrument,runId,description:editedDescription,files:materials,result,sourceKeys:target.id===new URLSearchParams(location.search).get('case')?originSources.current:undefined});await persistInstrumentDraft();if(!confirmCaseModuleSaved(target.id))window.location.assign('/workspace?case='+encodeURIComponent(target.id)+'#saved-results');return;}
      const known=new Set(target.files.map(materialKey));
      const now=new Date().toISOString();
      await persistCase({
        ...target,
        updated:now,
        context:create?note:target.context,
        files:[...target.files,...materials.filter(file=>{
          const key=materialKey(file);
          if(known.has(key))return false;
          known.add(key);
          return true;
        })],
        analyses:result?[{
          id:crypto.randomUUID(),at:now,kind:'analysis',
          question:fixedProfile==='ecg'?'Заключение ЭКГ':imageModule?'Описание изображения':'Результат рабочей станции',
          context:note,result,
        },...target.analyses]:target.analyses,
      });
      window.dispatchEvent(new CustomEvent('concilium-case-updated'));
      if(!confirmCaseModuleSaved(target.id))window.location.assign('/workspace?case='+encodeURIComponent(target.id));
    } catch(error) {
      const message=error instanceof Error?error.message:'';
      setBridgeNotice(compact?(message.includes('Source material changed')?'Выбранный материал больше не доступен в случае.':message==='case_not_active'?'Случай завершён или удалён. Начните чистую работу.':message==='Выберите открытый случай.'?message:'Не удалось передать материалы в случай.'):(message||'Не удалось передать материалы в случай.'));
    } finally {
      transferInFlight.current=false;
      setTransferring(false);
    }
  }

  const [referenceFiles,setReferenceFiles]=useState<import("@/lib/conductor").CaseFile[]>([]);
  const [libraryNotice,setLibraryNotice]=useState("");
  const [task, setTask] = useState<CaseTask | "auto">("auto");
  const locale:Locale=language;
  const [note, setNote] = useState("");
  const [shelf, setShelf] = useState({ title: "", edition: "", chapter: "", page: "", url: "" });
  const [speech, setSpeech] = useState("");
  const [clip, setClip] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [patientLanguage, setPatientLanguage] = useState<Locale>('en');
  const [hearError, setHearError] = useState(false);
  const [caseError, setCaseError] = useState(false);
  const [caseErrorMessage,setCaseErrorMessage]=useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [forPatient, setForPatient] = useState(false);
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [consilium, setConsilium] = useState(false);
  const [imageSecondOpinion,setImageSecondOpinion]=useState(false);
  const [result, setResult] = useState<CaseResult | null>(null);
  const [history, setHistory] = useState<CaseResult[]>([]);
  const [revision, setRevision] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [brush, setBrush] = useState(false);
  const [ruler, setRuler] = useState(false);
  const [rulerMark, setRulerMark] = useState<{ id: string; text: string } | null>(null);
  const rulerStart = useRef<{ x: number; y: number } | null>(null);
  const [masks, setMasks] = useState<Record<string, PixelBox[]>>({});
  const [imageMeasurements, setImageMeasurements] = useState<Record<string, VisualEcgMeasurement[]>>({});
  const [phoneToken, setPhoneToken] = useState<string | null>(null);
  const [phoneLink, setPhoneLink] = useState<{ url: string; qr: string } | null>(null);
  const [phoneOrigin,setPhoneOrigin]=useState<string|null>(null);
  const [phoneHint,setPhoneHint]=useState("");
  const [phoneError, setPhoneError] = useState(false);
  const addFilesRef = useRef<(list: FileList | null) => Promise<void>>(async () => {});
  const listenRef = useRef<(() => void) | null>(null);
  const frameRef = useRef<HTMLImageElement>(null);
  const inkRef = useRef<HTMLCanvasElement>(null);
  const brushStroke = useRef<{ id: string; x: number; y: number } | null>(null);
  const maskUndo = useRef<Record<string, number[]>>({});
  const ecgRef = useRef<HTMLCanvasElement>(null);
  const copy = text(locale);
  const costAudit = result ? summarizeModelCosts(result.cost) : null;

  const instrumentSnapshot=useRef({files,note,result,editedDescription,runId,linkedCase,selectedId,masks,imageMeasurements,imageProfile,originSources:originSources.current});
  instrumentSnapshot.current={files,note,result,editedDescription,runId,linkedCase,selectedId,masks,imageMeasurements,imageProfile,originSources:originSources.current};
  const draftWrites=useRef(Promise.resolve());
  async function persistInstrumentDraft(){
    if(!compact||!draftLoaded)return;const snapshot=instrumentSnapshot.current;const signature=instrumentDraftSignature(snapshot);
    const pending=draftWrites.current.catch(()=>{}).then(async()=>{
    if(signature===lastSavedSignature.current)return;
    const packed=await Promise.all(snapshot.files.map(async file=>{let bytes=sourceBytes.current.get(file.sha256);if(!bytes&&file.original){if(file.original.size>64*1024*1024)throw Error('File too large for local draft');bytes={binary:base64Of(new Uint8Array(await file.original.arrayBuffer())),mime:file.original.type};sourceBytes.current.set(file.sha256,bytes);}const {original,url,...rest}=file;return {...rest,originalBinary:bytes?.binary??file.originalBinary,originalMime:bytes?.mime??file.originalMime,url:''};}));
    draftRevision.current=await writeVaultDraftVersioned(draftKey.current,{...snapshot,files:packed},draftRevision.current);lastSavedSignature.current=signature;
    });draftWrites.current=pending;return pending;
  }
  useEffect(()=>{if(!compact)return;let active=true;draftKey.current=instrumentDraftKey(instrument,new URLSearchParams(location.search));
    void readVaultDraftVersioned<typeof instrumentSnapshot.current>(draftKey.current).then(async({value:draft,revision})=>{
      draftRevision.current=revision;if(draft)lastSavedSignature.current=instrumentDraftSignature(draft);
      if(!active)return;
      if(draft){const owner=new URLSearchParams(location.search).get('case');const cases=await readCases();if(owner&&!cases.some(c=>c.id===owner&&!c.deletedAt&&(!draft.originSources?.length||draft.originSources.every(k=>c.files.some(f=>materialKey(f)===k)))))throw Error('Source changed');
        const restored=draft.files.map(file=>{const original=file.originalBinary?new File([Uint8Array.from(atob(file.originalBinary),c=>c.charCodeAt(0))],file.name,{type:file.originalMime}):undefined;return {...file,original,url:file.imageData??(original?URL.createObjectURL(original):'')};});
        setFiles(restored);setNote(draft.note);setResult(draft.result);setEditedDescription(draft.editedDescription);setRunId(draft.runId||crypto.randomUUID());setLinkedCase(owner||draft.linkedCase);setSelectedId(draft.selectedId);setMasks(draft.masks??{});setImageMeasurements(draft.imageMeasurements??{});setImageProfile(draft.imageProfile??fixedProfile??'auto');originSources.current=draft.originSources??[];if(owner&&restored.length)importedCase.current=owner;
      }else{setRunId(crypto.randomUUID());const query=new URLSearchParams(location.search),owner=query.get('case'),id=query.get('result');if(owner&&id){const value=await readVaultCaseById(owner),event=value?.events.find(e=>e.id===id&&e.moduleResult?.module===instrument&&e.moduleResult.sources.some(s=>s.key===query.get('material')));if(event){setEditedDescription(event.text);setRunId(event.id);setResult(value?.analyses.find(a=>a.id===id)?.result??null);}}}
      if(active)setDraftLoaded(true);
    }).catch(()=>setBridgeNotice('Не удалось открыть локальный черновик. Вернитесь в случай.'));
    return()=>{active=false;};
  },[compact,instrument]);
  useEffect(()=>{if(compact&&draftLoaded)void persistInstrumentDraft().catch(()=>setBridgeNotice('Черновик не сохранён. Сохраните оригинал на диске.'));},[compact,draftLoaded,files,note,result,editedDescription,runId,linkedCase,selectedId,masks,imageMeasurements,imageProfile]);
  useEffect(()=>registerVaultFlush(persistInstrumentDraft),[compact,draftLoaded]);
  useEffect(() => () => listenRef.current?.(), []);



  useEffect(() => {
    if (!phoneToken) return;
    const url = `${phoneOrigin ?? window.location.origin}/phone/send#token=${encodeURIComponent(phoneToken)}&locale=${encodeURIComponent(locale)}`;
    let cancelled = false;
    void import("qrcode")
      .then((loaded) => {
        const candidate = loaded as { toDataURL?: QrEncoder; default?: { toDataURL?: QrEncoder } };
        const encode = candidate.toDataURL ?? candidate.default?.toDataURL;
        if (!encode) throw new Error("qr");
        return encode(url, { margin: 1, width: 220, errorCorrectionLevel: "M" });
      })
      .then((qr) => {
        if (!cancelled) setPhoneLink({ url, qr });
      })
      .catch(() => {
        if (!cancelled) setPhoneError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [phoneToken, locale, phoneOrigin]);

  useEffect(() => {
    if (!phoneToken) return;
    let stopped = false;
    let since = 0;
    let pulling = false;
    const pull = async () => {
      if (stopped || pulling) return;
      pulling = true;
      try {
        const response = await fetch(`/api/phone/events?token=${encodeURIComponent(phoneToken)}&since=${since}`);
        const body = (await response.json()) as { files?: { id: number; name: string; dataUrl: string }[] };
        if (stopped || !response.ok || !body.files?.length) return;
        const incoming: File[] = [];
        for (const item of body.files) {
          if (item.id > since) since = item.id;
          const key = `${phoneToken}:${item.id}`;
          if (seenPhoneFiles.has(key)) continue;
          const file = fileFromDataUrl(item.name, item.dataUrl);
          if (!file) continue;
          seenPhoneFiles.add(key);
          incoming.push(file);
        }
        if (incoming.length) {
          const list = new DataTransfer();
          for (const file of incoming) list.items.add(file);
          await addFilesRef.current(list.files);
        }
      } catch {
        // The next poll asks again.
      } finally {
        pulling = false;
      }
    };
    void pull();
    const timer = window.setInterval(() => void pull(), 2000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [phoneToken]);
  const selected = files.find((file) => file.id === selectedId) ?? null;
  const ecgTrace = useMemo(() => {
    const name = selected?.name.toLowerCase() ?? "";
    if (selected?.text && name.endsWith(".csv")) return traceCsv(selected.text);
    if (selected?.text && name.endsWith(".xml")) return traceXml(selected.text);
    if (selected?.binary && [".edf", ".mat", ".scp", ".dcm", ".dicom"].some((ext) => name.endsWith(ext))) return traceBinary(selected.name, selected.binary);
    return null;
  }, [selected?.binary, selected?.name, selected?.text]);
  const selectedEntry = result?.ledger.find(entry => selected && (entry.clientId === selected.id || entry.source === selected.name)) ?? null;
  const labFinding = selectedEntry?.labs
    ? selectedEntry.labs
    : selected?.text
      ? inspectLab({ name: selected.name, text: selected.text }, moduleLocale(locale))
      : null;
  const proseFinding = selectedEntry?.prose
    ? selectedEntry.prose
    : selected
      ? inspectProse({ name: selected.name, text: selected.text ?? undefined }, moduleLocale(locale))
      : null;
  const sheetReason = selectedEntry?.status === "read" ? null : selected && isEcgSheet(selected.name)
    ? inspectEcg({ name: selected.name }, moduleLocale(locale))?.reason ?? null
    : !ecgTrace&&selected?inspectEcg({name:selected.name,text:selected.text??undefined,binary:selected.binary??undefined},moduleLocale(locale))?.reason??null:null;
  const windowName = ecgTrace || sheetReason
    ? "ecg"
    : selected?.loop || selected?.video
      ? "ultrasound"
      : selected?.series
        ? "radiology"
        : viewerWindow(selected?.name, selectedEntry?.modality, selectedEntry?.reading?.window);
  const previewOrder = selected && !selectedEntry && (selected.video || selected.loop === "still")
    ? openProtocol(selected.name, moduleLocale(locale))
    : null;

  useEffect(() => {
    const canvas = ecgRef.current;
    if (!canvas || !ecgTrace) return;
    drawEcg(canvas, ecgTrace);
  }, [ecgTrace]);
  const qualityText = selectedEntry?.reading?.quality == null ? "" : selectedEntry.reading.quality.toFixed(2);
  const specialist = result?.readings.find((item) => item.source === selected?.name) ?? null;
  const writtenIds = new Set(specialist?.items.map((item) => item.id) ?? []);
  const checklist = (selectedEntry?.reading?.checklist ?? [])
    .filter((item) => !writtenIds.has(item))
    .map((item) => checklistLabel(copy, item))
    .join(", ");
  const missingViews = selectedEntry?.reading?.missingViews.join(", ") ?? "";

  async function describe(file: File): Promise<LocalFile> {
    const lower = file.name.toLowerCase();
    const signal = [".edf", ".mat", ".scp"].some((ext) => lower.endsWith(ext));
    const dicom = lower.endsWith(".dcm") || lower.endsWith(".dicom");
    const spreadsheet = lower.endsWith(".xlsx") && file.size <= 1_500_000 ? await labTextFromXlsx(new Uint8Array(await file.arrayBuffer())).catch(() => null) : null;
    const documentText = lower.endsWith(".docx") && file.size <= 1_500_000 ? await textFromDocx(new Uint8Array(await file.arrayBuffer())).catch(() => null) : null;
    const pdfText = lower.endsWith(".pdf") && !isEcgSheet(file.name) && file.size <= 1_500_000 ? await textFromPdf(new Uint8Array(await file.arrayBuffer())).catch(() => null) : null;
    const vcfText = lower.endsWith(".vcf.gz") && file.size <= 1_500_000 ? await textFromVcfGzip(new Uint8Array(await file.arrayBuffer())).catch(() => null) : null;
    const dicomBytes = dicom && file.size <= 8_000_000 ? new Uint8Array(await file.arrayBuffer()) : null;
    const tiffBytes = (lower.endsWith(".tif") || lower.endsWith(".tiff")) && file.size <= 8_000_000 ? new Uint8Array(await file.arrayBuffer()) : null;
    const heic = lower.endsWith(".heic") || lower.endsWith(".heif");
    const label = dicomBytes ? dicomLabel(dicomBytes) : null;
    const ultrasound = label?.modality === "US";
    const cine = ultrasound && (label?.frames ?? 1) > 1;
    const preview = dicomBytes && !cine ? dicomPreview(dicomBytes) : null;
    const loop = !ultrasound ? null : cine ? "cine" : preview ? "still" : "unread";
    const tiff = tiffBytes ? tiffPreview(tiffBytes) : null;
    const wave = dicomBytes && !preview && !ultrasound && file.size <= 1_500_000 ? traceDicom(dicomBytes) : null;
    const closedLoop = loop === "cine" || loop === "unread";
    const video = [".mp4", ".mov", ".avi"].some((ext) => lower.endsWith(ext));
    const audio = [".wav", ".mp3", ".m4a", ".ogg", ".aac", ".flac"].some((ext) => lower.endsWith(ext));
    const clip = video ? await sampleClip(file) : null;
    const frames=video?await prepareVideo(file).catch(()=>[]):undefined;
    const voice = audio ? await hearFile(file) : null;
    return {
      id: crypto.randomUUID(),
      ...cameraFileMetadata(file),
      original:file,
      name: file.name,
      bytes: file.size,
      sha256: await sha256Of(file),
      url: closedLoop ? "" : preview?.url ?? tiff?.url ?? URL.createObjectURL(file),
      image: closedLoop ? false : preview ? true : tiff ? true : heic ? false : file.type.startsWith("image/"),
      imageData: closedLoop ? null : preview?.imageData ?? tiff?.imageData ?? clip?.image ?? (file.type.startsWith("image/") && file.size <= 8_000_000 ? await prepareImage(file).catch(()=>null) : null),
      dicomWindow: loop ? null : preview?.window ?? null,
      dicomClosed: dicom && !ultrasound && !preview && !wave,
      photoClosed: heic ? "heic" : tiffBytes && !tiff ? "tiff" : null,
      tiffExtra: tiff?.extra ?? false,
      series: null,
      loop,
      clip,
      frames,
      voice,
      spacing: loop ? null : preview?.spacing ?? null,
      text: cameraFileMetadata(file).intakeNote ?? spreadsheet
        ?? documentText
        ?? pdfText
        ?? vcfText
        ?? await workbenchText(file),
      binary: (signal || lower.endsWith(".pdf")) && file.size <= 8_000_000
        ? base64Of(new Uint8Array(await file.arrayBuffer()))
        : wave && dicomBytes
          ? base64Of(dicomBytes)
          : null,
      pdf: file.type === "application/pdf" || lower.endsWith(".pdf"),
      video,
      audio,
      plane: clip?.plane ?? (await planeOf(file)),
    };
  }

  async function addFiles(list: FileList | null) {
    if(liveUltrasound&&list&&Array.from(list).some(file=>!/^image\/(png|jpeg|webp)$/i.test(file.type)||!/\.(png|jpe?g|webp)$/i.test(file.name))){setBridgeNotice('Для SonOpus добавляйте выбранные кадры PNG, JPEG или WEBP. Клипы откройте в УЗИ.');return;}
    if (!list?.length) return;
    const incoming: LocalFile[] = [];
    for (const file of Array.from(list)) {
      if (file.name.toLowerCase().endsWith(".zip")) {
        const packed = new Uint8Array(await file.arrayBuffer());
        const series = await openDicomSeries(packed).catch(() => null);
        if (series) {
          const frame = series.opened ? seriesFrame(series) : null;
          incoming.push({
            id: crypto.randomUUID(),
            original:file,
            name: file.name,
            bytes: file.size,
            sha256: await sha256Of(file),
            url: frame?.url ?? "",
            image: Boolean(frame),
            imageData: frame?.imageData ?? null,
            dicomWindow: frame?.window ?? null,
            dicomClosed: false,
            photoClosed: null,
            tiffExtra: false,
            series: { total: series.total, opened: Boolean(frame) },
            loop: null,
            clip: null,
            spacing: frame?.spacing ?? null,
            text: null,
            binary: null,
            pdf: false,
            video: false,
            audio: false,
            plane: null,
            voice: null,
          });
          continue;
        }
        const members = await unpackZip(packed).catch(() => []);
        if (members.length) {
          for (const member of members) {
            incoming.push(member.data ? await describe(new File([new Uint8Array(member.data)], member.name)) : {
              id: crypto.randomUUID(),
              name: member.name,
              bytes: member.bytes,
              sha256: "",
              url: "",
              image: false,
              imageData: null,
              dicomWindow: null,
              dicomClosed: false,
              photoClosed: null,
              tiffExtra: false,
              series: null,
              loop: null,
              clip: null,
              spacing: null,
              text: null,
              binary: null,
              pdf: member.name.toLowerCase().endsWith(".pdf"),
              video: false,
              audio: [".wav", ".mp3", ".m4a", ".ogg", ".aac", ".flac"].some((ext) => member.name.toLowerCase().endsWith(ext)),
              plane: null,
              voice: null,
            });
          }
          continue;
        }
      }
      incoming.push(await describe(file));
    }
    setFiles((current) => {const captured=new Set(current.flatMap(file=>file.liveCapture?[file.liveCapture.id]:[]));return [...current,...incoming.filter(file=>{if(!file.liveCapture)return true;if(captured.has(file.liveCapture.id))return false;captured.add(file.liveCapture.id);return true;})];});
    setSelectedId((current) => current ?? incoming[0]?.id ?? null);
  }
  addFilesRef.current = addFiles;

  async function openPhone() {
    setPhoneError(false);
    try {
      const response = await fetch("/api/phone/session", { method: "POST" });
      const body = (await response.json()) as { token?: string; phoneOrigin?: string | null; connectionHint?: string | null };
      if (!response.ok || !body.token) throw new Error("phone");
      setPhoneToken(body.token);
      setPhoneOrigin(body.phoneOrigin ?? null);setPhoneHint(body.connectionHint ?? "Телефон и компьютер должны быть в одной Wi-Fi сети. Через локальный HTTP используйте выбор фото/видео/аудиофайла; запись микрофоном требует HTTPS.");
    } catch {
      setPhoneError(true);
    }
  }

  async function toggleListen() {
    if (listenRef.current) {
      listenRef.current();
      return;
    }
    setHearError(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const context = new AudioContext();
      const source = context.createMediaStreamSource(stream);
      const processor = context.createScriptProcessor(4096, 1, 1);
      const silent = context.createGain();
      silent.gain.value = 0;
      const chunks: Float32Array[] = [];
      let samples = 0;
      let stopped = false;
      const rate = context.sampleRate;
      const finish = () => {
        if (stopped) return;
        stopped = true;
        processor.disconnect();
        source.disconnect();
        silent.disconnect();
        stream.getTracks().forEach((track) => track.stop());
        void context.close();
        listenRef.current = null;
        setListening(false);
        const merged = new Float32Array(samples);
        let offset = 0;
        for (const chunk of chunks) {
          merged.set(chunk, offset);
          offset += chunk.length;
        }
        const audio = wavBase64(downsample(merged, rate, 16000), 16000);
        if ((wavDurationSeconds(audio) ?? 0) >= 0.2) setClip(audio);
      };
      processor.onaudioprocess = (event) => {
        const data = new Float32Array(event.inputBuffer.getChannelData(0));
        chunks.push(data);
        samples += data.length;
        if (samples >= rate * 20) finish();
      };
      source.connect(processor);
      processor.connect(silent);
      silent.connect(context.destination);
      listenRef.current = finish;
      setListening(true);
      setClip(null);
    } catch {
      setHearError(true);
      setListening(false);
    }
  }

  async function transcribeRecording() {
    if (!clip || transcribing || analyzing) return;
    setTranscribing(true);setHearError(false);
    try {
      const bytes=Uint8Array.from(atob(clip.replace(/^data:audio\/wav;base64,/,'')),char=>char.charCodeAt(0));
      const reply=await transcribeStt(new File([bytes],'dictation.wav',{type:'audio/wav'}),locale,selectedStt(),new AbortController().signal);
      setSpeech(reply.text);
    } catch { setHearError(true); }
    finally { setTranscribing(false); }
  }

  const isRadiologyFile=(file:LocalFile)=>file.processingModule==='radiology'||Boolean(file.series)||(['xray','ct','mri'].includes(imageProfile)&&file.image)||(!file.loop&&materialRoute({name:file.name,binary:file.binary??undefined,text:file.text??undefined})==='radiology');
  async function openCase() {
    if (analyzing || transcribing) return;
    const dicom=files.filter(isRadiologyFile);
    if(dicom.length){setRadiologyOpen(true);setBridgeNotice('DICOM передан в Opus Radiology. Запустите анализ исследования и верните результат в случай.');return;}
    setAnalyzing(true);setProgress([]);setPreview("");
    setCaseError(false);setCaseErrorMessage("");
    const askOpinions = consilium;
    if (askOpinions) setConsilium(true);
    const audience: "patient"|"screen" = forPatient ? "patient" : "screen";
    const fileAudio = selected?.voice?.audio ?? files.find((item) => item.voice?.audio)?.voice?.audio ?? null;
    const spoken = speech.trim()
      ? { text: speech, audience, ...(forPatient ? { target: patientLanguage } : {}) }
      : clip
        ? { audio: clip, audience, ...(forPatient ? { target: patientLanguage } : {}) }
        : fileAudio
          ? { audio: fileAudio, audience }
          : null;
    let body:CaseResult;
    try{if(linkedCase){const owner=await readVaultCaseById(linkedCase);if(!owner||owner.deletedAt||owner.status!=='active')throw Error(t('Случай завершён или удалён. Начните чистую работу.'));}body=await requestAnalysis({
          text: workbenchRequestText(note,history[0],continueDiscussion),imageProfile,
          referenceFiles,
          ...(task !== "auto" ? {task} : {}),
          files: files.filter(file=>!isRadiologyFile(file)).map(({ id, name, sha256, bytes, imageData, text, binary, plane, series, loop, frames, intakeNote, liveCapture, clip: sampled }) => ({
            clientId: id,
            name,
            sha256,
            bytes,
            ...(liveCapture?{liveCapture}:{}),
            ...(intakeNote?{intakeNote}:{}),
            ...(frames?.length?{frames}:{}),
            ...(imageData ? { image: imageData } : {}),
            ...(text ? { text } : {}),
            ...(binary ? { binary } : {}),
            ...(sampled?.plane ? { plane: sampled.plane } : plane ? { plane } : {}),
            ...(series ? { series } : {}),
            ...(loop ? { loop } : {}),
            ...(sampled ? { clip: { taken: sampled.taken } } : {}),
            ...(masks[id]?.length ? { masks: masks[id] } : {}),
            ...(imageMeasurements[id]?.length ? { intakeNote: [intakeNote,...imageMeasurements[id].map(item=>`${item.metric}: ${item.value} ${item.unit}; ${item.basis}`)].filter(Boolean).join('\n') } : {}),
          })),
          locale,
          sourceLocale: language,
          consilium: askOpinions,secondOpinion:imageSecondOpinion,
          retain: false,
          ...(shelf.title.trim() || shelf.url.trim()
            ? {
                shelf: [
                  {
                    title: shelf.title.trim() || shelf.url.trim(),
                    edition: shelf.edition.trim(),
                    chapter: shelf.chapter.trim(),
                    page: shelf.page.trim(),
                    ...(shelf.url.trim() ? { url: shelf.url.trim() } : {}),
                  },
                ],
              }
            : {}),
          ...(spoken ? { speech: spoken } : {}),
        },{onProgress:event=>setProgress(old=>[...old.slice(-20),event]),onPreview:setPreview});if(!body.draft||!body.gateway)throw new Error('Сервис не вернул завершённый результат.');}
    catch(error){setPreview('');setCaseError(true);setCaseErrorMessage(error instanceof Error?error.message:'Разбор не выполнен.');setAnalyzing(false);return;}
    setCaseError(false);
    setResult(body);if(compact){setEditedDescription(workbenchResultDescription(body,t('Заключение'),t('Учебный режим · Haiku 5.5. Те же сценарии станции; мнения консилиума — перспективы одной модели. Результат требует проверки врачом.')));setRunId(crypto.randomUUID());}
    setHistory(current => [body, ...current].slice(0, 8));setRevision(0);
    setAnalyzing(false);
    setClip(null);
    if (!speech.trim() && body.interpretation?.source) setSpeech(body.interpretation.source);
  }

  async function attachProtocol() {
    if (!result) return;
    const response = await fetch("/api/v1/cases", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        locale,
        retain: false,
        caseId: result.id,
        equipment: { name: "protocol", specialty: "general" },
        draft: { summary: result.draft.summary },
        ...(speech.trim() ? { speech: { text: speech } } : {}),
      }),
    });
    const body = (await response.json()) as { visit: CaseResult["visit"]; attachment: string | null };
    setResult((current) => (current ? { ...current, visit: body.visit, attachment: body.attachment } : current));
  }

  async function downloadVisit() {
    if (!result?.visit) return;
    try{await downloadDocx(copy.visitTitle,result.visit.text,locale);}catch{setCaseError(true);setCaseErrorMessage("DOCX export failed");}
  }

  const namesRemoved = (result?.redactions ?? 0) > 0;
  const pixelLine = (result?.pixelCovers ?? []).some((cover) => cover.boxes.length > 0);
  const pixelHeld = (result?.pixelCovers ?? []).some((cover) => cover.withheld);
  const serverBoxes = result?.pixelCovers.find((cover) => cover.source === selectedEntry?.source || cover.source === selected?.name)?.boxes ?? [];
  const inkBoxes = [...serverBoxes, ...(selected ? masks[selected.id] ?? [] : [])];

  function paintAt(event: React.PointerEvent<HTMLCanvasElement>, begin = false) {
    if (!brush || analyzing || !selected || !frameRef.current || !inkRef.current) return;
    const image = frameRef.current;
    const point = imagePoint(image, event.clientX, event.clientY);
    if (!point) return;
    const previous = begin ? point : brushStroke.current;
    if (!previous || (!begin && brushStroke.current?.id !== selected.id)) return;
    if (begin) {
      event.currentTarget.setPointerCapture(event.pointerId);
      maskUndo.current[selected.id] = [...(maskUndo.current[selected.id] ?? []), (masks[selected.id] ?? []).length];
    }
    const radius = Math.max(12, Math.min(image.naturalWidth, image.naturalHeight) * 0.025);
    const count = Math.min(200, Math.max(1, Math.ceil(Math.hypot(point.x - previous.x, point.y - previous.y) / radius)));
    const boxes = Array.from({length:count}, (_, i) => {
      const left = previous.x + (point.x - previous.x) * (i + 1) / count - radius;
      const top = previous.y + (point.y - previous.y) * (i + 1) / count - radius;
      const x = Math.max(0, left), y = Math.max(0, top);
      return { x, y, width: Math.min(image.naturalWidth, left + radius * 2) - x, height: Math.min(image.naturalHeight, top + radius * 2) - y };
    });
    drawInk(inkRef.current, image, [...inkBoxes, ...boxes]);
    setMasks(current => ({...current, [selected.id]: [...(current[selected.id] ?? []), ...boxes]}));
    brushStroke.current = {id:selected.id,...point};
  }

  useEffect(() => {
    const image = frameRef.current;
    const canvas = inkRef.current;
    if (!image || !canvas) return;
    const draw = () => drawInk(canvas, image, inkBoxes);
    if (image.complete) draw();
    image.addEventListener("load", draw);
    const observer = new ResizeObserver(draw);observer.observe(image);
    return () => { image.removeEventListener("load", draw);observer.disconnect(); };
  }, [inkBoxes, selected?.url]);

  const addOne=async(file:File)=>{const transfer=new DataTransfer();transfer.items.add(file);await addFiles(transfer.files);};
  if(compact){
    if(!draftLoaded)return <main className={instrumentStyles.module}><p role="status">{bridgeNotice?t(bridgeNotice):t('Проверяем локальное хранилище…')}</p></main>;
    if(radiologyOpen)return <section className={instrumentStyles.module}><button onClick={()=>setRadiologyOpen(false)}>{t('Вернуться к изображениям')}</button><RadiologyModule embedded initialCaseId={linkedCase} incomingFiles={selected?.original&&isRadiologyFile(selected)?[selected.original]:[]} onSaved={id=>window.location.assign('/workspace?case='+encodeURIComponent(id)+'#saved-results')}/></section>;
    const owner=casebook.find(c=>c.id===linkedCase);
    return <main className={instrumentStyles.module} dir={direction(locale)}><header><h1>{t(liveUltrasound?'УЗИ с аппарата · SonOpus':instrument==='ultrasound'?'УЗИ':instrument==='ecg'?'ЭКГ':'Медицинские изображения')}</h1><LanguageSwitcher disabled={analyzing}/></header>
      <details><summary>{t(instrument==='ecg'?'Открыть ЭКГ':'Открыть изображение')}</summary><LocalizedFileInput type="file" accept={liveUltrasound?'.png,.jpg,.jpeg,.webp':imageModule||fixedProfile==='ultrasound'?'.png,.jpg,.jpeg,.webp,.tif,.tiff,.pdf,.dcm,.dicom,.zip,.mp4,.mov,.avi':undefined} multiple disabled={analyzing} aria-label={t(instrument==='ecg'?'Открыть ЭКГ':'Открыть изображение')} onChange={e=>{void addFiles(e.target.files);e.target.value='';}}/><CameraImport locale={locale} disabled={analyzing} caseId={linkedCase} onFile={addOne}/><PhoneImport purpose="inbox" sessionId={draftKey.current} locale={locale} disabled={analyzing} buttonLabel="С телефона" onFile={addOne}/></details>
      {liveUltrasound&&<><p>{t('Просмотр и ручной выбор кадров бесплатны. Видео целиком не отправляется. Удалите ненужные кадры перед анализом.')}</p><UltrasoundCapture expanded disabled={analyzing} onFrame={addOne}/></>}
      <details><summary>{t('Форматы и справка')}</summary>{instrument==='ecg'?<EcgFormatHelp language={language}/>:<><p>{liveUltrasound?'PNG · JPEG · WEBP':'PNG · JPEG · WEBP · TIFF · PDF · DICOM · MP4 · MOV'}</p><p>{t('Выберите известный профиль. Автоматическое определение может ошибаться.')}</p></>}</details>
      {owner&&<details><summary>{t('Контекст случая')} · {caseTitle(owner,t('Клинический случай'))}</summary><p style={{whiteSpace:'pre-wrap'}}>{owner.context}</p></details>}
      {bridgeNotice&&<p role="status">{t(bridgeNotice)}</p>}
      <ul>{files.map(file=><li key={file.id}><button disabled={analyzing} aria-pressed={selectedId===file.id} onClick={()=>setSelectedId(file.id)}><MaterialThumbnail file={file} decorative/>{file.name}</button> <button disabled={analyzing} onClick={()=>{setFiles(values=>values.filter(f=>f.id!==file.id));if(selectedId===file.id)setSelectedId(null);}}>{t('Удалить')}</button></li>)}</ul>
      <section className={instrumentStyles.viewer}><h2>{t('Просмотр выбранного исследования')}</h2>
       {ecgTrace?<><canvas ref={ecgRef} role="img" aria-label={t('ЭКГ')}/><p>{ecgTrace.samplingRate?ecgTrace.samplingRate+' Hz':t('Частота дискретизации не указана')} · {ecgTrace.leads.I.length} {t('Отсчётов')}</p>{!ecgTrace.samplingRate&&selected?.text&&/\.csv$/i.test(selected.name)&&<label>{t('Частота дискретизации, Гц')}<input type="number" min={1} max={10000} onBlur={e=>{const hz=Number(e.target.value);if(Number.isFinite(hz)&&hz>0&&hz<=10000)setFiles(values=>values.map(f=>f.id===selected.id?{...f,text:'sampling_rate,'+hz+'\n'+f.text}:f));}}/></label>}</>:selected?.image?<img src={selected.imageData??selected.url} alt={selected.name}/>:selected?.pdf?<iframe title={selected.name} src={selected.url}/>:selected?.video?<video controls src={selected.url}/>:<p>{selected?sheetReason:t('Добавьте файл')}</p>}
      </section>
      {instrument==='ecg'&&(ecgTrace?<div className={instrumentStyles.evidence}><section><h2>{t('Цифровые измерения')}</h2>{result?.ecgEvidence?.measurements?<><dl>{Object.entries(result.ecgEvidence.measurements.values??{}).map(([key,value])=><div key={key}><dt>{key==='heart_rate_bpm'?t('ЧСС'):key==='axis_degrees'?'QRS °':key==='st_displacement'?'ST':key.replace(/_ms$/,'').replace(/_bazett/,' Bazett').replace(/_/g,' ').toUpperCase()}</dt><dd>{value===null?t('Не измерено'):value.toLocaleString(locale)} {key.endsWith('_ms')?'ms':key==='heart_rate_bpm'?t('уд/мин'):''}</dd></div>)}</dl><p>{t('Проверьте измерения. Амплитуда указана в единицах исходного сигнала, не в миллиметрах.')}</p><details><summary>{t('Технический статус')}</summary><p>{result.ecgEvidence.measurements.method}</p><p>{result.ecgEvidence.measurements.note}</p></details></>:<p>{t('Измерения ещё не получены.')}</p>}</section><section><h2>{t('Подсказки ECGFounder')}</h2><p>{t('Оценки классификатора не являются диагнозом или вероятностью болезни.')}</p>{result?.ecgEvidence?.cleared.map(item=><p key={item.label}>{item.label} · {item.score.toFixed(3)}</p>)}{result?.ecgEvidence?.reason&&<><p>{t('ECGFounder не оценил запись. Проверьте технический статус.')}</p><details><summary>{t('Технический статус')}</summary><p>{result.ecgEvidence.reason}</p></details></>}</section></div>:<p>{t('Визуальное описание не является цифровыми измерениями.')}</p>)}
      {(imageModule||fixedProfile==='ultrasound')&&<>{imageModule&&<ImageProfileSelect compact value={imageProfile} onChange={setImageProfile} disabled={analyzing}/>}{imageModule&&<p>{t('Выберите известный профиль. Автоматическое определение может ошибаться.')}</p>}{selected&&(imageProfile==='ecg'||ecgTrace||isEcgSheet(selected.name))&&<button disabled={analyzing} onClick={()=>void openInEcg()}>{t('Открыть в модуле ЭКГ')}</button>}{selected&&isRadiologyFile(selected)&&<button disabled={analyzing} onClick={()=>setRadiologyOpen(true)}>{t('Открыть в Opus Radiology')}</button>}</>}
      <label>{t('Ваш вопрос к материалам')}<textarea rows={3} disabled={analyzing} value={note} onChange={e=>setNote(e.target.value)}/></label>
      {liveUltrasound&&<SonopusEstimate frames={files.length} chars={note.length} secondOpinion={imageSecondOpinion}/>}
      <button disabled={analyzing||!files.length||((imageModule||fixedProfile==='ultrasound')&&files.some(isRadiologyFile))} onClick={()=>void openCase()}>{analyzing?t('Разбираем материалы…'):t(imageModule||fixedProfile==='ultrasound'?'Описать изображение':'Получить описание')}</button>
      {analyzing&&<AnalysisProgress events={progress} preview={preview}/>} {caseError&&<p role="alert">{t(caseErrorMessage)}</p>}
      <h2>{t('Результат')}</h2>
      {result?.draft.studyReports?.length?<section><h3>{t('Ответ на вопрос врача')}</h3><p style={{whiteSpace:'pre-wrap'}}>{result.draft.summary}</p></section>:null}
      {result&&<p role="note">{t(result.clinicalRoute?.mode==='training'?'Учебный режим · Haiku 5.5. Те же сценарии станции; мнения консилиума — перспективы одной модели. Результат требует проверки врачом.':'Результат — черновик. Проверяйте диагнозы, дозы, противопоказания и ссылки.')}</p>}
      {!!result?.citations.length&&<details open><summary>{t('Источники для проверки')} · {result.citations.length}</summary><ol>{result.citations.map((source,index)=><li key={source.passageId||source.pmid||source.url||String(index)}>{source.url?.startsWith('https://')?<a href={source.url} target="_blank" rel="noreferrer">{source.title}</a>:source.title}{source.year?' · '+source.year:''}<CitationContent citation={source}/></li>)}</ol></details>}
      <label>{t('Предварительное описание')}<textarea rows={10} maxLength={100000} disabled={analyzing} value={editedDescription} onChange={e=>setEditedDescription(e.target.value)}/></label>
      {result?.draft.studyReports?.flatMap(r=>r.limitations).map((limit,i)=><p key={i}>{limit}</p>)}
      <details><summary>{t('Сохранить результат в случай')}</summary><select aria-label={t('Сохранить результат в случай')} value={linkedCase} disabled={analyzing||transferring} onChange={e=>setLinkedCase(e.target.value)}><option value="">{t('Работать отдельно')}</option>{casebook.filter(c=>c.status==='active'&&!c.deletedAt).map(c=><option key={c.id} value={c.id}>{caseTitle(c,t('Клинический случай'))}</option>)}</select><button disabled={!linkedCase||!editedDescription.trim()||transferring||analyzing} onClick={()=>void transferToCase()}>{t('Сохранить и вернуться')}</button></details>
      <button disabled={!editedDescription.trim()} onClick={()=>void downloadDocx(t(instrument==='ecg'?'Заключение ЭКГ':'Описание исследования'),editedDescription,locale)}>{t('Скачать описание DOCX')}</button>
    </main>;
  }
  return (
    <main className="case">
      <header className="bar">
        <p className="logo">{fixedProfile==='ecg'?t("ЭКГ"):imageModule?t("Изображения"):copy.product}</p><button type="button" onClick={()=>setHelpOpen(true)}>ⓘ {t("Инструкция для врача")}</button>
        <span role="status">{analyzing && <span className="analysis-running">{t('Выполняется разбор…')}</span>}</span>
        <Link href="/workspace">← {t("Клинические случаи")}</Link>
        <label>{t("Куда передать результат")} <select disabled={analyzing||transferring} value={linkedCase} onChange={event=>setLinkedCase(event.target.value)}>
          <option value="">{t("Выберите случай")}</option>
          {casebook.filter(item=>item.status==='active'&&!item.deletedAt).map(item=><option key={item.id} value={item.id}>{caseTitle(item,item.id.slice(0,8))}</option>)}
        </select></label>
        <button disabled={analyzing||transferring||!linkedCase||(!result&&!files.length)} onClick={()=>void transferToCase()}>{t("Добавить в случай")}</button>
        <button disabled={analyzing||transferring||(!result&&!files.length&&!note.trim())} onClick={()=>void transferToCase(true)}>{t('Создать случай из материалов')}</button><CaseConnections/>{bridgeNotice && <p role="status">{t(bridgeNotice)}</p>}
        {history.length>0&&<label><input type="checkbox" checked={continueDiscussion} onChange={event=>setContinueDiscussion(event.target.checked)}/>{t('Продолжить прежнее обсуждение')}</label>}<LanguageSwitcher disabled={analyzing}/>
      </header>
      {radiologyOpen&&<section style={{gridColumn:'1 / -1'}}><button onClick={()=>setRadiologyOpen(false)}>{t('Вернуться к станции')}</button><RadiologyModule embedded initialCaseId={linkedCase} incomingFiles={files.filter(isRadiologyFile).flatMap(f=>f.original?[f.original]:[])} onSaved={id=>window.location.assign('/workspace?case='+encodeURIComponent(id))}/></section>}<section className="studies" aria-labelledby="studies-title">
        <h1 id="studies-title">{fixedProfile==='ecg'?t('1. Добавьте ЭКГ'):imageModule?t('1. Добавьте изображения'):t("1. Добавьте исследования")}</h1>
        <p className="quiet">{fixedProfile==='ecg'?t('Фото ЭКГ или цифровая запись. При необходимости укажите краткий вопрос по ЭКГ.'):copy.bringHint}</p>
        {fixedProfile==='ecg'&&<EcgFormatHelp language={language}/>}
        {imageModule&&<details open>
          <summary>{t('Что умеет модуль «Изображения»')}</summary>
          <p>{t('Описывает видимые признаки на снимках гистологии, дерматоскопии, ран, маммографии, глазного дна, мазков крови, УЗИ и эндоскопии. Также доступны профили ЭКГ, рентгенографии, КТ и МРТ для отдельных изображений.')}</p>
          <p>{t('Выберите профиль и при необходимости задайте вопрос. Модуль подготовит предварительное описание видимых признаков и укажет, чего нельзя оценить по этим кадрам. Врач может проверить результат и добавить его в случай.')}</p>
          <p>{t('Для серий DICOM используйте Opus Radiology. Для гистологии загрузите выбранные поля зрения как изображения.')}</p>
        </details>}
        <label className="file">
          {copy.addFiles}
          <LocalizedFileInput
            type="file"
            disabled={analyzing}
            multiple
            onChange={(event) => {
              void addFiles(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
        <label className="file">
          {copy.addFolder}
          <LocalizedFileInput
            type="file"
            disabled={analyzing}
            multiple
            // The folder attribute is the native directory picker.
            {...{ webkitdirectory: "", directory: "" }}
            onChange={(event) => {
              void addFiles(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
        {fixedProfile==='ultrasound'&&<UltrasoundCapture disabled={analyzing} onFrame={file=>{const transfer=new DataTransfer();transfer.items.add(file);return addFiles(transfer.files);}}/>}
        <CameraImport locale={locale} disabled={analyzing} caseId={linkedCase} onFile={addOne}/><button type="button" className="file" onClick={() => void openPhone()}>{copy.phone}</button>
        <details className="station-extra"><summary>{t('Передать с телефона')}</summary><p className="quiet">{copy.phonePlain}</p></details>
        {phoneError ? <p className="quiet">{copy.phoneFailed}</p> : null}{phoneHint && <p className="quiet">{t(phoneHint)}</p>}
        {phoneLink ? (
          <div className="phone">
            <img src={phoneLink.qr} alt={copy.phoneHint} width={220} height={220} />
            <p className="quiet">{copy.phoneHint}</p>
            <a href={phoneLink.url}>{phoneLink.url}</a>
          </div>
        ) : null}
        {files.length === 0 ? <p className="quiet">{copy.empty}</p> : null}
        <ul>
          {files.map((file) => (
            <li key={file.id}>
              <button type="button" aria-pressed={selectedId === file.id} onClick={() => setSelectedId(file.id)}>
                <MaterialThumbnail file={file} decorative/>{file.name}
                {frameLabel(result, file.name)}
              </button>
              <button type="button" disabled={analyzing} aria-label={`${t('Удалить')} ${file.name}`} onClick={()=>{setFiles(current=>current.filter(item=>item.id!==file.id));if(selectedId===file.id)setSelectedId(null);}}>{t('Удалить')}</button>
            </li>
          ))}
        </ul>
      </section>
      <section className="viewer" data-window={windowName} aria-labelledby="viewer-title">
        <CaseTabHint text="Начните с вопроса ниже. Если нужно разобрать исследование, добавьте файл слева. Затем нажмите «Разобрать случай»; ответ появится справа. Рекомендации, заметка об источнике и запись речи необязательны."/>
        <h2>{t("2. Задайте вопрос и запустите разбор")}</h2>
        <fieldset className="action" aria-label={t("Ваш вопрос к материалам")}>
          <label>{t("Задача врача")}<select value={task} disabled={analyzing} onChange={event=>setTask(event.target.value as CaseTask | "auto")}><option value="auto">{t("Определить по вопросу")}</option><option value="interpret">{t("Разобрать материалы")}</option><option value="clinical">{t("Диагностический разбор")}</option><option value="management">{t("Лечебная тактика")}</option><option value="evidence">{t("Поиск доказательств")}</option></select></label>
          {fixedProfile==='ecg'?<p className="quiet">{t("ЭКГ")} · {t("Цифровые записи и изображения")}</p>:<ImageProfileSelect value={imageProfile} onChange={setImageProfile} disabled={analyzing}/>}<p className="quiet">{t("Напишите, что нужно выяснить. Например: «Опишите изменения на этой ЭКГ» или «Сопоставьте жалобы и результаты анализов». Можно оставить автоматический выбор задачи.")}</p>
          <label>
            {copy.note}
            <textarea disabled={analyzing} value={note} onChange={(event) => setNote(event.target.value)} rows={5} placeholder={t("Что вы хотите узнать по этому случаю?")} />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={consilium}
              onChange={(event) => setConsilium(event.target.checked)}
            />
            {copy.consilium}
          </label>
          <label className="check"><input type="checkbox" checked={imageSecondOpinion} disabled={analyzing} onChange={e=>setImageSecondOpinion(e.target.checked)}/>{t("Второе мнение по исходным изображениям")}</label>
          <button className="open" type="button" disabled={analyzing || transcribing || (!note.trim() && !files.length && !speech.trim() && !clip)} onClick={()=>void openCase()}>{analyzing ? (t("Разбираем материалы…")) : t("✳ Разобрать случай")}</button>
          <p className="quiet">{t("Результат появится в правой колонке. Перед запуском удалите из вопроса и файлов данные, позволяющие узнать пациента.")}</p>
          {caseError ? <p role="alert">{copy.caseFailed} {t(caseErrorMessage)}</p> : null}
        </fieldset>
        {result && !analyzing && <section className="case-summary" aria-label={t('Краткий итог')}>
          <h3>{t('Краткий итог')}</h3><p>{result.draft.summary}</p>
          {result.draft.report?.tactics?.nextStep && <p><strong>{t('Следующий шаг')}</strong> {result.draft.report.tactics.nextStep}</p>}
        </section>}
        <details className="station-extra"><summary>{t("Как это работает")}</summary><WorkflowGuideView guide={workflowGuide({context:note,files:files.map(file=>({name:file.name})),result:result??undefined,busy:analyzing})} onHelp={()=>setHelpOpen(true)} onAction={target=>{
          const selector=target==='materials'?'.studies':target==='context'?'.action textarea':'.draft';
          document.querySelector(selector)?.scrollIntoView({behavior:'smooth'});
        }}/></details>
        <details className="station-extra" ><summary>{t("Рекомендации и статьи · необязательно")}</summary><ReferenceInstructions expanded station/>
          <p>{t('Для большой книги используйте «Личную библиотеку». Подобранные страницы, таблицы и изображения можно проверить перед разбором.')}</p>
          <label className="file">{t("Добавить руководство или статью")}<LocalizedFileInput disabled={analyzing} type="file" multiple accept=".pdf,.docx,.txt,.md" onChange={async event=>{const selected=Array.from(event.target.files??[]);event.target.value="";try{const prepared=await Promise.all(selected.map(prepareFile));setReferenceFiles(old=>[...old,...prepared]);setLibraryNotice("");}catch(error){setLibraryNotice(error instanceof Error?error.message:"Library upload failed");}}}/></label>
          {referenceFiles.map((file,index)=><p key={`${file.name}-${index}`}>{file.name} <button disabled={analyzing} onClick={()=>setReferenceFiles(old=>old.filter((_,i)=>i!==index))}>{t("Удалить")}</button></p>)}{libraryNotice&&<p role="status">{t(libraryNotice)}</p>}
        </details>
        <SourceSuggestions profile={imageProfile === 'auto' ? labFinding?.rows.length ? 'labs' : selectedEntry?.modality ?? 'auto' : imageProfile} onChoose={source=>setShelf(current=>({...current,...source}))}/>
        <h2 id="viewer-title">{t("Просмотр выбранного исследования")}</h2>{selected?.text&&<GeneticExtraction file={{name:selected.name,text:selected.text}}/>}
        {selectedEntry ? (
          <details className="station-extra"><summary>{t('Данные файла')}</summary><p className="quiet">
            {modalityLabel(copy, selectedEntry.modality)}
            {selectedEntry.sha256 ? ` · ${selectedEntry.sha256}` : ""}
          </p></details>
        ) : null}
        {windowName === "dermoscopy" || windowName === "histology" || windowName === "ultrasound" || windowName === "ecg" || windowName === "radiology" ? (
          <p className="window-name">
            {windowName === "dermoscopy"
              ? copy.windowDermoscopy
              : windowName === "histology"
                ? copy.windowHistology
                : windowName === "ultrasound"
                  ? copy.windowUltrasound
                  : windowName === "radiology"
                    ? copy.windowRadiograph
                    : copy.windowEcg}
            {ecgTrace?.samplingRate ? ` · ${ecgTrace.samplingRate} Hz` : ""}
            {selected?.dicomWindow ? ` · ${selected.dicomWindow}` : ""}
          </p>
        ) : null}
        {selected?.dicomClosed ? <p>{copy.dicomClosed}</p> : null}
        {selected?.series ? <p>{seriesReason(selected.series.total, selected.series.opened, moduleLocale(locale))}</p> : null}
        {selected?.loop && selected.loop !== "still" ? <p>{loopReason(selected.loop, moduleLocale(locale))}</p> : null}
        {selected?.clip ? (
          <p>{clipReason(selected.clip.taken, clipGate(selected.clip.plane).readable, moduleLocale(locale))}</p>
        ) : previewOrder ? (
          <p>{previewOrder.reason}</p>
        ) : null}
        {selected?.voice && hearWindow(selected.voice.seconds) !== "closed" ? (
          <p>{hearReason(hearWindow(selected.voice.seconds) === "long" ? "long" : "short", moduleLocale(locale))}</p>
        ) : null}
        {selected?.photoClosed ? <p>{closedPhotoReason(selected.photoClosed, moduleLocale(locale))}</p> : null}
        {selected?.tiffExtra ? <p>{extraTiffReason(moduleLocale(locale))}</p> : null}
        {sheetReason ? <p>{sheetReason}</p> : null}
        {labFinding?.reason && labFinding.reason !== selectedEntry?.reason ? <p>{labFinding.reason}</p> : null}
        {proseFinding?.reason && proseFinding.reason !== selectedEntry?.reason ? <p>{proseFinding.reason}</p> : null}
        <div className={`stage${brush && selected?.image ? " brush" : ""}${ruler && selected?.image ? " ruler" : ""}`}>
          {ecgTrace ? (
            <canvas ref={ecgRef} className="ecg" role="img" aria-label={copy.windowEcg} />
          ) : selected?.image ? (
            <>
              <img ref={frameRef} src={selected.url} alt={selected.name} />
              <canvas
                ref={inkRef}
                className="ink"
                onPointerDown={(event) => {
                  const image = frameRef.current;
                  if (!image || !selected) return;
                  const point = imagePoint(image, event.clientX, event.clientY);
                  if (!point) return;
                  if (ruler) {
                    const start = rulerStart.current;
                    if (!start) {
                      rulerStart.current = point;
                      setRulerMark(null);
                      return;
                    }
                    const span = measureSpan(start, point, { width: image.naturalWidth, height: image.naturalHeight }, selected.spacing);
                    rulerStart.current = null;
                    if (!span) return;
                    setRulerMark({ id: selected.id, text: span.millimetres === null ? `${span.pixels} px` : `${span.millimetres} mm` });
                    return;
                  }
                  if (!brush) return;
                  paintAt(event, true);
                }}
                onPointerMove={event=>{if(brushStroke.current)paintAt(event);}}
                onPointerUp={()=>{brushStroke.current=null;}}
                onPointerCancel={()=>{brushStroke.current=null;}}
                aria-label={t('Закрашивание персональных данных')}
              />
            </>
          ) : selected?.video ? (
            <>
              {selected.clip?.image ? <img src={selected.clip.image} alt="" /> : null}
              <video src={selected.url} controls />
            </>
          ) : selected?.audio && selected.url ? (
            <audio src={selected.url} controls />
          ) : labFinding && labFinding.rows.length ? (
            <ul>
              {labFinding.rows.map((row, index) => (
                <li key={`${row.name}-${index}`}>{labLine(row)}</li>
              ))}
            </ul>
          ) : proseFinding && proseFinding.paragraphs.length && !selected?.pdf ? (
            <div>
              {proseFinding.paragraphs.map((paragraph, index) => (
                <p key={`${index}-${paragraph.slice(0, 24)}`}>{paragraph}</p>
              ))}
            </div>
          ) : selected?.pdf ? (
            <>
              {proseFinding?.paragraphs.map((paragraph, index) => (
                <p key={`${index}-${paragraph.slice(0, 24)}`}>{paragraph}</p>
              ))}
              <iframe title={selected.name} src={selected.url} />
            </>
          ) : (
            <p>{selected?.name ?? t("После загрузки нажмите название файла слева — здесь откроется его просмотр.")}</p>
          )}
        </div>
        {selected?.image ? (
          <button className="open" type="button" disabled={analyzing} aria-pressed={brush} onClick={() => {setRuler(false);setBrush((current) => !current);}}>
            {copy.brush}
          </button>
        ) : null}
        {selected?.image && <><p className="quiet">{t('Нажмите «Кисть» и проведите по имени, дате или коду. Чёрные области будут закрыты в отправляемой копии.')}</p>
          {!!masks[selected.id]?.length && <button type="button" disabled={analyzing} onClick={()=>{
            const starts=maskUndo.current[selected.id]??[];const count=starts.pop()??0;
            setMasks(current=>({...current,[selected.id]:current[selected.id].slice(0,count)}));
          }}>{t('Отменить последнее закрашивание')}</button>}</>}
        {selected?.image && !selected.loop && (/\.(dcm|dicom)$/i.test(selected.name) || selected.series?.opened) && !selected.dicomClosed ? (
          <button
            className="open"
            type="button"
            aria-pressed={ruler}
            onClick={() => {
              rulerStart.current = null;
              setBrush(false);
              setRuler((current) => !current);
            }}
          >
            {copy.ruler}
          </button>
        ) : null}
        {selected?.image && (imageProfile==='ecg'||windowName==='ecg') && !analyzing && <>
          <EcgGridRuler key={selected.id} src={selected.url} onApply={values=>setImageMeasurements(current=>({...current,[selected.id]:values}))}/>
          {imageMeasurements[selected.id]?.length ? <ul>{imageMeasurements[selected.id].map(item=><li key={item.metric}>{item.metric} · {item.value} {item.unit} · {item.lead}</li>)}</ul> : null}
          {result?.visualReadings?.find(account=>account.source===selectedEntry?.source)?.measurements?.length ? <details className="station-extra"><summary>{t('Оценки по сетке — проверить')}</summary>
            <p>{t('Это предварительный подсчёт клеток. Для протокола подтвердите значения линейкой на изображении.')}</p>
            <ul>{result.visualReadings.find(account=>account.source===selectedEntry?.source)!.measurements!.map(item=><li key={item.metric}>{item.metric} ≈ {item.value} {item.unit} · {item.lead}</li>)}</ul>
          </details> : null}
        </>}
        {rulerMark && rulerMark.id === selected?.id ? <p>{rulerMark.text}</p> : null}
        {qualityText ? <p>{copy.quality}: {qualityText}</p> : null}
        {specialist ? (
          <p>
            {specialist.specialty === "dermoscopy" ? copy.windowDermoscopy : copy.windowHistology}
            {" · "}
            {specialist.status === "done" ? specialist.text : copy.unassessed}
          </p>
        ) : null}
        {specialist?.items.map((item) => (
          <p key={item.id}>
            {checklistLabel(copy, item.id)}
            {": "}
            {item.text}
          </p>
        ))}
        {selectedEntry?.reading?.stain ? <p>{copy.stain}: {selectedEntry.reading.stain}</p> : null}
        {checklist ? <p>{copy.unfilled}: {checklist}</p> : null}
        {selectedEntry?.reading?.protocolTitle || previewOrder ? <p>{copy.scanOrder}: {selectedEntry?.reading?.protocolTitle ?? previewOrder?.title}</p> : null}
        {selectedEntry?.printed?.length ? <p>{selectedEntry.printed.join(", ")}</p> : null}
        {missingViews || previewOrder ? <p>{missingViews || previewOrder?.missing.join(", ")}</p> : null}
        {selectedEntry?.genetics?.acmg ? (
          <p>
            {selectedEntry.genetics.acmg.label}
            {" · "}
            {selectedEntry.genetics.acmg.ruleId}
            {" · "}
            {selectedEntry.genetics.acmg.criteria.join(" ")}
            {selectedEntry.genetics.frequency?.af != null ? ` · gnomAD ${selectedEntry.genetics.frequency.af}` : ""}
          </p>
        ) : null}
        {selectedEntry?.genetics?.clinvar?.line ? <p>{selectedEntry.genetics.clinvar.line}</p> : null}
        {selectedEntry?.genetics?.diplotype ? (
          <p>
            {selectedEntry.genetics.gene}
            {" · "}
            {selectedEntry.genetics.diplotype}
            {selectedEntry.genetics.phenotype ? ` · ${selectedEntry.genetics.phenotype}` : ""}
          </p>
        ) : null}
        {selectedEntry?.genetics?.panel ? (
          <p>
            {selectedEntry.genetics.panel.symbol}
            {" · "}
            {selectedEntry.genetics.panel.phenotype}
          </p>
        ) : null}
        {selectedEntry?.reason && selectedEntry.reason !== sheetReason ? <p>{selectedEntry.reason}</p> : null}
        {selectedEntry && selectedEntry.leads.length > 0 ? (
          <p>
            {selectedEntry.leads.join(" ")}
            {" · "}
            {selectedEntry.samples}
          </p>
        ) : null}
        <details className="station-extra"><summary>{t("Заметка об источнике · необязательно")}</summary>
          <p className="quiet">{t("Эти поля добавляют в результат только название, издание и страницу источника. Чтобы приложение использовало содержание книги или статьи, загрузите файл в раздел рекомендаций выше.")}</p><div className="station-fields">
        <label>{t('Ссылка на источник')}<input type="url" maxLength={2000} placeholder="https://…" value={shelf.url} onChange={event=>setShelf(current=>({...current,url:event.target.value}))}/></label>
        <label>
          {copy.shelfTitle}
          <input type="text" maxLength={180} value={shelf.title} onChange={(event) => setShelf((current) => ({ ...current, title: event.target.value }))} />
        </label>
        <label>
          {copy.shelfEdition}
          <input type="text" maxLength={40} value={shelf.edition} onChange={(event) => setShelf((current) => ({ ...current, edition: event.target.value }))} />
        </label>
        <label>
          {copy.shelfChapter}
          <input type="text" maxLength={80} value={shelf.chapter} onChange={(event) => setShelf((current) => ({ ...current, chapter: event.target.value }))} />
        </label>
        <label>
          {copy.shelfPage}
          <input type="text" maxLength={20} value={shelf.page} onChange={(event) => setShelf((current) => ({ ...current, page: event.target.value }))} />
        </label>
        </div></details>
        <details className="station-extra"><summary>{t("Текст или голос с приёма · необязательно")}</summary>
          <p className="quiet">{t("Введите текст или запишите короткую фразу. При запуске разбора она войдёт в контекст случая. Если нужен перевод для пациента, отметьте «Для пациента».")}</p>
          <p className="quiet">{t("Запись микрофоном работает на localhost или HTTPS. Если запись недоступна, вставьте текст вручную.")}</p>
        <label>
          {copy.interpreterInput}
          <textarea disabled={analyzing} value={speech} onChange={(event) => setSpeech(event.target.value)} rows={4} />
        </label>
        <SpeechModelChoice locale={locale} disabled={analyzing||transcribing||listening}/><button className="open" type="button" onClick={toggleListen}>
          {listening ? copy.listening : copy.listen}
        </button>
        {clip && <div className="recorded-audio"><p role="status">{t('Запись готова. Прослушайте или расшифруйте её.')}</p><audio controls src={`data:audio/wav;base64,${clip}`}/>
          <button type="button" disabled={analyzing||transcribing} onClick={()=>void transcribeRecording()}>{transcribing?sttCopy(locale,'working'):sttCopy(locale,'send')}</button><button type="button" disabled={transcribing} onClick={()=>setClip(null)}>{sttCopy(locale,'discard')}</button></div>}
        {hearError ? <p>{copy.hearFailed}</p> : null}
        <label className="check">
          <input
            type="checkbox"
            checked={forPatient}
            onChange={(event) => setForPatient(event.target.checked)}
          />
          {copy.forPatient}
        </label>
        <p className="quiet">{t('Этот флажок включает перевод записанной фразы для пациента. Выберите язык перевода ниже.')}</p>
        {forPatient&&<label>{t('Язык перевода для пациента')}<select value={patientLanguage} onChange={event=>setPatientLanguage(event.target.value as Locale)}>{LOCALES.map(item=><option key={item.code} value={item.code}>{item.name}</option>)}</select></label>}
        </details>
      </section>
      <aside className="draft" aria-labelledby="draft-title">
        <h2 id="draft-title">{t("3. Прочитайте результат")}</h2>{analyzing&&<AnalysisProgress events={progress} preview={preview}/>}
        {!analyzing&&result&&<button type="button" onClick={()=>{setResult(null);setHistory([]);setPreview('');setProgress([]);}}>{t('Очистить результаты')}</button>}
        {history.length>1&&<label>{t('Версия разбора')}<select value={revision} disabled={analyzing} onChange={event=>{const index=Number(event.target.value);setRevision(index);setResult(history[index]);}}>{history.map((item,index)=><option key={index} value={index}>{history.length-index}</option>)}</select></label>}
        {result && !analyzing ? (
          <>
            {namesRemoved ? <p>{copy.redacted}</p> : null}
            {pixelLine ? <p>{copy.pixels}</p> : null}
            {pixelHeld ? <p>{copy.pixelsHeld}</p> : null}
            <StudyReports reports={result.draft.studyReports}/>
            <h3>{t('Ответ на вопрос врача')}</h3><p style={{whiteSpace: "pre-wrap"}}>{result.draft.summary}</p>
            {result.validationWarnings?.map((warning,i)=><p role="alert" key={i}>{warning}</p>)}
            {result.visualReadings?.map(account => <div key={account.source}>
              {account.secondOpinion&&<section><h4>{t('Второе мнение')} · {imageModelLabel(account.secondOpinion.model??'')} · {account.source}</h4>{account.secondOpinion.mode==='informed'&&<small>{t('Проверка с учётом первого ответа')}</small>}<p>{account.secondOpinion.status==='completed'?account.secondOpinion.reading:t('Второе мнение не получено. Основное заключение сохранено.')}</p></section>}
              {account.technical?.length ? <details><summary>{t("Параметры записи")} · {account.source}</summary><p>{account.technical.join("; ")}</p></details> : null}
            </div>)}
{result.readings?.filter(r=>r.secondOpinion).map(r=><section key={'opinion-'+r.source}><h4>{t('Второе мнение')} · {imageModelLabel(r.secondOpinion?.model??'')} · {r.source}</h4>{r.secondOpinion?.mode==='informed'&&<small>{t('Проверка с учётом первого ответа')}</small>}<p>{r.secondOpinion?.status==='completed'?r.secondOpinion.text:t('Второе мнение не получено. Основное заключение сохранено.')}</p></section>)}
            {result.ledger.filter(entry=>entry.genetics?.review).map(entry=><GenomicReviewView key={entry.source} finding={entry.genetics!}/>)}
            {result.draft.report && <ClinicalReportView report={result.draft.report} citations={result.citations}/>}
            {result.medicationReview&&<MedicationReviewView review={result.medicationReview}/>}
            {result.interpretation && forPatient ? (
              <>
                <p>
                  {copy.interpreterSource}
                  {": "}
                  {result.interpretation.source}
                </p>
                <p>
                  {copy.interpreter}
                  {": "}
                  {result.interpretation.translation ?? copy.unassessed}
                </p>
                {result.interpretation.findings.map((finding, index) => (
                  <p key={`${finding.code}-${index}`} className="disagreement">
                    {findingLabel(copy, finding.code)}
                    {": "}
                    {finding.detail}
                  </p>
                ))}
              </>
            ) : null}
            {result.voices.some((voice) => voice.id === "challenger" && voice.text) ? (
              <p className="disagreement">
                {copy.disagreement}: {result.voices.find((voice) => voice.id === "challenger")?.text}
              </p>
            ) : null}
            {result.voices.length > 0 ? (
              <details><summary>{t('Консилиум: отдельные мнения')}</summary><ul className="tape">
                {result.voices.map((voice) => (
                  <li key={voice.id}>
                    {copy[voice.id]}
                    {" · "}
                    {voice.status === "not_assessed" ? copy.unassessed : voice.text}
                    {voice.memory ? ` · ${copy.memory}` : ""}
                  </li>
                ))}
              </ul></details>
            ) : null}
            {result.draft.statements.length > 0 ? (
              <details><summary>{t('На чём основан разбор')}</summary><ul className="tape">
                {result.draft.statements.map((statement, index) => (
                  <li key={`${statement.source ?? "memory"}-${index}`} className={statement.held ? "disagreement" : undefined}>
                    {actionLabel(copy, statement.action)}
                    {" · "}
                    {statement.text}
                    {" · "}
                    {fullTextAnchor(statement.source)
                      ? <a href={`#${statement.source}`}>{t("Фрагмент полного текста")}</a>
                      : statement.memory ? copy.memory : statement.source}
                    {statement.held ? ` · ${copy.orderHeld}` : ""}
                  </li>
                ))}
              </ul></details>
            ) : null}
            {result.visit && !result.draft.studyReports?.length ? <p className="visit">{result.visit.text}</p> : null}
            {result.draft.studyReports?.length ? <button type="button" className="open" onClick={()=>void downloadDocx(fixedProfile==='ecg'?t('Заключение ЭКГ'):t('Описание исследования'),studyReportsText(result.draft.studyReports!,t('Заключение')),locale)}>{t('Скачать описание DOCX')}</button> : result.visit ? (
              <button type="button" className="open" onClick={downloadVisit}>
                {copy.protocolDownload}
              </button>
            ) : result.clinicalDraft === 'generated' ? (
              <button type="button" className="open" onClick={attachProtocol}>
                {copy.protocol}
              </button>
            ) : null}
            <details><summary>{t("Обработка и стоимость")}</summary><p>
              {result.cost.usageComplete===false&&t('Не все модели передали данные о токенах; расчётная стоимость неполная.')}
              {result.cost.billingComplete===true ? t('По начислениям OpenRouter, полученным в ответах моделей. ') : t('Расчётная сумма: не все ответы содержали фактическое начисление OpenRouter. Проверьте OpenRouter Activity. ')}
              {copy.cost}: ${money(result.cost.totalUsd)}
              {" · "}
              {money(result.cost.credits)}
              {" "}
              {copy.credits}
            </p>
            <p>{t("Разбивка по этапам рассчитана по тарифам и может отличаться от фактической суммы выше.")}</p>
            {costAudit?.rows.length ? <><p>{t("Ответы моделей по этапам. Это метаданные запросов; тексты пациентов и ответы здесь не сохраняются дополнительно.")}</p><ul className="tape">{costAudit.rows.map(row=><li key={row.stage+":"+row.model}>{t("Этап")}: {row.stage} · {row.model} · {t("Ответы")}: {row.calls} ({t("получено")} {row.received}, {t("обрезано")} {row.truncated}, {t("ошибка")} {row.failed}) · {t("Токены")}: {row.inputTokens} → {row.outputTokens} · {t("Начисление OpenRouter")}: ${money(row.billedUsd)} · {t("Оценка")}: ${money(row.estimatedUsd)} · {row.durationMs} ms</li>)}</ul><p>{t("Из полученных ответов: фактическая стоимость")}: ${money(costAudit.rows.reduce((sum,row)=>sum+row.billedUsd,0))}; {t("расчётная часть")}: ${money(costAudit.rows.reduce((sum,row)=>sum+row.estimatedUsd,0))}. {t("Ответы без данных о токенах")}: {costAudit.missingUsageResponses}.</p>{costAudit.differenceUsd!==0&&<p role="status">{t("Сумма сохранённого анализа отличается от суммы зарегистрированных ответов")}: ${money(costAudit.differenceUsd)}. {t("Проверьте журналы и OpenRouter Activity.")}</p>}<p>{t("Запросы, завершившиеся сетевым отказом без ответа провайдера, могут не иметь данных о начислении. Окончательную сверку выполняйте с OpenRouter Activity.")}</p></> : <p>{t("Для этого результата детализация ответов моделей недоступна; разбивку по фактическим начислениям проверить невозможно.")}</p>}
            <ul className="tape">
              {result.cost.steps.map((step,index) => (
                <li key={step.id+":"+step.model+":"+index}>
                  {step.id==="imageSecondOpinion"?t("Второе мнение"):copy[step.id === "draft" ? "draftModel" : step.id]}
                  {" · "}
                  {step.model ?? copy.noModel}
                  {" · "}
                  {step.status === "planned" ? copy.planned : copy.recorded}
                  {" · "}
                  {step.inputTokens}
                  {" → "}
                  {step.outputTokens}
                  {" · $"}
                  {money(step.usd)}
                  {" · "}
                  {step.durationMs}
                  {" ms"}
                </li>
              ))}
            </ul>
            </details>
            {result.citations.length > 0 ? (
              <div className="sources">
                <h3>{t("Источники для проверки")}</h3>
                {result.citations.map((card) => (
                  <article key={`${card.shelf}-${card.pmid ?? card.url ?? card.title}`}>
                    <p>
                      {card.shelf === "genetics" ? "ClinVar" : card.shelf === "drug" ? "openFDA · SPL" : card.shelf === "world"
                        ? copy.shelfWorld
                        : card.shelf === "russia"
                          ? copy.shelfRussia
                          : card.shelf === "europepmc"
                            ? copy.shelfEurope
                            : card.excerpt ? t("Документы") : t("Заметка об источнике · необязательно")}
                      {card.country ? ` · ${card.country}` : ""}
                    </p>
                    <p>
                      {card.url ? (
                        <a href={card.url} rel="noreferrer">{card.title}</a>
                      ) : (
                        card.title
                      )}
                    </p>
                    {[card.journal, card.year, card.pmid ? `PMID ${card.pmid}` : null].filter(Boolean).length > 0 ? (
                      <p>
                        {[card.journal, card.year, card.pmid ? `PMID ${card.pmid}` : null].filter(Boolean).join(" · ")}
                      </p>
                    ) : null}
                    {card.edition || card.chapter || card.page ? (
                      <p>{[card.edition, card.chapter, card.page].filter(Boolean).join(" · ")}</p>
                    ) : null}
                    <CitationContent anchor citation={card} />
                    <p>
                      {copy.retrieved} {card.retrieved}
                      {card.license === "open access" ? ` · ${copy.openAccess}` : ""}
                      {card.pdf ? (
                        <>
                          {" · "}
                          <a href={card.pdf} rel="noreferrer">PDF</a>
                        </>
                      ) : null}
                    </p>
                  </article>
                ))}
              </div>
            ) : null}
            {result.unassessed.length > 0 ? (
              <p>
                {copy.unassessed}: {result.unassessed.map(name => `${name} — ${result.ledger.find(entry => entry.source === name)?.reason || copy.unassessed}`).join("; ")}
              </p>
            ) : null}
          </>
        ) : (
          <p className="quiet">{t("Здесь появится ответ после нажатия «Разобрать случай». Пока разбор не запущен, заполнять этот раздел не нужно.")}</p>
        )}
      </aside>
    <PhysicianHelp open={helpOpen} onClose={()=>setHelpOpen(false)}/></main>
  );
}
