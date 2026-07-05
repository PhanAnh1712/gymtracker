package assets

import "fmt"

// MusclePaths holds SVG path data for a single muscle region.
type MusclePaths struct {
	Slug   string
	Common []string
	Left   []string
	Right  []string
}

// ViewBox defines SVG viewBox dimensions.
type ViewBox struct {
	X, Y, W, H float64
}

func (v ViewBox) String() string {
	return fmt.Sprintf("%.0f %.0f %.0f %.0f", v.X, v.Y, v.W, v.H)
}

// BodyAsset holds all path data for one gender+view combination.
type BodyAsset struct {
	Gender  string
	View    string
	ViewBox ViewBox
	Outline string
	Muscles []MusclePaths
}
