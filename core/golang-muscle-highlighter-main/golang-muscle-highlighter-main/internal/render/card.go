package render

import (
	"fmt"
	"regexp"
	"strings"

	"github.com/stealinglight/muscle-highlighter/internal/colors"
	"github.com/stealinglight/muscle-highlighter/internal/schema"
)

// xmlEscape escapes special XML characters in text content.
func xmlEscape(s string) string {
	s = strings.ReplaceAll(s, "&", "&amp;")
	s = strings.ReplaceAll(s, "<", "&lt;")
	s = strings.ReplaceAll(s, ">", "&gt;")
	return s
}

// extractViewBox extracts the viewBox attribute value from an SVG string.
func extractViewBox(svg string) string {
	re := regexp.MustCompile(`viewBox="([^"]*)"`)
	m := re.FindStringSubmatch(svg)
	if len(m) >= 2 {
		return m[1]
	}
	return "0 0 200 400"
}

// stripSVGWrapper removes the outer <svg ...> and </svg> tags, returning inner content.
func stripSVGWrapper(svg string) string {
	// Remove opening <svg ...> tag (possibly multiline)
	re := regexp.MustCompile(`(?s)<svg[^>]*>`)
	inner := re.ReplaceAllString(svg, "")
	// Remove closing </svg>
	inner = strings.TrimSuffix(strings.TrimSpace(inner), "</svg>")
	return strings.TrimSpace(inner)
}

// renderLegend produces an SVG snippet for the gradient legend bar.
// x, y are the top-left position; w, h are the bar dimensions.
func renderLegend(b *strings.Builder, x, y, w, h float64, theme colors.Theme) {
	gradID := "legendGrad"
	textColor := colors.ColorToHex(theme.TextSecondary)

	fmt.Fprintf(b, `<defs><linearGradient id="%s" x1="0" y1="0" x2="1" y2="0">`, gradID)
	fmt.Fprintf(b, `<stop offset="0%%"   stop-color="#2d5a27"/>`)
	fmt.Fprintf(b, `<stop offset="25%%"  stop-color="#4ade80"/>`)
	fmt.Fprintf(b, `<stop offset="50%%"  stop-color="#facc15"/>`)
	fmt.Fprintf(b, `<stop offset="75%%"  stop-color="#f97316"/>`)
	fmt.Fprintf(b, `<stop offset="100%%" stop-color="#ef4444"/>`)
	fmt.Fprintf(b, `</linearGradient></defs>`)
	b.WriteString("\n")

	fmt.Fprintf(b, `<rect x="%.0f" y="%.0f" width="%.0f" height="%.0f" rx="3" fill="url(#%s)"/>`,
		x, y, w, h, gradID)
	b.WriteString("\n")

	// "Low" label on the left
	fmt.Fprintf(b, `<text x="%.0f" y="%.0f" font-size="10" fill="%s" text-anchor="end">Low</text>`,
		x-6, y+h/2+4, textColor)
	b.WriteString("\n")

	// "High" label on the right
	fmt.Fprintf(b, `<text x="%.0f" y="%.0f" font-size="10" fill="%s" text-anchor="start">High</text>`,
		x+w+6, y+h/2+4, textColor)
	b.WriteString("\n")
}

// embedBodySVG embeds a body SVG as a nested <svg> element at the given position/size.
func embedBodySVG(b *strings.Builder, bodySVG string, x, y, w, h float64, label string, theme colors.Theme) {
	viewBox := extractViewBox(bodySVG)
	inner := stripSVGWrapper(bodySVG)
	labelColor := colors.ColorToHex(theme.TextSecondary)

	// Label above the body view
	labelX := x + w/2
	labelY := y - 4
	fmt.Fprintf(b,
		`<text x="%.0f" y="%.0f" font-size="11" fill="%s" text-anchor="middle" letter-spacing="2" font-weight="bold">%s</text>`,
		labelX, labelY, labelColor, label)
	b.WriteString("\n")

	// Nested SVG
	fmt.Fprintf(b,
		`<svg x="%.0f" y="%.0f" width="%.0f" height="%.0f" viewBox="%s">`,
		x, y, w, h, viewBox)
	b.WriteString("\n")
	b.WriteString(inner)
	b.WriteString("\n</svg>\n")
}

// RenderCard produces a full card SVG with front and back body views.
func RenderCard(fm *schema.FatigueMap, theme colors.Theme) (string, error) {
	frontScores := fm.Front
	if frontScores == nil {
		frontScores = map[string]float64{}
	}
	backScores := fm.Back
	if backScores == nil {
		backScores = map[string]float64{}
	}

	frontSVG, err := RenderBodyView(fm.Gender, "front", frontScores, theme)
	if err != nil {
		return "", fmt.Errorf("render front: %w", err)
	}
	backSVG, err := RenderBodyView(fm.Gender, "back", backScores, theme)
	if err != nil {
		return "", fmt.Errorf("render back: %w", err)
	}

	bgColor := colors.ColorToHex(theme.Background)
	textPrimary := colors.ColorToHex(theme.TextPrimary)
	textSecondary := colors.ColorToHex(theme.TextSecondary)

	var b strings.Builder

	const (
		sideBySideW = 800
		sideBySideH = 580
		stackedW    = 420
		stackedH    = 960
	)

	// Header / top padding
	const headerH = 60.0
	const padding = 20.0
	const legendH = 8.0
	const legendBarH = 16.0
	const legendAreaH = legendBarH + 20.0 // bar + labels

	layout := fm.Layout
	if layout == "" {
		layout = "side-by-side"
	}

	if layout == "stacked" {
		cardW := float64(stackedW)
		cardH := float64(stackedH)

		fmt.Fprintf(&b, `<svg xmlns="http://www.w3.org/2000/svg" width="%.0f" height="%.0f" viewBox="0 0 %.0f %.0f">`,
			cardW, cardH, cardW, cardH)
		b.WriteString("\n")

		// Background
		fmt.Fprintf(&b, `<rect width="%.0f" height="%.0f" rx="12" fill="%s"/>`, cardW, cardH, bgColor)
		b.WriteString("\n")

		// Title
		fmt.Fprintf(&b, `<text x="%.0f" y="32" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="16" font-weight="600" fill="%s">%s</text>`,
			padding, textPrimary, xmlEscape(fm.Meta.Title))
		b.WriteString("\n")

		// Subtitle
		if fm.Meta.Subtitle != "" {
			fmt.Fprintf(&b, `<text x="%.0f" y="50" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="12" fill="%s">%s</text>`,
				padding, textSecondary, xmlEscape(fm.Meta.Subtitle))
			b.WriteString("\n")
		}

		// Body area: split vertically
		bodyAreaTop := headerH
		bodyAreaH := cardH - headerH - legendAreaH - padding
		halfH := bodyAreaH / 2
		bodyW := cardW - 2*padding
		labelOffset := 16.0

		// Front (top)
		frontTop := bodyAreaTop + labelOffset
		embedBodySVG(&b, frontSVG, padding, frontTop, bodyW, halfH-labelOffset, "FRONT", theme)

		// Back (bottom)
		backTop := bodyAreaTop + halfH + labelOffset
		embedBodySVG(&b, backSVG, padding, backTop, bodyW, halfH-labelOffset, "BACK", theme)

		// Legend (inset to leave room for Low/High labels)
		legendMargin := 30.0
		legendY := cardH - legendAreaH - padding/2
		legendW := cardW - 2*padding - 2*legendMargin
		renderLegend(&b, padding+legendMargin, legendY, legendW, legendBarH, theme)

		b.WriteString("</svg>")

	} else {
		// side-by-side (default)
		cardW := float64(sideBySideW)
		cardH := float64(sideBySideH)

		fmt.Fprintf(&b, `<svg xmlns="http://www.w3.org/2000/svg" width="%.0f" height="%.0f" viewBox="0 0 %.0f %.0f">`,
			cardW, cardH, cardW, cardH)
		b.WriteString("\n")

		// Background
		fmt.Fprintf(&b, `<rect width="%.0f" height="%.0f" rx="12" fill="%s"/>`, cardW, cardH, bgColor)
		b.WriteString("\n")

		// Title
		fmt.Fprintf(&b, `<text x="%.0f" y="32" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="16" font-weight="600" fill="%s">%s</text>`,
			padding, textPrimary, xmlEscape(fm.Meta.Title))
		b.WriteString("\n")

		// Subtitle
		if fm.Meta.Subtitle != "" {
			fmt.Fprintf(&b, `<text x="%.0f" y="50" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="12" fill="%s">%s</text>`,
				padding, textSecondary, xmlEscape(fm.Meta.Subtitle))
			b.WriteString("\n")
		}

		// Body area: split horizontally
		bodyAreaTop := headerH
		bodyAreaH := cardH - headerH - legendAreaH - padding
		halfW := (cardW - 2*padding) / 2
		labelOffset := 16.0

		// Front (left)
		frontLeft := padding
		frontTop := bodyAreaTop + labelOffset
		embedBodySVG(&b, frontSVG, frontLeft, frontTop, halfW, bodyAreaH-labelOffset, "FRONT", theme)

		// Back (right)
		backLeft := padding + halfW
		backTop := bodyAreaTop + labelOffset
		embedBodySVG(&b, backSVG, backLeft, backTop, halfW, bodyAreaH-labelOffset, "BACK", theme)

		// Legend (inset to leave room for Low/High labels)
		legendMargin := 40.0
		legendY := cardH - legendAreaH - padding/2
		legendW := cardW - 2*padding - 2*legendMargin
		renderLegend(&b, padding+legendMargin, legendY, legendW, legendBarH, theme)

		b.WriteString("</svg>")
	}

	return b.String(), nil
}

// RenderCardView produces a single-view card SVG showing only the specified view ("front" or "back").
func RenderCardView(fm *schema.FatigueMap, theme colors.Theme, view string) (string, error) {
	var scores map[string]float64
	var label string

	switch view {
	case "back":
		scores = fm.Back
		label = "BACK"
	default:
		scores = fm.Front
		label = "FRONT"
	}
	if scores == nil {
		scores = map[string]float64{}
	}

	bodySVG, err := RenderBodyView(fm.Gender, view, scores, theme)
	if err != nil {
		return "", fmt.Errorf("render %s: %w", view, err)
	}

	bgColor := colors.ColorToHex(theme.Background)
	textPrimary := colors.ColorToHex(theme.TextPrimary)
	textSecondary := colors.ColorToHex(theme.TextSecondary)

	const (
		cardW        = 420.0
		cardH        = 550.0
		padding      = 20.0
		headerH      = 60.0
		legendBarH   = 16.0
		legendAreaH  = legendBarH + 20.0
		labelOffset  = 16.0
	)

	var b strings.Builder

	fmt.Fprintf(&b, `<svg xmlns="http://www.w3.org/2000/svg" width="%.0f" height="%.0f" viewBox="0 0 %.0f %.0f">`,
		cardW, cardH, cardW, cardH)
	b.WriteString("\n")

	// Background
	fmt.Fprintf(&b, `<rect width="%.0f" height="%.0f" rx="12" fill="%s"/>`, cardW, cardH, bgColor)
	b.WriteString("\n")

	// Title
	fmt.Fprintf(&b, `<text x="%.0f" y="32" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="16" font-weight="600" fill="%s">%s</text>`,
		padding, textPrimary, xmlEscape(fm.Meta.Title))
	b.WriteString("\n")

	// Subtitle
	if fm.Meta.Subtitle != "" {
		fmt.Fprintf(&b, `<text x="%.0f" y="50" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="12" fill="%s">%s</text>`,
			padding, textSecondary, xmlEscape(fm.Meta.Subtitle))
		b.WriteString("\n")
	}

	// Body area
	bodyAreaTop := float64(headerH)
	bodyAreaH := float64(cardH) - headerH - legendAreaH - padding
	bodyW := float64(cardW) - 2*padding

	embedBodySVG(&b, bodySVG, padding, bodyAreaTop+labelOffset, bodyW, bodyAreaH-labelOffset, label, theme)

	// Legend
	legendY := float64(cardH) - legendAreaH - padding/2
	legendW := float64(cardW) - 2*padding
	renderLegend(&b, padding, legendY, legendW, legendBarH, theme)

	b.WriteString("</svg>")

	return b.String(), nil
}
