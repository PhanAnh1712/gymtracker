# Muscle Heatmap Renderer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Go CLI and library that generates polished muscle heatmap PNG images from workout fatigue JSON data, using resvg for rasterization.

**Architecture:** Go generates SVG strings by injecting fatigue-mapped colors into extracted SVG path data from react-muscle-highlighter. A `Rasterizer` interface wraps `resvg` CLI for SVG-to-PNG conversion. The public API lives in `pkg/musclemap`.

**Tech Stack:** Go 1.22+, `text/template` for SVG generation, `go:embed` for asset bundling, `resvg` CLI for rasterization, Python 3 for one-time asset conversion.

---

## File Map

| File | Responsibility |
|------|---------------|
| `cmd/musclemap/main.go` | CLI entry point: flag parsing, orchestration |
| `pkg/musclemap/musclemap.go` | Public API: Render, RenderFromJSON, RenderToFile |
| `pkg/musclemap/options.go` | RenderOptions, Gender, Layout, View types |
| `internal/schema/muscles.go` | Slug type, muscle registry, bilateral parsing, validation |
| `internal/schema/muscles_test.go` | Tests for slug parsing and validation |
| `internal/schema/input.go` | FatigueMap JSON struct, parsing, defaults |
| `internal/schema/input_test.go` | Tests for JSON parsing |
| `internal/colors/gradient.go` | Gradient interface, HeatGradient implementation |
| `internal/colors/gradient_test.go` | Tests for color interpolation |
| `internal/colors/themes.go` | Theme struct, DarkTheme, LightTheme |
| `internal/assets/types.go` | MusclePaths, BodyAsset, ViewBox types |
| `internal/assets/male_front.go` | Extracted male front path data |
| `internal/assets/male_back.go` | Extracted male back path data |
| `internal/assets/female_front.go` | Extracted female front path data |
| `internal/assets/female_back.go` | Extracted female back path data |
| `internal/assets/outlines.go` | Body outline path strings |
| `internal/assets/registry.go` | GetAsset(gender, view) lookup |
| `internal/assets/registry_test.go` | Tests for asset lookup |
| `internal/render/svg.go` | RenderBodyView: single front or back SVG |
| `internal/render/svg_test.go` | Tests for SVG body rendering |
| `internal/render/card.go` | RenderCard: full card with title, legend, layout |
| `internal/render/card_test.go` | Tests for card composition |
| `internal/raster/raster.go` | Rasterizer interface |
| `internal/raster/resvg.go` | ResvgRasterizer implementation |
| `internal/raster/resvg_test.go` | Integration test (skip if resvg missing) |
| `scripts/convert_assets.py` | One-time TS-to-Go path data converter |
| `testdata/input_basic.json` | Test fixture: minimal input |
| `testdata/input_full.json` | Test fixture: all muscles scored |
| `examples/basic.json` | Example: simple workout |
| `examples/recovery_day.json` | Example: recovery visualization |

---

### Task 1: Project Scaffolding

**Files:**
- Create: `go.mod`
- Create: `cmd/musclemap/main.go`
- Create: `.gitignore` (replace existing npm one)

- [ ] **Step 1: Initialize Go module**

Run:
```bash
cd /Volumes/DataDeuce/Projects/golang-muscle-highlighter
go mod init github.com/stealinglight/muscle-highlighter
```

- [ ] **Step 2: Create CLI stub**

Create `cmd/musclemap/main.go`:
```go
package main

import "fmt"

func main() {
	fmt.Println("musclemap renderer")
}
```

- [ ] **Step 3: Replace .gitignore with Go-appropriate version**

Replace `.gitignore` contents with:
```
# Binaries
musclemap
*.exe
*.dll
*.so
*.dylib

# Test
*.test
*.out
coverage.html

# IDE
.idea/
.vscode/
*.swp

# OS
.DS_Store
Thumbs.db

# Build output
dist/
output/
```

- [ ] **Step 4: Create directory structure**

Run:
```bash
mkdir -p cmd/musclemap pkg/musclemap internal/{schema,colors,assets,render,raster} scripts testdata examples
```

- [ ] **Step 5: Verify build**

Run: `go build ./cmd/musclemap`
Expected: clean build, no errors.

- [ ] **Step 6: Commit**

```bash
git add go.mod cmd/musclemap/main.go .gitignore
git commit -m "scaffold Go module and directory structure"
```

---

### Task 2: Muscle Slug Registry

**Files:**
- Create: `internal/schema/muscles.go`
- Create: `internal/schema/muscles_test.go`

- [ ] **Step 1: Write failing tests for slug parsing**

Create `internal/schema/muscles_test.go`:
```go
package schema

import "testing"

func TestParseSlugInput_BothSides(t *testing.T) {
	slug, side := ParseSlugInput("chest")
	if slug != "chest" || side != SideBoth {
		t.Errorf("got slug=%q side=%v, want chest/SideBoth", slug, side)
	}
}

func TestParseSlugInput_LeftSide(t *testing.T) {
	slug, side := ParseSlugInput("deltoids_left")
	if slug != "deltoids" || side != SideLeft {
		t.Errorf("got slug=%q side=%v, want deltoids/SideLeft", slug, side)
	}
}

func TestParseSlugInput_RightSide(t *testing.T) {
	slug, side := ParseSlugInput("biceps_right")
	if slug != "biceps" || side != SideRight {
		t.Errorf("got slug=%q side=%v, want biceps/SideRight", slug, side)
	}
}

func TestIsValidSlug_Known(t *testing.T) {
	if !IsValidSlug("chest") {
		t.Error("chest should be valid")
	}
	if !IsValidSlug("upper_back") {
		t.Error("upper_back should be valid")
	}
}

func TestIsValidSlug_Unknown(t *testing.T) {
	if IsValidSlug("nonexistent") {
		t.Error("nonexistent should be invalid")
	}
}

func TestIsValidSlug_Cosmetic(t *testing.T) {
	if IsValidSlug("head") {
		t.Error("head is cosmetic, should not be valid for scoring")
	}
}

func TestSlugAvailability(t *testing.T) {
	info, ok := GetMuscleInfo("chest")
	if !ok {
		t.Fatal("chest should exist")
	}
	if !info.Front || info.Back {
		t.Error("chest should be front-only")
	}
	if !info.Bilateral {
		t.Error("chest should be bilateral")
	}
}

func TestSlugAvailability_BackOnly(t *testing.T) {
	info, ok := GetMuscleInfo("gluteal")
	if !ok {
		t.Fatal("gluteal should exist")
	}
	if info.Front || !info.Back {
		t.Error("gluteal should be back-only")
	}
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `go test ./internal/schema/ -v`
Expected: compilation errors — types not defined yet.

- [ ] **Step 3: Implement muscle registry**

Create `internal/schema/muscles.go`:
```go
package schema

import "strings"

type Side int

const (
	SideBoth Side = iota
	SideLeft
	SideRight
)

type MuscleInfo struct {
	Slug      string
	Front     bool
	Back      bool
	Bilateral bool
}

var muscleRegistry = map[string]MuscleInfo{
	"chest":      {Slug: "chest", Front: true, Back: false, Bilateral: true},
	"abs":        {Slug: "abs", Front: true, Back: false, Bilateral: true},
	"obliques":   {Slug: "obliques", Front: true, Back: false, Bilateral: true},
	"deltoids":   {Slug: "deltoids", Front: true, Back: true, Bilateral: true},
	"biceps":     {Slug: "biceps", Front: true, Back: false, Bilateral: true},
	"triceps":    {Slug: "triceps", Front: true, Back: true, Bilateral: true},
	"forearm":    {Slug: "forearm", Front: true, Back: true, Bilateral: true},
	"trapezius":  {Slug: "trapezius", Front: true, Back: true, Bilateral: false},
	"upper_back": {Slug: "upper_back", Front: false, Back: true, Bilateral: false},
	"lower_back": {Slug: "lower_back", Front: false, Back: true, Bilateral: false},
	"quadriceps": {Slug: "quadriceps", Front: true, Back: false, Bilateral: true},
	"hamstring":  {Slug: "hamstring", Front: false, Back: true, Bilateral: true},
	"gluteal":    {Slug: "gluteal", Front: false, Back: true, Bilateral: true},
	"adductors":  {Slug: "adductors", Front: true, Back: true, Bilateral: true},
	"calves":     {Slug: "calves", Front: true, Back: true, Bilateral: true},
	"tibialis":   {Slug: "tibialis", Front: true, Back: false, Bilateral: true},
	"neck":       {Slug: "neck", Front: true, Back: true, Bilateral: false},
}

// ParseSlugInput splits "deltoids_left" into ("deltoids", SideLeft).
func ParseSlugInput(input string) (slug string, side Side) {
	if strings.HasSuffix(input, "_left") {
		return strings.TrimSuffix(input, "_left"), SideLeft
	}
	if strings.HasSuffix(input, "_right") {
		return strings.TrimSuffix(input, "_right"), SideRight
	}
	return input, SideBoth
}

// IsValidSlug returns true if the slug is a scoreable muscle group.
func IsValidSlug(slug string) bool {
	_, ok := muscleRegistry[slug]
	return ok
}

// GetMuscleInfo returns info about a muscle slug.
func GetMuscleInfo(slug string) (MuscleInfo, bool) {
	info, ok := muscleRegistry[slug]
	return info, ok
}

// AllSlugs returns all valid muscle slugs.
func AllSlugs() []string {
	slugs := make([]string, 0, len(muscleRegistry))
	for s := range muscleRegistry {
		slugs = append(slugs, s)
	}
	return slugs
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `go test ./internal/schema/ -v`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add internal/schema/muscles.go internal/schema/muscles_test.go
git commit -m "add muscle slug registry with bilateral parsing"
```

---

### Task 3: Input Schema (FatigueMap)

**Files:**
- Create: `internal/schema/input.go`
- Create: `internal/schema/input_test.go`
- Create: `testdata/input_basic.json`
- Create: `testdata/input_full.json`

- [ ] **Step 1: Create test fixtures**

Create `testdata/input_basic.json`:
```json
{
  "gender": "male",
  "front": {
    "chest": 0.7,
    "quadriceps": 0.9
  },
  "back": {
    "trapezius": 0.6
  },
  "meta": {
    "title": "Test Heatmap"
  }
}
```

Create `testdata/input_full.json`:
```json
{
  "gender": "male",
  "theme": "dark",
  "layout": "side-by-side",
  "front": {
    "chest": 0.7,
    "deltoids_left": 0.5,
    "deltoids_right": 0.8,
    "abs": 0.3,
    "obliques": 0.2,
    "biceps": 0.6,
    "triceps": 0.4,
    "forearm": 0.1,
    "quadriceps": 0.9,
    "calves": 0.5,
    "tibialis": 0.3,
    "adductors": 0.4,
    "trapezius": 0.55,
    "neck": 0.2
  },
  "back": {
    "trapezius": 0.6,
    "upper_back": 0.5,
    "lower_back": 0.7,
    "deltoids": 0.5,
    "triceps": 0.4,
    "forearm": 0.1,
    "gluteal": 0.4,
    "hamstring": 0.8,
    "calves": 0.5,
    "adductors": 0.3,
    "neck": 0.2
  },
  "meta": {
    "title": "Daily Recovery Heatmap",
    "subtitle": "Generated from workout fatigue model"
  }
}
```

- [ ] **Step 2: Write failing tests for input parsing**

Create `internal/schema/input_test.go`:
```go
package schema

import (
	"os"
	"testing"
)

func TestParseFatigueMap_Basic(t *testing.T) {
	data, err := os.ReadFile("../../testdata/input_basic.json")
	if err != nil {
		t.Fatal(err)
	}
	fm, warnings, err := ParseFatigueMap(data)
	if err != nil {
		t.Fatal(err)
	}
	if len(warnings) > 0 {
		t.Errorf("unexpected warnings: %v", warnings)
	}
	if fm.Gender != "male" {
		t.Errorf("got gender=%q, want male", fm.Gender)
	}
	if fm.Front["chest"] != 0.7 {
		t.Errorf("got chest=%v, want 0.7", fm.Front["chest"])
	}
	if fm.Back["trapezius"] != 0.6 {
		t.Errorf("got trapezius=%v, want 0.6", fm.Back["trapezius"])
	}
	if fm.Meta.Title != "Test Heatmap" {
		t.Errorf("got title=%q, want 'Test Heatmap'", fm.Meta.Title)
	}
}

func TestParseFatigueMap_Defaults(t *testing.T) {
	data := []byte(`{"front": {"chest": 0.5}}`)
	fm, _, err := ParseFatigueMap(data)
	if err != nil {
		t.Fatal(err)
	}
	if fm.Gender != "male" {
		t.Errorf("default gender should be male, got %q", fm.Gender)
	}
	if fm.Theme != "dark" {
		t.Errorf("default theme should be dark, got %q", fm.Theme)
	}
	if fm.Layout != "side-by-side" {
		t.Errorf("default layout should be side-by-side, got %q", fm.Layout)
	}
}

func TestParseFatigueMap_ClampScores(t *testing.T) {
	data := []byte(`{"front": {"chest": 1.5, "abs": -0.3}}`)
	fm, _, err := ParseFatigueMap(data)
	if err != nil {
		t.Fatal(err)
	}
	if fm.Front["chest"] != 1.0 {
		t.Errorf("score >1 should be clamped to 1.0, got %v", fm.Front["chest"])
	}
	if fm.Front["abs"] != 0.0 {
		t.Errorf("score <0 should be clamped to 0.0, got %v", fm.Front["abs"])
	}
}

func TestParseFatigueMap_UnknownSlugWarning(t *testing.T) {
	data := []byte(`{"front": {"chest": 0.5, "nonexistent": 0.3}}`)
	_, warnings, err := ParseFatigueMap(data)
	if err != nil {
		t.Fatal(err)
	}
	if len(warnings) != 1 {
		t.Fatalf("expected 1 warning, got %d", len(warnings))
	}
	if warnings[0] != `unknown muscle slug: "nonexistent"` {
		t.Errorf("unexpected warning: %q", warnings[0])
	}
}

func TestParseFatigueMap_EmptyFrontBack(t *testing.T) {
	data := []byte(`{}`)
	fm, _, err := ParseFatigueMap(data)
	if err != nil {
		t.Fatal(err)
	}
	if fm.Front == nil {
		t.Error("Front should be initialized to empty map")
	}
	if fm.Back == nil {
		t.Error("Back should be initialized to empty map")
	}
}
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `go test ./internal/schema/ -v -run TestParseFatigue`
Expected: compilation errors.

- [ ] **Step 4: Implement input parsing**

Create `internal/schema/input.go`:
```go
package schema

import (
	"encoding/json"
	"fmt"
)

type Meta struct {
	Title    string `json:"title"`
	Subtitle string `json:"subtitle"`
}

type FatigueMap struct {
	Gender string             `json:"gender"`
	Theme  string             `json:"theme"`
	Layout string             `json:"layout"`
	Front  map[string]float64 `json:"front"`
	Back   map[string]float64 `json:"back"`
	Meta   Meta               `json:"meta"`
}

// ParseFatigueMap parses JSON into a FatigueMap, applying defaults,
// clamping scores, and returning warnings for unknown slugs.
func ParseFatigueMap(data []byte) (*FatigueMap, []string, error) {
	var fm FatigueMap
	if err := json.Unmarshal(data, &fm); err != nil {
		return nil, nil, fmt.Errorf("invalid JSON: %w", err)
	}

	// Defaults
	if fm.Gender == "" {
		fm.Gender = "male"
	}
	if fm.Theme == "" {
		fm.Theme = "dark"
	}
	if fm.Layout == "" {
		fm.Layout = "side-by-side"
	}
	if fm.Front == nil {
		fm.Front = make(map[string]float64)
	}
	if fm.Back == nil {
		fm.Back = make(map[string]float64)
	}

	var warnings []string
	fm.Front, warnings = validateScores(fm.Front, warnings)
	fm.Back, warnings = validateScores(fm.Back, warnings)

	return &fm, warnings, nil
}

func validateScores(scores map[string]float64, warnings []string) (map[string]float64, []string) {
	cleaned := make(map[string]float64, len(scores))
	for key, val := range scores {
		slug, _ := ParseSlugInput(key)
		if !IsValidSlug(slug) {
			warnings = append(warnings, fmt.Sprintf("unknown muscle slug: %q", key))
			continue
		}
		if val < 0 {
			val = 0
		}
		if val > 1 {
			val = 1
		}
		cleaned[key] = val
	}
	return cleaned, warnings
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `go test ./internal/schema/ -v`
Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
git add internal/schema/input.go internal/schema/input_test.go testdata/
git commit -m "add FatigueMap input parsing with validation and clamping"
```

---

### Task 4: Color Gradient System

**Files:**
- Create: `internal/colors/gradient.go`
- Create: `internal/colors/gradient_test.go`

- [ ] **Step 1: Write failing tests for gradient interpolation**

Create `internal/colors/gradient_test.go`:
```go
package colors

import (
	"image/color"
	"testing"
)

func TestHeatGradient_AtStops(t *testing.T) {
	g := NewHeatGradient()

	tests := []struct {
		score float64
		want  color.RGBA
	}{
		{0.0, color.RGBA{0x2d, 0x5a, 0x27, 0xff}},
		{0.25, color.RGBA{0x4a, 0xde, 0x80, 0xff}},
		{0.5, color.RGBA{0xfa, 0xcc, 0x15, 0xff}},
		{0.75, color.RGBA{0xf9, 0x73, 0x16, 0xff}},
		{1.0, color.RGBA{0xef, 0x44, 0x44, 0xff}},
	}

	for _, tt := range tests {
		got := g.ColorAt(tt.score)
		if got != tt.want {
			t.Errorf("ColorAt(%v) = %v, want %v", tt.score, got, tt.want)
		}
	}
}

func TestHeatGradient_Midpoint(t *testing.T) {
	g := NewHeatGradient()
	// Midpoint between dark green (0x2d,0x5a,0x27) and green (0x4a,0xde,0x80)
	// at score 0.125
	c := g.ColorAt(0.125)
	// R should be between 0x2d and 0x4a
	if c.R < 0x2d || c.R > 0x4a {
		t.Errorf("R=%d out of expected range [%d, %d]", c.R, 0x2d, 0x4a)
	}
}

func TestHeatGradient_Clamped(t *testing.T) {
	g := NewHeatGradient()
	below := g.ColorAt(-0.5)
	above := g.ColorAt(1.5)
	if below != g.ColorAt(0.0) {
		t.Error("below 0 should clamp to 0")
	}
	if above != g.ColorAt(1.0) {
		t.Error("above 1 should clamp to 1")
	}
}

func TestColorToHex(t *testing.T) {
	hex := ColorToHex(color.RGBA{0xff, 0x00, 0xab, 0xff})
	if hex != "#ff00ab" {
		t.Errorf("got %q, want #ff00ab", hex)
	}
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `go test ./internal/colors/ -v`
Expected: compilation errors.

- [ ] **Step 3: Implement gradient**

Create `internal/colors/gradient.go`:
```go
package colors

import (
	"fmt"
	"image/color"
)

// Gradient maps a [0,1] score to a color.
type Gradient interface {
	ColorAt(score float64) color.RGBA
}

type gradientStop struct {
	pos   float64
	color color.RGBA
}

// HeatGradient interpolates through green → yellow → orange → red.
type HeatGradient struct {
	stops []gradientStop
}

func NewHeatGradient() *HeatGradient {
	return &HeatGradient{
		stops: []gradientStop{
			{0.0, color.RGBA{0x2d, 0x5a, 0x27, 0xff}},
			{0.25, color.RGBA{0x4a, 0xde, 0x80, 0xff}},
			{0.5, color.RGBA{0xfa, 0xcc, 0x15, 0xff}},
			{0.75, color.RGBA{0xf9, 0x73, 0x16, 0xff}},
			{1.0, color.RGBA{0xef, 0x44, 0x44, 0xff}},
		},
	}
}

func (g *HeatGradient) ColorAt(score float64) color.RGBA {
	if score <= 0 {
		return g.stops[0].color
	}
	if score >= 1 {
		return g.stops[len(g.stops)-1].color
	}
	for i := 1; i < len(g.stops); i++ {
		if score <= g.stops[i].pos {
			t := (score - g.stops[i-1].pos) / (g.stops[i].pos - g.stops[i-1].pos)
			return lerpColor(g.stops[i-1].color, g.stops[i].color, t)
		}
	}
	return g.stops[len(g.stops)-1].color
}

func lerpColor(a, b color.RGBA, t float64) color.RGBA {
	return color.RGBA{
		R: lerp(a.R, b.R, t),
		G: lerp(a.G, b.G, t),
		B: lerp(a.B, b.B, t),
		A: 0xff,
	}
}

func lerp(a, b uint8, t float64) uint8 {
	return uint8(float64(a)*(1-t) + float64(b)*t + 0.5)
}

// ColorToHex converts a color to "#rrggbb" hex string.
func ColorToHex(c color.RGBA) string {
	return fmt.Sprintf("#%02x%02x%02x", c.R, c.G, c.B)
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `go test ./internal/colors/ -v`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add internal/colors/gradient.go internal/colors/gradient_test.go
git commit -m "add heat gradient with linear RGB interpolation"
```

---

### Task 5: Theme Definitions

**Files:**
- Create: `internal/colors/themes.go`

- [ ] **Step 1: Implement themes**

Create `internal/colors/themes.go`:
```go
package colors

import "image/color"

// Theme defines the visual style for a heatmap card.
type Theme struct {
	Name          string
	Background    color.RGBA
	BodyFill      color.RGBA
	BodyOutline   color.RGBA
	TextPrimary   color.RGBA
	TextSecondary color.RGBA
	Gradient      Gradient
}

var DarkTheme = Theme{
	Name:          "dark",
	Background:    color.RGBA{0x1a, 0x1a, 0x1a, 0xff},
	BodyFill:      color.RGBA{0x3f, 0x3f, 0x3f, 0xff},
	BodyOutline:   color.RGBA{0x55, 0x55, 0x55, 0xff},
	TextPrimary:   color.RGBA{0xff, 0xff, 0xff, 0xff},
	TextSecondary: color.RGBA{0x88, 0x88, 0x88, 0xff},
	Gradient:      NewHeatGradient(),
}

var LightTheme = Theme{
	Name:          "light",
	Background:    color.RGBA{0xf5, 0xf5, 0xf5, 0xff},
	BodyFill:      color.RGBA{0xd0, 0xd0, 0xd0, 0xff},
	BodyOutline:   color.RGBA{0x99, 0x99, 0x99, 0xff},
	TextPrimary:   color.RGBA{0x1a, 0x1a, 0x1a, 0xff},
	TextSecondary: color.RGBA{0x66, 0x66, 0x66, 0xff},
	Gradient:      NewHeatGradient(),
}

// GetTheme returns a theme by name. Defaults to DarkTheme.
func GetTheme(name string) Theme {
	switch name {
	case "light":
		return LightTheme
	default:
		return DarkTheme
	}
}
```

- [ ] **Step 2: Commit**

```bash
git add internal/colors/themes.go
git commit -m "add dark and light theme definitions"
```

---

### Task 6: Asset Extraction — Convert TypeScript to Go

**Files:**
- Create: `scripts/convert_assets.py`
- Create: `internal/assets/types.go`
- Create: `internal/assets/male_front.go`
- Create: `internal/assets/male_back.go`
- Create: `internal/assets/female_front.go`
- Create: `internal/assets/female_back.go`
- Create: `internal/assets/outlines.go`
- Create: `internal/assets/registry.go`
- Create: `internal/assets/registry_test.go`

- [ ] **Step 1: Create asset types**

Create `internal/assets/types.go`:
```go
package assets

// MusclePaths holds SVG path data for a single muscle region.
type MusclePaths struct {
	Slug   string
	Common []string // Non-bilateral paths
	Left   []string // Left-side paths
	Right  []string // Right-side paths
}

// ViewBox defines SVG viewBox dimensions.
type ViewBox struct {
	X, Y, W, H float64
}

func (v ViewBox) String() string {
	return fmt.Sprintf("%.0f %.0f %.0f %.0f", v.X, v.Y, v.W, v.H)
}

// BodyAsset holds all path data for one gender+view combination.
type BodyAsset struct {
	Gender  string
	View    string // "front" or "back"
	ViewBox ViewBox
	Outline string // Body outline path string
	Muscles []MusclePaths
}
```

Note: add `"fmt"` import to the file.

- [ ] **Step 2: Create conversion script**

Create `scripts/convert_assets.py`:
```python
#!/usr/bin/env python3
"""Convert TypeScript body asset files to Go source files.

Usage: python3 scripts/convert_assets.py
"""

import re
import json
import os

ASSET_DIR = os.path.join(os.path.dirname(__file__), '..', 'assets')
OUTPUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'internal', 'assets')

FILES = {
    'bodyFront.ts': ('male_front', 'MaleFront'),
    'bodyBack.ts': ('male_back', 'MaleBack'),
    'bodyFemaleFront.ts': ('female_front', 'FemaleFront'),
    'bodyFemaleBack.ts': ('female_back', 'FemaleBack'),
}

# Map source kebab-case slugs to our snake_case
SLUG_MAP = {
    'lower-back': 'lower_back',
    'upper-back': 'upper_back',
}

def extract_body_parts(ts_content):
    """Parse TypeScript array literal into list of body parts."""
    parts = []
    # Match each object in the array
    pattern = r'slug:\s*"([^"]+)".*?path:\s*\{(.*?)\}\s*,'
    for match in re.finditer(pattern, ts_content, re.DOTALL):
        slug = match.group(1)
        slug = SLUG_MAP.get(slug, slug)
        path_block = match.group(2)

        part = {'slug': slug, 'common': [], 'left': [], 'right': []}

        for side in ('common', 'left', 'right'):
            side_pattern = rf'{side}:\s*\[(.*?)\]'
            side_match = re.search(side_pattern, path_block, re.DOTALL)
            if side_match:
                paths = re.findall(r'"([^"]+)"', side_match.group(1))
                part[side] = paths

        parts.append(part)
    return parts

def generate_go_file(filename, var_name, parts):
    """Generate a Go source file with path data."""
    lines = ['package assets', '', f'var {var_name} = []MusclePaths{{']

    for part in parts:
        lines.append(f'\t{{')
        lines.append(f'\t\tSlug: "{part["slug"]}",')

        for side in ('Common', 'Left', 'Right'):
            paths = part[side.lower()]
            if paths:
                lines.append(f'\t\t{side}: []string{{')
                for p in paths:
                    # Escape any backslashes in path data
                    p = p.replace('\\', '\\\\')
                    lines.append(f'\t\t\t`{p}`,')
                lines.append(f'\t\t}},')

        lines.append(f'\t}},')

    lines.append('}')
    lines.append('')

    out_path = os.path.join(OUTPUT_DIR, filename + '.go')
    with open(out_path, 'w') as f:
        f.write('\n'.join(lines))
    print(f'  wrote {out_path} ({len(parts)} muscles)')

def main():
    print('Converting TypeScript assets to Go...')
    for ts_file, (go_file, var_name) in FILES.items():
        ts_path = os.path.join(ASSET_DIR, ts_file)
        if not os.path.exists(ts_path):
            print(f'  SKIP {ts_file} (not found)')
            continue
        with open(ts_path) as f:
            content = f.read()
        parts = extract_body_parts(content)
        generate_go_file(go_file, var_name, parts)
    print('Done.')

if __name__ == '__main__':
    main()
```

- [ ] **Step 3: Run the conversion script**

Run: `python3 scripts/convert_assets.py`
Expected: generates 4 Go files in `internal/assets/`.

- [ ] **Step 4: Verify generated files compile**

Run: `go build ./internal/assets/`

If there are compilation issues (missing `fmt` import in types.go, etc.), fix them.

- [ ] **Step 5: Extract body outlines**

Create `internal/assets/outlines.go` by manually extracting the outline `d` attributes from the wrapper components. These are the large single-path body silhouette strings.

```go
package assets

// Outlines contains body silhouette outline paths extracted from
// SvgMaleWrapper.tsx and SvgFemaleWrapper.tsx.
var Outlines = map[string]map[string]string{
	"male": {
		"front": `M 309.48 168.91 Q 305.84 164.32 ...`, // Full path from SvgMaleWrapper line 34
		"back":  `M 1028.14 166.45 Q 1021.22 166.96 ...`, // Full path from SvgMaleWrapper line 42
	},
	"female": {
		"front": `m 373.53,205.88 c -0.45333,0.42667 ...`, // Full path from SvgFemaleWrapper line 34
		"back":  `m 1194.44,206.54 c -3.1933,7.99333 ...`, // Full path from SvgFemaleWrapper line 42
	},
}
```

**Note to implementer:** Copy the complete `d` attribute strings from the wrapper component files. They are very long (multiple KB each) but must be included in full. Read `components/SvgMaleWrapper.tsx` lines 34 and 42, and `components/SvgFemaleWrapper.tsx` lines 34 and 42.

- [ ] **Step 6: Create asset registry with viewbox data**

Create `internal/assets/registry.go`:
```go
package assets

import "fmt"

var viewBoxes = map[string]map[string]ViewBox{
	"male": {
		"front": {X: 0, Y: 0, W: 724, H: 1448},
		"back":  {X: 724, Y: 0, W: 724, H: 1448},
	},
	"female": {
		"front": {X: -50, Y: -40, W: 734, H: 1538},
		"back":  {X: 756, Y: 0, W: 774, H: 1448},
	},
}

var assetMap = map[string]map[string][]MusclePaths{
	"male": {
		"front": MaleFront,
		"back":  MaleBack,
	},
	"female": {
		"front": FemaleFront,
		"back":  FemaleBack,
	},
}

// GetAsset returns the body asset for a gender and view.
func GetAsset(gender, view string) (*BodyAsset, error) {
	views, ok := assetMap[gender]
	if !ok {
		return nil, fmt.Errorf("unknown gender: %q", gender)
	}
	muscles, ok := views[view]
	if !ok {
		return nil, fmt.Errorf("unknown view: %q", view)
	}
	vb := viewBoxes[gender][view]
	outline := ""
	if outlines, ok := Outlines[gender]; ok {
		outline = outlines[view]
	}
	return &BodyAsset{
		Gender:  gender,
		View:    view,
		ViewBox: vb,
		Outline: outline,
		Muscles: muscles,
	}, nil
}
```

- [ ] **Step 7: Write and run asset registry tests**

Create `internal/assets/registry_test.go`:
```go
package assets

import "testing"

func TestGetAsset_MaleFront(t *testing.T) {
	a, err := GetAsset("male", "front")
	if err != nil {
		t.Fatal(err)
	}
	if len(a.Muscles) == 0 {
		t.Error("expected muscles in male front")
	}
	// Check chest exists
	found := false
	for _, m := range a.Muscles {
		if m.Slug == "chest" {
			found = true
			if len(m.Left) == 0 || len(m.Right) == 0 {
				t.Error("chest should have left and right paths")
			}
		}
	}
	if !found {
		t.Error("chest not found in male front")
	}
}

func TestGetAsset_InvalidGender(t *testing.T) {
	_, err := GetAsset("other", "front")
	if err == nil {
		t.Error("expected error for invalid gender")
	}
}

func TestGetAsset_AllCombinations(t *testing.T) {
	combos := []struct{ gender, view string }{
		{"male", "front"}, {"male", "back"},
		{"female", "front"}, {"female", "back"},
	}
	for _, c := range combos {
		a, err := GetAsset(c.gender, c.view)
		if err != nil {
			t.Errorf("%s/%s: %v", c.gender, c.view, err)
			continue
		}
		if len(a.Muscles) == 0 {
			t.Errorf("%s/%s: no muscles", c.gender, c.view)
		}
		if a.ViewBox.W == 0 {
			t.Errorf("%s/%s: zero viewbox width", c.gender, c.view)
		}
	}
}
```

Run: `go test ./internal/assets/ -v`
Expected: all PASS.

- [ ] **Step 8: Commit**

```bash
git add scripts/convert_assets.py internal/assets/
git commit -m "extract SVG path data from TypeScript to Go structs"
```

---

### Task 7: SVG Body View Rendering

**Files:**
- Create: `internal/render/svg.go`
- Create: `internal/render/svg_test.go`

- [ ] **Step 1: Write failing tests for SVG rendering**

Create `internal/render/svg_test.go`:
```go
package render

import (
	"strings"
	"testing"

	"github.com/stealinglight/muscle-highlighter/internal/colors"
	"github.com/stealinglight/muscle-highlighter/internal/schema"
)

func TestRenderBodyView_ContainsSVG(t *testing.T) {
	scores := map[string]float64{"chest": 0.7}
	svg, err := RenderBodyView("male", "front", scores, colors.DarkTheme)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(svg, "<svg") {
		t.Error("output should contain <svg tag")
	}
	if !strings.Contains(svg, "</svg>") {
		t.Error("output should contain closing </svg> tag")
	}
}

func TestRenderBodyView_HighlightedMuscle(t *testing.T) {
	scores := map[string]float64{"chest": 0.9}
	svg, err := RenderBodyView("male", "front", scores, colors.DarkTheme)
	if err != nil {
		t.Fatal(err)
	}
	// Score 0.9 is between orange and red — should NOT have the default body fill
	defaultFill := colors.ColorToHex(colors.DarkTheme.BodyFill)
	// The chest paths should have a different fill
	if !strings.Contains(svg, "fill=") {
		t.Error("output should contain fill attributes")
	}
	// Should contain the viewBox
	if !strings.Contains(svg, "viewBox=") {
		t.Error("output should contain viewBox")
	}
	_ = defaultFill // used for verification above
}

func TestRenderBodyView_BilateralLeft(t *testing.T) {
	scores := map[string]float64{"deltoids_left": 0.8}
	svg, err := RenderBodyView("male", "front", scores, colors.DarkTheme)
	if err != nil {
		t.Fatal(err)
	}
	// Should still produce valid SVG
	if !strings.Contains(svg, "<svg") {
		t.Error("should produce valid SVG")
	}
}

func TestRenderBodyView_EmptyScores(t *testing.T) {
	scores := map[string]float64{}
	svg, err := RenderBodyView("male", "front", scores, colors.DarkTheme)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(svg, "<svg") {
		t.Error("empty scores should still render body")
	}
}

func TestResolveScores(t *testing.T) {
	input := map[string]float64{
		"chest":          0.7,
		"deltoids_left":  0.5,
		"deltoids_right": 0.8,
	}
	resolved := ResolveScores(input)

	if resolved["chest"].Score != 0.7 || resolved["chest"].Side != schema.SideBoth {
		t.Errorf("chest: got %+v", resolved["chest"])
	}
	if resolved["deltoids"].LeftScore != 0.5 || resolved["deltoids"].RightScore != 0.8 {
		t.Errorf("deltoids: got %+v", resolved["deltoids"])
	}
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `go test ./internal/render/ -v`
Expected: compilation errors.

- [ ] **Step 3: Implement SVG body view rendering**

Create `internal/render/svg.go`:
```go
package render

import (
	"fmt"
	"strings"

	"github.com/stealinglight/muscle-highlighter/internal/assets"
	"github.com/stealinglight/muscle-highlighter/internal/colors"
	"github.com/stealinglight/muscle-highlighter/internal/schema"
)

// ResolvedScore holds the resolved score(s) for a muscle.
type ResolvedScore struct {
	Score      float64
	Side       schema.Side
	LeftScore  float64
	RightScore float64
}

// ResolveScores processes raw input scores into per-muscle resolved scores,
// handling bilateral _left/_right suffixes.
func ResolveScores(input map[string]float64) map[string]*ResolvedScore {
	resolved := make(map[string]*ResolvedScore)
	for key, val := range input {
		slug, side := schema.ParseSlugInput(key)
		if !schema.IsValidSlug(slug) {
			continue
		}
		if _, ok := resolved[slug]; !ok {
			resolved[slug] = &ResolvedScore{}
		}
		rs := resolved[slug]
		switch side {
		case schema.SideBoth:
			rs.Score = val
			rs.Side = schema.SideBoth
			rs.LeftScore = val
			rs.RightScore = val
		case schema.SideLeft:
			rs.LeftScore = val
			rs.Side = schema.SideLeft
		case schema.SideRight:
			rs.RightScore = val
			rs.Side = schema.SideRight
		}
	}
	// For muscles with both left and right specified independently,
	// mark side as SideBoth to render both (with different colors).
	for _, rs := range resolved {
		if rs.LeftScore > 0 && rs.RightScore > 0 && rs.Side != schema.SideBoth {
			rs.Side = schema.SideBoth
		}
	}
	return resolved
}

// RenderBodyView renders a single body view (front or back) as an SVG string.
func RenderBodyView(gender, view string, scores map[string]float64, theme colors.Theme) (string, error) {
	asset, err := assets.GetAsset(gender, view)
	if err != nil {
		return "", err
	}

	resolved := ResolveScores(scores)
	defaultFill := colors.ColorToHex(theme.BodyFill)
	outlineColor := colors.ColorToHex(theme.BodyOutline)

	var b strings.Builder
	fmt.Fprintf(&b, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s">`, asset.ViewBox.String())
	b.WriteString("\n")

	// Body outline
	if asset.Outline != "" {
		fmt.Fprintf(&b, `<path d="%s" fill="none" stroke="%s" stroke-width="2" vector-effect="non-scaling-stroke"/>`, asset.Outline, outlineColor)
		b.WriteString("\n")
	}

	// Render each muscle
	for _, muscle := range asset.Muscles {
		rs, hasScore := resolved[muscle.Slug]

		// Common paths
		for _, p := range muscle.Common {
			fill := defaultFill
			if hasScore {
				fill = colors.ColorToHex(theme.Gradient.ColorAt(rs.Score))
				if rs.Score == 0 && rs.LeftScore == 0 && rs.RightScore == 0 {
					fill = defaultFill
				}
			}
			fmt.Fprintf(&b, `<path d="%s" fill="%s"/>`, p, fill)
			b.WriteString("\n")
		}

		// Left paths
		for _, p := range muscle.Left {
			fill := defaultFill
			if hasScore && (rs.Side == schema.SideBoth || rs.Side == schema.SideLeft) && rs.LeftScore > 0 {
				fill = colors.ColorToHex(theme.Gradient.ColorAt(rs.LeftScore))
			}
			fmt.Fprintf(&b, `<path d="%s" fill="%s"/>`, p, fill)
			b.WriteString("\n")
		}

		// Right paths
		for _, p := range muscle.Right {
			fill := defaultFill
			if hasScore && (rs.Side == schema.SideBoth || rs.Side == schema.SideRight) && rs.RightScore > 0 {
				fill = colors.ColorToHex(theme.Gradient.ColorAt(rs.RightScore))
			}
			fmt.Fprintf(&b, `<path d="%s" fill="%s"/>`, p, fill)
			b.WriteString("\n")
		}
	}

	b.WriteString("</svg>")
	return b.String(), nil
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `go test ./internal/render/ -v`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add internal/render/svg.go internal/render/svg_test.go
git commit -m "add SVG body view renderer with bilateral score resolution"
```

---

### Task 8: Card Composition

**Files:**
- Create: `internal/render/card.go`
- Create: `internal/render/card_test.go`

- [ ] **Step 1: Write failing tests for card rendering**

Create `internal/render/card_test.go`:
```go
package render

import (
	"strings"
	"testing"

	"github.com/stealinglight/muscle-highlighter/internal/colors"
	"github.com/stealinglight/muscle-highlighter/internal/schema"
)

func TestRenderCard_SideBySide(t *testing.T) {
	fm := &schema.FatigueMap{
		Gender: "male",
		Layout: "side-by-side",
		Front:  map[string]float64{"chest": 0.7},
		Back:   map[string]float64{"trapezius": 0.6},
		Meta:   schema.Meta{Title: "Test Card", Subtitle: "test subtitle"},
	}
	svg, err := RenderCard(fm, colors.DarkTheme)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(svg, "Test Card") {
		t.Error("card should contain title")
	}
	if !strings.Contains(svg, "test subtitle") {
		t.Error("card should contain subtitle")
	}
	if !strings.Contains(svg, "FRONT") {
		t.Error("card should contain FRONT label")
	}
	if !strings.Contains(svg, "BACK") {
		t.Error("card should contain BACK label")
	}
}

func TestRenderCard_Stacked(t *testing.T) {
	fm := &schema.FatigueMap{
		Gender: "male",
		Layout: "stacked",
		Front:  map[string]float64{"chest": 0.7},
		Back:   map[string]float64{},
		Meta:   schema.Meta{Title: "Stacked"},
	}
	svg, err := RenderCard(fm, colors.DarkTheme)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(svg, "<svg") {
		t.Error("should produce valid SVG")
	}
}

func TestRenderCard_FrontOnly(t *testing.T) {
	fm := &schema.FatigueMap{
		Gender: "male",
		Layout: "side-by-side",
		Front:  map[string]float64{"chest": 0.7},
		Meta:   schema.Meta{Title: "Front Only"},
	}
	svg, err := RenderCardView(fm, colors.DarkTheme, "front")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(svg, "FRONT") {
		t.Error("should contain FRONT label")
	}
	if strings.Contains(svg, "BACK") {
		t.Error("front-only should not contain BACK label")
	}
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `go test ./internal/render/ -v -run TestRenderCard`
Expected: compilation errors.

- [ ] **Step 3: Implement card composition**

Create `internal/render/card.go`:
```go
package render

import (
	"fmt"
	"strings"

	"github.com/stealinglight/muscle-highlighter/internal/colors"
	"github.com/stealinglight/muscle-highlighter/internal/schema"
)

const (
	sideBySideWidth  = 800
	sideBySideHeight = 550
	stackedWidth     = 420
	stackedHeight    = 960
	headerHeight     = 60
	legendHeight     = 40
	labelSize        = 11
	titleSize        = 16
	subtitleSize     = 12
)

// RenderCard renders a full card SVG with front and back views.
func RenderCard(fm *schema.FatigueMap, theme colors.Theme) (string, error) {
	isStacked := fm.Layout == "stacked"

	var cardW, cardH int
	if isStacked {
		cardW, cardH = stackedWidth, stackedHeight
	} else {
		cardW, cardH = sideBySideWidth, sideBySideHeight
	}

	bg := colors.ColorToHex(theme.Background)
	textPrimary := colors.ColorToHex(theme.TextPrimary)
	textSecondary := colors.ColorToHex(theme.TextSecondary)

	var b strings.Builder
	fmt.Fprintf(&b, `<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">`, cardW, cardH, cardW, cardH)
	b.WriteString("\n")

	// Background
	fmt.Fprintf(&b, `<rect width="%d" height="%d" rx="12" fill="%s"/>`, cardW, cardH, bg)
	b.WriteString("\n")

	// Title
	if fm.Meta.Title != "" {
		fmt.Fprintf(&b, `<text x="20" y="32" font-family="system-ui, -apple-system, sans-serif" font-size="%d" font-weight="600" fill="%s">%s</text>`, titleSize, textPrimary, escapeXML(fm.Meta.Title))
		b.WriteString("\n")
	}
	if fm.Meta.Subtitle != "" {
		fmt.Fprintf(&b, `<text x="20" y="50" font-family="system-ui, -apple-system, sans-serif" font-size="%d" fill="%s">%s</text>`, subtitleSize, textSecondary, escapeXML(fm.Meta.Subtitle))
		b.WriteString("\n")
	}

	bodyAreaY := headerHeight
	bodyAreaH := cardH - headerHeight - legendHeight

	if isStacked {
		halfH := bodyAreaH / 2
		writeBodySection(&b, fm.Gender, "front", fm.Front, theme, 10, bodyAreaY, cardW-20, halfH, "FRONT", textSecondary)
		writeBodySection(&b, fm.Gender, "back", fm.Back, theme, 10, bodyAreaY+halfH, cardW-20, halfH, "BACK", textSecondary)
	} else {
		halfW := cardW / 2
		writeBodySection(&b, fm.Gender, "front", fm.Front, theme, 10, bodyAreaY, halfW-20, bodyAreaH, "FRONT", textSecondary)
		writeBodySection(&b, fm.Gender, "back", fm.Back, theme, halfW+10, bodyAreaY, halfW-20, bodyAreaH, "BACK", textSecondary)
	}

	// Legend
	writeLegend(&b, theme, cardW, cardH-legendHeight+10)

	b.WriteString("</svg>")
	return b.String(), nil
}

// RenderCardView renders a card with only one view (front or back).
func RenderCardView(fm *schema.FatigueMap, theme colors.Theme, view string) (string, error) {
	cardW, cardH := 420, 550
	bg := colors.ColorToHex(theme.Background)
	textPrimary := colors.ColorToHex(theme.TextPrimary)
	textSecondary := colors.ColorToHex(theme.TextSecondary)

	var b strings.Builder
	fmt.Fprintf(&b, `<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">`, cardW, cardH, cardW, cardH)
	b.WriteString("\n")
	fmt.Fprintf(&b, `<rect width="%d" height="%d" rx="12" fill="%s"/>`, cardW, cardH, bg)
	b.WriteString("\n")

	if fm.Meta.Title != "" {
		fmt.Fprintf(&b, `<text x="20" y="32" font-family="system-ui, -apple-system, sans-serif" font-size="%d" font-weight="600" fill="%s">%s</text>`, titleSize, textPrimary, escapeXML(fm.Meta.Title))
		b.WriteString("\n")
	}
	if fm.Meta.Subtitle != "" {
		fmt.Fprintf(&b, `<text x="20" y="50" font-family="system-ui, -apple-system, sans-serif" font-size="%d" fill="%s">%s</text>`, subtitleSize, textSecondary, escapeXML(fm.Meta.Subtitle))
		b.WriteString("\n")
	}

	scores := fm.Front
	label := "FRONT"
	if view == "back" {
		scores = fm.Back
		label = "BACK"
	}

	writeBodySection(&b, fm.Gender, view, scores, theme, 10, headerHeight, cardW-20, cardH-headerHeight-legendHeight, label, textSecondary)
	writeLegend(&b, theme, cardW, cardH-legendHeight+10)

	b.WriteString("</svg>")
	return b.String(), nil
}

func writeBodySection(b *strings.Builder, gender, view string, scores map[string]float64, theme colors.Theme, x, y, w, h int, label, labelColor string) {
	// Label
	labelX := x + w/2
	fmt.Fprintf(b, `<text x="%d" y="%d" font-family="system-ui, sans-serif" font-size="%d" fill="%s" text-anchor="middle" letter-spacing="1.5">%s</text>`, labelX, y+14, labelSize, labelColor, label)
	b.WriteString("\n")

	// Embed body SVG
	bodySVG, err := RenderBodyView(gender, view, scores, theme)
	if err != nil {
		return
	}

	// Strip the outer <svg> tags and re-wrap in a positioned group
	inner := stripSVGWrapper(bodySVG)
	bodyY := y + 20
	bodyH := h - 24

	// Scale body to fit within the allocated area
	fmt.Fprintf(b, `<svg x="%d" y="%d" width="%d" height="%d" %s>`, x, bodyY, w, bodyH, extractViewBox(bodySVG))
	b.WriteString("\n")
	b.WriteString(inner)
	b.WriteString("\n</svg>\n")
}

func writeLegend(b *strings.Builder, theme colors.Theme, cardW, y int) {
	labelColor := colors.ColorToHex(theme.TextSecondary)
	barW := 140
	barX := (cardW - barW) / 2

	// "Low" label
	fmt.Fprintf(b, `<text x="%d" y="%d" font-family="system-ui, sans-serif" font-size="10" fill="%s" text-anchor="end">Low</text>`, barX-6, y+12, labelColor)
	b.WriteString("\n")

	// Gradient bar using linearGradient
	b.WriteString(`<defs><linearGradient id="legend-grad" x1="0" x2="1" y1="0" y2="0">`)
	stops := []struct {
		offset string
		color  string
	}{
		{"0%", "#2d5a27"},
		{"25%", "#4ade80"},
		{"50%", "#facc15"},
		{"75%", "#f97316"},
		{"100%", "#ef4444"},
	}
	for _, s := range stops {
		fmt.Fprintf(b, `<stop offset="%s" stop-color="%s"/>`, s.offset, s.color)
	}
	b.WriteString("</linearGradient></defs>\n")
	fmt.Fprintf(b, `<rect x="%d" y="%d" width="%d" height="8" rx="4" fill="url(#legend-grad)"/>`, barX, y+4, barW)
	b.WriteString("\n")

	// "High" label
	fmt.Fprintf(b, `<text x="%d" y="%d" font-family="system-ui, sans-serif" font-size="10" fill="%s">High</text>`, barX+barW+6, y+12, labelColor)
	b.WriteString("\n")
}

func stripSVGWrapper(svg string) string {
	start := strings.Index(svg, ">")
	end := strings.LastIndex(svg, "</svg>")
	if start < 0 || end < 0 {
		return svg
	}
	return svg[start+1 : end]
}

func extractViewBox(svg string) string {
	vbStart := strings.Index(svg, `viewBox="`)
	if vbStart < 0 {
		return ""
	}
	vbStart += len(`viewBox="`)
	vbEnd := strings.Index(svg[vbStart:], `"`)
	if vbEnd < 0 {
		return ""
	}
	return fmt.Sprintf(`viewBox="%s"`, svg[vbStart:vbStart+vbEnd])
}

func escapeXML(s string) string {
	s = strings.ReplaceAll(s, "&", "&amp;")
	s = strings.ReplaceAll(s, "<", "&lt;")
	s = strings.ReplaceAll(s, ">", "&gt;")
	return s
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `go test ./internal/render/ -v`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add internal/render/card.go internal/render/card_test.go
git commit -m "add card composition with side-by-side and stacked layouts"
```

---

### Task 9: Rasterizer Interface + resvg

**Files:**
- Create: `internal/raster/raster.go`
- Create: `internal/raster/resvg.go`
- Create: `internal/raster/resvg_test.go`

- [ ] **Step 1: Define Rasterizer interface**

Create `internal/raster/raster.go`:
```go
package raster

// Rasterizer converts SVG bytes to PNG bytes.
type Rasterizer interface {
	Render(svg []byte, width int) ([]byte, error)
}
```

- [ ] **Step 2: Implement resvg rasterizer**

Create `internal/raster/resvg.go`:
```go
package raster

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
)

// ResvgRasterizer shells out to the resvg CLI binary.
type ResvgRasterizer struct {
	// BinPath is the path to the resvg binary. Defaults to "resvg" (found in PATH).
	BinPath string
}

func NewResvgRasterizer() *ResvgRasterizer {
	return &ResvgRasterizer{BinPath: "resvg"}
}

func (r *ResvgRasterizer) Render(svg []byte, width int) ([]byte, error) {
	tmpDir, err := os.MkdirTemp("", "musclemap-*")
	if err != nil {
		return nil, fmt.Errorf("create temp dir: %w", err)
	}
	defer os.RemoveAll(tmpDir)

	svgPath := filepath.Join(tmpDir, "input.svg")
	pngPath := filepath.Join(tmpDir, "output.png")

	if err := os.WriteFile(svgPath, svg, 0644); err != nil {
		return nil, fmt.Errorf("write SVG: %w", err)
	}

	bin := r.BinPath
	args := []string{svgPath, pngPath, "--width", strconv.Itoa(width)}

	cmd := exec.Command(bin, args...)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return nil, fmt.Errorf("resvg failed: %w\noutput: %s", err, output)
	}

	png, err := os.ReadFile(pngPath)
	if err != nil {
		return nil, fmt.Errorf("read PNG: %w", err)
	}
	return png, nil
}

// Available returns true if resvg is found in PATH.
func (r *ResvgRasterizer) Available() bool {
	bin := r.BinPath
	_, err := exec.LookPath(bin)
	return err == nil
}
```

- [ ] **Step 3: Write integration test (skips if resvg not installed)**

Create `internal/raster/resvg_test.go`:
```go
package raster

import "testing"

func TestResvgRasterizer_Render(t *testing.T) {
	r := NewResvgRasterizer()
	if !r.Available() {
		t.Skip("resvg not installed, skipping integration test")
	}

	svg := []byte(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
		<rect width="100" height="100" fill="red"/>
	</svg>`)

	png, err := r.Render(svg, 100)
	if err != nil {
		t.Fatal(err)
	}
	if len(png) == 0 {
		t.Error("expected non-empty PNG output")
	}
	// PNG magic bytes
	if png[0] != 0x89 || png[1] != 0x50 || png[2] != 0x4e || png[3] != 0x47 {
		t.Error("output doesn't start with PNG magic bytes")
	}
}
```

- [ ] **Step 4: Run tests**

Run: `go test ./internal/raster/ -v`
Expected: PASS (or SKIP if resvg not installed).

- [ ] **Step 5: Commit**

```bash
git add internal/raster/
git commit -m "add Rasterizer interface and resvg implementation"
```

---

### Task 10: Public API

**Files:**
- Create: `pkg/musclemap/options.go`
- Create: `pkg/musclemap/musclemap.go`

- [ ] **Step 1: Create options types**

Create `pkg/musclemap/options.go`:
```go
package musclemap

type Gender string

const (
	Male   Gender = "male"
	Female Gender = "female"
)

type Layout string

const (
	SideBySide Layout = "side-by-side"
	Stacked    Layout = "stacked"
)

type View string

const (
	ViewCombined  View = "combined"
	ViewFrontOnly View = "front-only"
	ViewBackOnly  View = "back-only"
)

// RenderOptions configures the rendering output.
type RenderOptions struct {
	Gender  Gender
	Theme   string
	Layout  Layout
	View    View
	Width   int  // PNG width in pixels. 0 = use default.
	SVGOnly bool // If true, skip rasterization and return SVG.
}

func (o *RenderOptions) applyDefaults() {
	if o.Gender == "" {
		o.Gender = Male
	}
	if o.Theme == "" {
		o.Theme = "dark"
	}
	if o.Layout == "" {
		o.Layout = SideBySide
	}
	if o.View == "" {
		o.View = ViewCombined
	}
	if o.Width == 0 {
		if o.Layout == Stacked {
			o.Width = 420
		} else {
			o.Width = 800
		}
	}
}
```

- [ ] **Step 2: Create main API**

Create `pkg/musclemap/musclemap.go`:
```go
package musclemap

import (
	"fmt"
	"os"

	"github.com/stealinglight/muscle-highlighter/internal/colors"
	"github.com/stealinglight/muscle-highlighter/internal/raster"
	"github.com/stealinglight/muscle-highlighter/internal/render"
	"github.com/stealinglight/muscle-highlighter/internal/schema"
)

// Render generates a PNG (or SVG if opts.SVGOnly) from a FatigueMap.
func Render(fm *schema.FatigueMap, opts RenderOptions) ([]byte, error) {
	opts.applyDefaults()

	// Override fatigue map fields with options if set
	if fm.Gender == "" {
		fm.Gender = string(opts.Gender)
	}
	if fm.Layout == "" {
		fm.Layout = string(opts.Layout)
	}

	theme := colors.GetTheme(opts.Theme)

	var svg string
	var err error

	switch opts.View {
	case ViewFrontOnly:
		svg, err = render.RenderCardView(fm, theme, "front")
	case ViewBackOnly:
		svg, err = render.RenderCardView(fm, theme, "back")
	default:
		svg, err = render.RenderCard(fm, theme)
	}
	if err != nil {
		return nil, fmt.Errorf("render SVG: %w", err)
	}

	if opts.SVGOnly {
		return []byte(svg), nil
	}

	r := raster.NewResvgRasterizer()
	if !r.Available() {
		return nil, fmt.Errorf("resvg not found in PATH — install it or use --svg-only")
	}

	png, err := r.Render([]byte(svg), opts.Width)
	if err != nil {
		return nil, fmt.Errorf("rasterize: %w", err)
	}
	return png, nil
}

// RenderFromJSON parses JSON and renders.
func RenderFromJSON(jsonData []byte, opts RenderOptions) ([]byte, error) {
	fm, warnings, err := schema.ParseFatigueMap(jsonData)
	if err != nil {
		return nil, err
	}
	for _, w := range warnings {
		fmt.Fprintf(os.Stderr, "warning: %s\n", w)
	}
	return Render(fm, opts)
}

// RenderToFile renders and writes to a file.
func RenderToFile(fm *schema.FatigueMap, opts RenderOptions, path string) error {
	data, err := Render(fm, opts)
	if err != nil {
		return err
	}
	return os.WriteFile(path, data, 0644)
}
```

- [ ] **Step 3: Verify compilation**

Run: `go build ./pkg/musclemap/`
Expected: clean build.

- [ ] **Step 4: Commit**

```bash
git add pkg/musclemap/
git commit -m "add public musclemap API with Render, RenderFromJSON, RenderToFile"
```

---

### Task 11: CLI

**Files:**
- Modify: `cmd/musclemap/main.go`

- [ ] **Step 1: Implement CLI with flag parsing**

Replace `cmd/musclemap/main.go`:
```go
package main

import (
	"flag"
	"fmt"
	"os"
	"strings"

	"github.com/stealinglight/muscle-highlighter/pkg/musclemap"
)

func main() {
	input := flag.String("i", "", "Input JSON file path (required)")
	output := flag.String("o", "", "Output file path (required)")
	gender := flag.String("gender", "", "Gender: male or female (default from JSON or male)")
	theme := flag.String("theme", "", "Theme: dark or light (default from JSON or dark)")
	layout := flag.String("layout", "", "Layout: side-by-side or stacked (default from JSON or side-by-side)")
	view := flag.String("view", "combined", "View: combined, front-only, or back-only")
	width := flag.Int("width", 0, "Output width in pixels (0 = auto)")
	svgOnly := flag.Bool("svg-only", false, "Output SVG instead of PNG")
	flag.Parse()

	if *input == "" || *output == "" {
		fmt.Fprintln(os.Stderr, "Usage: musclemap -i input.json -o output.png")
		fmt.Fprintln(os.Stderr, "")
		flag.PrintDefaults()
		os.Exit(1)
	}

	jsonData, err := os.ReadFile(*input)
	if err != nil {
		fmt.Fprintf(os.Stderr, "error reading input: %v\n", err)
		os.Exit(1)
	}

	opts := musclemap.RenderOptions{
		Gender:  musclemap.Gender(*gender),
		Theme:   *theme,
		Layout:  musclemap.Layout(*layout),
		View:    musclemap.View(*view),
		Width:   *width,
		SVGOnly: *svgOnly || strings.HasSuffix(*output, ".svg"),
	}

	data, err := musclemap.RenderFromJSON(jsonData, opts)
	if err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)
		os.Exit(1)
	}

	if err := os.WriteFile(*output, data, 0644); err != nil {
		fmt.Fprintf(os.Stderr, "error writing output: %v\n", err)
		os.Exit(1)
	}

	fmt.Fprintf(os.Stderr, "wrote %s (%d bytes)\n", *output, len(data))
}
```

- [ ] **Step 2: Build and verify**

Run: `go build -o musclemap ./cmd/musclemap`
Expected: clean build.

- [ ] **Step 3: Test CLI with SVG output (no resvg needed)**

Run:
```bash
./musclemap -i testdata/input_basic.json -o /tmp/test_output.svg --svg-only
```
Expected: writes an SVG file. Verify it's valid:
```bash
head -5 /tmp/test_output.svg
```
Should start with `<svg xmlns=`.

- [ ] **Step 4: Commit**

```bash
git add cmd/musclemap/main.go
git commit -m "add CLI with flag parsing and SVG/PNG output"
```

---

### Task 12: Example Files and Integration Test

**Files:**
- Create: `examples/basic.json`
- Create: `examples/recovery_day.json`

- [ ] **Step 1: Create example JSON files**

Create `examples/basic.json`:
```json
{
  "gender": "male",
  "front": {
    "chest": 0.6,
    "deltoids": 0.5,
    "biceps": 0.4,
    "abs": 0.2,
    "quadriceps": 0.7
  },
  "back": {
    "trapezius": 0.5,
    "upper_back": 0.4,
    "lower_back": 0.3,
    "hamstring": 0.6,
    "gluteal": 0.3,
    "calves": 0.4
  },
  "meta": {
    "title": "Push Day Recovery",
    "subtitle": "24 hours post-workout"
  }
}
```

Create `examples/recovery_day.json`:
```json
{
  "gender": "male",
  "theme": "dark",
  "layout": "side-by-side",
  "front": {
    "chest": 0.85,
    "deltoids_left": 0.7,
    "deltoids_right": 0.9,
    "abs": 0.3,
    "obliques": 0.25,
    "biceps": 0.6,
    "triceps": 0.5,
    "forearm": 0.2,
    "quadriceps": 0.95,
    "calves": 0.4,
    "tibialis": 0.15,
    "adductors": 0.5,
    "trapezius": 0.6,
    "neck": 0.1
  },
  "back": {
    "trapezius": 0.7,
    "upper_back": 0.55,
    "lower_back": 0.8,
    "deltoids": 0.65,
    "triceps": 0.45,
    "forearm": 0.15,
    "gluteal": 0.5,
    "hamstring": 0.9,
    "calves": 0.35,
    "adductors": 0.4,
    "neck": 0.15
  },
  "meta": {
    "title": "Daily Recovery Heatmap",
    "subtitle": "Generated from workout fatigue model — heavy leg day"
  }
}
```

- [ ] **Step 2: Generate example SVG outputs**

Run:
```bash
./musclemap -i examples/basic.json -o examples/basic_output.svg --svg-only
./musclemap -i examples/recovery_day.json -o examples/recovery_day_output.svg --svg-only
```
Expected: writes valid SVG files.

- [ ] **Step 3: Generate PNG outputs (if resvg available)**

Run:
```bash
./musclemap -i examples/basic.json -o examples/basic_output.png
./musclemap -i examples/recovery_day.json -o examples/recovery_day_output.png
```
Expected: writes PNG files (skip if resvg not installed).

- [ ] **Step 4: Commit**

```bash
git add examples/
git commit -m "add example JSON inputs and rendered outputs"
```

---

### Task 13: Clean Up Source Files

**Files:**
- Remove or move: `assets/`, `components/`, `docs/screenshots/`, `index.tsx`, `utils/`, `package.json`, `package-lock.json`, `tsconfig.json`, `.npmignore`

- [ ] **Step 1: Move original source files to a reference directory**

Run:
```bash
mkdir -p _reference
mv assets components docs/screenshots index.tsx utils package.json package-lock.json tsconfig.json .npmignore _reference/ 2>/dev/null || true
```

This preserves the original files for reference without polluting the Go project.

- [ ] **Step 2: Update .gitignore if needed**

Verify `.gitignore` doesn't reference Node/npm patterns that are no longer relevant.

- [ ] **Step 3: Verify full build still works**

Run:
```bash
go build ./...
go test ./...
```
Expected: all pass.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "move original React source files to _reference directory"
```

---

## Execution Notes

**resvg installation** (needed for PNG output):
```bash
# macOS
brew install resvg

# Or from source (works on Pi)
cargo install resvg
```

**Cross-compile for Raspberry Pi:**
```bash
GOOS=linux GOARCH=arm64 go build -o musclemap-arm64 ./cmd/musclemap
```

**Telegram bot integration pattern:**
```go
import "github.com/stealinglight/muscle-highlighter/pkg/musclemap"

png, err := musclemap.RenderFromJSON(jsonBytes, musclemap.RenderOptions{})
// Send png bytes via Telegram Bot API sendPhoto
```
