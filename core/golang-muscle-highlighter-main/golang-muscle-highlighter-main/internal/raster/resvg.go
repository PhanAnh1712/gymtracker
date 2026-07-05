package raster

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
)

type ResvgRasterizer struct {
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

	args := []string{svgPath, pngPath, "--width", strconv.Itoa(width)}
	cmd := exec.Command(r.BinPath, args...)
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

func (r *ResvgRasterizer) Available() bool {
	_, err := exec.LookPath(r.BinPath)
	return err == nil
}
