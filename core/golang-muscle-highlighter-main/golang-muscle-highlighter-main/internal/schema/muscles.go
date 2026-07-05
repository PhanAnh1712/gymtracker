package schema

import "strings"

type Side int

const (
	SideBoth Side = iota
	SideLeft
	SideRight
)

type MuscleInfo struct {
	Slug      string
	Front     bool
	Back      bool
	Bilateral bool
}

var muscleRegistry = map[string]MuscleInfo{
	"chest":      {Slug: "chest", Front: true, Back: false, Bilateral: true},
	"abs":        {Slug: "abs", Front: true, Back: false, Bilateral: true},
	"obliques":   {Slug: "obliques", Front: true, Back: false, Bilateral: true},
	"deltoids":   {Slug: "deltoids", Front: true, Back: true, Bilateral: true},
	"biceps":     {Slug: "biceps", Front: true, Back: false, Bilateral: true},
	"triceps":    {Slug: "triceps", Front: true, Back: true, Bilateral: true},
	"forearm":    {Slug: "forearm", Front: true, Back: true, Bilateral: true},
	"trapezius":  {Slug: "trapezius", Front: true, Back: true, Bilateral: false},
	"upper_back": {Slug: "upper_back", Front: false, Back: true, Bilateral: false},
	"lower_back": {Slug: "lower_back", Front: false, Back: true, Bilateral: false},
	"quadriceps": {Slug: "quadriceps", Front: true, Back: false, Bilateral: true},
	"hamstring":  {Slug: "hamstring", Front: false, Back: true, Bilateral: true},
	"gluteal":    {Slug: "gluteal", Front: false, Back: true, Bilateral: true},
	"adductors":  {Slug: "adductors", Front: true, Back: true, Bilateral: true},
	"calves":     {Slug: "calves", Front: true, Back: true, Bilateral: true},
	"tibialis":   {Slug: "tibialis", Front: true, Back: false, Bilateral: true},
	"neck":       {Slug: "neck", Front: true, Back: true, Bilateral: false},
}

// ParseSlugInput splits "deltoids_left" into ("deltoids", SideLeft).
func ParseSlugInput(input string) (slug string, side Side) {
	if strings.HasSuffix(input, "_left") {
		return strings.TrimSuffix(input, "_left"), SideLeft
	}
	if strings.HasSuffix(input, "_right") {
		return strings.TrimSuffix(input, "_right"), SideRight
	}
	return input, SideBoth
}

// IsValidSlug returns true if the slug is a scoreable muscle group.
func IsValidSlug(slug string) bool {
	_, ok := muscleRegistry[slug]
	return ok
}

// GetMuscleInfo returns info about a muscle slug.
func GetMuscleInfo(slug string) (MuscleInfo, bool) {
	info, ok := muscleRegistry[slug]
	return info, ok
}

// AllSlugs returns all valid muscle slugs.
func AllSlugs() []string {
	slugs := make([]string, 0, len(muscleRegistry))
	for s := range muscleRegistry {
		slugs = append(slugs, s)
	}
	return slugs
}
