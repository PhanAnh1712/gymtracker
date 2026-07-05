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
