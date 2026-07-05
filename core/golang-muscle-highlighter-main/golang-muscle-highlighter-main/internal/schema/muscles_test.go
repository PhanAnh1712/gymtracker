package schema

import "testing"

func TestParseSlugInput_BothSides(t *testing.T) {
	slug, side := ParseSlugInput("chest")
	if slug != "chest" || side != SideBoth {
		t.Errorf("got slug=%q side=%v, want chest/SideBoth", slug, side)
	}
}

func TestParseSlugInput_LeftSide(t *testing.T) {
	slug, side := ParseSlugInput("deltoids_left")
	if slug != "deltoids" || side != SideLeft {
		t.Errorf("got slug=%q side=%v, want deltoids/SideLeft", slug, side)
	}
}

func TestParseSlugInput_RightSide(t *testing.T) {
	slug, side := ParseSlugInput("biceps_right")
	if slug != "biceps" || side != SideRight {
		t.Errorf("got slug=%q side=%v, want biceps/SideRight", slug, side)
	}
}

func TestIsValidSlug_Known(t *testing.T) {
	if !IsValidSlug("chest") {
		t.Error("chest should be valid")
	}
	if !IsValidSlug("upper_back") {
		t.Error("upper_back should be valid")
	}
}

func TestIsValidSlug_Unknown(t *testing.T) {
	if IsValidSlug("nonexistent") {
		t.Error("nonexistent should be invalid")
	}
}

func TestIsValidSlug_Cosmetic(t *testing.T) {
	if IsValidSlug("head") {
		t.Error("head is cosmetic, should not be valid for scoring")
	}
}

func TestSlugAvailability(t *testing.T) {
	info, ok := GetMuscleInfo("chest")
	if !ok {
		t.Fatal("chest should exist")
	}
	if !info.Front || info.Back {
		t.Error("chest should be front-only")
	}
	if !info.Bilateral {
		t.Error("chest should be bilateral")
	}
}

func TestSlugAvailability_BackOnly(t *testing.T) {
	info, ok := GetMuscleInfo("gluteal")
	if !ok {
		t.Fatal("gluteal should exist")
	}
	if info.Front || !info.Back {
		t.Error("gluteal should be back-only")
	}
}
