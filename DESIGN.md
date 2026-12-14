---
version: alpha
name: TalaKip
description: A guided ledger for Filipino small businesses.
colors:
  ground: "#fffdf7"
  ink: "#102920"
  muted: "#41554d"
  signal: "#045d3e"
  expense: "#aa501c"
  highlight: "#fff0b9"
typography:
  display:
    fontFamily: Schibsted Grotesk
    fontSize: 48px
    fontWeight: 700
    letterSpacing: -0.045em
  body:
    fontFamily: Instrument Sans
    fontSize: 16px
    lineHeight: 1.55
rounded:
  sm: 5px
  md: 11px
spacing:
  sm: 8px
  md: 16px
  lg: 24px
components:
  button-primary:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.ground}"
    rounded: "{rounded.md}"
    padding: 0 24px
---

# TalaKip public pages

## Visual theme
Use a bound book as the reference for the primary table on each page. A green left edge and stacked paper edges distinguish it from ordinary content. Reserve the highlighter for the transaction KipAI explains and the recommended plan.

## Color and type
Keep the wordmark, warm paper, ink and local fonts from tokens.css and style.css. Use the existing green button fill for actions. Expenses use a minus sign and burnt orange. Align amounts with tabular figures. Keep comparison headings readable at phone widths.

## Layout and components
Use the shared container, sticky header, mobile disclosure, footer and existing focus ring. Vite includes the homepage header and footer when building pricing. Use the same type scale and table rules on both routes. The homepage gives a worked example, while the pricing table aligns each plan against the same question. Keep the transaction table independently scrollable on narrow screens.

## Constraints
Preserve the two plan names, PHP prices, user-provided section order and sample links. Avoid generic sparkle glyphs, decorative waves, glowing panels, and a stack of equally raised cards. Keep sign-up and payment states distinct.
