package assets

import "fmt"

var viewBoxes = map[string]map[string]ViewBox{
	"male": {
		"front": {X: 0, Y: 0, W: 724, H: 1448},
		"back":  {X: 724, Y: 0, W: 724, H: 1448},
	},
	"female": {
		"front": {X: -50, Y: -40, W: 734, H: 1538},
		"back":  {X: 756, Y: 0, W: 774, H: 1448},
	},
}

var assetMap = map[string]map[string][]MusclePaths{
	"male": {
		"front": MaleFront,
		"back":  MaleBack,
	},
	"female": {
		"front": FemaleFront,
		"back":  FemaleBack,
	},
}

// GetAsset returns the BodyAsset for the given gender and view combination.
func GetAsset(gender, view string) (*BodyAsset, error) {
	views, ok := assetMap[gender]
	if !ok {
		return nil, fmt.Errorf("unknown gender: %q", gender)
	}
	muscles, ok := views[view]
	if !ok {
		return nil, fmt.Errorf("unknown view: %q", view)
	}
	vb := viewBoxes[gender][view]
	outline := ""
	if outlines, ok := Outlines[gender]; ok {
		outline = outlines[view]
	}
	return &BodyAsset{
		Gender:  gender,
		View:    view,
		ViewBox: vb,
		Outline: outline,
		Muscles: muscles,
	}, nil
}
