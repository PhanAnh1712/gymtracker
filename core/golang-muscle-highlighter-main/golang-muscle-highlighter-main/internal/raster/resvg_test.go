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
	if png[0] != 0x89 || png[1] != 0x50 || png[2] != 0x4e || png[3] != 0x47 {
		t.Error("output doesn't start with PNG magic bytes")
	}
}
