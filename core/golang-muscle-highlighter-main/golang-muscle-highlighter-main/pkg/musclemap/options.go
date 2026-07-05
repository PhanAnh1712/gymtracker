package musclemap

type Gender string

const (
	Male   Gender = "male"
	Female Gender = "female"
)

type Layout string

const (
	SideBySide Layout = "side-by-side"
	Stacked    Layout = "stacked"
)

type View string

const (
	ViewCombined  View = "combined"
	ViewFrontOnly View = "front-only"
	ViewBackOnly  View = "back-only"
)

type RenderOptions struct {
	Gender  Gender
	Theme   string
	Layout  Layout
	View    View
	Width   int
	SVGOnly bool
}

func (o *RenderOptions) applyDefaults() {
	if o.Gender == "" {
		o.Gender = Male
	}
	if o.Theme == "" {
		o.Theme = "dark"
	}
	if o.Layout == "" {
		o.Layout = SideBySide
	}
	if o.View == "" {
		o.View = ViewCombined
	}
	if o.Width == 0 {
		if o.Layout == Stacked {
			o.Width = 420
		} else {
			o.Width = 800
		}
	}
}
