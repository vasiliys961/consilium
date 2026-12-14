import {transcribeAmbientOpenRouter} from '../../integrations/protocol/en/lib/concilium-openrouter-stt.ts';
import { hearWindow, wavDurationSeconds } from "./wav.ts";

export interface HeardPhrase {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
  costUsd?:number;
}

export function speechSource(typed: string, heard: string | null): string {
  const text = typed.replace(/\s+/g, " ").trim();
  if (text) return text.slice(0, 4000);
  return (heard ?? "").replace(/\s+/g, " ").trim().slice(0, 4000);
}

/** A short wav becomes a transcript. The translation stays on the text path. */
export async function hearClip(
  env: Record<string, string | undefined>,
  audio: string,
  fetchImpl: typeof fetch = fetch,
): Promise<HeardPhrase | null> {
  if (hearWindow(wavDurationSeconds(audio)) !== "short") return null;
  const data = audio.replace(/^data:audio\/wav;base64,/, "").replace(/\s/g, "");
  const started=performance.now();
  const turn=await transcribeAmbientOpenRouter(Uint8Array.from(Buffer.from(data,'base64')).buffer,'audio/wav',undefined,undefined,undefined,{env,fetch:fetchImpl,diarize:false}).catch(()=>null);
  const text = turn?.text.replace(/\s+/g, " ").trim().slice(0, 4000) ?? "";
  if (!turn || !text) return null;
  return { text, model: turn.model, inputTokens: 0, outputTokens: 0, durationMs:performance.now()-started,...(turn.costUsd!==undefined?{costUsd:turn.costUsd}:{}) };
}
