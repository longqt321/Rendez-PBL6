package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type place struct {
	ID    string  `json:"id"`
	Name  string  `json:"name"`
	Image *string `json:"image"`
}

type dataset struct {
	Places []place `json:"places"`
}

type failure struct {
	ID     string `json:"id"`
	URL    string `json:"url"`
	Reason string `json:"reason"`
}

type report struct {
	Fetched  int       `json:"fetched"`
	Failed   int       `json:"failed"`
	Skipped  int       `json:"skipped"`
	Failures []failure `json:"failures"`
}

type job struct {
	ID  string
	URL string
}

func main() {
	datasetPath := flag.String("dataset", "data/places.json", "places.json path")
	imagesDir := flag.String("images", "data/images/venues", "output dir for originals")
	reportPath := flag.String("report", "data/image-fetch-report.json", "report path")
	workers := flag.Int("workers", 8, "parallel downloads")
	limit := flag.Int("limit", 0, "max images to fetch (0 = all)")
	flag.Parse()

	raw, err := os.ReadFile(*datasetPath)
	if err != nil {
		fmt.Fprintf(os.Stderr, "read dataset: %v\n", err)
		os.Exit(1)
	}

	var data dataset
	if err := json.Unmarshal(raw, &data); err != nil {
		fmt.Fprintf(os.Stderr, "parse dataset: %v\n", err)
		os.Exit(1)
	}

	if err := os.MkdirAll(*imagesDir, 0o755); err != nil {
		fmt.Fprintf(os.Stderr, "mkdir: %v\n", err)
		os.Exit(1)
	}

	var jobs []job
	res := report{Failures: []failure{}}
	for _, p := range data.Places {
		if p.Image == nil {
			res.Skipped++
			continue
		}
		if !strings.HasPrefix(*p.Image, "http") {
			res.Skipped++
			continue
		}
		jobs = append(jobs, job{ID: p.ID, URL: *p.Image})
	}

	if *limit > 0 && len(jobs) > *limit {
		jobs = jobs[:*limit]
	}

	client := &http.Client{Timeout: 60 * time.Second}
	jobCh := make(chan job)
	var mu sync.Mutex
	var wg sync.WaitGroup

	for i := 0; i < *workers; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for j := range jobCh {
				err := fetchOne(client, j, *imagesDir)
				mu.Lock()
				if err != nil {
					res.Failed++
					res.Failures = append(res.Failures, failure{ID: j.ID, URL: j.URL, Reason: err.Error()})
				} else {
					res.Fetched++
				}
				mu.Unlock()
			}
		}()
	}

	for _, j := range jobs {
		jobCh <- j
	}
	close(jobCh)
	wg.Wait()

	out, err := json.MarshalIndent(res, "", "  ")
	if err != nil {
		fmt.Fprintf(os.Stderr, "encode report: %v\n", err)
		os.Exit(1)
	}
	if err := os.WriteFile(*reportPath, append(out, '\n'), 0o644); err != nil {
		fmt.Fprintf(os.Stderr, "write report: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("fetched=%d failed=%d skipped=%d\n", res.Fetched, res.Failed, res.Skipped)
}

func fetchOne(client *http.Client, j job, dir string) error {
	base := filepath.Join(dir, j.ID)
	orig := base + ".jpg"
	if fileExists(orig) && fileExists(base+"-400.webp") && fileExists(base+"-800.webp") {
		return nil
	}

	var lastErr error
	for attempt := 0; attempt < 3; attempt++ {
		if attempt > 0 {
			time.Sleep(time.Duration(attempt) * 2 * time.Second)
		}
		lastErr = download(client, j.URL, orig)
		if lastErr == nil {
			break
		}
	}
	if lastErr != nil {
		return lastErr
	}

	if err := magick(orig, base+"-400.webp", "400x>"); err != nil {
		return fmt.Errorf("variant 400: %w", err)
	}
	if err := magick(orig, base+"-800.webp", "800x>"); err != nil {
		return fmt.Errorf("variant 800: %w", err)
	}
	return nil
}

func download(client *http.Client, url, dest string) error {
	resp, err := client.Get(url)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("status %d", resp.StatusCode)
	}

	tmp := dest + ".part"
	f, err := os.Create(tmp)
	if err != nil {
		return err
	}
	if _, err := io.Copy(f, resp.Body); err != nil {
		f.Close()
		os.Remove(tmp)
		return err
	}
	if err := f.Close(); err != nil {
		os.Remove(tmp)
		return err
	}
	return os.Rename(tmp, dest)
}

func magick(src, dest, geometry string) error {
	cmd := exec.Command("magick", src, "-resize", geometry, "-quality", "78", "-define", "webp:method=6", dest)
	out, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("%w: %s", err, strings.TrimSpace(string(out)))
	}
	return nil
}

func fileExists(p string) bool {
	info, err := os.Stat(p)
	return err == nil && !info.IsDir() && info.Size() > 0
}
