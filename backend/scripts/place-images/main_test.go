package main

import (
	"encoding/json"
	"testing"
)

func TestMetadataAcceptsStringAndNumericValues(t *testing.T) {
	var p commonsPage
	if err := json.Unmarshal([]byte(`{"imageinfo":[{"extmetadata":{"LicenseShortName":{"value":"CC BY-SA 4.0"},"CommonsMetadataExtension":{"value":100}}}]}`), &p); err != nil {
		t.Fatal(err)
	}
	if got := metadata(p, "LicenseShortName"); got != "CC BY-SA 4.0" {
		t.Fatalf("string metadata = %q", got)
	}
	if got := metadata(p, "CommonsMetadataExtension"); got != "100" {
		t.Fatalf("numeric metadata = %q", got)
	}
}

func TestSelectPlaces(t *testing.T) {
	image := "images/venues/existing.jpg"
	places := []place{
		{ID: "has-image", Name: "A", Image: &image},
		{ID: "missing-image", Name: "B"},
		{ID: "gallery-only", Name: "C", Images: []string{"images/venues/c.jpg"}},
	}

	selected, err := selectPlaces(places, "", 1)
	if err != nil {
		t.Fatal(err)
	}
	if len(selected) != 1 || selected[0].ID != "missing-image" {
		t.Fatalf("expected only the first missing-image place, got %#v", selected)
	}

	selected, err = selectPlaces(places, "has-image", 1)
	if err != nil || len(selected) != 1 || selected[0].ID != "has-image" {
		t.Fatalf("explicit ID should allow a place with an image; got %#v, %v", selected, err)
	}

	if _, err := selectPlaces([]place{{ID: "../escape"}}, "", 0); err == nil {
		t.Fatal("expected unsafe catalog ID to be rejected")
	}
}

func TestWikimediaURLAndPlaceIDValidation(t *testing.T) {
	for _, raw := range []string{
		"https://commons.wikimedia.org/wiki/File:Example.jpg",
		"https://upload.wikimedia.org/example.jpg",
	} {
		if !allowedWikimediaURL(raw) {
			t.Errorf("expected allowed Wikimedia URL: %s", raw)
		}
	}
	for _, raw := range []string{
		"http://commons.wikimedia.org/wiki/File:Example.jpg",
		"https://commons.wikimedia.org.evil.example/example.jpg",
		"https://user@commons.wikimedia.org/example.jpg",
	} {
		if allowedWikimediaURL(raw) {
			t.Errorf("expected rejected URL: %s", raw)
		}
	}

	if !allowedURLForProvider("serpapi", "https://example.com/photo.jpg") || !allowedURLForProvider("serper", "https://example.com/photo.jpg") || !allowedURLForProvider("serply", "https://example.com/photo.jpg") {
		t.Error("expected public HTTPS URL to be allowed for serpapi/serper/serply")
	}
	chain := buildProviderChain("serper", map[string]string{"serper": "k1", "serply": "k2"})
	if len(chain) != 3 || chain[0] != "serper" || chain[1] != "serply" || chain[2] != "commons" {
		t.Fatalf("unexpected fallback chain: %#v", chain)
	}
	if allowedURLForProvider("serpapi", "http://localhost/photo.jpg") || allowedURLForProvider("serpapi", "https://localhost/photo.jpg") {
		t.Error("expected localhost URL to be rejected for serpapi")
	}

	for _, id := range []string{"place-123", "under_score"} {
		if !validPlaceID(id) {
			t.Errorf("expected valid place ID: %s", id)
		}
	}
	for _, id := range []string{"", "..", "../outside", "a/b"} {
		if validPlaceID(id) {
			t.Errorf("expected invalid place ID: %q", id)
		}
	}
}
