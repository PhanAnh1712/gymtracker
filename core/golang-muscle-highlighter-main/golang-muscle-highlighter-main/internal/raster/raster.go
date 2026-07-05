package raster

// Rasterizer converts SVG bytes to PNG bytes.
type Rasterizer interface {
	Render(svg []byte, width int) ([]byte, error)
}
