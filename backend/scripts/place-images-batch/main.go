package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strings"
	"sync"
)

type manifestCandidate struct {
	Title       string `json:"title"`
	ImageURL    string `json:"imageUrl"`
	SourcePage  string `json:"sourcePage"`
	MIME        string `json:"mime"`
	Attribution string `json:"attribution"`
	File        string `json:"file"`
}

type manifest struct {
	PlaceID    string              `json:"placeId"`
	PlaceName  string              `json:"placeName"`
	Status     string              `json:"status"`
	Candidates []manifestCandidate `json:"candidates"`
}

type reviewImageItem struct {
	Index      int    `json:"index"`
	ImageIndex int    `json:"imageIndex"`
	PlaceID    string `json:"placeId"`
	Name       string `json:"name"`
	Address    string `json:"address"`
	Path       string `json:"path"`
	Ref        string `json:"ref"`
}

type sheetRow struct {
	Row     int      `json:"row"`
	PlaceID string   `json:"placeId"`
	Name    string   `json:"name"`
	Address string   `json:"address"`
	Files   []string `json:"files"`
}

type sheetEntry struct {
	Sheet string     `json:"sheet"`
	Rows  []sheetRow `json:"rows"`
}

type applyInput struct {
	Verified []struct {
		PlaceID string `json:"placeId"`
		File    string `json:"file"`
		Note    string `json:"note"`
	} `json:"verified"`
	Rejected []string `json:"rejected"`
}

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "usage: place-images-batch <sheets|apply> [flags]")
		os.Exit(2)
	}
	sub := os.Args[1]
	switch sub {
	case "sheets":
		runSheets(os.Args[2:])
	case "review":
		runReview(os.Args[2:])
	case "apply":
		runApply(os.Args[2:])
	default:
		fmt.Fprintf(os.Stderr, "unknown subcommand %q\n", sub)
		os.Exit(2)
	}
}

func runReview(args []string) {
	fs := flag.NewFlagSet("review", flag.ExitOnError)
	datasetPath := fs.String("dataset", "../../data/places.json", "places.json path")
	imagesRoot := fs.String("images", "../../../frontend/data/cold-start/images", "root directory for catalog image paths")
	outDir := fs.String("out", "/tmp/rendez-image-review", "review sheet output directory")
	perSheet := fs.Int("per-sheet", 16, "images per contact sheet")
	cols := fs.Int("cols", 4, "columns per sheet")
	workers := fs.Int("workers", 4, "parallel ffmpeg workers")
	_ = fs.Parse(args)
	if *perSheet < 1 || *cols < 1 || *workers < 1 {
		must(fmt.Errorf("per-sheet, cols, workers must be positive"))
	}

	raw, err := os.ReadFile(*datasetPath)
	must(err)
	var doc struct {
		Places []struct {
			ID      string   `json:"id"`
			Name    string   `json:"name"`
			Address string   `json:"address"`
			Images  []string `json:"images"`
		} `json:"places"`
	}
	must(json.Unmarshal(raw, &doc))

	var items []reviewImageItem
	for _, p := range doc.Places {
		for imageIndex, ref := range p.Images {
			fullPath := filepath.Join(*imagesRoot, filepath.FromSlash(strings.TrimPrefix(ref, "images/")))
			if _, err := os.Stat(fullPath); err != nil {
				fmt.Fprintf(os.Stderr, "skip missing %s: %v\n", ref, err)
				continue
			}
			items = append(items, reviewImageItem{Index: len(items) + 1, ImageIndex: imageIndex + 1, PlaceID: p.ID, Name: p.Name, Address: p.Address, Path: fullPath, Ref: ref})
		}
	}
	must(os.MkdirAll(*outDir, 0o755))
	type job struct {
		number int
		items  []reviewImageItem
	}
	var jobsList []job
	for i := 0; i < len(items); i += *perSheet {
		end := i + *perSheet
		if end > len(items) {
			end = len(items)
		}
		jobsList = append(jobsList, job{number: len(jobsList) + 1, items: items[i:end]})
	}
	index, err := json.MarshalIndent(items, "", "  ")
	must(err)
	must(os.WriteFile(filepath.Join(*outDir, "index.json"), append(index, '\n'), 0o644))

	jobs := make(chan job, len(jobsList))
	for _, j := range jobsList {
		jobs <- j
	}
	close(jobs)
	var wg sync.WaitGroup
	var mu sync.Mutex
	var firstErr error
	for w := 0; w < *workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for j := range jobs {
				if err := renderReviewSheet(*outDir, *cols, j.number, j.items, len(items)); err != nil {
					mu.Lock()
					if firstErr == nil {
						firstErr = err
					}
					mu.Unlock()
				}
			}
		}()
	}
	wg.Wait()
	must(firstErr)
	fmt.Printf("Generated %d contact sheets for %d catalog images in %s\\n", len(jobsList), len(items), *outDir)
}

func renderReviewSheet(outDir string, cols, number int, items []reviewImageItem, total int) error {
	const tileW, imageH, tileH = 360, 220, 276
	rows := (len(items) + cols - 1) / cols
	cells := rows * cols
	ffArgs := []string{"-loglevel", "error", "-y"}
	var filterParts, stackInputs []string
	for i := 0; i < cells; i++ {
		if i < len(items) {
			item := items[i]
			ffArgs = append(ffArgs, "-i", item.Path)
			line1 := escapeDrawtext(fmt.Sprintf("#%03d/%d  %s", item.Index, total, trunc(item.Name, 28)))
			line2 := escapeDrawtext(fmt.Sprintf("%s | %s", trunc(item.Address, 26), trunc(filepath.Base(item.Ref), 27)))
			filterParts = append(filterParts, fmt.Sprintf("[%d:v]scale=%d:%d:force_original_aspect_ratio=decrease,pad=%d:%d:(ow-iw)/2:(oh-ih)/2:color=0x1e1e1e,pad=%d:%d:0:0:color=0x111111,drawbox=x=0:y=%d:w=%d:h=%d:color=0x111111:t=fill,drawtext=text='%s':fontcolor=white:fontsize=13:x=6:y=%d,drawtext=text='%s':fontcolor=0xcccccc:fontsize=10:x=6:y=%d[t%d]", i, tileW, imageH, tileW, imageH, tileW, tileH, imageH, tileW, tileH-imageH, line1, imageH+5, line2, imageH+27, i))
		} else {
			ffArgs = append(ffArgs, "-f", "lavfi", "-i", fmt.Sprintf("color=c=0x111111:s=%dx%d:d=1", tileW, tileH))
			filterParts = append(filterParts, fmt.Sprintf("[%d:v]copy[t%d]", i, i))
		}
		stackInputs = append(stackInputs, fmt.Sprintf("[t%d]", i))
	}
	filter := strings.Join(filterParts, ";") + ";" + strings.Join(stackInputs, "") + fmt.Sprintf("xstack=inputs=%d:layout=", cells)
	var layouts []string
	for r := 0; r < rows; r++ {
		for c := 0; c < cols; c++ {
			layouts = append(layouts, fmt.Sprintf("%d_%d", c*tileW, r*tileH))
		}
	}
	filter += strings.Join(layouts, "|") + "[out]"
	ffArgs = append(ffArgs, "-filter_complex", filter, "-map", "[out]", "-frames:v", "1", "-q:v", "4", filepath.Join(outDir, fmt.Sprintf("review-%03d.jpg", number)))
	cmd := exec.Command("ffmpeg", ffArgs...)
	out, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("review-%03d: %v: %s", number, err, string(out))
	}
	return nil
}

func runSheets(args []string) {
	fs := flag.NewFlagSet("sheets", flag.ExitOnError)
	datasetPath := fs.String("dataset", "../../data/places.json", "places.json path")
	candDir := fs.String("candidates", "../../data/place-image-candidates", "candidates dir")
	outDir := fs.String("out", "/tmp/rendez-sheets", "output sheets dir")
	rowsPerSheet := fs.Int("rows", 5, "places per sheet")
	cols := fs.Int("cols", 3, "candidates per row")
	workers := fs.Int("workers", 4, "parallel ffmpeg workers")
	limit := fs.Int("limit", 0, "max places to include (0=all)")
	includeNoMatch := fs.Bool("include-no-match", false, "include status=no-match")
	_ = fs.Parse(args)

	raw, err := os.ReadFile(*datasetPath)
	must(err)
	var doc struct {
		Places []map[string]any `json:"places"`
	}
	must(json.Unmarshal(raw, &doc))

	type item struct {
		id      string
		name    string
		address string
		files   []string
	}
	var pending []item
	for _, p := range doc.Places {
		imgs, _ := p["images"].([]any)
		if len(imgs) > 0 {
			continue
		}
		id, _ := p["id"].(string)
		name, _ := p["name"].(string)
		addr, _ := p["address"].(string)
		mPath := filepath.Join(*candDir, id, "manifest.json")
		mBytes, err := os.ReadFile(mPath)
		if err != nil {
			continue
		}
		var m manifest
		if json.Unmarshal(mBytes, &m) != nil {
			continue
		}
		if !*includeNoMatch && m.Status == "no-match" {
			continue
		}
		var files []string
		for _, c := range m.Candidates {
			if c.File != "" {
				files = append(files, filepath.Base(c.File))
			}
			if len(files) == *cols {
				break
			}
		}
		if len(files) == 0 {
			continue
		}
		pending = append(pending, item{id: id, name: name, address: addr, files: files})
		if *limit > 0 && len(pending) == *limit {
			break
		}
	}

	must(os.MkdirAll(*outDir, 0o755))
	var sheets []sheetEntry
	for i := 0; i < len(pending); i += *rowsPerSheet {
		end := i + *rowsPerSheet
		if end > len(pending) {
			end = len(pending)
		}
		sheetName := fmt.Sprintf("sheet-%03d.jpg", len(sheets)+1)
		var rows []sheetRow
		for rIdx, it := range pending[i:end] {
			rows = append(rows, sheetRow{
				Row:     rIdx + 1,
				PlaceID: it.id,
				Name:    it.name,
				Address: it.address,
				Files:   it.files,
			})
		}
		sheets = append(sheets, sheetEntry{Sheet: sheetName, Rows: rows})
	}

	idxBytes, err := json.MarshalIndent(sheets, "", "  ")
	must(err)
	must(os.WriteFile(filepath.Join(*outDir, "index.json"), idxBytes, 0o644))

	jobs := make(chan sheetEntry, len(sheets))
	for _, s := range sheets {
		jobs <- s
	}
	close(jobs)

	var wg sync.WaitGroup
	var errMu sync.Mutex
	var firstErr error
	for w := 0; w < *workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for s := range jobs {
				if err := renderSheet(*candDir, *outDir, *cols, s); err != nil {
					errMu.Lock()
					if firstErr == nil {
						firstErr = err
					}
					errMu.Unlock()
				}
			}
		}()
	}
	wg.Wait()
	if firstErr != nil {
		must(firstErr)
	}
	fmt.Printf("Generated %d sheets for %d places in %s\n", len(sheets), len(pending), *outDir)
}

func renderSheet(candDir, outDir string, cols int, s sheetEntry) error {
	var ffArgs []string
	ffArgs = append(ffArgs, "-loglevel", "error", "-y")
	var filterParts []string
	var stackInputs []string
	inputIdx := 0

	for _, row := range s.Rows {
		for c := 0; c < cols; c++ {
			if c < len(row.Files) {
				imgPath := filepath.Join(candDir, row.PlaceID, row.Files[c])
				ffArgs = append(ffArgs, "-i", imgPath)
				label := escapeDrawtext(fmt.Sprintf("R%d-C%d | %s (%s)", row.Row, c+1, trunc(row.Name, 22), trunc(row.Address, 22)))
				filterParts = append(filterParts, fmt.Sprintf(
					"[%d:v]scale=400:260:force_original_aspect_ratio=decrease,pad=400:260:(ow-iw)/2:(oh-ih)/2:color=0x1e1e1e,pad=400:290:0:30:color=0x111111,drawtext=text='%s':fontcolor=white:fontsize=13:x=6:y=8[t%d]",
					inputIdx, label, inputIdx,
				))
				stackInputs = append(stackInputs, fmt.Sprintf("[t%d]", inputIdx))
				inputIdx++
			} else {
				ffArgs = append(ffArgs, "-f", "lavfi", "-i", "color=c=0x111111:s=400x290:d=1")
				filterParts = append(filterParts, fmt.Sprintf("[%d:v]copy[t%d]", inputIdx, inputIdx))
				stackInputs = append(stackInputs, fmt.Sprintf("[t%d]", inputIdx))
				inputIdx++
			}
		}
	}

	rows := len(s.Rows)
	filter := strings.Join(filterParts, ";") + ";" + strings.Join(stackInputs, "") + fmt.Sprintf("xstack=inputs=%d:layout=", rows*cols)
	var layouts []string
	for r := 0; r < rows; r++ {
		for c := 0; c < cols; c++ {
			layouts = append(layouts, fmt.Sprintf("%d_%d", c*400, r*290))
		}
	}
	filter += strings.Join(layouts, "|") + "[out]"
	ffArgs = append(ffArgs, "-filter_complex", filter, "-map", "[out]", "-frames:v", "1", "-q:v", "4", filepath.Join(outDir, s.Sheet))

	cmd := exec.Command("ffmpeg", ffArgs...)
	out, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("%s: %v: %s", s.Sheet, err, string(out))
	}
	return nil
}

func runApply(args []string) {
	fs := flag.NewFlagSet("apply", flag.ExitOnError)
	datasetPath := fs.String("dataset", "../../data/places.json", "places.json path")
	candDir := fs.String("candidates", "../../data/place-image-candidates", "candidates dir")
	venuesDir := fs.String("venues", "../../../frontend/data/cold-start/images/venues", "venues output dir")
	inputPath := fs.String("in", "", "decisions JSON path")
	_ = fs.Parse(args)

	if *inputPath == "" {
		fmt.Fprintln(os.Stderr, "missing -in <decisions.json>")
		os.Exit(2)
	}
	inBytes, err := os.ReadFile(*inputPath)
	must(err)
	var dec applyInput
	must(json.Unmarshal(inBytes, &dec))

	raw, err := os.ReadFile(*datasetPath)
	must(err)
	var doc map[string]any
	must(json.Unmarshal(raw, &doc))
	placesRaw, _ := doc["places"].([]any)
	byID := map[string]map[string]any{}
	for _, p := range placesRaw {
		pm, ok := p.(map[string]any)
		if !ok {
			continue
		}
		if id, ok := pm["id"].(string); ok {
			byID[id] = pm
		}
	}

	must(os.MkdirAll(*venuesDir, 0o755))
	applied := 0
	for _, v := range dec.Verified {
		pm, ok := byID[v.PlaceID]
		if !ok {
			fmt.Fprintf(os.Stderr, "placeId not found: %s\n", v.PlaceID)
			continue
		}
		src := filepath.Join(*candDir, v.PlaceID, filepath.Base(v.File))
		ext := strings.ToLower(filepath.Ext(v.File))
		dstName := v.PlaceID + ext
		dst := filepath.Join(*venuesDir, dstName)
		must(copyFile(src, dst))

		credit := readCredit(filepath.Join(*candDir, v.PlaceID, "manifest.json"), filepath.Base(v.File))
		rel := "images/venues/" + dstName
		pm["image"] = rel
		pm["images"] = []any{rel}
		pm["imageKind"] = "venue"
		if v.Note != "" {
			pm["imageNote"] = v.Note
		} else {
			pm["imageNote"] = fmt.Sprintf("Ảnh mặt tiền/biển hiệu %s (%s).", pm["name"], pm["address"])
		}
		if credit != "" {
			pm["imageCredit"] = credit
		}
		updateManifestStatus(filepath.Join(*candDir, v.PlaceID, "manifest.json"), "verified")
		applied++
	}

	rejected := 0
	for _, id := range dec.Rejected {
		mPath := filepath.Join(*candDir, id, "manifest.json")
		if _, err := os.Stat(mPath); err == nil {
			updateManifestStatus(mPath, "no-match")
			rejected++
		}
	}

	withImg := 0
	for _, p := range placesRaw {
		pm, _ := p.(map[string]any)
		if imgs, ok := pm["images"].([]any); ok && len(imgs) > 0 {
			withImg++
		}
	}
	if meta, ok := doc["meta"].(map[string]any); ok {
		meta["withImage"] = withImg
	}
	outBytes, err := json.MarshalIndent(doc, "", "  ")
	must(err)
	must(os.WriteFile(*datasetPath, append(outBytes, '\n'), 0o644))
	fmt.Printf("Applied %d verified, marked %d no-match; total withImage=%d\n", applied, rejected, withImg)
}

func readCredit(manifestPath, fileName string) string {
	b, err := os.ReadFile(manifestPath)
	if err != nil {
		return ""
	}
	var m manifest
	if json.Unmarshal(b, &m) != nil {
		return ""
	}
	for _, c := range m.Candidates {
		if filepath.Base(c.File) == fileName {
			return c.Attribution
		}
	}
	return ""
}

func updateManifestStatus(manifestPath, status string) {
	b, err := os.ReadFile(manifestPath)
	if err != nil {
		return
	}
	var m map[string]any
	if json.Unmarshal(b, &m) != nil {
		return
	}
	m["status"] = status
	out, err := json.MarshalIndent(m, "", "  ")
	if err != nil {
		return
	}
	_ = os.WriteFile(manifestPath, append(out, '\n'), 0o644)
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer out.Close()
	_, err = io.Copy(out, in)
	return err
}

func escapeDrawtext(s string) string {
	r := strings.NewReplacer(`\`, `\\`, `'`, `’`, `:`, `\:`, `%`, `\%`)
	return r.Replace(s)
}

func trunc(s string, maxRunes int) string {
	runes := []rune(s)
	if len(runes) <= maxRunes {
		return s
	}
	return string(runes[:maxRunes-1]) + "…"
}

func must(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

var _ = sort.Strings
