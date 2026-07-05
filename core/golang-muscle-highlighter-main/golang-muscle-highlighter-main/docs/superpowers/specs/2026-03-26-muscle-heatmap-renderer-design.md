# Muscle Heatmap Renderer — Design Spec

## Overview

A Go-first rendering pipeline that generates polished muscle group heatmap PNG images from workout fatigue data. Refactored from the `react-muscle-highlighter` open source repo, extracting SVG assets and muscle taxonomy while rebuilding all rendering logic in Go.

Target: lightweight enough for Raspberry Pi, output suitable for Telegram bot delivery.

## Architecture

### Rasterization Strategy: resvg Sidecar (Approach B)

Go owns all SVG generation. A `resvg` binary handles SVG-to-PNG conversion.

**Why**: Best rendering fidelity, no CGO, clean cross-compilation for ARM/Pi. The Go package defines a `Rasterizer` interface so the rasterization backend can be swapped without touching rendering logic.

**Deployment**: Two static binaries — the Go CLI and `resvg` (~3MB). No runtime dependencies.

### Project Structure

```
golang-muscle-highlighter/
  cmd/
    musclemap/                  # CLI entry point
      main.go
  pkg/
    musclemap/                  # Public API package
      musclemap.go              # Render() / RenderToFile() entry points
      options.go                # RenderOptions, Layout, Theme types
  internal/
    assets/                     # Embedded SVG templates + path data
      embed.go                  # go:embed directives
      male_front.go             # Extracted path data as Go structs
      male_back.go
      female_front.go
      female_back.go
      outlines.go               # Body outline paths
      svg/                      # Raw SVG template files
        card.svg.tmpl           # Card layout template (Go html/template)
    schema/                     # Input/output types
      input.go                  # FatigueMap JSON input struct
      muscles.go                # Slug enum, muscle registry, validation
    render/                     # SVG generation
      svg.go                    # SVG string builder from template + data
      card.go                   # Card composition (title, legend, layout)
    colors/                     # Color mapping
      gradient.go               # Score-to-color interpolation
      themes.go                 # Theme definitions (dark, light)
    raster/                     # SVG-to-PNG conversion
      raster.go                 # Rasterizer interface
      resvg.go                  # resvg CLI implementation
  testdata/                     # Test fixtures
    input_basic.json
    input_full.json
  examples/
    basic.json
    recovery_day.json
  docs/
```

**Key decisions:**
- `pkg/musclemap` is the public Go API — other services import this
- `internal/` keeps implementation private
- SVG templates use Go's `html/template` — no external template engine
- Asset data embedded via `go:embed` — no filesystem reads at runtime
- CLI is thin: parses flags, builds `RenderOptions`, calls `pkg/musclemap.Render()`

## Data Model

### JSON Input Contract

```json
{
  "gender": "male",
  "theme": "dark",
  "layout": "side-by-side",
  "front": {
    "chest": 0.7,
    "deltoids_left": 0.5,
    "quadriceps": 0.9
  },
  "back": {
    "trapezius": 0.6,
    "gluteal": 0.4
  },
  "meta": {
    "title": "Daily Recovery Heatmap",
    "subtitle": "Generated from workout fatigue model"
  }
}
```

### Muscle Slug Registry

Normalized from source repo kebab-case to snake_case for Go/JSON.

| Slug | Front | Back | Bilateral |
|------|-------|------|-----------|
| `chest` | yes | - | yes |
| `abs` | yes | - | yes |
| `obliques` | yes | - | yes |
| `deltoids` | yes | yes | yes |
| `biceps` | yes | - | yes |
| `triceps` | yes | yes | yes |
| `forearm` | yes | yes | yes |
| `trapezius` | yes | yes | no (common) |
| `upper_back` | - | yes | no (common) |
| `lower_back` | - | yes | no (common) |
| `quadriceps` | yes | - | yes |
| `hamstring` | - | yes | yes |
| `gluteal` | - | yes | yes |
| `adductors` | yes | yes | yes |
| `calves` | yes | yes | yes |
| `tibialis` | yes | - | yes |
| `neck` | yes | yes | no |

**Dropped from active set**: `head`, `hair`, `hands`, `feet`, `knees`, `ankles` — cosmetic/structural elements, not muscle groups. They render as part of the body silhouette but don't accept fatigue scores.

### Bilateral Addressing

- `chest: 0.7` — colors both left and right
- `deltoids_left: 0.5` — colors only left deltoid
- `deltoids_right: 0.8` — colors only right deltoid

The `_left` / `_right` suffix is parsed from the slug string.

### Validation

- Unknown slugs: warn (log), don't error — forward compatibility
- Scores clamped to [0.0, 1.0]
- Missing `front` or `back`: fine — renders what's provided

### Male vs Female Templates

Separate SVG template files per gender/view (4 total). Same slug names, same JSON contract. Path data differs but API is identical.

## Color System

### Default Heat Gradient

Linear RGB interpolation through 5 stops:

| Score | Color | Hex | Meaning |
|-------|-------|-----|---------|
| 0.0 | Dark green | `#2d5a27` | Fully recovered |
| 0.25 | Green | `#4ade80` | Low fatigue |
| 0.5 | Yellow | `#facc15` | Moderate |
| 0.75 | Orange | `#f97316` | High fatigue |
| 1.0 | Red | `#ef4444` | Very high / overreached |

### Gradient Interface

```go
type Gradient interface {
    ColorAt(score float64) color.RGBA
}
```

Built-in: `HeatGradient`. Designed for easy addition of alternative gradients.

### Theme Definition

```go
type Theme struct {
    Name           string
    Background     color.RGBA
    BodyFill       color.RGBA
    BodyOutline    color.RGBA
    TextPrimary    color.RGBA
    TextSecondary  color.RGBA
    Gradient       Gradient
}
```

Dark theme is default. Light theme available. Custom themes via Go API only (not CLI).

## Rendering Pipeline

1. Parse `FatigueMap` JSON input
2. Look up asset set (gender + view)
3. For each muscle region with a score:
   - Resolve `_left` / `_right` suffix
   - Get color from gradient
   - Inject `fill` and `opacity` into path data
4. Unscored muscles get `BodyFill` color
5. Render into SVG `<g>` per body view
6. For combined card: compose both views into card template with title, subtitle, legend
7. Output final SVG string

### Card Layout

**Default: side-by-side** — front and back views next to each other (~800x500px).

**Alternative: stacked** — front above back (~400x900px), selectable via `--layout stacked`.

Card includes:
- Title and subtitle (from `meta`)
- FRONT / BACK labels
- Gradient legend bar (Low → High)
- Dark background with rounded corners

### Rasterization

```go
type Rasterizer interface {
    Render(svg []byte, width int) ([]byte, error)
}
```

`resvg` implementation:
- Writes SVG to temp file
- Calls `resvg input.svg output.png --width N`
- Reads PNG bytes, cleans up temp files

Default width: 800px (side-by-side), 400px (stacked). Overridable via CLI.

## CLI Interface

```
musclemap -i input.json -o output.png
musclemap -i input.json -o output.svg --svg-only
musclemap -i input.json -o output.png --gender female
musclemap -i input.json -o output.png --layout stacked
musclemap -i input.json -o output.png --theme light
musclemap -i input.json -o output.png --width 1200
musclemap -i input.json -o output.png --view front-only
musclemap -i input.json -o output.png --view back-only
```

JSON fields override CLI flags when both are provided.

## Public Go API

```go
import "github.com/<user>/golang-muscle-highlighter/pkg/musclemap"

opts := musclemap.RenderOptions{
    Gender: musclemap.Male,
    Theme:  musclemap.DarkTheme,
    Layout: musclemap.SideBySide,
    Width:  800,
}

// From a FatigueMap struct
png, err := musclemap.Render(fatigueMap, opts)

// From JSON bytes
png, err := musclemap.RenderFromJSON(jsonBytes, opts)

// To file
err := musclemap.RenderToFile(fatigueMap, opts, "output.png")
```

## Testing Strategy

- **Slug parsing**: `chest` → both sides, `deltoids_left` → left only, `unknown_muscle` → warning
- **Color mapping**: Score 0.0 → dark green, 0.5 → yellow, 1.0 → red, boundary values
- **Gradient interpolation**: Midpoints between stops produce expected blended colors
- **SVG generation**: Template renders valid SVG with correct fills injected
- **Missing data**: Empty front/back, no meta, unknown slugs — all handled gracefully
- **Render integration**: Full pipeline produces non-empty PNG bytes (requires resvg in PATH)

## Source Repo Audit Summary

**Repository**: `react-muscle-highlighter` (MIT license)

**Reusable**:
- SVG path data from `assets/*.ts` (4 files, framework-agnostic arrays)
- Body outline paths from `components/Svg*Wrapper.tsx`
- Muscle slug taxonomy (23 slugs)
- Bilateral left/right/common path structure

**React-specific (not reused)**:
- React component rendering (`index.tsx`)
- JSX wrappers
- Event handling, ARIA attributes
- Intensity-as-index color system (replaced with continuous 0.0–1.0)

**Issues found in source**:
- Female back missing `ankles` and `head` vs male back
- ViewBox differs between male (`0 0 724 1448`) and female (`-50 -40 734 1538`)
- Duplicate HTML IDs for left/right paths (invalid)
- `hair` treated as a muscle group
- No error handling for slug/view mismatches

**Normalization applied**:
- kebab-case → snake_case for slugs
- Cosmetic elements (`head`, `hair`, `hands`, `feet`, `knees`, `ankles`) separated from muscle groups
- ViewBox differences handled per-template

## Deployment Notes

### Raspberry Pi
- Go binary cross-compiles with `GOOS=linux GOARCH=arm64`
- `resvg` available as ARM binary via `cargo install resvg` or pre-built releases
- Total footprint: ~15MB (Go binary + resvg)
- Memory usage: SVG generation is string manipulation; PNG rendering handled by resvg's efficient Rust allocator

### Telegram Bot Integration
- Call `musclemap.Render()` to get PNG bytes
- Send via Telegram Bot API `sendPhoto` with the bytes as a file upload
- No temp files needed if using the Go API directly
