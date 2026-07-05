package render

import (
	"strings"
	"testing"

	"github.com/stealinglight/muscle-highlighter/internal/colors"
	"github.com/stealinglight/muscle-highlighter/internal/schema"
)

func TestRenderCard_SideBySide(t *testing.T) {
	fm := &schema.FatigueMap{
		Gender: "male",
		Layout: "side-by-side",
		Front:  map[string]float64{"chest": 0.7},
		Back:   map[string]float64{"trapezius": 0.6},
		Meta:   schema.Meta{Title: "Test Card", Subtitle: "test subtitle"},
	}
	svg, err := RenderCard(fm, colors.DarkTheme)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(svg, "Test Card") {
		t.Error("card should contain title")
	}
	if !strings.Contains(svg, "test subtitle") {
		t.Error("card should contain subtitle")
	}
	if !strings.Contains(svg, "FRONT") {
		t.Error("card should contain FRONT label")
	}
	if !strings.Contains(svg, "BACK") {
		t.Error("card should contain BACK label")
	}
}

func TestRenderCard_Stacked(t *testing.T) {
	fm := &schema.FatigueMap{
		Gender: "male",
		Layout: "stacked",
		Front:  map[string]float64{"chest": 0.7},
		Back:   map[string]float64{},
		Meta:   schema.Meta{Title: "Stacked"},
	}
	svg, err := RenderCard(fm, colors.DarkTheme)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(svg, "<svg") {
		t.Error("should produce valid SVG")
	}
}

func TestRenderCard_FrontOnly(t *testing.T) {
	fm := &schema.FatigueMap{
		Gender: "male",
		Layout: "side-by-side",
		Front:  map[string]float64{"chest": 0.7},
		Meta:   schema.Meta{Title: "Front Only"},
	}
	svg, err := RenderCardView(fm, colors.DarkTheme, "front")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(svg, "FRONT") {
		t.Error("should contain FRONT label")
	}
	if strings.Contains(svg, "BACK") {
		t.Error("front-only should not contain BACK label")
	}
}
