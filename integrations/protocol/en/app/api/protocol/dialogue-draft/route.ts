import {withProtocolBilling} from '@/lib/concilium-billing';
import {nativePrivacyGuard} from '@/lib/concilium-privacy';
import { NextRequest, NextResponse } from 'next/server'
import { MODELS, sendTextRequestWithUsage } from '@/lib/openrouter'
import { addModelUsage, emptyTokenUsage } from '@/lib/cost-calculator'
import { getForcedLanguageInstructionForRequest } from '@/lib/i18n/llm-response-language'

const DEFAULT_DRAFT_MODEL = process.env.PROTOCOL_DIALOGUE_DRAFT_MODEL?.trim() || 'anthropic/claude-haiku-5.5' // C14: extraction only, not the final note writer
const FALLBACK_DRAFT_MODEL = MODELS.GEMINI_3_FLASH

function buildDialogueDraftPrompt(params: { transcript: string; specialistName?: string; languageInstruction: string }): string {
  const { transcript, specialistName, languageInstruction } = params
  // These T-identifiers use the same line enumeration as protocolDocumentMessage.
  const numberedTranscript = transcript.replace(/\r\n?/g,'\n').split('\n').filter(Boolean).map((line,index)=>`[T${index+1}] ${line}`).join('\n')
  return `${languageInstruction}
You are a medical assistant for initial structuring of visit data.
Task: from a physician-patient conversation transcript, produce a draft for further protocol completion.
Physician specialty: ${specialistName || 'general practitioner'}.

IMPORTANT:
- This is only a draft from complaints/history; no final diagnosis and no definitive treatment plan.
- If data is missing, explicitly write "NO DATA" so the physician can quickly complete it.
- Do not invent facts. Use only information present in the conversation.
- Preserve exact negations, drug names, dose amounts, units and chronology. A doctor's question is not confirmation of a symptom.
- "Speaker 0/1" are acoustic labels, NOT verified doctor/patient roles. Mark uncertain roles for physician review.
- Cite the exact original transcript line [T1], [T2], etc. for each stated clinical fact. Never fabricate evidence IDs or clinical findings.
- Flag contradictions, unclear drug doses and doubtful negatives as needing verification.
- Plain text only, no markdown, no "*" list formatting.

Return plain text in this exact section order.
Important: section titles MUST be written in the required response language.

1) Complaints
2) History of present illness
3) Past medical/social history
4) Medications/allergies from the conversation
5) Objective findings (already present in conversation)
6) What the physician still needs to document objectively (numbered list)
7) Items to verify with original [Tn] quotations (speaker, dose, negation, omissions)

Original conversation lines (Tn, speaker roles unverified):
${numberedTranscript}`
}

async function executeProtocolPost(request: NextRequest) {
  const privacyError=await nativePrivacyGuard(request);if(privacyError)return privacyError;
  try {
    const responseLanguageInstruction = await getForcedLanguageInstructionForRequest()
    const body = await request.json()
    const transcriptRaw = String(body?.transcript || '')
    const specialistName = String(body?.specialistName || '')
    const transcript = transcriptRaw.trim()

    if (!transcript) {
      return NextResponse.json({ success: false, error: 'Transcript is empty' }, { status: 400 })
    }

    const prompt = buildDialogueDraftPrompt({ transcript, specialistName, languageInstruction: responseLanguageInstruction })
    let modelUsed = DEFAULT_DRAFT_MODEL
    let usage = emptyTokenUsage()
    let draft = ''

    try {
      const primary = await sendTextRequestWithUsage(prompt, [], modelUsed)
      usage = addModelUsage(usage, primary.modelUsed, primary.usage)
      modelUsed = primary.modelUsed
      draft = primary.content
    } catch (primaryError) {
      modelUsed = FALLBACK_DRAFT_MODEL
      const fallback = await sendTextRequestWithUsage(prompt, [], modelUsed)
      usage = addModelUsage(usage, fallback.modelUsed, fallback.usage)
      modelUsed = fallback.modelUsed
      draft = fallback.content
    }

    draft = String(draft || '').trim()
    if (!draft) {
      return NextResponse.json({ success: false, error: 'Failed to generate draft' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      draft,
      modelUsed,
      usage,
    })
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Draft generation failed' },
      { status: 500 }
    )
  }
}


export async function POST(request: NextRequest) {
  return withProtocolBilling(request,'protocol.draft',()=>executeProtocolPost(request));
}
