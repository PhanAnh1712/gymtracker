package schema

import (
	"encoding/json"
	"fmt"
)

type Meta struct {
	Title    string `json:"title"`
	Subtitle string `json:"subtitle"`
}

type FatigueMap struct {
	Gender string             `json:"gender"`
	Theme  string             `json:"theme"`
	Layout string             `json:"layout"`
	Front  map[string]float64 `json:"front"`
	Back   map[string]float64 `json:"back"`
	Meta   Meta               `json:"meta"`
}

func ParseFatigueMap(data []byte) (*FatigueMap, []string, error) {
	var fm FatigueMap
	if err := json.Unmarshal(data, &fm); err != nil {
		return nil, nil, fmt.Errorf("invalid JSON: %w", err)
	}
	if fm.Gender == "" {
		fm.Gender = "male"
	}
	if fm.Theme == "" {
		fm.Theme = "dark"
	}
	if fm.Layout == "" {
		fm.Layout = "side-by-side"
	}
	if fm.Front == nil {
		fm.Front = make(map[string]float64)
	}
	if fm.Back == nil {
		fm.Back = make(map[string]float64)
	}
	var warnings []string
	fm.Front, warnings = validateScores(fm.Front, warnings)
	fm.Back, warnings = validateScores(fm.Back, warnings)
	return &fm, warnings, nil
}

func validateScores(scores map[string]float64, warnings []string) (map[string]float64, []string) {
	cleaned := make(map[string]float64, len(scores))
	for key, val := range scores {
		slug, _ := ParseSlugInput(key)
		if !IsValidSlug(slug) {
			warnings = append(warnings, fmt.Sprintf("unknown muscle slug: %q", key))
			continue
		}
		if val < 0 {
			val = 0
		}
		if val > 1 {
			val = 1
		}
		cleaned[key] = val
	}
	return cleaned, warnings
}
