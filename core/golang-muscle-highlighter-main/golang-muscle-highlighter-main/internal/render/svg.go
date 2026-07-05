package render

import (
	"fmt"
	"strings"

	"github.com/stealinglight/muscle-highlighter/internal/assets"
	"github.com/stealinglight/muscle-highlighter/internal/colors"
	"github.com/stealinglight/muscle-highlighter/internal/schema"
)

// ResolvedScore holds the resolved scoring information for a muscle,
// including bilateral left/right breakdown.
type ResolvedScore struct {
	Score      float64
	Side       schema.Side
	LeftScore  float64
	RightScore float64
}

// ResolveScores takes raw input scores (which may include _left/_right suffixes)
// and produces a map of base slugs to ResolvedScore values.
func ResolveScores(input map[string]float64) map[string]*ResolvedScore {
	resolved := make(map[string]*ResolvedScore)
	for key, val := range input {
		slug, side := schema.ParseSlugInput(key)
		if !schema.IsValidSlug(slug) {
			continue
		}
		if _, ok := resolved[slug]; !ok {
			resolved[slug] = &ResolvedScore{}
		}
		rs := resolved[slug]
		switch side {
		case schema.SideBoth:
			rs.Score = val
			rs.Side = schema.SideBoth
			rs.LeftScore = val
			rs.RightScore = val
		case schema.SideLeft:
			rs.LeftScore = val
			rs.Side = schema.SideLeft
		case schema.SideRight:
			rs.RightScore = val
			rs.Side = schema.SideRight
		}
	}
	// If both left and right were specified individually, mark as SideBoth.
	for _, rs := range resolved {
		if rs.LeftScore > 0 && rs.RightScore > 0 && rs.Side != schema.SideBoth {
			rs.Side = schema.SideBoth
		}
	}
	return resolved
}

// RenderBodyView produces an SVG string for the given gender, view, muscle scores, and theme.
func RenderBodyView(gender, view string, scores map[string]float64, theme colors.Theme) (string, error) {
	asset, err := assets.GetAsset(gender, view)
	if err != nil {
		return "", err
	}

	resolved := ResolveScores(scores)
	defaultFill := colors.ColorToHex(theme.BodyFill)
	outlineColor := colors.ColorToHex(theme.BodyOutline)

	var b strings.Builder
	fmt.Fprintf(&b, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s">`, asset.ViewBox.String())
	b.WriteString("\n")

	if asset.Outline != "" {
		fmt.Fprintf(&b, `<path d="%s" fill="none" stroke="%s" stroke-width="2" vector-effect="non-scaling-stroke"/>`, asset.Outline, outlineColor)
		b.WriteString("\n")
	}

	for _, muscle := range asset.Muscles {
		rs, hasScore := resolved[muscle.Slug]

		for _, p := range muscle.Common {
			fill := defaultFill
			if hasScore {
				score := rs.Score
				if score == 0 && (rs.LeftScore > 0 || rs.RightScore > 0) {
					score = (rs.LeftScore + rs.RightScore) / 2
				}
				if score > 0 {
					fill = colors.ColorToHex(theme.Gradient.ColorAt(score))
				}
			}
			fmt.Fprintf(&b, `<path d="%s" fill="%s"/>`, p, fill)
			b.WriteString("\n")
		}

		for _, p := range muscle.Left {
			fill := defaultFill
			if hasScore && (rs.Side == schema.SideBoth || rs.Side == schema.SideLeft) && rs.LeftScore > 0 {
				fill = colors.ColorToHex(theme.Gradient.ColorAt(rs.LeftScore))
			}
			fmt.Fprintf(&b, `<path d="%s" fill="%s"/>`, p, fill)
			b.WriteString("\n")
		}

		for _, p := range muscle.Right {
			fill := defaultFill
			if hasScore && (rs.Side == schema.SideBoth || rs.Side == schema.SideRight) && rs.RightScore > 0 {
				fill = colors.ColorToHex(theme.Gradient.ColorAt(rs.RightScore))
			}
			fmt.Fprintf(&b, `<path d="%s" fill="%s"/>`, p, fill)
			b.WriteString("\n")
		}
	}

	b.WriteString("</svg>")
	return b.String(), nil
}
