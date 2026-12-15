






package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
)

var endpoints = []string{
	"https://overpass-api.de/api/interpreter",
	"https://overpass.kumi.systems/api/interpreter",
	"https://overpass.private.coffee/api/interpreter",
	"https://overpass.osm.jp/api/interpreter",
	"https://maps.mail.ru/osm/tools/overpass/api/interpreter",
	"https://overpass.osm.ch/api/interpreter",
}


const bbox = "15.95,107.75,16.25,108.40"


const bboxWide = "15.90,107.60,16.30,108.45"


var ladder = map[string]string{
	"L1": `[out:json][timeout:180];
(
  nwr["amenity"~"^(restaurant|cafe|fast_food|pub|bar|ice_cream|food_court|biergarten)$"](` + bbox + `);
  nwr["shop"="bakery"](` + bbox + `);
);
out center tags;`,

	"L2": `[out:json][timeout:180];
(
  nwr["amenity"~"^(restaurant|cafe|fast_food|pub|bar|ice_cream|food_court|biergarten)$"](` + bbox + `);
  nwr["shop"~"^(bakery|coffee|tea|beverages|confectionery|pastry)$"](` + bbox + `);
);
out center tags;`,

	"L3": `[out:json][timeout:180];
(
  nwr["amenity"~"^(restaurant|cafe|fast_food|pub|bar|ice_cream|food_court|biergarten)$"](` + bboxWide + `);
  nwr["shop"~"^(bakery|coffee|tea|beverages|confectionery|pastry)$"](` + bboxWide + `);
);
out center tags;`,

	"L4": `[out:json][timeout:180];
(
  nwr["amenity"~"^(restaurant|cafe|fast_food|pub|bar|ice_cream|food_court|biergarten)$"](` + bboxWide + `);
  nwr["shop"~"^(bakery|coffee|tea|beverages|confectionery|pastry)$"](` + bboxWide + `);
  nwr["cuisine"]["name"](` + bboxWide + `);
);
out center tags;`,





	"L5": `[out:json][timeout:180];
(
  nwr["amenity"~"^(restaurant|cafe|fast_food|pub|bar|ice_cream|food_court|biergarten|nightclub|canteen|marketplace)$"](` + bboxWide + `);
  nwr["shop"~"^(bakery|coffee|tea|beverages|confectionery|pastry|supermarket|mall|department_store)$"](` + bboxWide + `);
  nwr["cuisine"]["name"](` + bboxWide + `);
  nwr["name"~"(^|[^a-zA-Z])(mart|sieu thi|siêu thị)([^a-zA-Z]|$)",i](` + bboxWide + `);
  nwr["name"~"(quan nhau|quán nhậu)",i](` + bboxWide + `);
);
out center tags;`,












	"L6": `[out:json][timeout:180];
(
  nwr["amenity"~"^(restaurant|cafe|fast_food|pub|bar|ice_cream|food_court|biergarten|nightclub|canteen|marketplace)$"](` + bboxWide + `);
  nwr["shop"~"^(bakery|coffee|tea|beverages|confectionery|pastry|supermarket|mall|department_store)$"](` + bboxWide + `);
  nwr["cuisine"]["name"](` + bboxWide + `);
  nwr["name"~"(quan nhau|quán nhậu|lau nuong|lẩu nướng|nuong bo|nướng bò|an vat|ăn vặt|quan an|quán ăn|hai san|hải sản|tra sua|trà sữa|banh mi|bánh mì)",i](` + bboxWide + `);
  nwr["name"~"(^|[^a-zA-Z])(com|cơm|bun|bún|pho|phở|oc|ốc|che|chè|kem|bia|chay)([^a-zA-Z]|$)",i](` + bboxWide + `);
  nwr["name"~"(^|[^a-zA-Z])(mart|sieu thi|siêu thị|mall)([^a-zA-Z]|$)",i](` + bboxWide + `);
  nwr["name"~"trung tam thuong mai|trung tâm thương mại|tttm|vincom|aeon|coopmart|winmart|big c|lotte mart",i](` + bboxWide + `);
  nwr["name"~"(karaoke|vegan)",i](` + bboxWide + `);
);
out meta center;`,











	"L7": `[out:json][timeout:180];
(
  nwr["amenity"~"^(karaoke_box|music_venue|cinema|nightclub|events_venue)$"](` + bboxWide + `);
  nwr["karaoke"="yes"](` + bboxWide + `);
  nwr["leisure"~"^(bowling_alley|amusement_arcade|escape_game|water_park|adult_gaming_centre)$"](` + bboxWide + `);
  nwr["sport"="billiards"](` + bboxWide + `);
  nwr["shop"="massage"](` + bboxWide + `);
  nwr["name"~"(^|[^a-zA-Z])(bida|bi a|billiard|karaoke|cinema|spa|bowling|arcade|game)([^a-zA-Z]|$)",i](` + bboxWide + `);
  nwr["name"~"rap phim|rạp phim|nhac song|nhạc sống|music box|live music|acoustic",i](` + bboxWide + `);
);
out meta center;`,
}

type overpassResp struct {
	Elements []json.RawMessage `json:"elements"`
}

func fetch(round string) ([]byte, error) {
	query := ladder[round]
	if query == "" {
		return nil, fmt.Errorf("vòng không hợp lệ: %s (chọn L1..L7)", round)
	}

	form := url.Values{"data": {query}}

	client := &http.Client{Timeout: 200 * time.Second}
	var lastErr error

	for _, ep := range endpoints {
		for attempt := 1; attempt <= 3; attempt++ {


			body := strings.NewReader(form.Encode())
			req, err := http.NewRequest("POST", ep, body)
			if err != nil {
				lastErr = err
				continue
			}
			req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
			req.Header.Set("User-Agent", "rendez-corpus-builder/1.0 (do-an-mon-hoc)")

			fmt.Printf("[fetch] %s → %s (lần %d)\n", round, ep, attempt)
			resp, err := client.Do(req)
			if err != nil {
				lastErr = err
				fmt.Printf("[fetch]   lỗi: %v\n", err)
				time.Sleep(3 * time.Second)
				continue
			}
			raw, readErr := io.ReadAll(resp.Body)
			resp.Body.Close()
			if readErr != nil {
				lastErr = readErr
				continue
			}
			if resp.StatusCode != 200 {
				lastErr = fmt.Errorf("HTTP %d: %s", resp.StatusCode, truncate(string(raw), 200))
				fmt.Printf("[fetch]   %v\n", lastErr)

				if resp.StatusCode == 429 || resp.StatusCode >= 500 {
					wait := time.Duration(attempt*attempt) * 5 * time.Second
					fmt.Printf("[fetch]   chờ %v rồi thử lại...\n", wait)
					time.Sleep(wait)
				} else {
					time.Sleep(2 * time.Second)
				}
				continue
			}
			var probe overpassResp
			if err := json.Unmarshal(raw, &probe); err != nil {
				lastErr = fmt.Errorf("JSON không hợp lệ: %w", err)
				fmt.Printf("[fetch]   %v\n", lastErr)
				continue
			}
			fmt.Printf("[fetch]   OK: %d element, %d bytes\n", len(probe.Elements), len(raw))
			return raw, nil
		}
	}
	return nil, fmt.Errorf("tất cả endpoint thất bại: %w", lastErr)
}

func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n]
}

func main() {
	round := flag.String("round", "L6", "vòng leo thang: L1..L7 (L6 = đa dạng + tên không dấu, L7 = giải trí)")
	outDir := flag.String("out", "../../data/raw", "thư mục lưu raw (tính từ backend/scripts/fetch-osm)")
	flag.Parse()

	if err := os.MkdirAll(*outDir, 0o755); err != nil {
		fmt.Fprintf(os.Stderr, "[fetch] không tạo được thư mục %s: %v\n", *outDir, err)
		os.Exit(1)
	}

	raw, err := fetch(*round)
	if err != nil {
		fmt.Fprintf(os.Stderr, "[fetch] THẤT BẠI: %v\n", err)
		os.Exit(1)
	}

	name := fmt.Sprintf("osm-%s-%s.json", *round, time.Now().Format("20060102-150405"))
	path := filepath.Join(*outDir, name)
	if err := os.WriteFile(path, raw, 0o644); err != nil {
		fmt.Fprintf(os.Stderr, "[fetch] không ghi được %s: %v\n", path, err)
		os.Exit(1)
	}
	fmt.Printf("[fetch] đã lưu: %s\n", path)
}
