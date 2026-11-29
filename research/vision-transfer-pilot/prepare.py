"""Restore original Dataset Viewer JPEGs, matching archived revision and hashes."""
from pathlib import Path
import hashlib, json
from urllib.parse import urlencode, urlparse
from urllib.request import urlopen

root = Path(__file__).resolve().parent
config = json.loads((root / "cases.json").read_text())
query = urlencode(dict(dataset=config["source"], config="default", split=config["split"], offset=0, length=100))
with urlopen("https://datasets-server.huggingface.co/rows?" + query, timeout=90) as response:
    data = json.load(response)
rows = {r["row_idx"]: r["row"] for r in data["rows"]}
dest = root / "images"
dest.mkdir(exist_ok=True)
for c in config["cases"]:
    row = rows[c["rowIndex"]]
    if row["question"] != c["question"]:
        raise SystemExit("Question mismatch: " + c["caseId"])
    url = row["image"]["src"]
    parsed = urlparse(url)
    if parsed.scheme != "https" or parsed.hostname != "datasets-server.huggingface.co" or ("/" + config["revision"] + "/") not in parsed.path:
        raise SystemExit("Dataset Viewer revision mismatch: " + c["caseId"])
    with urlopen(url, timeout=60) as response:
        raw = response.read(2_000_000)
    if hashlib.sha256(raw).hexdigest() != c["sha256"]:
        raise SystemExit("Original JPEG hash mismatch: " + c["caseId"])
    (dest / (c["caseId"] + ".jpg")).write_bytes(raw)
    print("Verified archived JPEG:", c["caseId"], flush=True)
print("All four exact JPEGs verified; zero inference calls")
