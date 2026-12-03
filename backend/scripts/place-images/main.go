package main

import (
	"bytes"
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
	"sync"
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

type serpAPIResponse struct {
	Error         string `json:"error"`
	ImagesResults []struct {
		Title     string `json:"title"`
		Original  string `json:"original"`
		Thumbnail string `json:"thumbnail"`
		Link      string `json:"link"`
		Source    string `json:"source"`
	} `json:"images_results"`
}

type serperResponse struct {
	Message string `json:"message"`
	Images  []struct {
		Title        string `json:"title"`
		ImageURL     string `json:"imageUrl"`
		ThumbnailURL string `json:"thumbnailUrl"`
		Link         string `json:"link"`
		Source       string `json:"source"`
	} `json:"images"`
}

type serplyResponse struct {
	ImageResults []struct {
		Image struct {
			Src string `json:"src"`
			Alt string `json:"alt"`
		} `json:"image"`
		OriginalImage struct {
			Src string `json:"src"`
		} `json:"original_image"`
		Thumbnails struct {
			Large  string `json:"large"`
			Medium string `json:"medium"`
			Small  string `json:"small"`
		} `json:"thumbnails"`
		Link struct {
			Href   string `json:"href"`
			Title  string `json:"title"`
			Domain string `json:"domain"`
		} `json:"link"`
	} `json:"image_results"`
}

type metadataValue struct {
	Value json.RawMessage `json:"value"`
}

type candidate struct {
	Title       string `json:"title"`
	ImageURL    string `json:"imageUrl"`
	FallbackURL string `json:"fallbackUrl,omitempty"`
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
	provider := flag.String("provider", "", "nguồn tìm ảnh: serper | serply | serpapi | commons (tự chọn và fallback nếu lỗi)")
	limit := flag.Int("limit", 10, "số place chưa có ảnh tối đa mỗi lượt; 0 = tất cả")
	maxCandidates := flag.Int("max-candidates", 3, "số ảnh ứng viên tối đa mỗi place")
	workers := flag.Int("workers", 4, "số luồng xử lý song song cho serper/serply/serpapi")
	skipExisting := flag.Bool("skip-existing", true, "bỏ qua place đã có ảnh ứng viên tải thành công")
	querySuffix := flag.String("query-suffix", "", "hậu tố bổ sung vào query tìm kiếm (vd: 'mặt tiền bảng hiệu')")
	queryMode := flag.String("query-mode", "full", "chế độ tạo query: full | name")
	flag.Parse()

	if *limit < 0 || *maxCandidates < 1 || *maxCandidates > 10 {
		fatalf("limit phải >= 0 và max-candidates phải trong khoảng 1..10")
	}

	loadEnvDefaults("../../.env")
	keys := map[string]string{
		"serper":  strings.TrimSpace(os.Getenv("SERPER_API_KEY")),
		"serply":  strings.TrimSpace(os.Getenv("SERPLY_API_KEY")),
		"serpapi": strings.TrimSpace(os.Getenv("SERPAPI_API_KEY")),
	}
	activeProvider := strings.ToLower(strings.TrimSpace(*provider))
	if activeProvider == "" {
		switch {
		case keys["serper"] != "":
			activeProvider = "serper"
		case keys["serply"] != "":
			activeProvider = "serply"
		case keys["serpapi"] != "":
			activeProvider = "serpapi"
		default:
			activeProvider = "commons"
		}
	}
	if activeProvider != "commons" && activeProvider != "serpapi" && activeProvider != "serper" && activeProvider != "serply" {
		fatalf("provider không hợp lệ %q (chọn serper, serply, serpapi hoặc commons)", activeProvider)
	}
	if activeProvider != "commons" && keys[activeProvider] == "" {
		fatalf("chưa cấu hình API key cho provider %q", activeProvider)
	}
	providers := buildProviderChain(activeProvider, keys)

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

	if *skipExisting && *placeID == "" {
		filtered := selected[:0]
		for _, p := range selected {
			if !hasDownloadedCandidate(*outDir, p.ID) {
				filtered = append(filtered, p)
			}
		}
		selected = filtered
	}
	if len(selected) == 0 {
		fmt.Println("Không có place cần tìm ảnh mới.")
		return
	}

	workerCount := *workers
	if activeProvider == "commons" || workerCount < 1 {
		workerCount = 1
	}
	if workerCount > 12 {
		workerCount = 12
	}

	client := newHTTPClient(activeProvider)
	jobs := make(chan int, len(selected))
	for i := range selected {
		jobs <- i
	}
	close(jobs)

	var (
		wg sync.WaitGroup
		mu sync.Mutex
	)
	for w := 0; w < workerCount; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := range jobs {
				p := selected[i]
				query := buildSearchQuery(p, *queryMode, *querySuffix)
				manifest := candidateManifest{
					PlaceID: p.ID, PlaceName: p.Name, Query: query, Status: "review-required",
				}
				found, usedProvider, err := searchWithFallback(client, providers, keys, query, *maxCandidates)
				if err != nil {
					manifest.Error = err.Error()
					mu.Lock()
					fmt.Fprintf(os.Stderr, "[%s] tìm kiếm lỗi: %v\n", p.ID, err)
					mu.Unlock()
				} else {
					kept := make([]candidate, 0, *maxCandidates)
					for j := range found {
						c := found[j]
						if err := downloadCandidateWithFallback(client, usedProvider, *outDir, p.ID, &c); err != nil {
							c.Error = err.Error()
						} else {
							kept = append(kept, c)
						}
						if len(kept) == *maxCandidates {
							break
						}
					}
					if len(kept) == 0 {
						manifest.Candidates = found
					} else {
						manifest.Candidates = kept
					}
				}
				if err := writeManifest(*outDir, manifest); err != nil {
					mu.Lock()
					fmt.Fprintf(os.Stderr, "ghi manifest cho %s: %v\n", p.ID, err)
					mu.Unlock()
				}
				mu.Lock()
				downloaded := 0
				for _, c := range manifest.Candidates {
					if c.File != "" {
						downloaded++
					}
				}
				fmt.Printf("[%d/%d] %s: %d/%d ảnh tải thành công\n", i+1, len(selected), p.Name, downloaded, len(manifest.Candidates))
				mu.Unlock()
				if activeProvider == "commons" {
					time.Sleep(1100 * time.Millisecond)
				}
			}
		}()
	}
	wg.Wait()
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

func buildProviderChain(primary string, keys map[string]string) []string {
	chain := []string{primary}
	for _, p := range []string{"serper", "serply", "serpapi", "commons"} {
		if p == primary {
			continue
		}
		if p == "commons" || keys[p] != "" {
			chain = append(chain, p)
		}
	}
	return chain
}

func searchWithFallback(client *http.Client, providers []string, keys map[string]string, query string, maxCandidates int) ([]candidate, string, error) {
	var lastErr error
	for _, p := range providers {
		limit := maxCandidates * 4
		if p == "commons" {
			limit = maxCandidates
		}
		var (
			found []candidate
			err   error
		)
		switch p {
		case "serper":
			found, err = searchSerper(client, keys[p], query, limit)
		case "serply":
			found, err = searchSerply(client, keys[p], query, limit)
		case "serpapi":
			found, err = searchSerpAPI(client, keys[p], query, limit)
		default:
			found, err = searchCommons(client, query, limit)
		}
		if err == nil && len(found) > 0 {
			return found, p, nil
		}
		if err != nil {
			lastErr = err
		}
	}
	if lastErr == nil {
		lastErr = errors.New("không tìm thấy ứng viên ảnh")
	}
	return nil, "", lastErr
}

func searchSerply(client *http.Client, apiKey, query string, max int) ([]candidate, error) {
	u, _ := url.Parse("https://api.serply.io/v1/image/")
	params := u.Query()
	params.Set("q", query)
	u.RawQuery = params.Encode()

	req, err := http.NewRequest(http.MethodGet, u.String(), nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("X-Api-Key", apiKey)
	req.Header.Set("X-User-Agent", "desktop")

	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("Serply HTTP %d", resp.StatusCode)
	}
	var result serplyResponse
	if err := json.NewDecoder(io.LimitReader(resp.Body, 8<<20)).Decode(&result); err != nil {
		return nil, err
	}
	found := make([]candidate, 0, max)
	for _, item := range result.ImageResults {
		imageURL := strings.TrimSpace(item.OriginalImage.Src)
		thumbURL := strings.TrimSpace(item.Thumbnails.Large)
		if thumbURL == "" {
			thumbURL = strings.TrimSpace(item.Image.Src)
		}
		if imageURL == "" {
			imageURL = thumbURL
		}
		if !allowedPublicHTTPSURL(imageURL) {
			if allowedPublicHTTPSURL(thumbURL) {
				imageURL = thumbURL
				thumbURL = ""
			} else {
				continue
			}
		}
		sourcePage := strings.TrimSpace(item.Link.Href)
		if sourcePage == "" {
			sourcePage = imageURL
		}
		title := strings.TrimSpace(item.Link.Title)
		if title == "" {
			title = strings.TrimSpace(item.Image.Alt)
		}
		found = append(found, candidate{
			Title:       title,
			ImageURL:    imageURL,
			FallbackURL: thumbURL,
			SourcePage:  sourcePage,
			Attribution: item.Link.Domain,
		})
		if len(found) == max {
			break
		}
	}
	return found, nil
}

func searchSerper(client *http.Client, apiKey, query string, max int) ([]candidate, error) {
	payload, err := json.Marshal(map[string]any{
		"q":   query,
		"gl":  "vn",
		"hl":  "vi",
		"num": max * 2,
	})
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequest(http.MethodPost, "https://google.serper.dev/images", bytes.NewReader(payload))
	if err != nil {
		return nil, err
	}
	req.Header.Set("X-API-KEY", apiKey)
	req.Header.Set("Content-Type", "application/json")

	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("Serper HTTP %d", resp.StatusCode)
	}
	var result serperResponse
	if err := json.NewDecoder(io.LimitReader(resp.Body, 8<<20)).Decode(&result); err != nil {
		return nil, err
	}
	if result.Message != "" && len(result.Images) == 0 {
		return nil, fmt.Errorf("Serper: %s", result.Message)
	}
	found := make([]candidate, 0, max)
	for _, item := range result.Images {
		imageURL := strings.TrimSpace(item.ImageURL)
		thumbURL := strings.TrimSpace(item.ThumbnailURL)
		if imageURL == "" {
			imageURL = thumbURL
		}
		if !allowedPublicHTTPSURL(imageURL) {
			if allowedPublicHTTPSURL(thumbURL) {
				imageURL = thumbURL
				thumbURL = ""
			} else {
				continue
			}
		}
		sourcePage := strings.TrimSpace(item.Link)
		if sourcePage == "" {
			sourcePage = imageURL
		}
		found = append(found, candidate{
			Title:       item.Title,
			ImageURL:    imageURL,
			FallbackURL: thumbURL,
			SourcePage:  sourcePage,
			Attribution: item.Source,
		})
		if len(found) == max {
			break
		}
	}
	return found, nil
}

func loadEnvDefaults(path string) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return
	}
	for _, line := range strings.Split(string(raw), "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		line = strings.TrimPrefix(line, "export ")
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		k = strings.TrimSpace(k)
		v = strings.Trim(strings.TrimSpace(v), `"'`)
		if k != "" && os.Getenv(k) == "" {
			_ = os.Setenv(k, v)
		}
	}
}

func searchSerpAPI(client *http.Client, apiKey, query string, max int) ([]candidate, error) {
	u, _ := url.Parse("https://serpapi.com/search.json")
	params := u.Query()
	params.Set("engine", "google_images")
	params.Set("q", query)
	params.Set("hl", "vi")
	params.Set("gl", "vn")
	params.Set("api_key", apiKey)
	u.RawQuery = params.Encode()

	resp, err := client.Get(u.String())
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("SerpApi HTTP %d", resp.StatusCode)
	}
	var result serpAPIResponse
	if err := json.NewDecoder(io.LimitReader(resp.Body, 8<<20)).Decode(&result); err != nil {
		return nil, err
	}
	if result.Error != "" {
		return nil, fmt.Errorf("SerpApi: %s", result.Error)
	}
	found := make([]candidate, 0, max)
	for _, item := range result.ImagesResults {
		imageURL := strings.TrimSpace(item.Original)
		if imageURL == "" {
			imageURL = strings.TrimSpace(item.Thumbnail)
		}
		if !allowedPublicHTTPSURL(imageURL) {
			continue
		}
		sourcePage := strings.TrimSpace(item.Link)
		if sourcePage == "" {
			sourcePage = imageURL
		}
		found = append(found, candidate{
			Title:       item.Title,
			ImageURL:    imageURL,
			SourcePage:  sourcePage,
			Attribution: item.Source,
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

func hasDownloadedCandidate(outDir, placeID string) bool {
	entries, err := os.ReadDir(filepath.Join(outDir, placeID))
	if err != nil {
		return false
	}
	for _, e := range entries {
		if !e.IsDir() && strings.HasPrefix(e.Name(), "candidate-") {
			return true
		}
	}
	return false
}

func downloadCandidateWithFallback(client *http.Client, provider, outDir, placeID string, c *candidate) error {
	err := downloadCandidate(client, provider, outDir, placeID, c)
	if err == nil || c.FallbackURL == "" || c.FallbackURL == c.ImageURL {
		return err
	}
	origURL := c.ImageURL
	c.ImageURL = c.FallbackURL
	if fbErr := downloadCandidate(client, provider, outDir, placeID, c); fbErr == nil {
		return nil
	}
	c.ImageURL = origURL
	return err
}

func downloadCandidate(client *http.Client, provider, outDir, placeID string, c *candidate) error {
	u, err := url.Parse(c.ImageURL)
	if err != nil || !allowedURLForProvider(provider, c.ImageURL) {
		return fmt.Errorf("URL ảnh không hợp lệ cho nguồn %s", provider)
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
	c.MIME = contentType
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

func newHTTPClient(provider string) *http.Client {
	return &http.Client{
		Timeout: 30 * time.Second,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) >= 5 || !allowedURLForProvider(provider, req.URL.String()) {
				return errors.New("redirect không an toàn hoặc vượt quá 5 lần")
			}
			req.Header.Set("User-Agent", "RendezPlaceImageCollector/1.0")
			return nil
		},
		Transport: &userAgentTransport{base: http.DefaultTransport},
	}
}

type userAgentTransport struct{ base http.RoundTripper }

func (t *userAgentTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	req.Header.Set("User-Agent", "RendezPlaceImageCollector/1.0")
	return t.base.RoundTrip(req)
}

func allowedURLForProvider(provider, raw string) bool {
	if provider == "serpapi" || provider == "serper" || provider == "serply" {
		return allowedPublicHTTPSURL(raw)
	}
	return allowedWikimediaURL(raw)
}

func allowedPublicHTTPSURL(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.User != nil {
		return false
	}
	host := strings.ToLower(u.Hostname())
	if host == "" || host == "localhost" || strings.HasSuffix(host, ".local") {
		return false
	}
	if host == "lookaside.instagram.com" || host == "lookaside.fbsbx.com" {
		return false
	}
	if (host == "tiktok.com" || host == "www.tiktok.com") && strings.HasPrefix(u.Path, "/api/img") {
		return false
	}
	return true
}

func allowedWikimediaURL(raw string) bool {
	if !allowedPublicHTTPSURL(raw) {
		return false
	}
	u, _ := url.Parse(raw)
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

func buildSearchQuery(p place, mode, suffix string) string {
	if mode == "name" {
		name := strings.TrimSpace(p.Name)
		if idx := strings.Index(name, "("); idx > 0 {
			if trimmed := strings.TrimSpace(name[:idx]); trimmed != "" {
				name = trimmed
			}
		}
		return strings.Join(nonEmpty(fmt.Sprintf("%q", name), "Đà Nẵng", suffix), " ")
	}
	return strings.Join(nonEmpty(p.Name, p.Address, p.District, "Da Nang", suffix), " ")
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
