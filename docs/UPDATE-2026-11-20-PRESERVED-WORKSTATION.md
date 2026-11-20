# Preserved workstation update · 2026-11-20

Based on 6294681382e88bb4aaf25b711d50263684aff69d, preserving the existing physician Copilot, case workspace, guideline return flows, local data and integrations. The earlier cosiliim snapshot is not the active Preview source.

Clinical analysis defaults to Sonnet; advanced routing selects Opus for complexity or explicit choice. Council requires explicit selection. Training uses Haiku through OpenRouter only, retains the same workstation paths and marks its output. Legacy integrations are blocked in training until they share this policy. No Polza fallback is added.

The existing Copilot now offers a free local application tour, also recognized from explicit Russian/English requests. Next/Back navigate nine existing pages; session-local progress survives navigation and reload. Saving pending vault changes precedes navigation. The tour never calls a model, starts analysis or activates the microphone. Narration supports all ten interface languages. Speech output is not implemented.

Medication changes preserve the prior strict numeric extraction and indexed eGFR contract. Provider usage receipts remain separate from estimates.

Validation: 1376 offline tests passed; TypeScript passed. No paid provider requests were made for these checks. Active local Preview remains port 3207, with its existing keys and data untouched.
