import json, subprocess, statistics
from datetime import datetime, timezone

endpoints = [
    ("healthz", "https://localhost:5173/healthz"),
    ("places_list", "https://localhost:5173/api/v1/places?limit=20"),
    ("search_cafe", "https://localhost:5173/api/v1/places?q=ca%20phe&limit=10"),
    ("search_seafood", "https://localhost:5173/api/v1/places?q=hai%20san&limit=10"),
    ("place_detail", "https://localhost:5173/api/v1/places/hai-san-cua-bien-112-vo-nguyen-giap-son-tra"),
    ("web_home", "https://localhost:5173/discover"),
]
results = {}
counter = 0
for name, url in endpoints:
    samples = []
    errors = 0
    for _ in range(20):
        counter += 1
        ip = f"10.20.{counter // 250}.{counter % 250 + 1}"
        p = subprocess.run(["curl", "-k", "-s", "-o", "/dev/null", "-w", "%{http_code} %{time_total}", "-H", f"X-Forwarded-For: {ip}", url], capture_output=True, text=True)
        code, t = p.stdout.strip().split()
        if code != "200":
            errors += 1
        samples.append(float(t) * 1000)
    samples.sort()
    p95 = samples[min(len(samples) - 1, int(round(0.95 * (len(samples) - 1))))]
    results[name] = {
        "runs": 20,
        "errors": errors,
        "p50_ms": round(statistics.median(samples), 2),
        "p95_ms": round(p95, 2),
        "mean_ms": round(statistics.mean(samples), 2),
        "max_ms": round(max(samples), 2),
    }
out = {"measuredAt": datetime.now(timezone.utc).isoformat(), "note": "20 sequential requests per endpoint via web HTTPS proxy, unique X-Forwarded-For per request to avoid per-IP test-bucket throttling; curl time_total", "endpoints": results}
open("/home/longtran/hnagents/repos/rendez/docs/bao-cao/data/single-load.json", "w").write(json.dumps(out, ensure_ascii=False, indent=2))
print(json.dumps(out, ensure_ascii=False, indent=2))