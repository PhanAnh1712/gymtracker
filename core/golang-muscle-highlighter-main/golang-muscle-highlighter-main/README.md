# Muscle Heatmap Renderer

A Go CLI and library for generating muscle group heatmap images from workout fatigue data. Produces polished dark-theme cards with front/back anatomical views, suitable for Telegram bot delivery or any fitness visualization workflow.

![Go](https://img.shields.io/badge/Go-1.22+-00ADD8?logo=go&logoColor=white)
![License](https://img.shields.io/github/license/Stealinglight/golang-muscle-highlighter)

![Example Output](examples/recovery_day_output.png)

## Features

- **17 scoreable muscle groups** with bilateral left/right support
- **Male and female** anatomical models, front and back views
- **Continuous fatigue scores** (0.0 to 1.0) mapped to a green-to-red heat gradient
- **Side-by-side or stacked** card layouts with title, subtitle, and legend
- **Dark and light themes** with swappable color gradients
- **SVG and PNG output** — SVG generated in pure Go, PNG via resvg
- **Lightweight** — no browser, no Node, no React in the render path
- **Designed for Raspberry Pi** — low memory, fast renders, single binary + resvg

## Quick Start

### Install

```bash
go install github.com/stealinglight/muscle-highlighter/cmd/musclemap@latest
```

For PNG output, also install [resvg](https://github.com/nickvdyck/resvg):

```bash
# macOS
brew install resvg

# From source (works on Raspberry Pi)
cargo install resvg
```

### Run

```bash
# Generate a PNG heatmap card
musclemap -i input.json -o output.png

# Generate SVG only (no resvg needed)
musclemap -i input.json -o output.svg
```

### Input JSON

```json
{
  "gender": "male",
  "front": {
    "chest": 0.85,
    "deltoids_left": 0.7,
    "deltoids_right": 0.9,
    "quadriceps": 0.95,
    "abs": 0.3,
    "biceps": 0.6
  },
  "back": {
    "trapezius": 0.7,
    "lower_back": 0.8,
    "hamstring": 0.9,
    "gluteal": 0.5
  },
  "meta": {
    "title": "Daily Recovery Heatmap",
    "subtitle": "Generated from workout fatigue model"
  }
}
```

Scores are continuous from `0.0` (fully recovered) to `1.0` (very high fatigue). The renderer maps these to a green-yellow-orange-red gradient.

## CLI Reference

```
musclemap [flags]

Flags:
  -i string        Input JSON file path (required)
  -o string        Output file path (required)
  -gender string   Gender: male or female (default from JSON or "male")
  -theme string    Theme: dark or light (default from JSON or "dark")
  -layout string   Layout: side-by-side or stacked (default from JSON or "side-by-side")
  -view string     View: combined, front-only, or back-only (default "combined")
  -width int       Output width in pixels (0 = auto: 800 side-by-side, 420 stacked)
  -svg-only        Output SVG instead of PNG (also auto-detected from .svg extension)
```

## Go API

```go
import (
    "github.com/stealinglight/muscle-highlighter/pkg/musclemap"
    "github.com/stealinglight/muscle-highlighter/internal/schema"
)

// From JSON bytes
png, err := musclemap.RenderFromJSON(jsonBytes, musclemap.RenderOptions{})

// From a FatigueMap struct
fm := &schema.FatigueMap{
    Gender: "male",
    Front:  map[string]float64{"chest": 0.7, "quadriceps": 0.9},
    Back:   map[string]float64{"trapezius": 0.6},
    Meta:   schema.Meta{Title: "My Heatmap"},
}
png, err := musclemap.Render(fm, musclemap.RenderOptions{
    Layout: musclemap.SideBySide,
    Width:  800,
})

// SVG only (no resvg needed)
svg, err := musclemap.Render(fm, musclemap.RenderOptions{SVGOnly: true})

// Write directly to file
err := musclemap.RenderToFile(fm, musclemap.RenderOptions{}, "output.png")
```

## Muscle Groups

17 scoreable muscle groups, each addressable by slug. Bilateral muscles support `_left` / `_right` suffixes.

| Slug | Front | Back | Bilateral |
|------|:-----:|:----:|:---------:|
| `chest` | yes | - | yes |
| `abs` | yes | - | yes |
| `obliques` | yes | - | yes |
| `deltoids` | yes | yes | yes |
| `biceps` | yes | - | yes |
| `triceps` | yes | yes | yes |
| `forearm` | yes | yes | yes |
| `trapezius` | yes | yes | - |
| `upper_back` | - | yes | - |
| `lower_back` | - | yes | - |
| `quadriceps` | yes | - | yes |
| `hamstring` | - | yes | yes |
| `gluteal` | - | yes | yes |
| `adductors` | yes | yes | yes |
| `calves` | yes | yes | yes |
| `tibialis` | yes | - | yes |
| `neck` | yes | yes | - |

### Bilateral Addressing

```json
{
  "front": {
    "deltoids": 0.5,
    "deltoids_left": 0.7,
    "deltoids_right": 0.3
  }
}
```

- `deltoids: 0.5` — colors both sides equally
- `deltoids_left: 0.7` — colors only the left deltoid
- `deltoids_right: 0.3` — colors only the right deltoid

## Telegram Bot Integration

```go
png, err := musclemap.RenderFromJSON(fatigueJSON, musclemap.RenderOptions{})
if err != nil {
    log.Fatal(err)
}

// Send via Telegram Bot API
msg := tgbotapi.NewPhoto(chatID, tgbotapi.FileBytes{
    Name:  "heatmap.png",
    Bytes: png,
})
bot.Send(msg)
```

## Raspberry Pi Deployment

Cross-compile the Go binary:

```bash
GOOS=linux GOARCH=arm64 go build -o musclemap-arm64 ./cmd/musclemap
```

Install resvg on the Pi:

```bash
cargo install resvg
```

Total footprint: ~15MB (Go binary + resvg). No runtime dependencies, no browser, no Node.

## Project Structure

```
cmd/musclemap/          CLI entry point
pkg/musclemap/          Public Go API
internal/
  schema/               Muscle slug registry, JSON input parsing
  colors/               Gradient interpolation, theme definitions
  assets/               Embedded SVG path data (extracted from source)
  render/               SVG generation, card composition
  raster/               Rasterizer interface, resvg wrapper
examples/               Example JSON inputs and rendered outputs
scripts/                Asset conversion utilities
_reference/             Original React source (for reference only)
```

## Acknowledgments

SVG anatomy assets extracted from [react-muscle-highlighter](https://github.com/soroojshehryar/react-muscle-highlighter) (MIT license). All rendering logic rebuilt in Go.

## License

MIT
