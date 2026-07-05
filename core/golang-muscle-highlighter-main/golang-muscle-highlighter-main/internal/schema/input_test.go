package schema

import (
	"os"
	"testing"
)

func TestParseFatigueMap_Basic(t *testing.T) {
	data, err := os.ReadFile("../../testdata/input_basic.json")
	if err != nil {
		t.Fatal(err)
	}
	fm, warnings, err := ParseFatigueMap(data)
	if err != nil {
		t.Fatal(err)
	}
	if len(warnings) > 0 {
		t.Errorf("unexpected warnings: %v", warnings)
	}
	if fm.Gender != "male" {
		t.Errorf("got gender=%q, want male", fm.Gender)
	}
	if fm.Front["chest"] != 0.7 {
		t.Errorf("got chest=%v, want 0.7", fm.Front["chest"])
	}
	if fm.Back["trapezius"] != 0.6 {
		t.Errorf("got trapezius=%v, want 0.6", fm.Back["trapezius"])
	}
	if fm.Meta.Title != "Test Heatmap" {
		t.Errorf("got title=%q, want 'Test Heatmap'", fm.Meta.Title)
	}
}

func TestParseFatigueMap_Defaults(t *testing.T) {
	data := []byte(`{"front": {"chest": 0.5}}`)
	fm, _, err := ParseFatigueMap(data)
	if err != nil {
		t.Fatal(err)
	}
	if fm.Gender != "male" {
		t.Errorf("default gender should be male, got %q", fm.Gender)
	}
	if fm.Theme != "dark" {
		t.Errorf("default theme should be dark, got %q", fm.Theme)
	}
	if fm.Layout != "side-by-side" {
		t.Errorf("default layout should be side-by-side, got %q", fm.Layout)
	}
}

func TestParseFatigueMap_ClampScores(t *testing.T) {
	data := []byte(`{"front": {"chest": 1.5, "abs": -0.3}}`)
	fm, _, err := ParseFatigueMap(data)
	if err != nil {
		t.Fatal(err)
	}
	if fm.Front["chest"] != 1.0 {
		t.Errorf("score >1 should be clamped to 1.0, got %v", fm.Front["chest"])
	}
	if fm.Front["abs"] != 0.0 {
		t.Errorf("score <0 should be clamped to 0.0, got %v", fm.Front["abs"])
	}
}

func TestParseFatigueMap_UnknownSlugWarning(t *testing.T) {
	data := []byte(`{"front": {"chest": 0.5, "nonexistent": 0.3}}`)
	_, warnings, err := ParseFatigueMap(data)
	if err != nil {
		t.Fatal(err)
	}
	if len(warnings) != 1 {
		t.Fatalf("expected 1 warning, got %d", len(warnings))
	}
	if warnings[0] != `unknown muscle slug: "nonexistent"` {
		t.Errorf("unexpected warning: %q", warnings[0])
	}
}

func TestParseFatigueMap_EmptyFrontBack(t *testing.T) {
	data := []byte(`{}`)
	fm, _, err := ParseFatigueMap(data)
	if err != nil {
		t.Fatal(err)
	}
	if fm.Front == nil {
		t.Error("Front should be initialized to empty map")
	}
	if fm.Back == nil {
		t.Error("Back should be initialized to empty map")
	}
}
