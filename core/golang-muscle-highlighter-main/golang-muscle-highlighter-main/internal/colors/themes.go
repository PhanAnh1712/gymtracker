package colors

import "image/color"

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

func GetTheme(name string) Theme {
	switch name {
	case "light":
		return LightTheme
	default:
		return DarkTheme
	}
}
