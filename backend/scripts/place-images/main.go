package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"mime"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

const (
	defaultDataset = "../../data/places.json"
	defaultOutDir  = "../../data/place-image-candidates"
	maxImageBytes  = 20 << 20
)

type place struct {
	ID       string   `json:"id"`
	Name     string   `json:"name"`
	Address  string   `json:"address"`
	District string   `json:"district"`
	Image    *string  `json:"image"`
	Images   []string `json:"images"`
}

type dataset struct {
	Places []place `json:"places"`
}

type commonsResponse struct {
	Query struct {
		Pages map[string]commonsPage `json:"pages"`
	} `json:"query"`
}

type commonsPage struct {
	Title     string `json:"title"`
	ImageInfo []struct {
		URL              string                   `json:"url"`
		ThumbURL         string                   `json:"thumburl"`
		DescriptionURL   string                   `json:"descriptionurl"`
		MIME             string                   `json:"mime"`
		ExtendedMetadata map[string]metadataValue `json:"extmetadata"`
	} `json:"imageinfo"`
}

type metadataValue struct {
	Value json.RawMessage `json:"value"`
}

type candidate struct {
	Title       string `json:"title"`
	ImageURL    string `json:"imageUrl"`
	SourcePage  string `json:"sourcePage"`
	MIME        string `json:"mime"`
	License     string `json:"license,omitempty"`
	LicenseURL  string `json:"licenseUrl,omitempty"`
	Creator     string `json:"creator,omitempty"`
	Attribution string `json:"attribution,omitempty"`
	File        string `json:"file,omitempty"`
	SHA256      string `json:"sha256,omitempty"`
	Error       string `json:"error,omitempty"`
}

type candidateManifest struct {
	PlaceID    string      `json:"placeId"`
	PlaceName  string      `json:"placeName"`
	Query      string      `json:"query"`
	Status     string      `json:"status"`
	Error      string      `json:"error,omitempty"`
	Candidates []candidate `json:"candidates"`
}

func main() {
	datasetPath := flag.String("dataset", defaultDataset, "đường dẫn catalog places.json")
	outDir := flag.String("out", defaultOutDir, "thư mục staging ảnh ứng viên (không cập nhật catalog)")
	placeID := flag.String("place-id", "", "chỉ tìm một place theo ID")
	limit := flag.Int("limit", 10, "số place chưa có ảnh tối đa mỗi lượt; 0 = tất cả")
	maxCandidates := flag.Int("max-candidates", 3, "số ảnh ứng viên tối đa mỗi place")
	flag.Parse()

	if *limit < 0 || *maxCandidates < 1 || *maxCandidates > 10 {
		fatalf("limit phải >= 0 và max-candidates phải trong khoảng 1..10")
	}

	places, err := readPlaces(*datasetPath)
	if err != nil {
		fatalf("đọc catalog: %v", err)
	}
	selected, err := selectPlaces(places, *placeID, *limit)
	if err != nil {
		fatalf("chọn place: %v", err)
	}
	if len(selected) == 0 {
		fmt.Println("Không có place cần tìm ảnh.")
		return
	}

	client := newHTTPClient()
	for i, p := range selected {
		query := strings.Join(nonEmpty(p.Name, p.Address, p.District, "Da Nang Vietnam"), " ")
		manifest := candidateManifest{
			PlaceID: p.ID, PlaceName: p.Name, Query: query, Status: "review-required",
		}
		found, err := searchCommons(client, query, *maxCandidates)
		if err != nil {
			manifest.Error = err.Error()
			fmt.Fprintf(os.Stderr, "[%s] tìm kiếm lỗi: %v\n", p.ID, err)
		} else {
			manifest.Candidates = found
			for j := range manifest.Candidates {
				if err := downloadCandidate(client, *outDir, p.ID, &manifest.Candidates[j]); err != nil {
					manifest.Candidates[j].Error = err.Error()
					fmt.Fprintf(os.Stderr, "[%s] tải %q lỗi: %v\n", p.ID, manifest.Candidates[j].Title, err)
				}
			}
		}
		if err := writeManifest(*outDir, manifest); err != nil {
			fatalf("ghi manifest cho %s: %v", p.ID, err)
		}
		fmt.Printf("[%d/%d] %s: %d ứng viên (chưa gắn vào catalog)\n", i+1, len(selected), p.Name, len(manifest.Candidates))
		if i+1 < len(selected) {
			time.Sleep(1100 * time.Millisecond) // Wikimedia khuyến nghị tải tuần tự, hạn chế request.
		}
	}
	fmt.Printf("Xong. Kiểm tra manifest trong %s; chỉ đưa ảnh đúng địa điểm và đã xác minh license vào catalog.\n", *outDir)
}

func readPlaces(path string) ([]place, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	var catalog dataset
	if err := json.Unmarshal(data, &catalog); err != nil {
		return nil, err
	}
	return catalog.Places, nil
}

func selectPlaces(places []place, id string, limit int) ([]place, error) {
	if id != "" {
		for _, p := range places {
			if p.ID == id {
				if !validPlaceID(p.ID) {
					return nil, fmt.Errorf("place ID không an toàn: %q", p.ID)
				}
				return []place{p}, nil
			}
		}
		return nil, fmt.Errorf("không tìm thấy place ID %q", id)
	}
	selected := make([]place, 0, len(places))
	for _, p := range places {
		if p.Image != nil && strings.TrimSpace(*p.Image) != "" || len(p.Images) > 0 {
			continue
		}
		if !validPlaceID(p.ID) {
			return nil, fmt.Errorf("place ID không an toàn: %q", p.ID)
		}
		selected = append(selected, p)
		if limit > 0 && len(selected) == limit {
			break
		}
	}
	return selected, nil
}

func searchCommons(client *http.Client, query string, max int) ([]candidate, error) {
	u, _ := url.Parse("https://commons.wikimedia.org/w/api.php")
	params := u.Query()
	params.Set("action", "query")
	params.Set("generator", "search")
	params.Set("gsrsearch", query)
	params.Set("gsrnamespace", "6")
	params.Set("gsrlimit", fmt.Sprint(max*2))
	params.Set("prop", "imageinfo")
	params.Set("iiprop", "url|extmetadata|mime")
	params.Set("iiurlwidth", "1200")
	params.Set("format", "json")
	u.RawQuery = params.Encode()

	resp, err := client.Get(u.String())
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("Commons API HTTP %d", resp.StatusCode)
	}
	var result commonsResponse
	if err := json.NewDecoder(io.LimitReader(resp.Body, 8<<20)).Decode(&result); err != nil {
		return nil, err
	}
	pages := make([]commonsPage, 0, len(result.Query.Pages))
	for _, p := range result.Query.Pages {
		pages = append(pages, p)
	}
	sort.Slice(pages, func(i, j int) bool { return pages[i].Title < pages[j].Title })
	found := make([]candidate, 0, max)
	for _, p := range pages {
		if len(p.ImageInfo) == 0 || strings.Contains(strings.ToLower(p.Title), ".svg") {
			continue
		}
		info := p.ImageInfo[0]
		if !strings.HasPrefix(info.MIME, "image/") || info.MIME == "image/svg+xml" {
			continue
		}
		imageURL := info.ThumbURL
		if imageURL == "" {
			imageURL = info.URL
		}
		if !allowedWikimediaURL(imageURL) || !allowedWikimediaURL(info.DescriptionURL) {
			continue
		}
		found = append(found, candidate{
			Title: p.Title, ImageURL: imageURL, SourcePage: info.DescriptionURL, MIME: info.MIME,
			License: metadata(p, "LicenseShortName"), LicenseURL: metadata(p, "LicenseUrl"),
			Creator: metadata(p, "Artist"), Attribution: metadata(p, "Credit"),
		})
		if len(found) == max {
			break
		}
	}
	return found, nil
}

func metadata(p commonsPage, key string) string {
	if len(p.ImageInfo) == 0 {
		return ""
	}
	raw := p.ImageInfo[0].ExtendedMetadata[key].Value
	var value string
	if err := json.Unmarshal(raw, &value); err == nil {
		return value
	}
	return strings.TrimSpace(string(raw))
}

func downloadCandidate(client *http.Client, outDir, placeID string, c *candidate) error {
	u, err := url.Parse(c.ImageURL)
	if err != nil || !allowedWikimediaURL(c.ImageURL) {
		return errors.New("URL ảnh không thuộc Wikimedia Commons")
	}
	resp, err := client.Get(u.String())
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("tải ảnh HTTP %d", resp.StatusCode)
	}
	contentType, _, _ := mime.ParseMediaType(resp.Header.Get("Content-Type"))
	if contentType != "image/jpeg" && contentType != "image/png" && contentType != "image/webp" {
		return fmt.Errorf("MIME không hỗ trợ: %q", contentType)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, maxImageBytes+1))
	if err != nil {
		return err
	}
	if len(body) == 0 || len(body) > maxImageBytes {
		return fmt.Errorf("kích thước ảnh không hợp lệ (%d bytes)", len(body))
	}
	if detected, _, _ := mime.ParseMediaType(http.DetectContentType(body)); detected != contentType {
		return fmt.Errorf("MIME thực tế %q khác header %q", detected, contentType)
	}
	ext := map[string]string{"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}[contentType]
	digest := sha256.Sum256([]byte(c.ImageURL))
	shortHash := hex.EncodeToString(digest[:6])
	rel := filepath.Join(placeID, "candidate-"+shortHash+ext)
	path := filepath.Join(outDir, rel)
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	if err := os.WriteFile(path, body, 0o644); err != nil {
		return err
	}
	fileHash := sha256.Sum256(body)
	c.File = filepath.ToSlash(rel)
	c.SHA256 = hex.EncodeToString(fileHash[:])
	return nil
}

func writeManifest(outDir string, manifest candidateManifest) error {
	if err := os.MkdirAll(filepath.Join(outDir, manifest.PlaceID), 0o755); err != nil {
		return err
	}
	data, err := json.MarshalIndent(manifest, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(outDir, manifest.PlaceID, "manifest.json"), append(data, '\n'), 0o644)
}

func newHTTPClient() *http.Client {
	return &http.Client{
		Timeout: 30 * time.Second,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) >= 5 || !allowedWikimediaURL(req.URL.String()) {
				return errors.New("redirect không an toàn hoặc vượt quá 5 lần")
			}
			req.Header.Set("User-Agent", "RendezPlaceImageCollector/1.0 (public Wikimedia Commons API)")
			return nil
		},
		Transport: &userAgentTransport{base: http.DefaultTransport},
	}
}

type userAgentTransport struct{ base http.RoundTripper }

func (t *userAgentTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	req.Header.Set("User-Agent", "RendezPlaceImageCollector/1.0 (public Wikimedia Commons API)")
	return t.base.RoundTrip(req)
}

func allowedWikimediaURL(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.User != nil {
		return false
	}
	host := strings.ToLower(u.Hostname())
	return host == "wikimedia.org" || strings.HasSuffix(host, ".wikimedia.org")
}

func validPlaceID(id string) bool {
	if id == "" || id == "." || id == ".." {
		return false
	}
	for _, r := range id {
		if !(r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9' || r == '-' || r == '_') {
			return false
		}
	}
	return true
}

func nonEmpty(values ...string) []string {
	out := make([]string, 0, len(values))
	for _, value := range values {
		if value = strings.TrimSpace(value); value != "" {
			out = append(out, value)
		}
	}
	return out
}

func fatalf(format string, args ...any) {
	fmt.Fprintf(os.Stderr, format+"\n", args...)
	os.Exit(1)
}
