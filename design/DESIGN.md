---
version: alpha
name: A love letter to Seoul's food
description: Editorial scrollytelling about Seoul's restaurants. Two surfaces (paper and film), two accents (cerulean and mustard), one warm neutral ramp.

colors:
  # ---- primitives: scale names, no meaning. Components never use these. ----
  # Every step of a family holds one OKLCH hue, so a ramp does not drift as it
  # darkens; only L and C move. neutral and cream sit on 92 deg, cerulean on
  # 236 and mustard on 86. There is one blue, not two: the night sea is the
  # bottom of the cerulean ramp, not a separate navy.
  neutral:            # H 92
    "50":  "#FBFAF6"
    "100": "#F3F1E9"
    "200": "#E8E5DC"
    "300": "#DCD8CB"
    "400": "#CEC9BB"
    "600": "#777262"
    "700": "#444034"
    "900": "#17150F"
    "950": "#0C0B09"
  cream:              # H 92
    "50":  "#FAF7EE"
  cerulean:           # H 236
    "50":  "#E4EFF6"
    "100": "#D0E3EF"
    "200": "#CADAE4"
    "300": "#91C1DF"
    "400": "#71A2C1"
    "500": "#3F97C7"
    "600": "#2088BB"
    "800": "#0E6188"
    "900": "#082737"
    "950": "#06151F"
  mustard:            # H 86
    "50":  "#F9EAC9"
    "100": "#FEF0D2"
    "200": "#E8CE97"
    "300": "#FBD88B"
    "400": "#E9BF5C"
    "600": "#C39A35"
    "800": "#8B6A12"

  # ---- roles: the job, not the colour. Everything in the page uses these. ----
  surface-page:      "{colors.neutral.50}"
  surface-raised:    "{colors.neutral.100}"
  surface-overlay:   "{colors.neutral.50 / 0.95}"
  surface-film:      "{colors.cerulean.950}"
  surface-video:     "{colors.neutral.950}"

  content-primary:   "{colors.neutral.900}"
  content-secondary: "{colors.neutral.700}"
  content-tertiary:  "{colors.neutral.600}"
  content-on-film:   "{colors.cream.50}"
  content-on-film-2: "{colors.cream.50 / 0.66}"

  border-default:    "{colors.neutral.300}"
  border-strong:     "{colors.neutral.900 / 0.25}"
  border-hairline:   "{colors.neutral.900 / 0.04}"

  accent:            "{colors.cerulean.600}"
  accent-wash:       "{colors.cerulean.50}"
  highlight:         "{colors.mustard.400}"
  highlight-wash:    "{colors.mustard.50}"
  selection:         "{colors.mustard.400 / 0.30}"

  scrim-film:        "{colors.cerulean.950 / 0.50}"
  scrim-video:       "{colors.neutral.950 / 0.55}"

  map-dong:          "{colors.neutral.200}"
  map-land-night:    "{colors.cerulean.900}"
  map-coast:         "{colors.cerulean.400 / 0.55}"
  map-seoul-lit:     "{colors.neutral.200}"
  map-seoul-edge:    "{colors.cerulean.300}"
  map-arc:           "{colors.cerulean.100 / 0.30}"
  map-trail:         "{colors.cerulean.100}"
  map-origin:        "{colors.cerulean.100 / 0.55}"
  map-water:         "{colors.cerulean.200}"
  mark-comparison:   "{colors.neutral.400}"

  ramp-low-3:        "{colors.mustard.800}"
  ramp-low-2:        "{colors.mustard.600}"
  ramp-low-1:        "{colors.mustard.200}"
  ramp-neutral:      "{colors.neutral.200}"
  ramp-high-1:       "{colors.cerulean.100}"
  ramp-high-2:       "{colors.cerulean.300}"
  ramp-high-3:       "{colors.cerulean.500}"
  ramp-high-4:       "{colors.cerulean.800}"

families:
  serif:  "\"Newsreader\", \"Pretendard Variable\", Pretendard, Georgia, \"Times New Roman\", serif"
  sans:   "\"Libre Franklin\", -apple-system, BlinkMacSystemFont, \"Helvetica Neue\", Arial, sans-serif"
  korean: "\"Pretendard Variable\", Pretendard, \"Apple SD Gothic Neo\", \"Noto Sans KR\", sans-serif"

typography:
  label-xs:
    fontFamily: "{families.sans}"
    fontSize: 0.6875rem
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.01em
  label:
    fontFamily: "{families.sans}"
    fontSize: 0.8125rem
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: 0.01em
  ui:
    fontFamily: "{families.sans}"
    fontSize: 0.9375rem
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0
  body-xs:
    fontFamily: "{families.serif}"
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: -0.01em
  ui-lg:
    fontFamily: "{families.sans}"
    fontSize: 1.0625rem
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.01em
  body-sm:
    fontFamily: "{families.serif}"
    fontSize: 1.0625rem
    fontWeight: 400
    lineHeight: 1.62
    letterSpacing: -0.01em
  body:
    fontFamily: "{families.serif}"
    fontSize: clamp(1.0625rem, 0.55vw + 0.95rem, 1.1875rem)
    fontWeight: 400
    lineHeight: 1.62
    letterSpacing: -0.01em
  lede:
    fontFamily: "{families.serif}"
    fontSize: 1.1875rem
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: -0.01em
  name:
    fontFamily: "{families.serif}"
    fontSize: 1.375rem
    fontWeight: 400
    lineHeight: 1.22
    letterSpacing: -0.01em
  h3:
    fontFamily: "{families.sans}"
    fontSize: 1.375rem
    fontWeight: 800
    lineHeight: 1.22
    letterSpacing: -0.018em
  deck:
    fontFamily: "{families.serif}"
    fontSize: clamp(1.15rem, 1.6vw, 1.5rem)
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: -0.01em
  pull:
    fontFamily: "{families.serif}"
    fontSize: clamp(1.45rem, 2.6vw, 1.9rem)
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: -0.01em
  turn:
    fontFamily: "{families.serif}"
    fontSize: clamp(1.7rem, 3vw, 2.4rem)
    fontWeight: 400
    lineHeight: 1.22
    letterSpacing: -0.01em
  h2:
    fontFamily: "{families.sans}"
    fontSize: clamp(1.9rem, 4.2vw, 3.1rem)
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: -0.025em
  display-2:
    fontFamily: "{families.sans}"
    fontSize: clamp(2.2rem, 4.4vw, 3.6rem)
    fontWeight: 800
    lineHeight: 1
    letterSpacing: -0.02em
  display-1:
    fontFamily: "{families.sans}"
    fontSize: clamp(2.8rem, 7vw, 6.2rem)
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: -0.035em

texture:
  # One tile of grey noise, drawn by the browser rather than shipped as a file.
  # It is the page's paper stock: the same grain over the cream and over the
  # night, so the two surfaces read as one material printed light and dark.
  grain-image: 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27180%27 height=%27180%27%3E%3Cfilter id=%27n%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.62%27 numOctaves=%274%27 stitchTiles=%27stitch%27/%3E%3CfeColorMatrix type=%27saturate%27 values=%270%27/%3E%3C/filter%3E%3Crect width=%27180%27 height=%27180%27 filter=%27url(%23n)%27/%3E%3C/svg%3E")'
  grain-size: 180px
  grain-opacity: "0.12"

spacing:
  "3xs": 0.125rem
  "2xs": 0.25rem
  xs: 0.375rem
  sm: 0.5rem
  md: 0.75rem
  base: 1rem
  lg: 1.5rem
  xl: 2rem
  "2xl": 2.5rem
  "3xl": 3rem
  "4xl": 4rem
  "5xl": 5rem
  "6xl": 6rem
  gutter: clamp(1.25rem, 5vw, 4rem)
  measure: 34rem

rounded:
  none: "0"
  sm: 3px
  full: 50%

shadow:
  film-text: "0 2px 24px {colors.cerulean.950 / 0.85}, 0 0 2px {colors.cerulean.950 / 0.6}"
  hairline: "0 1px 0 {colors.border-default}"
  ring:     "0 0 0 0.5px {colors.neutral.900 / 0.12}"
  raised:   "0 1px 0 {colors.neutral.900 / 0.04}, 0 14px 34px -22px {colors.neutral.900 / 0.30}"
  overlay:  "0 0 1px 1px {colors.neutral.900 / 0.10}, 0 18px 40px -22px {colors.neutral.900 / 0.45}"

motion:
  press:
    duration: 80ms
    timingFunction: "{motion.ease-out}"
  exit:
    duration: 140ms
    timingFunction: "{motion.ease-out}"
  base:
    duration: 160ms
    timingFunction: "{motion.ease-out}"
  enter:
    duration: 180ms
    timingFunction: "{motion.ease-out}"
  slow:
    duration: 400ms
    timingFunction: "{motion.ease-out}"
  crossfade:
    duration: 600ms
    timingFunction: ease
  reveal:
    duration: 700ms
    timingFunction: "{motion.ease-out}"
  hero-enter:
    duration: 700ms
    timingFunction: "{motion.ease-out}"
  hero-stagger:
    duration: 70ms
    timingFunction: ease
  video-fade:
    duration: 1400ms
    timingFunction: ease
  ease-out: cubic-bezier(0.23, 1, 0.32, 1)
  ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)

deprecated:
  accent: "{colors.accent}"
  accent-wash: "{colors.accent-wash}"
  paper: "{colors.surface-page}"
  paper-2: "{colors.surface-raised}"
  rule: "{colors.border-default}"
  ink: "{colors.content-primary}"
  ink-2: "{colors.content-secondary}"
  muted: "{colors.content-tertiary}"
  accent-2: "{colors.highlight}"
  accent-2-wash: "{colors.highlight-wash}"
  water: "{colors.map-water}"
  lq-lo-3: "{colors.ramp-low-3}"
  lq-lo-2: "{colors.ramp-low-2}"
  lq-lo-1: "{colors.ramp-low-1}"
  lq-mid: "{colors.ramp-neutral}"
  lq-hi-1: "{colors.ramp-high-1}"
  lq-hi-2: "{colors.ramp-high-2}"
  lq-hi-3: "{colors.ramp-high-3}"
  lq-hi-4: "{colors.ramp-high-4}"
  serif: "{families.serif}"
  sans: "{families.sans}"
  display: "{families.sans}"
  ko: "{families.korean}"
  measure: "{spacing.measure}"
  gut: "{spacing.gutter}"
  ease-out: "{motion.ease-out}"
  ease-in-out: "{motion.ease-in-out}"

omitted:
  - section: Voice & Content Strategy
    reason: The article's prose rules live in CLAUDE.md, not here.
---

## Overview

An editorial piece, not a product. It is read top to bottom once, so hierarchy
has to work at a glance and nothing on screen explains itself in prose. The
reference points are The Pudding and NYT interactives.

The page has two surfaces that coexist rather than two themes that swap. **Paper**
is the default: a warm off-white with near-black serif text. **Film** is the
title page, the video and the statements: a cool near-black with cream text. A
reader scrolls between them, so both are always live and neither is a
preference, which is why there are no `light:` and `dark:` blocks above.

## Colors

Two accents, each with one job. Cerulean is the data: every mark, every line,
every shaded map, and the night the title page and the world map are drawn on.
Mustard is the highlighter, never a data colour — the moment mustard encodes a
value, a reader has to ask which of the two scales they are looking at.

- **surface-page**: The article's background, and the ground every chart sits on.
- **surface-raised**: Cards and the restaurant map's ground.
- **surface-overlay**: Cards over the map, which let the page show through.
  - Use: the two things in a box, the explore control and a restaurant's card.
  - Avoid: a solid panel, or a sixth hand-tuned alpha. This one replaced five.
- **surface-film** / **surface-video**: The two dark grounds. Film is the bottom
  of the cerulean ramp, under the title page and the opening map; video is the
  warm black behind footage.
- **content-primary**: Body copy and headings on paper.
- **content-secondary**: Captions, ledes, footer, and the second line of a chart label.
- **content-tertiary**: Axis labels, tick text, keys, timestamps.
  - Avoid: anything longer than one line. It is too light to read at length —
    use `content-secondary`.
- **content-on-film**: All text on `surface-film` and `surface-video`.
- **border-default**: Rules between sections and around figures.
- **border-strong**: Swatch outlines and anything that must hold its edge on a
  coloured fill.
- **border-hairline**: The top edge of a raised card, under its shadow.
- **accent-wash** / **highlight-wash**: Fills behind text, never text itself. Both
  sit above 0.94 lightness.
- **content-on-film-2**: The deck and byline on the title page, and any second
  voice on the night. It is `content-on-film` at 0.66, 7.8:1 on `surface-film`.
- **selection**: `::selection` on film. On paper, selection uses `accent-wash`.
- **map-dong**: The city's ground on the story map, and the choropleth's
  unshaded state. The field around the city is `surface-page`, so the map has
  no edge against the sections above and below it; Seoul reads because the city
  is a step darker than the page.
  - Avoid: raising it towards the page. The 0.06 gap in L is the whole
    silhouette, and `ramp-neutral` sits on the same value by design.
- **ramp-neutral**: The diverging scale's zero point, where a dong matches the
  city average.
  - Avoid: a background. It is a data value — on a map it means something.
- **mark-comparison**: Non-Seoul marks beside Seoul's own.
- **map-land-night**, **map-coast**, **map-seoul-lit**, **map-seoul-edge**,
  **map-arc**, **map-trail**, **map-origin**: The opening world map, drawn at
  night. The flights and the city outline are cerulean, the same family as the
  charts and maps, so one colour means "what this is about" from the first
  screen to the last. They are light cerulean rather than `accent` because the
  canvas composites them additively over the sea, where a mid-tone blue adds
  almost nothing.

Contrast on `surface-page` (#FBFAF6): content-primary 17.5:1, content-secondary
9.9:1, content-tertiary 4.6:1 — all pass AA for body text. On `surface-film`
(#06151F), content-on-film is 17.3:1. `accent` on paper is 3.8:1, which clears
AA for the 22px and larger text it is used on, and for marks and borders, but
not for body copy.

## Typography

Two faces. **Newsreader** (serif) carries the article: everything a reader reads
in sentences. **Libre Franklin** (sans) carries the interface and the display
type: headings, labels, numbers, controls. **Pretendard** sets Korean.

Each type token carries its own size, weight, leading and tracking, because
those four move together and splitting them is how a page ends up with forty
sizes and eleven line-heights. Pick a role, not a size.

- **label-xs** (11px): Axis labels, legend keys, scale ends. The floor.
- **label** (13px): Captions, tick text, place kind, tooltips, the footer.
- **ui** (15px): Controls, the picker, the byline, map scale numbers.
- **ui-lg** (17px): Figure titles and the explorer nudge -- sans at body size.
- **body-xs** (14px): Figure captions and the footer -- small serif prose.
- **body-sm** (17px): Body copy inside a card or a scrolly step, and a place
  name in a compact card.
- **body** (17→19px fluid): The article's own paragraphs.
- **lede** (19px): The first paragraph of a chapter.
- **name** (22px): A place's name on its card. Serif, because it is a name
  and not a heading.
- **h3** (22px): Sub-headings.
- **deck**: The hero deck and chapter ledes.
- **pull**: Statements and pull quotes over film.
- **turn**: The two lines where the article changes direction.
- **h2**: Section headings.
- **display-2**: The one big count in the explorer.
- **display-1**: The article title. Used once.

`strong` is weight 600, the top of Newsreader's loaded 300–600 range.
`font-synthesis: none` is set so a missing weight is visible instead of faked.

The drop cap (`.drop::first-letter`, 4.1em at 0.78 leading) is sized against its
own paragraph, so it stays off the scale by design.

## Layout & Spacing

A 2px-based scale: 2, 4, 6, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96px. `gutter` is the
page's side margin and `measure` caps a reading column at 34rem (about 65
characters at body size). Space siblings with `gap` on the parent. Chapters are
two columns above 1000px, one below.

## Elevation & Depth

Four levels, and nothing between them. `hairline` is a 1px rule standing in for
a border. `ring` outlines a swatch. `raised` lifts a card off the page. `overlay`
lifts a menu off everything. `film-text` works the other way: it darkens the
footage behind a line of text so the line stays readable. Every shadow is
tinted with `neutral.900` rather than black, so it reads as the paper
darkening rather than as grey laid on top.

## Shapes

`sm` (3px) on everything that has a radius: cards, photos, controls. `full` is
for dots only. The page is editorial, so most edges are square.

## Motion & Micro-interaction

Five UI durations and one editorial one. Entrances and exits both use `ease-out`,
so movement starts the instant it is triggered; `enter` (180ms) is slower than
`exit` (140ms) because leaving should not be an entrance played backwards.
`crossfade` (600ms, plain `ease`) is the long dissolve between pinned scrolly
layers, which is the only motion a reader watches rather than causes.

Scene-length animations in keyframes (0.7s–6s) are timed to their own content
and stay as literals.

Every transition names its properties. `transition: all` is never correct here:
the page animates during scroll, and animating a layout property drops frames.

## Components

Reusable components and their metadata live in `design/components/`.

## Do's and Don'ts

- Use a role, never a primitive. `--color-neutral-300` in a rule is a bug;
  `--color-border-default` is the same colour with a reason.
- Mustard never encodes a value.
- Do not add a token until a job exists that no token does. Adding one is a line
  here; removing one is an edit at every call site.
- `design/DESIGN.md` is the only place a value is decided. `site/css/tokens.css`
  is generated from it — edit it and the next build overwrites you.
