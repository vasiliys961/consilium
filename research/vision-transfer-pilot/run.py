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
MODEL = "anthropic/claude-opus-5.5"
CAP = Decimal("1.40") # retain $0.10 for prior failed request with unknown cost
MAX_OUT = 1800
INPUT_RESERVE = 8000
ARMS = ("argon_text", "argon_image")
IDS = ("case-01", "case-12", "case-13", "case-15")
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
        assert set(c["observations"]) == {"argon"}
        assert all(set(v) == {"description_ru", "limitations_ru"}
                   for v in c["observations"].values())
    return cases

def payload(c, arm):
    content = [{"type": "text", "text": "Control question: " + c["question"]}]
    obs = c["observations"]["argon"]
    content.append({"type": "text", "text":
        "Historical Argon description (not ground truth):\n" + obs["description_ru"] +
        "\nHistorical limitations:\n" + obs["limitations_ru"]})
    if arm == "argon_image":
        img = (ROOT / "images" / (c["caseId"] + ".jpg")).read_bytes()
        content.append({"type": "image_url", "image_url": {
            "url": "data:image/jpeg;base64," + base64.b64encode(img).decode()}})
    return {"model": MODEL, "temperature": 0, "max_tokens": MAX_OUT,
            "reasoning": {"effort": "low"},
            "response_format": {"type": "json_object"},
            "provider": {"allow_fallbacks": False,
                         "max_price": {"prompt": 4, "completion": 20}},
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
        print("Offline validation: 4 exact images, 8 independent requests; zero paid calls")
        return
    OUT.mkdir(exist_ok=True)
    if any(OUT.glob("case-*.json")):
        raise SystemExit("Existing ledger; no automatic rerun")
    key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    if not key:
        raise SystemExit("Missing OPENROUTER_API_KEY secret")
    catalog = request_json("https://openrouter.ai/api/v1/models", key)
    entry = next((x for x in catalog["data"] if x["id"] == MODEL), None)
    if not entry or "image" not in entry.get("architecture", {}).get("input_modalities", []):
        raise SystemExit("Exact Opus model or image support unavailable")
    pricing = entry["pricing"]
    prompt_rate = dec(pricing["prompt"])
    output_rate = dec(pricing["completion"])
    # No search, audio or explicit cache controls are requested. Reserve conservatively for cache writes.
    # Require known, zero additional fee types for other capabilities.
    for name, value in pricing.items():
        if name not in {"prompt", "completion", "internal_reasoning", "input_cache_read", "input_cache_write", "input_cache_write_1h", "web_search", "audio", "input_audio_cache"}:
            if value is not None and dec(value) != 0:
                raise SystemExit("Unbudgeted fee type: " + name)
    if prompt_rate > Decimal("0.000004") or output_rate > Decimal("0.000020"):
        raise SystemExit("Catalogue exceeds approved token price caps")
    prompt_rate = max(prompt_rate, dec(pricing.get("input_cache_read") or 0),
                      dec(pricing.get("input_cache_write") or 0),
                      dec(pricing.get("input_cache_write_1h") or 0))
    output_rate = max(output_rate, dec(pricing.get("internal_reasoning") or 0))
    reserve = INPUT_RESERVE * prompt_rate + MAX_OUT * output_rate
    if reserve <= 0 or reserve * 8 > CAP:
        raise SystemExit("Conservative reservation for all 8 exceeds budget: " + str(reserve * 8))
    save(OUT / "preflight.json", {"model": MODEL, "catalog_pricing": pricing,
         "max_output_tokens": MAX_OUT, "assumed_input_token_ceiling": INPUT_RESERVE,
         "budget_usd": str(CAP), "reserved_per_call_usd": str(reserve),
         "total_reserved_usd": str(reserve * 8),
         "caveat": "Estimated reservation, not a provider-enforced hard cap."})
    spent = Decimal(0)
    records = []
    for c in cases:
        for arm in ARMS:
            if spent + reserve > CAP:
                raise SystemExit("Budget guard: stop before next call")
            file = OUT / (c["caseId"] + "--" + arm + ".json")
            record = {"caseId": c["caseId"], "arm": arm, "requested_model": MODEL,
                      "image_sha256": c["sha256"], "status": "in_flight"}
            save(file, record)
            start = time.monotonic()
            try:
                raw = request_json("https://openrouter.ai/api/v1/chat/completions", key, payload(c, arm))
                record.update(raw=raw, duration_seconds=round(time.monotonic() - start, 3))
                usage = raw.get("usage", {})
                cost = dec(usage["cost"])
                spent += cost
                record.update(cost_usd=str(cost), accounted_total_usd=str(spent))
                if spent > CAP:
                    raise ValueError("Actual billed total exceeds reservation cap")
                if raw.get("model") != MODEL or raw.get("error"):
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
                print(c["caseId"], arm, "ok; billed USD", str(cost), flush=True)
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
