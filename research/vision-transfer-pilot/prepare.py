"""Restore exact bytes from pinned public VQA-RAD test split. Fail closed."""
from pathlib import Path
import hashlib, json
from huggingface_hub import snapshot_download
import pyarrow.parquet as pq

root = Path(__file__).resolve().parent
config = json.loads((root / "cases.json").read_text())
snapshot = Path(snapshot_download(repo_id=config["source"], repo_type="dataset",
    revision=config["revision"], allow_patterns=["**/test*.parquet", "test*.parquet"]))
files = sorted(snapshot.rglob("test*.parquet"))
if not files:
    raise SystemExit("No test parquet at pinned revision; no inference")
indices = {c["rowIndex"]: c for c in config["cases"]}
seen = set()
offset = 0
dest = root / "images"
dest.mkdir(exist_ok=True)
for file in files:
    pf = pq.ParquetFile(file)
    for batch in pf.iter_batches(columns=["image", "question"], batch_size=64):
        for i, row in enumerate(batch.to_pylist(), offset):
            if i not in indices:
                continue
            c = indices[i]
            raw = row["image"]["bytes"]
            if not raw or hashlib.sha256(raw).hexdigest() != c["sha256"]:
                raise SystemExit("Original image hash mismatch: " + c["caseId"])
            if row["question"] != c["question"]:
                raise SystemExit("Question mismatch: " + c["caseId"])
            (dest / (c["caseId"] + ".jpg")).write_bytes(raw)
            seen.add(i)
        offset += batch.num_rows
if seen != set(indices):
    raise SystemExit("Missing pinned rows")
print("Verified exact SHA-256 and question: four cases; zero inference calls")
