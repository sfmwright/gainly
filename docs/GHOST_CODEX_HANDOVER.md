# GHOST Codex Handover

## Purpose

Use these notes to connect product planning with the existing Guitar Tutor implementation. Product documents guide future work; they do not authorize an app rebrand or implementation change by themselves.

## Project snapshot

The registered Codex project is **Guitar Tutor**. The current app is a single-page web app with these top-level files:

- `index.html` — interface, navigation and page content
- `practice.js` — app behavior
- `practice.css` — app styling
- `wrighton-logo.svg` — current WrightOn logo asset
- `future-ideas.md` — implementation notes, including features marked implemented

Current displayed identity: **GHOST** using the selected dark palette and type pairing, with the GHOST emblem in the sidebar. The WrightOn logo file remains in the project but is no longer displayed. Preserve existing behavior and assets when working from product planning documents unless a separate decision approves a change.

## Documentation map

- [Product brief](GHOST_PRODUCT_BRIEF.md) — vision, audience, decisions and open questions
- [Feature specification](GHOST_FEATURE_SPEC.md) — current app inventory and requirements to define
- [Brand guide](GHOST_BRAND_GUIDE.md) — GHOST direction and naming status

Update the relevant document when product decisions change. Keep confirmed decisions distinct from suggestions and unresolved questions.

## Implementation guidance

- Treat the existing source as the record of current behavior; the feature spec is a concise inventory, not a replacement for code.
- The sidebar follows GHOST acronym order: Guitar, Harmony, Organisation, Skill, Technique, then GHOST Rituals at the bottom. Exercises are under Technique; Rituals contains Practice routines. Organisation has a non-interactive Learning pathways placeholder. Other GHOST feature names remain suggestions.
- Keep the GHOST name and selected palette/type pairing. Do not replace the WrightOn logo, restructure navigation or alter functionality solely because GHOST planning documents exist.
- Before implementing a proposed feature, agree its scope and acceptance criteria, then update the feature specification.
- Preserve exercise and routine data compatibility when changing import/export behavior; the existing project notes versioned JSON and new IDs on import.
- Keep product planning changes in these Markdown files separate from app code changes unless implementation is explicitly requested.

## Initial implementation task status

No code changes are requested by this handover. The immediate product work is to resolve the open questions in the product brief and define prioritized feature requirements before assigning implementation work.
