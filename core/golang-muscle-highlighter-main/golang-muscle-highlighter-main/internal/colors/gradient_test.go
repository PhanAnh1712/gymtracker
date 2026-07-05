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
	c := g.ColorAt(0.125)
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
