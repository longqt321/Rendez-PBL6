import json
import math
import os
import random
import re
import unicodedata
from collections import defaultdict

import numpy as np
import pandas as pd
import pyarrow.parquet as pq

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
RAW_DIR = os.path.join(ROOT, "backend", "data", "external", "tripworld")
PREP_DIR = os.path.join(ROOT, "backend", "data", "external", "prstem")
RENDEZ_PLACES = os.path.join(ROOT, "backend", "data", "places.json")
RENDEZ_OUT = os.path.join(ROOT, "backend", "data", "eval", "prstem", "rendez_places_features.json")
SPEC_PATH = os.path.join(ROOT, "backend", "data", "eval", "protocols", "pr-stem-spec.json")

D = 8192
SEED = 42
MAX_REGIONS = 20
MAX_POIS_PER_REGION = 1500
CAPS = {"train": 6000, "val": 1000, "test": 1000}
HASH_DESC = "FNV-1a 32-bit over UTF-8 bytes mod 8192"
WORD_RE = re.compile(r"[^\W_]+", re.UNICODE)
TIME_RE = re.compile(r"(\d{1,2})(?::(\d{2}))?\s*([AaPp][Mm])?")
HOURS_RANGE_RE = re.compile(r"(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})")


def fnv1a_mod(text, dim=D):
    h = 2166136261
    for b in text.encode("utf-8"):
        h ^= b
        h = (h * 16777619) & 0xFFFFFFFF
    return h % dim


def norm_text(value):
    if value is None:
        return ""
    if isinstance(value, float) and math.isnan(value):
        return ""
    return unicodedata.normalize("NFC", str(value)).lower()


def words_from(texts, max_tokens=40):
    seen = set()
    out = []
    for t in texts:
        for w in WORD_RE.findall(norm_text(t)):
            if len(w) < 2 or w in seen:
                continue
            seen.add(w)
            out.append(w)
            if len(out) >= max_tokens:
                return out
    return out


def geo_token(lat, lon):
    lat_r = round(float(lat) * 50.0) / 50.0
    lon_r = round(float(lon) * 50.0) / 50.0
    return "geo:%.2f:%.2f" % (lat_r, lon_r)


def haversine_km(lat1, lon1, lat2, lon2):
    r = 6371.0088
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(min(1.0, math.sqrt(a)))


def dcenter_band(dist_km):
    if dist_km < 1.0:
        return 0
    if dist_km < 3.0:
        return 1
    if dist_km < 8.0:
        return 2
    return 3


def hash_tokens(token_strings):
    ids = []
    labels = []
    seen = set()
    for s in token_strings:
        tid = fnv1a_mod(s)
        if tid in seen:
            continue
        seen.add(tid)
        ids.append(tid)
        labels.append([tid, s])
    return ids, labels


def rendez_price_tier(value):
    if value is None:
        return 0
    if isinstance(value, (int, np.integer)):
        v = int(value)
        return v if 0 <= v <= 3 else 0
    s = str(value).strip()
    if not s:
        return 0
    if s in {"1", "2", "3"}:
        return int(s)
    nums = [int(x) for x in re.findall(r"\d+", s)]
    if not nums:
        return 0
    upper = max(nums)
    if upper <= 100000:
        return 1
    if upper <= 300000:
        return 2
    return 3


def rendez_hours_bucket(value):
    if value is None:
        return None
    s = norm_text(value).strip()
    if not s:
        return None
    if "cả ngày" in s or "ca ngay" in s or "24/7" in s or "24h" in s or "00:00-24:00" in s.replace(" ", ""):
        return "always_open"
    m = HOURS_RANGE_RE.search(s.replace("–", "-"))
    if m:
        close_h = int(m.group(3))
        close_m = int(m.group(4))
        if close_h >= 23 or close_h < 6:
            return "late"
        return "normal"
    return "normal"


def tripworld_price_tier(value):
    if value is None:
        return 0
    s = str(value).strip()
    if not s or s.lower() == "nan":
        return 0
    if set(s) == {"$"}:
        return min(len(s), 3)
    nums = [int(x) for x in re.findall(r"\d+", s)]
    if not nums:
        return 0
    upper = max(nums)
    if upper <= 100000:
        return 1
    if upper <= 300000:
        return 2
    return 3


def tripworld_hours_bucket(texts):
    for t in texts:
        if not t:
            continue
        s = norm_text(t)
        if not s or s == "nan":
            continue
        if "24 hours" in s or "open 24" in s or "24-hour" in s or "24 hours" in s:
            return "always_open"
        if "midnight" in s or "12 am" in s or "12:00 am" in s:
            return "late"
        found_late = False
        for hh, mm, ampm in TIME_RE.findall(s):
            hh = int(hh)
            if ampm:
                ap = ampm.lower()
                if ap == "pm" and hh != 12:
                    h24 = hh + 12
                elif ap == "am" and hh == 12:
                    h24 = 0
                else:
                    h24 = hh
            else:
                h24 = hh
            if h24 >= 23 or h24 == 0:
                found_late = True
        if found_late:
            return "late"
        return "normal"
    return None


def load_tripworld():
    pois = pq.read_table(
        os.path.join(RAW_DIR, "pois.parquet"),
        columns=["fsq_place_id", "locality", "venue_category", "venue_schema", "google_name", "google_categories"],
    ).to_pandas()
    meta = pq.read_table(
        os.path.join(RAW_DIR, "metadata", "metadata_all.parquet"),
        columns=["fsq_place_id", "fsq_name", "fsq_latitude", "fsq_longitude", "fsq_category_labels"],
    ).to_pandas()
    attrs = pq.read_table(
        os.path.join(RAW_DIR, "metadata", "place_attributes.parquet"),
        columns=[
            "fsq_place_id",
            "description_short",
            "description_long",
            "hours_today",
            "hours_week",
            "price_token",
            "price_min",
            "price_max",
        ],
    ).to_pandas()
    regions = pq.read_table(os.path.join(RAW_DIR, "region_labels.parquet")).to_pandas()

    df = pois.merge(
        meta[["fsq_place_id", "fsq_name", "fsq_latitude", "fsq_longitude", "fsq_category_labels"]],
        on="fsq_place_id",
        how="left",
    )
    df = df.merge(attrs, on="fsq_place_id", how="left")
    df = df.drop_duplicates(subset=["fsq_place_id"]).reset_index(drop=True)

    region_label = {}
    for row in regions.itertuples(index=False):
        region_label[row.region_id] = {
            "city": None if pd.isna(row.city_name) else str(row.city_name),
            "country": None if pd.isna(row.country_name) else str(row.country_name),
        }
    return df, region_label


def list_or_empty(value):
    if value is None:
        return []
    if isinstance(value, float) and math.isnan(value):
        return []
    if isinstance(value, (list, tuple, np.ndarray)):
        return [str(v) for v in value if v is not None and str(v) != "nan"]
    s = str(value).strip()
    if s.startswith("[") and s.endswith("]"):
        try:
            parsed = json.loads(s.replace("'", '"'))
            if isinstance(parsed, list):
                return [str(v) for v in parsed]
        except Exception:
            pass
    return [s]


def build_place_record(row, region_centers):
    region = row.locality
    token_strings = []
    google_cats = list_or_empty(row.google_categories)
    cat_label = google_cats[0] if google_cats else None
    if cat_label:
        token_strings.append("cat:" + norm_text(cat_label))
    schema = norm_text(row.venue_schema)
    if schema.startswith("schema:"):
        schema = schema[len("schema:"):]
    if schema:
        token_strings.append("schema:" + schema)
        if not cat_label:
            token_strings.append("cat:" + schema)
    price_tier = tripworld_price_tier(row.price_token)
    token_strings.append("price:%d" % price_tier)
    hours = tripworld_hours_bucket([row.hours_today, row.hours_week])
    if hours:
        token_strings.append("hours:" + hours)
    lat = row.fsq_latitude
    lon = row.fsq_longitude
    has_geo = lat is not None and lon is not None and not (isinstance(lat, float) and math.isnan(lat)) and not (isinstance(lon, float) and math.isnan(lon))
    if has_geo:
        token_strings.append(geo_token(lat, lon))
        center = region_centers.get(region)
        if center is not None:
            dist = haversine_km(float(lat), float(lon), center[0], center[1])
            token_strings.append("dcenter:%d" % dcenter_band(dist))
    name = row.fsq_name if row.fsq_name is not None and not (isinstance(row.fsq_name, float) and math.isnan(row.fsq_name)) else row.google_name
    text_sources = [name, row.description_short, row.description_long]
    if google_cats:
        text_sources.append(" ".join(google_cats))
    fsq_cats = list_or_empty(row.fsq_category_labels)
    if fsq_cats:
        text_sources.append(" ".join(fsq_cats))
    if schema:
        text_sources.append(schema)
    for w in words_from(text_sources, 40):
        token_strings.append("txt:" + w)
    ids, _ = hash_tokens(token_strings)
    return ids


def process_tripworld():
    df, region_label = load_tripworld()
    poi_region_counts = df["locality"].value_counts()

    tb_meta = pq.read_table(
        os.path.join(RAW_DIR, "travel_behaviors.parquet"),
        columns=["user_id", "r_h", "r_o"],
    ).to_pandas()
    dest_counts = tb_meta["r_o"].value_counts()
    del tb_meta

    ranked = []
    for region, count in dest_counts.items():
        if region in region_label:
            ranked.append((region, int(count), int(poi_region_counts.get(region, 0))))
    ranked.sort(key=lambda x: (-x[1], x[0]))

    eligible = [x for x in ranked if x[2] <= MAX_POIS_PER_REGION]
    selected = eligible[:MAX_REGIONS] if len(eligible) >= MAX_REGIONS else ranked[:MAX_REGIONS]
    selected_ids = [x[0] for x in selected]

    region_split = {}
    for idx, entry in enumerate(selected):
        if (idx + 1) % 5 == 0:
            region_split[entry[0]] = "test"
    remaining = [e[0] for e in selected if e[0] not in region_split]
    for entry_id in remaining[:4]:
        region_split[entry_id] = "val"
    for entry_id in remaining[4:]:
        region_split[entry_id] = "train"

    dest_region_pois = defaultdict(set)
    for pid, reg in zip(df["fsq_place_id"].values, df["locality"].values):
        if reg in region_split:
            dest_region_pois[reg].add(pid)

    region_centers = {}
    latlon = df[["locality", "fsq_latitude", "fsq_longitude"]].dropna()
    medians = latlon.groupby("locality")[["fsq_latitude", "fsq_longitude"]].median()
    for reg, vals in medians.iterrows():
        region_centers[reg] = (float(vals["fsq_latitude"]), float(vals["fsq_longitude"]))

    pf = pq.ParquetFile(os.path.join(RAW_DIR, "travel_behaviors.parquet"))
    selected_rows = []
    row_counter = 0
    for batch in pf.iter_batches(batch_size=8192, columns=["user_id", "r_h", "r_o", "c_h", "c_o"]):
        r_o_col = batch.column("r_o").to_pylist()
        mask_idx = [i for i, r in enumerate(r_o_col) if r in region_split]
        if not mask_idx:
            row_counter += batch.num_rows
            continue
        sub = batch.take(mask_idx)
        users = sub.column("user_id").to_pylist()
        rhs = sub.column("r_h").to_pylist()
        ros = sub.column("r_o").to_pylist()
        chs = sub.column("c_h").to_pylist()
        cos = sub.column("c_o").to_pylist()
        for j in range(len(users)):
            ros_j = ros[j]
            dest_pois = dest_region_pois[ros_j]
            positives = []
            seen_pos = set()
            for item in cos[j] or []:
                vid = item.get("venue_id")
                if vid in dest_pois and vid not in seen_pos:
                    seen_pos.add(vid)
                    positives.append(vid)
                    if len(positives) >= 50:
                        break
            if not positives:
                continue
            home_ids = []
            seen_home = set()
            for item in chs[j] or []:
                vid = item.get("venue_id")
                if vid and vid not in seen_home:
                    seen_home.add(vid)
                    home_ids.append(vid)
            selected_rows.append(
                {
                    "record_idx": row_counter + mask_idx[j],
                    "user_id": int(users[j]),
                    "r_h": rhs[j],
                    "r_o": ros_j,
                    "split": region_split[ros_j],
                    "home_ids": home_ids,
                    "positives": positives,
                }
            )
        row_counter += batch.num_rows

    rng = random.Random(SEED)
    trips = []
    split_counts_eligible = defaultdict(int)
    for split in ("train", "val", "test"):
        pool = [r for r in selected_rows if r["split"] == split]
        pool.sort(key=lambda r: (r["r_o"], r["user_id"], r["record_idx"]))
        split_counts_eligible[split] = len(pool)
        rng.shuffle(pool)
        chosen = pool[: CAPS[split]]
        for r in chosen:
            trips.append(r)
    trips.sort(key=lambda r: (r["split"], r["record_idx"]))

    known_ids = set(df["fsq_place_id"].values)
    all_pois = set()
    for r in trips:
        for vid in r["home_ids"]:
            if vid in known_ids:
                all_pois.add(vid)
    for reg in selected_ids:
        all_pois.update(dest_region_pois[reg])

    place_df = df[df["fsq_place_id"].isin(all_pois)].reset_index(drop=True)
    selected_set = set(all_pois)
    places_out = []
    token_by_id = {}
    for row in place_df.itertuples(index=False):
        tokens = build_place_record(row, region_centers)
        token_by_id[row.fsq_place_id] = tokens
        places_out.append({"id": row.fsq_place_id, "region": row.locality, "tokens": tokens})
    places_out.sort(key=lambda x: x["id"])

    trips_out = []
    home_nonempty = 0
    for i, r in enumerate(trips):
        home_places = []
        seen = set()
        for vid in r["home_ids"]:
            if vid in selected_set and vid not in seen:
                seen.add(vid)
                home_places.append(vid)
                if len(home_places) >= 200:
                    break
        if home_places:
            home_nonempty += 1
        trips_out.append(
            {
                "id": "tw-%s-%05d" % (r["split"], i),
                "user_id": r["user_id"],
                "home_region": r["r_h"],
                "dest_region": r["r_o"],
                "split": r["split"],
                "home_places": home_places,
                "positives": r["positives"],
            }
        )

    os.makedirs(PREP_DIR, exist_ok=True)
    places_path = os.path.join(PREP_DIR, "places.jsonl")
    trips_path = os.path.join(PREP_DIR, "trips.jsonl")
    meta_path = os.path.join(PREP_DIR, "meta.json")
    with open(places_path, "w", encoding="utf-8") as f:
        for p in places_out:
            f.write(json.dumps(p, ensure_ascii=False) + "\n")
    with open(trips_path, "w", encoding="utf-8") as f:
        for t in trips_out:
            f.write(json.dumps(t, ensure_ascii=False) + "\n")

    regions_by_split = {s: [] for s in ("train", "val", "test")}
    for reg in selected_ids:
        regions_by_split[region_split[reg]].append(reg)

    place_region_counts = defaultdict(int)
    for p in places_out:
        place_region_counts[p["region"]] += 1

    meta = {
        "D": D,
        "hash": HASH_DESC,
        "seed": SEED,
        "counts": {
            "places": len(places_out),
            "trips_by_split": {
                "train": sum(1 for t in trips_out if t["split"] == "train"),
                "val": sum(1 for t in trips_out if t["split"] == "val"),
                "test": sum(1 for t in trips_out if t["split"] == "test"),
            },
            "regions_train": regions_by_split["train"],
            "regions_val": regions_by_split["val"],
            "regions_test": regions_by_split["test"],
            "poi_region_map": {reg: place_region_counts.get(reg, 0) for reg in sorted(place_region_counts)},
            "eligible_trips_by_split": dict(split_counts_eligible),
            "trips_with_home_places": home_nonempty,
            "selected_region_meta": {
                reg: {
                    "city": region_label.get(reg, {}).get("city"),
                    "country": region_label.get(reg, {}).get("country"),
                    "trips": next((x[1] for x in selected if x[0] == reg), 0),
                    "pois": next((x[2] for x in selected if x[0] == reg), 0),
                    "split": region_split[reg],
                }
                for reg in selected_ids
            },
            "dest_region_candidate_sizes": {reg: len(dest_region_pois[reg]) for reg in selected_ids},
        },
        "files": [
            "backend/data/external/prstem/places.jsonl",
            "backend/data/external/prstem/trips.jsonl",
            "backend/data/external/prstem/meta.json",
        ],
        "source_files": [
            "pois.parquet",
            "travel_behaviors.parquet",
            "metadata/metadata_all.parquet",
            "metadata/place_attributes.parquet",
            "region_labels.parquet",
        ],
        "notes": [
            "TripWorld parquet schema differs from README: pois.parquet has locality (Q-id region), venue_schema, google_name, google_categories but no coordinates or names for all rows; coordinates and fsq_name/fsq_category_labels were taken from metadata/metadata_all.parquet joined on fsq_place_id; description/hours/price from metadata/place_attributes.parquet left-joined on fsq_place_id (coverage is partial).",
            "venue_category in pois.parquet is a Foursquare category id, not a human label; cat tokens use first google_categories entry when available, else the schema.org type; schema tokens come from venue_schema with schema: prefix stripped.",
            "price tier from place_attributes.price_token where dollar-sign strings map to tier 1/2/3 (3+ capped at 3), missing=0. hours tokens only when hours_today/hours_week present; always_open for explicit 24h wording, late for close >=23:00 or midnight, else normal.",
            "Region selection: destinations ranked by trip count desc (tie-break region_id asc), regions with >1500 POIs skipped while <=1500 alternatives exist; took top 20. Split rule on 0-based rank: indices where (i+1)%5==0 -> test; from remaining in rank order first 4 -> val; rest -> train.",
            "Trip examples: one per travel_behavior record with r_o in selected regions and >=1 c_o venue in that destination region's POI set; positives = unique c_o venues in dest-region POIs capped 50; each split pool sorted by (r_o,user_id,record_idx), shuffled with seed 42, capped train 6000/val 1000/test 1000; re-sorted by (split,record_idx).",
            "home_places from c_h are mostly in major home regions (Tokyo, Istanbul, etc.) that are not among the 20 destination regions; to avoid empty user vectors, places.jsonl also includes POIs referenced in c_h of the retained trip examples (any region), while candidate sets remain all places whose region equals dest_region. home_places = unique c_h venue ids present in places capped 200.",
            "Place tokens: cat:, schema:, price:, hours: (if available), geo: rounded to 0.02 absolute cell, dcenter: band from median lat/lon of all POIs in the place's region, txt: first 40 unique words len>=2 from name/description/categories. Lat/lon null skipped.",
        ],
    }
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    return meta


def process_rendez():
    with open(SPEC_PATH, "r", encoding="utf-8") as f:
        spec = json.load(f)
    category_map = spec["tokenization"]["rendez_category_map"]
    with open(RENDEZ_PLACES, "r", encoding="utf-8") as f:
        data = json.load(f)
    places = data["places"] if isinstance(data, dict) else data

    district_points = defaultdict(list)
    for p in places:
        if p.get("lat") is not None and p.get("lng") is not None:
            district_points[p.get("district")].append((float(p["lat"]), float(p["lng"])))
    district_centers = {}
    for district, pts in district_points.items():
        lats = sorted(x[0] for x in pts)
        lons = sorted(x[1] for x in pts)
        mid = len(pts) // 2
        if len(pts) % 2:
            clat, clon = lats[mid], lons[mid]
        else:
            clat = (lats[mid - 1] + lats[mid]) / 2.0
            clon = (lons[mid - 1] + lons[mid]) / 2.0
        district_centers[district] = (clat, clon)

    out_places = []
    for p in places:
        category = p.get("category")
        token_strings = []
        if category:
            cat_norm = norm_text(category)
            token_strings.append("cat:" + cat_norm)
            schema_raw = category_map.get(category) or category_map.get(cat_norm)
            if schema_raw:
                schema_norm = norm_text(schema_raw)
                if schema_norm.startswith("schema:"):
                    schema_norm = schema_norm[len("schema:"):]
                token_strings.append("schema:" + schema_norm)
        tier = rendez_price_tier(p.get("priceLevel"))
        token_strings.append("price:%d" % tier)
        hours = rendez_hours_bucket(p.get("openingHours"))
        if hours:
            token_strings.append("hours:" + hours)
        lat = p.get("lat")
        lng = p.get("lng")
        if lat is not None and lng is not None:
            token_strings.append(geo_token(lat, lng))
            center = district_centers.get(p.get("district"))
            if center is not None:
                dist = haversine_km(float(lat), float(lng), center[0], center[1])
                token_strings.append("dcenter:%d" % dcenter_band(dist))
        text_sources = [p.get("name"), p.get("description"), category]
        for w in words_from(text_sources, 40):
            token_strings.append("txt:" + w)
        ids, labels = hash_tokens(token_strings)
        out_places.append(
            {
                "id": p["id"],
                "name": p.get("name"),
                "category": category,
                "district": p.get("district"),
                "priceLevel": tier,
                "tokens": ids,
                "token_labels": labels,
            }
        )

    os.makedirs(os.path.dirname(RENDEZ_OUT), exist_ok=True)
    payload = {"D": D, "categoryMap": category_map, "places": out_places}
    with open(RENDEZ_OUT, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False)
    return len(out_places)


def main():
    meta = process_tripworld()
    rendez_count = process_rendez()
    print(json.dumps({
        "places": meta["counts"]["places"],
        "trips_by_split": meta["counts"]["trips_by_split"],
        "regions": {
            "train": len(meta["counts"]["regions_train"]),
            "val": len(meta["counts"]["regions_val"]),
            "test": len(meta["counts"]["regions_test"]),
        },
        "trips_with_home_places": meta["counts"]["trips_with_home_places"],
        "rendez_places": rendez_count,
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
