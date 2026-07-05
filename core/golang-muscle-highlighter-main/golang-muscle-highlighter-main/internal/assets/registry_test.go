package assets

import "testing"

func TestGetAsset_MaleFront(t *testing.T) {
	a, err := GetAsset("male", "front")
	if err != nil {
		t.Fatal(err)
	}
	if len(a.Muscles) == 0 {
		t.Error("expected muscles in male front")
	}
	found := false
	for _, m := range a.Muscles {
		if m.Slug == "chest" {
			found = true
			if len(m.Left) == 0 || len(m.Right) == 0 {
				t.Error("chest should have left and right paths")
			}
		}
	}
	if !found {
		t.Error("chest not found in male front")
	}
}

func TestGetAsset_InvalidGender(t *testing.T) {
	_, err := GetAsset("other", "front")
	if err == nil {
		t.Error("expected error for invalid gender")
	}
}

func TestGetAsset_InvalidView(t *testing.T) {
	_, err := GetAsset("male", "side")
	if err == nil {
		t.Error("expected error for invalid view")
	}
}

func TestGetAsset_AllCombinations(t *testing.T) {
	combos := []struct{ gender, view string }{
		{"male", "front"}, {"male", "back"},
		{"female", "front"}, {"female", "back"},
	}
	for _, c := range combos {
		a, err := GetAsset(c.gender, c.view)
		if err != nil {
			t.Errorf("%s/%s: %v", c.gender, c.view, err)
			continue
		}
		if len(a.Muscles) == 0 {
			t.Errorf("%s/%s: no muscles", c.gender, c.view)
		}
		if a.ViewBox.W == 0 {
			t.Errorf("%s/%s: zero viewbox width", c.gender, c.view)
		}
		if a.Outline == "" {
			t.Errorf("%s/%s: empty outline", c.gender, c.view)
		}
	}
}

func TestGetAsset_OutlinePresent(t *testing.T) {
	a, err := GetAsset("male", "front")
	if err != nil {
		t.Fatal(err)
	}
	if len(a.Outline) < 100 {
		t.Errorf("expected long outline path, got %d chars", len(a.Outline))
	}
}

func TestGetAsset_ViewBoxString(t *testing.T) {
	a, err := GetAsset("male", "front")
	if err != nil {
		t.Fatal(err)
	}
	want := "0 0 724 1448"
	if got := a.ViewBox.String(); got != want {
		t.Errorf("ViewBox.String() = %q, want %q", got, want)
	}
}

func TestGetAsset_FemaleViewBox(t *testing.T) {
	a, err := GetAsset("female", "front")
	if err != nil {
		t.Fatal(err)
	}
	want := "-50 -40 734 1538"
	if got := a.ViewBox.String(); got != want {
		t.Errorf("ViewBox.String() = %q, want %q", got, want)
	}
}

func TestGetAsset_MaleBack_HasUpperBack(t *testing.T) {
	a, err := GetAsset("male", "back")
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, m := range a.Muscles {
		if m.Slug == "upper_back" {
			found = true
			break
		}
	}
	if !found {
		t.Error("upper_back not found in male back")
	}
}
