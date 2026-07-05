package musclemap

import (
	"fmt"
	"os"

	"github.com/stealinglight/muscle-highlighter/internal/colors"
	"github.com/stealinglight/muscle-highlighter/internal/raster"
	"github.com/stealinglight/muscle-highlighter/internal/render"
	"github.com/stealinglight/muscle-highlighter/internal/schema"
)

func Render(fm *schema.FatigueMap, opts RenderOptions) ([]byte, error) {
	opts.applyDefaults()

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

func RenderToFile(fm *schema.FatigueMap, opts RenderOptions, path string) error {
	data, err := Render(fm, opts)
	if err != nil {
		return err
	}
	return os.WriteFile(path, data, 0644)
}
