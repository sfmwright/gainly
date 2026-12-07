# Gainly — brand colour palette and Codex handoff

## Purpose

Gainly is a guitar tutor and practice web app. The name has a double meaning:

- **Gain** as progress: small improvements from regular practice.
- **Gain** as amp gain: guitar tone, energy and rock music.

Tagline: **Small gains, every practice.**

The chosen logo is Variation 1: an orange guitar pick containing three rising white bars. The pick represents guitar; the bars represent progress, practice streaks and audio levels.

Logo assets being supplied separately:

- `gainly-logo.png` — primary logo on a cream background.
- `gainly-logo-transparent.png` — primary logo with transparent background for light surfaces.
- `gainly-logo.svg` — editable primary logo.
- `gainly-logo-dark.png` — logo shown on a dark background.
- `gainly-logo-dark-transparent.png` — transparent logo for dark surfaces.
- `gainly-logo-dark.svg` — editable logo for dark surfaces.
- `gainly-app-icon.png` — square app icon.
- `gainly-app-icon.svg` — editable app icon.

Use the transparent light-surface logo on light backgrounds and the transparent dark-surface logo on dark backgrounds. Do not recolour the pick or wordmark outside the palette below.

## Core brand colours

| Name | Hex | Use |
| --- | --- | --- |
| Gainly Ink | `#1B1E24` | Main text on light backgrounds; dark icon surface |
| Gainly Night | `#111318` | Dark-mode page background |
| Gainly Slate | `#232730` | Raised dark surfaces; icon gradient |
| Gainly Cream | `#FFF7ED` | Light-mode page background; main text on dark backgrounds |
| Gainly Amber | `#FFBE24` | Accent, highlights, current exercise, focus in dark mode |
| Gainly Coral | `#FF5236` | Brand accent, streaks, progress gradient end |
| Gainly Coral Strong | `#C9341B` | Primary buttons on light backgrounds where white text is needed |
| Gainly Sand | `#F6EDE2` | Muted light surfaces and subtle panels |
| Gainly Taupe | `#686058` | Secondary brand neutral; use the semantic muted-text tokens below for body text |
| Gainly Teal | `#0F766E` | Success, completed practice, correct answers |

Brand gradient:

```css
--gradient-gain: linear-gradient(135deg, #FFBE24 0%, #FF5236 100%);
```

Use the gradient sparingly for progress bars, streaks, achievement highlights and logo-adjacent hero details. Do not use it behind small body text. If text sits on the gradient, use Gainly Ink and make the text large or bold.

## Semantic colour tokens

Use semantic tokens in components rather than raw brand colours. This keeps light and dark mode consistent.

### Light theme

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#FFF7ED` | Page background |
| `--bg-elevated` | `#FFFDF9` | Header, modal or raised page areas |
| `--surface` | `#FFFFFF` | Cards and panels |
| `--surface-muted` | `#F6EDE2` | Subtle panels, empty states, table stripes |
| `--surface-inverse` | `#1B1E24` | Dark panels on light pages |
| `--text` | `#1B1E24` | Primary text |
| `--text-muted` | `#655D54` | Secondary text |
| `--text-inverse` | `#FFF7ED` | Text on dark surfaces |
| `--border` | `#E7DACB` | Default borders and dividers |
| `--border-strong` | `#D8C6AF` | Stronger borders, input borders |
| `--primary` | `#C9341B` | Primary button background |
| `--primary-hover` | `#B02E17` | Primary button hover |
| `--primary-active` | `#982712` | Primary button active/pressed |
| `--on-primary` | `#FFFFFF` | Text/icons on primary buttons |
| `--accent` | `#FFBE24` | Accent fills and highlights |
| `--on-accent` | `#1B1E24` | Text/icons on amber |
| `--accent-strong` | `#FF5236` | Coral accents, streaks, chart highlights |
| `--focus` | `#9A6700` | Focus outline |
| `--success` | `#0F766E` | Success text/icons |
| `--success-bg` | `#E6F4F1` | Success backgrounds |
| `--warning` | `#93370D` | Warning text/icons |
| `--warning-bg` | `#FEF0C7` | Warning backgrounds |
| `--danger` | `#B42318` | Error/danger text/icons |
| `--danger-bg` | `#FEF3F2` | Error/danger backgrounds |
| `--info` | `#175CD3` | Informational text/icons |
| `--info-bg` | `#EFF8FF` | Informational backgrounds |

### Dark theme

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#111318` | Page background |
| `--bg-elevated` | `#171A21` | Header, modal or raised page areas |
| `--surface` | `#1B1E24` | Cards and panels |
| `--surface-muted` | `#232730` | Subtle panels, empty states, table stripes |
| `--surface-inverse` | `#FFF7ED` | Light panels on dark pages |
| `--text` | `#FFF7ED` | Primary text |
| `--text-muted` | `#C9C2B8` | Secondary text |
| `--text-inverse` | `#1B1E24` | Text on light surfaces |
| `--border` | `#343A46` | Default borders and dividers |
| `--border-strong` | `#454D5E` | Stronger borders, input borders |
| `--primary` | `#FF7A59` | Primary button background |
| `--primary-hover` | `#FF8A6B` | Primary button hover |
| `--primary-active` | `#FF6A4D` | Primary button active/pressed |
| `--on-primary` | `#1B1E24` | Text/icons on primary buttons |
| `--accent` | `#FFBE24` | Accent fills and highlights |
| `--on-accent` | `#1B1E24` | Text/icons on amber |
| `--accent-strong` | `#FF5236` | Coral accents, streaks, chart highlights |
| `--focus` | `#FFBE24` | Focus outline |
| `--success` | `#5EEAD4` | Success text/icons |
| `--success-bg` | `#123B36` | Success backgrounds |
| `--warning` | `#FDBA74` | Warning text/icons |
| `--warning-bg` | `#3A2410` | Warning backgrounds |
| `--danger` | `#FDA29B` | Error/danger text/icons |
| `--danger-bg` | `#3B1714` | Error/danger backgrounds |
| `--info` | `#84CAFF` | Informational text/icons |
| `--info-bg` | `#102A43` | Informational backgrounds |

## CSS implementation

Add these variables to the global stylesheet. If the app already has a theme system, map the existing tokens to these values instead of creating a parallel system.

```css
:root {
  color-scheme: light;

  --bg: #FFF7ED;
  --bg-elevated: #FFFDF9;
  --surface: #FFFFFF;
  --surface-muted: #F6EDE2;
  --surface-inverse: #1B1E24;

  --text: #1B1E24;
  --text-muted: #655D54;
  --text-inverse: #FFF7ED;

  --border: #E7DACB;
  --border-strong: #D8C6AF;

  --primary: #C9341B;
  --primary-hover: #B02E17;
  --primary-active: #982712;
  --on-primary: #FFFFFF;

  --accent: #FFBE24;
  --on-accent: #1B1E24;
  --accent-strong: #FF5236;
  --gradient-gain: linear-gradient(135deg, #FFBE24 0%, #FF5236 100%);

  --focus: #9A6700;
  --success: #0F766E;
  --success-bg: #E6F4F1;
  --warning: #93370D;
  --warning-bg: #FEF0C7;
  --danger: #B42318;
  --danger-bg: #FEF3F2;
  --info: #175CD3;
  --info-bg: #EFF8FF;
}

[data-theme="dark"] {
  color-scheme: dark;

  --bg: #111318;
  --bg-elevated: #171A21;
  --surface: #1B1E24;
  --surface-muted: #232730;
  --surface-inverse: #FFF7ED;

  --text: #FFF7ED;
  --text-muted: #C9C2B8;
  --text-inverse: #1B1E24;

  --border: #343A46;
  --border-strong: #454D5E;

  --primary: #FF7A59;
  --primary-hover: #FF8A6B;
  --primary-active: #FF6A4D;
  --on-primary: #1B1E24;

  --accent: #FFBE24;
  --on-accent: #1B1E24;
  --accent-strong: #FF5236;
  --gradient-gain: linear-gradient(135deg, #FFBE24 0%, #FF5236 100%);

  --focus: #FFBE24;
  --success: #5EEAD4;
  --success-bg: #123B36;
  --warning: #FDBA74;
  --warning-bg: #3A2410;
  --danger: #FDA29B;
  --danger-bg: #3B1714;
  --info: #84CAFF;
  --info-bg: #102A43;
}

body {
  background: var(--bg);
  color: var(--text);
}

:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
```

If the app supports system preference, also apply the dark token values inside `@media (prefers-color-scheme: dark)` for users who have not explicitly chosen a theme. Keep the explicit `[data-theme="dark"]` and `[data-theme="light"]` choices authoritative.

## Component guidance

- **Page:** `background: var(--bg); color: var(--text);`
- **Cards/panels:** `background: var(--surface); border: 1px solid var(--border);`
- **Muted panels:** `background: var(--surface-muted);`
- **Primary buttons:** `background: var(--primary); color: var(--on-primary);` with `--primary-hover` and `--primary-active` states.
- **Secondary buttons:** surface background, `--text` label, `--border-strong` border. On hover, use `--surface-muted`.
- **Ghost buttons/links:** `--primary` in light mode; in dark mode use `--accent` or `--primary` depending on surrounding contrast. Keep underlines or another non-colour cue for links in body text.
- **Inputs:** `background: var(--surface); color: var(--text); border: 1px solid var(--border-strong);` Placeholder text should use `--text-muted` but remain readable.
- **Progress bars:** track `--surface-muted`; fill `--gradient-gain`. For completed progress, teal `--success` is also appropriate.
- **Streaks/achievements:** coral/amber gradient or `--accent-strong`, paired with an icon or label so meaning is not carried by colour alone.
- **Current exercise:** amber accent border or badge with `--on-accent` text.
- **Completed/correct:** `--success` with `--success-bg`.
- **Missed/error:** `--danger` with `--danger-bg`.
- **Charts:** use this order: `#FF5236`, `#FFBE24`, `#0F766E`, `#6D5DF6`, `#175CD3`. In dark mode, lighten teal/blue/violet if needed for contrast against `--surface`.

## Accessibility notes

Key contrast ratios checked against the intended backgrounds:

- Light primary text `#1B1E24` on `#FFF7ED`: **15.73:1**.
- Light muted text `#655D54` on `#FFF7ED`: **6.09:1**.
- White text on light primary `#C9341B`: **5.26:1**.
- Dark primary text `#FFF7ED` on `#111318`: **17.50:1**.
- Dark muted text `#C9C2B8` on `#111318`: **10.52:1**.
- Ink text `#1B1E24` on dark primary `#FF7A59`: **6.50:1**.
- Ink text `#1B1E24` on amber `#FFBE24`: **10.05:1**.

Do not put white small text directly on coral `#FF5236`; its contrast is only about **3.22:1**. Use Coral Strong `#C9341B` for light-mode primary buttons, or ink text on coral/amber fills.

Always keep visible focus states. Do not communicate state by colour alone; pair colour with text, icons, patterns or position.

## Typography note

The logo wordmark is lowercase **gainly**. For the web app UI, use Inter if already available, otherwise the system sans-serif stack. Keep headings bold and friendly; avoid condensed or heavy metal-style display fonts in the product UI.

## Copy-paste prompt for Codex

```text
Implement the Gainly brand colour palette in this web app.

Context:
- Gainly is a guitar tutor and practice app. Tagline: “Small gains, every practice.”
- I will provide logo images separately. Use the transparent light-surface logo on light backgrounds and the transparent dark-surface logo on dark backgrounds. Use the square app icon for favicon/app-icon purposes if appropriate.
- The palette is defined in the handoff document I provide. Treat the semantic CSS variables in that document as the source of truth.

Tasks:
1. Inspect the existing styling/theme setup first. Reuse the current framework and conventions; do not add a new styling dependency just for this palette.
2. Centralise the palette as CSS custom properties or the app’s existing theme tokens. Include light theme values and dark theme values using [data-theme="dark"]. If the app already supports system preference, wire prefers-color-scheme without overriding an explicit user theme choice.
3. Replace hard-coded UI colours with semantic tokens: --bg, --surface, --surface-muted, --text, --text-muted, --border, --primary, --accent, --success, --warning, --danger, --info, --focus and --gradient-gain.
4. Apply the palette consistently to page background, header/nav, cards, buttons, links, inputs, badges, progress bars, streak/achievement states, empty states, modals and charts if present.
5. Use the amber-to-coral gradient sparingly for progress/streak/achievement highlights. Do not place small white text on coral #FF5236. Light-mode primary buttons should use #C9341B with white text; dark-mode primary buttons should use #FF7A59 with ink text #1B1E24.
6. Preserve layout and behaviour unless a colour change requires a small structural tweak. Do not redesign the app.
7. Check accessibility: visible focus states, readable muted text, and state not communicated by colour alone.
8. Run the existing build/tests/lint commands that are appropriate for the repo. Report the files changed, how theme switching works, and any places where a hard-coded colour was intentionally left.

Acceptance criteria:
- Light mode uses cream background #FFF7ED, ink text #1B1E24, white/sand surfaces and coral-strong primary buttons.
- Dark mode uses night background #111318, cream text #FFF7ED, ink/slate surfaces and readable coral/amber accents.
- The logo remains legible in both themes.
- No obvious hard-coded colours remain in core UI components except the central token definitions and any documented exceptions.
```

## Implementation checklist

- [ ] Tokens defined in one place.
- [ ] Light and dark themes both checked.
- [ ] Logo variant matches background.
- [ ] Primary buttons have hover, active, disabled and focus states.
- [ ] Inputs have readable labels, placeholders, borders and focus states.
- [ ] Progress/streak colours use the brand gradient or coral/amber accents.
- [ ] Success, warning, danger and info states are distinguishable without relying only on colour.
- [ ] Charts remain readable in both themes.
- [ ] Build/tests pass, or failures are reported with causes.
