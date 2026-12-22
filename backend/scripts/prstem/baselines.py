import argparse
import json
import os
import numpy as np
import scipy.sparse as sp


D_DEFAULT = 8192


def fnv1a_token_id(token):
    h = 2166136261
    for b in token.encode("utf-8"):
        h ^= b
        h = (h * 16777619) & 0xFFFFFFFF
    return h % D_DEFAULT


def load_jsonl(path):
    rows = []
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                rows.append(json.loads(line))
    return rows


def load_data(prep_dir):
    places = load_jsonl(os.path.join(prep_dir, "places.jsonl"))
    trips = load_jsonl(os.path.join(prep_dir, "trips.jsonl"))
    meta = {}
    meta_path = os.path.join(prep_dir, "meta.json")
    if os.path.exists(meta_path):
        with open(meta_path, "r", encoding="utf-8") as f:
            meta = json.load(f)
    D = int(meta.get("D", D_DEFAULT))
    return places, trips, meta, D


def build_index(places, D):
    id_to_idx = {}
    regions = []
    names = []
    tok_lists = []
    region_to_indices = {}
    for i, p in enumerate(places):
        pid = p["id"]
        id_to_idx[pid] = i
        regions.append(p["region"])
        names.append(pid)
        toks = np.asarray(p.get("tokens", []), dtype=np.int64)
        if toks.size:
            toks = np.unique(toks)
            toks = toks[(toks >= 0) & (toks < D)]
        tok_lists.append(toks)
        region_to_indices.setdefault(p["region"], []).append(i)
    region_to_indices = {r: np.asarray(v, dtype=np.int64) for r, v in region_to_indices.items()}
    rows = []
    cols = []
    for i, toks in enumerate(tok_lists):
        if toks.size:
            rows.append(np.full(toks.size, i, dtype=np.int64))
            cols.append(toks)
    if rows:
        row_idx = np.concatenate(rows)
        col_idx = np.concatenate(cols)
    else:
        row_idx = np.zeros(0, dtype=np.int64)
        col_idx = np.zeros(0, dtype=np.int64)
    data = np.ones(row_idx.size, dtype=np.float64)
    csr = sp.csr_matrix((data, (row_idx, col_idx)), shape=(len(places), D))
    return id_to_idx, regions, names, tok_lists, region_to_indices, csr


def prepare_examples(trips, id_to_idx, regions, region_to_indices, split):
    examples = []
    for trip in trips:
        if trip.get("split") != split:
            continue
        dest = trip.get("dest_region")
        if dest not in region_to_indices:
            continue
        pos_idx = []
        seen = set()
        for p in trip.get("positives", []) or []:
            if p in id_to_idx:
                gi = id_to_idx[p]
                if regions[gi] == dest and gi not in seen:
                    seen.add(gi)
                    pos_idx.append(gi)
        if not pos_idx:
            continue
        home_idx = []
        seen_home = set()
        for h in trip.get("home_places", []) or []:
            if h in id_to_idx:
                gi = id_to_idx[h]
                if gi not in seen_home:
                    seen_home.add(gi)
                    home_idx.append(gi)
        examples.append({
            "id": trip.get("id"),
            "user_id": trip.get("user_id"),
            "home_region": trip.get("home_region"),
            "dest_region": dest,
            "home_idx": home_idx,
            "pos_idx": np.asarray(pos_idx, dtype=np.int64),
        })
    return examples


def make_user_vectors(examples, tok_lists, D):
    rows = []
    cols = []
    vals = []
    for ei, ex in enumerate(examples):
        if not ex["home_idx"]:
            continue
        all_toks = [tok_lists[gi] for gi in ex["home_idx"] if tok_lists[gi].size]
        if not all_toks:
            continue
        cat = np.concatenate(all_toks)
        uniq, counts = np.unique(cat, return_counts=True)
        w = counts.astype(np.float64) / float(counts.sum())
        rows.append(np.full(uniq.size, ei, dtype=np.int64))
        cols.append(uniq)
        vals.append(w)
    if not rows:
        return sp.csr_matrix((len(examples), D), dtype=np.float64)
    row_idx = np.concatenate(rows)
    col_idx = np.concatenate(cols)
    data = np.concatenate(vals)
    return sp.csr_matrix((data, (row_idx, col_idx)), shape=(len(examples), D))


def place_scores_dense(score_vec, region_indices, place_csr):
    return place_csr[region_indices].dot(score_vec).astype(np.float64)


def rank_metrics(scores, pos_local, top_k=10):
    n = scores.size
    if n <= top_k:
        top = np.argsort(-scores, kind="stable")
    else:
        top = np.argsort(-scores, kind="stable")[:top_k]
    top = top[:top_k]
    rel = np.isin(top, pos_local)
    hits = int(rel.sum())
    pcount = int(pos_local.size)
    recall = hits / float(pcount) if pcount > 0 else 0.0
    discounts = 1.0 / np.log2(np.arange(2, len(rel) + 2, dtype=np.float64))
    dcg = float((rel.astype(np.float64) * discounts).sum())
    ideal_n = min(pcount, top_k)
    idcg = float((1.0 / np.log2(np.arange(2, ideal_n + 2, dtype=np.float64))).sum())
    ndcg = dcg / idcg if idcg > 0 else 0.0
    mrr = 1.0 / float(int(np.argmax(rel)) + 1) if hits > 0 else 0.0
    return recall, ndcg, mrr, top


def evaluate_method(name, score_fn, examples, region_to_indices, id_to_idx, eval_seed=42):
    rows = len(examples)
    rr = np.zeros(rows, dtype=np.float64)
    nd = np.zeros(rows, dtype=np.float64)
    mr = np.zeros(rows, dtype=np.float64)
    rec_places = set()
    cand_places = set()
    for ei, ex in enumerate(examples):
        indices = region_to_indices[ex["dest_region"]]
        scores = score_fn(ei, ex, indices)
        pos_lookup = {int(g): i for i, g in enumerate(indices)}
        pos_local = np.asarray([pos_lookup[int(gi)] for gi in ex["pos_idx"]], dtype=np.int64)
        recall, ndcg, mrr, top = rank_metrics(scores, pos_local, 10)
        rr[ei] = recall
        nd[ei] = ndcg
        mr[ei] = mrr
        for t in top:
            rec_places.add(int(indices[t]))
        cand_places.update(int(g) for g in indices)
    coverage = len(rec_places) / float(len(cand_places)) if cand_places else 0.0
    return {
        "name": name,
        "metrics": {
            "recall@10": float(rr.mean()),
            "ndcg@10": float(nd.mean()),
            "mrr@10": float(mr.mean()),
            "coverage@10": float(coverage),
        },
        "per_example": {
            "recall@10": [round(float(v), 8) for v in rr],
            "ndcg@10": [round(float(v), 8) for v in nd],
            "mrr@10": [round(float(v), 8) for v in mr],
        },
    }


def make_bootstrap_tools(n, seed=42, n_boot=10000):
    rng = np.random.default_rng(seed)
    boot_idx = rng.integers(0, n, size=(n_boot, n), dtype=np.int32)
    signs = rng.integers(0, 2, size=(n_boot, n), dtype=np.int8).astype(np.float64) * 2.0 - 1.0
    return boot_idx, signs


def paired_stats(a, b, boot_idx, signs, chunk=1000):
    diff = np.asarray(a, dtype=np.float64) - np.asarray(b, dtype=np.float64)
    obs = float(diff.mean())
    n_boot = boot_idx.shape[0]
    boot_means = np.empty(n_boot, dtype=np.float64)
    for start in range(0, n_boot, chunk):
        end = min(start + chunk, n_boot)
        boot_means[start:end] = diff[boot_idx[start:end]].mean(axis=1)
    lo, hi = np.percentile(boot_means, [2.5, 97.5])
    null_means = np.empty(n_boot, dtype=np.float64)
    for start in range(0, n_boot, chunk):
        end = min(start + chunk, n_boot)
        null_means[start:end] = (signs[start:end] * diff[None, :]).mean(axis=1)
    tol = 1e-12
    ge = int(np.sum(np.abs(null_means) >= abs(obs) - tol))
    p = float((1 + ge) / float(n_boot + 1))
    wins = int(np.sum(diff > tol))
    losses = int(np.sum(diff < -tol))
    return {
        "delta": obs,
        "ci95": [float(lo), float(hi)],
        "p_raw": p,
        "wins": wins,
        "losses": losses,
        "ties": int(diff.size - wins - losses),
    }


def holm_adjust(pvals):
    items = sorted(pvals.items(), key=lambda kv: kv[1])
    m = len(items)
    out = {}
    prev = 0.0
    for rank, (key, p) in enumerate(items):
        adj = min(1.0, max(prev, p * float(m - rank)))
        prev = adj
        out[key] = adj
    return out


def detect_category_tokens(places, id_to_idx, meta):
    cmap = {}
    if isinstance(meta.get("category_map"), dict):
        for pid, cat in meta["category_map"].items():
            if pid in id_to_idx:
                cmap[id_to_idx[pid]] = fnv1a_token_id("cat:" + str(cat).lower())
    if not cmap:
        for i, p in enumerate(places):
            cat = p.get("category")
            if isinstance(cat, str) and cat:
                cope = cat.lower()
                if cope.startswith("schema:"):
                    cope = cope[len("schema:"):]
                cmap[i] = fnv1a_token_id("cat:" + cope)
    if cmap:
        return cmap, "place_category_field"
    first_counts = {}
    first_tokens = {}
    for i, p in enumerate(places):
        toks = p.get("tokens", []) or []
        if toks:
            t = int(toks[0]) % D_DEFAULT
            first_tokens[i] = t
            first_counts[t] = first_counts.get(t, 0) + 1
    if first_tokens and len(first_counts) <= max(50, int(0.05 * len(places))):
        return first_tokens, "first_token_heuristic"
    mapped = {}
    schema_guess = [
        "CafeOrCoffeeShop", "Restaurant", "BarOrPub", "Bakery", "DessertShop",
        "FastFoodRestaurant", "EntertainmentBusiness", "Accommodation", "Zoo",
        "Park", "Museum", "Store", "Hotel", "LodgingBusiness", "LocalBusiness",
        "FoodEstablishment", "TouristAttraction", "LandmarksOrHistoricalBuildings",
        "SportsActivityLocation", "ShoppingCenter", "HealthAndBeautyBusiness",
        "NightClub", "MovieTheater", "Casino", "AmusementPark", "Aquarium",
        "ArtGallery", "Library", "StadiumOrArena", "GolfCourse", "Campground",
        "Beach", "NationalPark", "TouristInformationCenter", "TrainStation",
        "Airport", "BusStation", "FerryTerminal", "ParkingFacility", "Church",
        "PlaceOfWorship", "School", "University", "Hospital", "Pharmacy",
        "BankOrCreditUnion", "PostOffice", "GovernmentOffice", "PoliceStation",
        "FireStation", "AnimalShelter", "VeterinaryCare", "Physician",
        "Dentist", "InsuranceAgency", "RealEstateAgent", "AutoRepair",
        "AutoDealer", "GasStation", "CarWash", "Winery", "Brewery", "Distillery",
        "IceCreamShop", "CoffeeShop", "TeaRoom", "JuiceBar", "Pub", "SportsBar",
        "WineBar", "TapasBar", "Pizzeria", "SeafoodRestaurant", "SteakHouse",
        "VegetarianRestaurant", "VeganRestaurant", "SandwichShop", "SushiRestaurant",
        "MexicanRestaurant", "ChineseRestaurant", "ItalianRestaurant", "FrenchRestaurant",
        "ThaiRestaurant", "IndianRestaurant", "JapaneseRestaurant", "KoreanRestaurant",
        "VietnameseRestaurant", "MediterraneanRestaurant", "GreekRestaurant",
        "BreakfastRestaurant", "BrunchRestaurant", "BuffetRestaurant", "Bistro",
        "Diner", "FoodCourt", "SnackBar", "DonutShop", "BagelShop", "CandyStore",
        "ChocolateShop", "PastryShop", "Butcher", "BakeryShop", "GroceryStore",
        "Supermarket", "ConvenienceStore", "ClothingStore", "ShoeStore",
        "BookStore", "ElectronicsStore", "FurnitureStore", "JewelryStore",
        "DepartmentStore", "ShoppingMall", "GiftShop", "Florist", "HardwareStore",
        "LiquorStore", "PetStore", "ToyStore", "SportingGoodsStore", "MusicStore",
        "Optician", "CosmeticsStore", "LuggageStore", "OfficeEquipmentStore",
    ]
    all_cat_ids = {fnv1a_token_id("cat:" + s.lower()) for s in schema_guess}
    for i, p in enumerate(places):
        toks = set(int(t) % D_DEFAULT for t in (p.get("tokens", []) or []))
        hit = toks & all_cat_ids
        if hit:
            mapped[i] = sorted(hit)[0]
    return mapped, "schema_guess_intersection"


def category_popularity_baseline(places, id_to_idx, regions, region_to_indices, trips, examples, tok_lists, train_split="train"):
    meta = getattr(category_popularity_baseline, "meta", {})
    cat_map, cat_source = detect_category_tokens(places, id_to_idx, meta)
    train_dest_regions = set()
    for t in trips:
        if t.get("split") == train_split and t.get("dest_region"):
            train_dest_regions.add(t["dest_region"])
    train_ids = set()
    for t in trips:
        if t.get("split") != train_split:
            continue
        dest = t.get("dest_region")
        if dest not in region_to_indices:
            continue
        for pid in t.get("positives", []) or []:
            if pid in id_to_idx:
                gi = id_to_idx[pid]
                if regions[gi] == dest:
                    train_ids.add(gi)
    train_examples = prepare_examples(trips, id_to_idx, regions, region_to_indices, train_split)
    train_pos = set()
    for ex in train_examples:
        if ex["dest_region"] in train_dest_regions:
            train_pos.update(int(g) for g in ex["pos_idx"])
    cat_counts = {}
    total = 0
    for gi in train_pos:
        cat = cat_map.get(int(gi))
        if cat is not None:
            cat_counts[cat] = cat_counts.get(cat, 0) + 1
            total += 1
    place_cat_score = np.zeros(len(places), dtype=np.float64)
    if total > 0:
        for gi in range(len(places)):
            cat = cat_map.get(gi)
            if cat is not None:
                place_cat_score[gi] = cat_counts.get(cat, 0) / float(total)

    def score_fn(ei, ex, indices):
        return place_cat_score[indices]

    return score_fn, {
        "source": cat_source,
        "n_train_positives": int(len(train_pos)),
        "n_categories_learned": int(len(cat_counts)),
        "train_dest_regions": int(len(train_dest_regions)),
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--prep-dir", default="backend/data/external/prstem")
    parser.add_argument("--out", default="backend/data/eval/pr-stem-baselines.json")
    parser.add_argument("--bootstrap", type=int, default=10000)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    places, trips, meta, D = load_data(args.prep_dir)
    id_to_idx, regions, names, tok_lists, region_to_indices, place_csr = build_index(places, D)
    test_examples = prepare_examples(trips, id_to_idx, regions, region_to_indices, "test")
    train_examples = prepare_examples(trips, id_to_idx, regions, region_to_indices, "train")
    if not test_examples:
        raise SystemExit("no test examples")

    train_pos_ids = set()
    for ex in train_examples:
        for gi in ex["pos_idx"]:
            train_pos_ids.add(int(gi))
    train_region_set = set(t["dest_region"] for t in trips if t.get("split") == "train" and t.get("dest_region"))
    train_place_mask = np.array([r in train_region_set for r in regions], dtype=bool)
    if not train_place_mask.any():
        train_place_mask = np.ones(len(places), dtype=bool)

    token_freq_global = np.zeros(D, dtype=np.float64)
    for gi in train_pos_ids:
        for j in tok_lists[gi]:
            token_freq_global[j] += 1.0
    global_log = np.log1p(token_freq_global)

    region_token_counts = {}
    for ex in train_examples:
        r = ex["dest_region"]
        arr = region_token_counts.get(r)
        if arr is None:
            arr = np.zeros(D, dtype=np.float64)
            region_token_counts[r] = arr
        for gi in ex["pos_idx"]:
            for j in tok_lists[int(gi)]:
                arr[j] += 1.0
    region_log = {r: np.log1p(arr) for r, arr in region_token_counts.items()}
    global_sum = float(global_log.sum())

    user_csr = make_user_vectors(test_examples, tok_lists, D)

    train_df = np.asarray((place_csr[train_place_mask] > 0).sum(axis=0)).ravel().astype(np.float64)
    n_train_places = int(train_place_mask.sum())
    idf = np.log((1.0 + n_train_places) / (1.0 + train_df)) + 1.0
    tfidf_place = place_csr.copy()
    tfidf_place.data = np.ones(place_csr.data.size, dtype=np.float64)
    tfidf_place = tfidf_place.multiply(idf[None, :])
    tfidf_place = sp.csr_matrix(tfidf_place)

    user_tfidf = sp.csr_matrix(user_csr)
    for ei in range(user_tfidf.shape[0]):
        start, end = user_tfidf.indptr[ei], user_tfidf.indptr[ei + 1]
        cols = user_tfidf.indices[start:end]
        data = user_tfidf.data[start:end] * idf[cols]
        norm = np.linalg.norm(data)
        if norm > 0:
            data = data / norm
        user_tfidf.data[start:end] = data
    place_norm_sq = np.asarray(tfidf_place.multiply(tfidf_place).sum(axis=1)).ravel()
    place_norm_sq[place_norm_sq == 0] = 1.0

    def random_score_factory(seed):
        rng = np.random.default_rng(seed)
        cache = {}

        def score_fn(ei, ex, indices):
            key = (ei, int(indices[0]), int(indices[-1]))
            if key not in cache:
                cache[key] = rng.random(indices.size).astype(np.float64)
            return cache[key]
        return score_fn

    def tf_global_score(ei, ex, indices):
        scores = place_csr[indices].dot(global_log)
        return np.asarray(scores).ravel().astype(np.float64)

    def tf_region_score(ei, ex, indices):
        vec = region_log.get(ex["dest_region"])
        if vec is None:
            vec = global_log
        scores = place_csr[indices].dot(vec)
        return np.asarray(scores).ravel().astype(np.float64)

    def content_score(ei, ex, indices):
        u = user_tfidf.getrow(ei)
        sub = tfidf_place[indices]
        dots = sub.dot(u.T).toarray().ravel()
        return dots / np.sqrt(place_norm_sq[indices])

    category_popularity_baseline.meta = meta
    cat_score_fn, cat_info = category_popularity_baseline(places, id_to_idx, regions, region_to_indices, trips, test_examples, tok_lists)

    methods = [
        ("random", random_score_factory(args.seed)),
        ("token_frequency_global", tf_global_score),
        ("token_frequency_region", tf_region_score),
        ("tfidf_content_cosine", content_score),
        ("category_popularity_train", cat_score_fn),
    ]
    results = {}
    for name, fn in methods:
        results[name] = evaluate_method(name, fn, test_examples, region_to_indices, id_to_idx, args.seed)

    n_test = len(test_examples)
    boot_idx, signs = make_bootstrap_tools(n_test, seed=args.seed, n_boot=args.bootstrap)
    best_name = max(results.keys(), key=lambda m: results[m]["metrics"]["ndcg@10"])
    comparisons = {}
    pvals = {}
    for metric in ["recall@10", "ndcg@10", "mrr@10"]:
        for name in results:
            if name == best_name:
                continue
            key = f"{name}__vs__{best_name}__{metric}"
            stat = paired_stats(
                results[name]["per_example"][metric],
                results[best_name]["per_example"][metric],
                boot_idx,
                signs,
            )
            comparisons[key] = stat
            pvals[key] = stat["p_raw"]
    holm = holm_adjust(pvals)
    for key in comparisons:
        comparisons[key]["p_holm"] = float(holm[key])
    ci_by_method = {}
    for name in results:
        ci_by_method[name] = {}
        for metric in ["recall@10", "ndcg@10", "mrr@10"]:
            arr = np.asarray(results[name]["per_example"][metric], dtype=np.float64)
            boot_means = np.empty(args.bootstrap, dtype=np.float64)
            for start in range(0, args.bootstrap, 1000):
                end = min(start + 1000, args.bootstrap)
                boot_means[start:end] = arr[boot_idx[start:end]].mean(axis=1)
            lo, hi = np.percentile(boot_means, [2.5, 97.5])
            ci_by_method[name][metric] = {"mean": float(arr.mean()), "ci95": [float(lo), float(hi)]}

    test_pos_union = set()
    for ex in test_examples:
        test_pos_union.update(int(g) for g in ex["pos_idx"])
    test_cand_union = set()
    for ex in test_examples:
        test_cand_union.update(int(g) for g in region_to_indices[ex["dest_region"]])

    out = {
        "protocol": {
            "spec": "PR-STEM v1 baselines_independent",
            "prep_dir": args.prep_dir,
            "D": D,
            "n_places": len(places),
            "n_trips": len(trips),
            "n_test_examples": n_test,
            "n_train_examples": len(train_examples),
            "n_test_candidates_total": len(test_cand_union),
            "test_positives_total": len(test_pos_union),
            "metrics_definition": {
                "recall@10": "hits in top10 / number of positives",
                "ndcg@10": "DCG@10 with rel in {0,1} / IDCG@min(10, positives)",
                "mrr@10": "1/rank of first hit in top10 or 0",
                "coverage@10": "unique recommended places / unique candidate places across test",
                "ranking_ties": "stable descending score over places.jsonl order within candidate region",
            },
            "bootstrap": {"n": args.bootstrap, "seed": args.seed, "ci": "percentile 2.5-97.5"},
            "permutation": {"n": args.bootstrap, "seed": args.seed, "type": "paired sign-flip"},
            "selection_best_baseline": {"criterion": "ndcg@10", "best": best_name},
            "category_baseline_info": cat_info,
            "token_frequency_region_note": "Region-conditioned counts use train trips by destination region; test destination regions are disjoint from train regions, so test regions fall back to global counts unless a region appears in train.",
            "tfidf_idf_document_set": "train destination-region places only",
        },
        "methods": results,
        "bootstrap_ci": ci_by_method,
        "comparisons_vs_best": comparisons,
        "best_baseline": best_name,
    }
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=2)
    for name in results:
        m = results[name]["metrics"]
        print(f"{name:30s} rec10={m['recall@10']:.5f} ndcg10={m['ndcg@10']:.5f} mrr10={m['mrr@10']:.5f} cov10={m['coverage@10']:.5f}")
    print("best_baseline", best_name)
    print("saved", args.out)


if __name__ == "__main__":
    main()
