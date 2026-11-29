"""Isolated research only. No app imports, patient uploads, fallback or retries."""
import base64
import csv
from decimal import Decimal
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import time
import urllib.request
import urllib.error

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "results"
MODELS = {"argon": "google/gemini-4-argon", "opus_text": "anthropic/claude-opus-5.5", "opus_image": "anthropic/claude-opus-5.5"}
PRICES = {"google/gemini-4-argon": (2, 10), "anthropic/claude-opus-5.5": (4, 20)}
CAP = Decimal("1.10")
MAX_OUT = 1800
INPUT_RESERVE = 6000
ARMS = ("argon", "opus_text", "opus_image")
IDS = ("case-05", "case-07", "case-08", "case-19")
SYSTEM = (
    "Independent research interpretation of a single public radiology teaching image, "
    "or a historical description of that image. Use only the evidence supplied in this "
    "request. A description is not direct pixel evidence. Correct the supplied description only when justified; distinguish new signs, corrections, and uncertainty. Do not invent missing findings "
    "or clinical history; distinguish observed/reported facts, interpretation, limitations "
    "and uncertainty. Answer the original English control question in English; for yes/no "
    "use exactly yes, no, or uncertain. Explain ambiguity separately. Return only JSON with "
    "string fields answer, findings_ru, interpretation_ru, limitations_ru, confidence "
    "(high/medium/low), missing_information_ru. Write concise Russian narrative, max 200 words."
)

def save(path, value):
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)

def request_json(url, key, payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    req = urllib.request.Request(url, data=data, headers={
        "Authorization": "Bearer " + key, "Content-Type": "application/json"
    })
    with urllib.request.urlopen(req, timeout=120) as response:
        return json.load(response)

def validate():
    config = json.loads((ROOT / "cases.json").read_text())
    cases = config["cases"]
    assert tuple(c["caseId"] for c in cases) == IDS
    for c in cases:
        img = (ROOT / "images" / (c["caseId"] + ".jpg")).read_bytes()
        assert hashlib.sha256(img).hexdigest() == c["sha256"]
        assert img.startswith(b"\xff\xd8")
        assert set(c["flash"]) == {"description_ru", "limitations_ru"}
    return cases

def payload(c, arm, argon=None):
    content = [{"type": "text", "text": "Control question: " + c["question"]}]
    if arm == "opus_text":
        assert argon is not None
        # Pass Argon's complete clinical narrative, not its benchmark answer code.
        obs = {k: argon[k] for k in ("findings_ru", "interpretation_ru", "limitations_ru", "missing_information_ru")}
        content.append({"type": "text", "text": "Argon clinical description and interpretation (not ground truth): " + json.dumps(obs, ensure_ascii=False)})
    else:
        content.append({"type": "text", "text": "Historical Flash observations (not ground truth): " + json.dumps(c["flash"], ensure_ascii=False)})
        img = (ROOT / "images" / (c["caseId"] + ".jpg")).read_bytes()
        content.append({"type": "image_url", "image_url": {
            "url": "data:image/jpeg;base64," + base64.b64encode(img).decode()}})
    model = MODELS[arm]
    p, o = PRICES[model]
    return {"model": model, "temperature": 0, "max_tokens": MAX_OUT,
            "reasoning": {"effort": "low"},
            "response_format": {"type": "json_object"},
            "provider": {"allow_fallbacks": False, "max_price": {"prompt": p, "completion": o}},
            "messages": [{"role": "system", "content": SYSTEM},
                         {"role": "user", "content": content}]}

def dec(value):
    n = Decimal(str(value))
    if not n.is_finite() or n < 0:
        raise ValueError("Unknown or invalid price/cost")
    return n

def main():
    cases = validate()
    if "--execute" not in sys.argv:
        print("Offline validation: 4 exact images, 12 requests; zero paid calls")
        return
    OUT.mkdir(exist_ok=True)
    if any(OUT.glob("case-*.json")):
        raise SystemExit("Existing ledger; no automatic rerun")
    key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    if not key:
        raise SystemExit("Missing OPENROUTER_API_KEY secret")
    catalog = request_json("https://openrouter.ai/api/v1/models", key)
    reserves = {}
    rates = {}
    for model, (pcap, ocap) in PRICES.items():
        entry = next((x for x in catalog["data"] if x["id"] == model), None)
        if not entry or "image" not in entry.get("architecture", {}).get("input_modalities", []):
            raise SystemExit("Exact model or image support unavailable: " + model)
        pricing = entry["pricing"]
        prompt_rate = dec(pricing["prompt"])
        output_rate = dec(pricing["completion"])
        if prompt_rate > Decimal(pcap)/1000000 or output_rate > Decimal(ocap)/1000000:
            raise SystemExit("Catalogue exceeds token price caps: " + model)
        for name, value in pricing.items():
            if name not in {"prompt","completion","internal_reasoning","input_cache_read","input_cache_write","input_cache_write_1h","web_search","audio","input_audio_cache","image"} and value is not None and dec(value) != 0:
                raise SystemExit("Unbudgeted fee type: " + name)
        prompt_rate = max(prompt_rate, *(dec(pricing.get(k) or 0) for k in ("input_cache_read","input_cache_write","input_cache_write_1h")))
        output_rate = max(output_rate, dec(pricing.get("internal_reasoning") or 0))
        image_rate = dec(pricing.get("image") or 0)
        if image_rate > Decimal(pcap)/1000000:
            raise SystemExit("Image price exceeds approved cap: " + model)
        reserves[model] = INPUT_RESERVE * (prompt_rate + image_rate) + MAX_OUT * output_rate
        rates[model] = pricing
    total_reserve = len(cases) * sum(reserves[MODELS[a]] for a in ARMS)
    if total_reserve <= 0 or total_reserve > CAP:
        raise SystemExit("Conservative reservation exceeds budget: " + str(total_reserve))
    save(OUT / "preflight.json", {"catalog_pricing": rates, "budget_usd": str(CAP),
         "total_reserved_usd": str(total_reserve), "max_output_tokens": MAX_OUT,
         "assumed_input_token_ceiling": INPUT_RESERVE,
         "caveat": "Estimated reservation, not provider-enforced hard cap."})
    spent = Decimal(0)
    records = []
    for c in cases:
        argon = None
        for arm in ARMS:
            model = MODELS[arm]
            reserve = reserves[model]
            if spent + reserve > CAP:
                raise SystemExit("Budget guard: stop before next call")
            file = OUT / (c["caseId"] + "--" + arm + ".json")
            record = {"caseId": c["caseId"], "arm": arm, "requested_model": model,
                      "image_sha256": c["sha256"], "status": "in_flight"}
            save(file, record)
            start = time.monotonic()
            try:
                raw = request_json("https://openrouter.ai/api/v1/chat/completions", key, payload(c, arm, argon))
                record.update(raw=raw, duration_seconds=round(time.monotonic() - start, 3))
                usage = raw.get("usage", {})
                cost = dec(usage["cost"])
                spent += cost
                record.update(cost_usd=str(cost), accounted_total_usd=str(spent))
                if spent > CAP:
                    raise ValueError("Actual billed total exceeds reservation cap")
                if raw.get("model") != model or raw.get("error"):
                    raise ValueError("Unexpected model or API error")
                choice = raw["choices"][0]
                if choice["finish_reason"] != "stop":
                    raise ValueError("Incomplete response")
                parsed = json.loads(choice["message"]["content"])
                required = {"answer", "findings_ru", "interpretation_ru", "limitations_ru",
                            "confidence", "missing_information_ru"}
                if not isinstance(parsed, dict) or not all(isinstance(parsed.get(k), str) for k in required):
                    raise ValueError("Invalid response structure")
                record.update(status="ok", parsed=parsed)
                save(file, record)
                records.append(record)
                if arm == "argon":
                    argon = parsed
                print(c["caseId"], arm, "ok; billed USD", str(cost), flush=True)
                print(json.dumps({"caseId": c["caseId"], "arm": arm, "parsed": parsed}, ensure_ascii=False), flush=True)
            except Exception as e:
                record.update(status="failed", error_type=type(e).__name__,
                              duration_seconds=round(time.monotonic() - start, 3))
                if isinstance(e, urllib.error.HTTPError):
                    record["http_status"] = e.code
                    try:
                        err = json.loads(e.read(8192)).get("error", {})
                        record["api_error_message"] = str(err.get("message", ""))[:1000]
                    except Exception:
                        pass
                save(file, record)
                raise SystemExit("Stopped after failed/unknown-cost request: " + c["caseId"] + " " + arm)
    # Load reference only AFTER all inference completes. Never put it in a prompt.
    refs = {x["caseId"]: x for x in json.loads((ROOT / "reference.json").read_text())}
    norm = lambda s: re.sub(r"[^a-z0-9 ]", "", s.lower()).strip()
    rows = []
    for rec in records:
        ref = refs[rec["caseId"]]
        ans = rec["parsed"]["answer"]
        match = norm(ans) == norm(ref["reference"])
        rows.append({"caseId": rec["caseId"], "arm": rec["arm"], "answer": ans,
                     "reference": ref["reference"],
                     "exact_match": match,
                     "review": "manual_semantic_check" if rec["caseId"] == "case-12" and not match else "manual_findings_audit",
                     "confidence": rec["parsed"]["confidence"],
                     "cost_usd": rec["cost_usd"], "seconds": rec["duration_seconds"]})
    with (OUT / "scores.csv").open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    save(OUT / "summary.json", {"requests": len(rows), "billed_usd": str(spent),
         "exact_matches": {arm: sum(r["exact_match"] for r in rows if r["arm"] == arm) for arm in ARMS},
         "rows": rows, "limitations": "Selected discordant cases, not clinical accuracy. Manual review of findings required."})
    print("Completed", len(rows), "requests; billed USD", str(spent))

if __name__ == "__main__":
    main()
