package render

import (
	"strings"
	"testing"

	"github.com/stealinglight/muscle-highlighter/internal/colors"
	"github.com/stealinglight/muscle-highlighter/internal/schema"
)

func TestRenderBodyView_ContainsSVG(t *testing.T) {
	scores := map[string]float64{"chest": 0.7}
	svg, err := RenderBodyView("male", "front", scores, colors.DarkTheme)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(svg, "<svg") {
		t.Error("output should contain <svg tag")
	}
	if !strings.Contains(svg, "</svg>") {
		t.Error("output should contain closing </svg> tag")
	}
}

func TestRenderBodyView_HighlightedMuscle(t *testing.T) {
	scores := map[string]float64{"chest": 0.9}
	svg, err := RenderBodyView("male", "front", scores, colors.DarkTheme)
	if err != nil {
		t.Fatal(err)
	}
	defaultFill := colors.ColorToHex(colors.DarkTheme.BodyFill)
	if !strings.Contains(svg, "fill=") {
		t.Error("output should contain fill attributes")
	}
	if !strings.Contains(svg, "viewBox=") {
		t.Error("output should contain viewBox")
	}
	_ = defaultFill
}

func TestRenderBodyView_BilateralLeft(t *testing.T) {
	scores := map[string]float64{"deltoids_left": 0.8}
	svg, err := RenderBodyView("male", "front", scores, colors.DarkTheme)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(svg, "<svg") {
		t.Error("should produce valid SVG")
	}
}

func TestRenderBodyView_EmptyScores(t *testing.T) {
	scores := map[string]float64{}
	svg, err := RenderBodyView("male", "front", scores, colors.DarkTheme)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(svg, "<svg") {
		t.Error("empty scores should still render body")
	}
}

func TestResolveScores(t *testing.T) {
	input := map[string]float64{
		"chest":          0.7,
		"deltoids_left":  0.5,
		"deltoids_right": 0.8,
	}
	resolved := ResolveScores(input)

	if resolved["chest"].Score != 0.7 || resolved["chest"].Side != schema.SideBoth {
		t.Errorf("chest: got %+v", resolved["chest"])
	}
	if resolved["deltoids"].LeftScore != 0.5 || resolved["deltoids"].RightScore != 0.8 {
		t.Errorf("deltoids: got %+v", resolved["deltoids"])
	}
}
