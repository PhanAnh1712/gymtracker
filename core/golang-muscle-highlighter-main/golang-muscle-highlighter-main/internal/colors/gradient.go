package colors

import (
	"fmt"
	"image/color"
)

type Gradient interface {
	ColorAt(score float64) color.RGBA
}

type gradientStop struct {
	pos   float64
	color color.RGBA
}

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

func ColorToHex(c color.RGBA) string {
	return fmt.Sprintf("#%02x%02x%02x", c.R, c.G, c.B)
}
