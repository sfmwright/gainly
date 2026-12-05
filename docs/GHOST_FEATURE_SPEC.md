# GHOST Feature Specification

**Status:** Current app inventory plus planning framework. This document distinguishes observed implementation from proposed product direction; it does not replace code behavior.

## Current application

The project is a single-page web app currently branded GHOST. Its navigation exposes the following areas:

The five pillar headings are preceded by a compact **G · H · O · S · T** key, and their initials are highlighted in order: **G**uitar, **H**armony, **O**rganisation, **S**kill, **T**echnique. A **GHOST Rituals** section sits separately at the bottom and contains Practice routines only. Learning pathways appears as a non-interactive coming-soon placeholder under Organisation.

| Current area | Observed purpose / contents | GHOST pillar relationship |
|---|---|---|
| Scales | Scale explorer across the fretboard; scale playback; minor pentatonic positions | Guitar, Harmony, Skill |
| Ear trainer | Ear-training activity | Skill |
| Practice routines | Build and play practice routines | Organisation, Skill |
| Exercises | Create and work with guitar exercises and tablature | Technique |
| Scale modes | Explore scale modes | Harmony |
| Chord construction | Construct and voice chords on a fretboard | Harmony, Guitar |
| CAGED fretboard | CAGED system reference and fretboard exploration | Guitar, Harmony |
| Metronome | Time and tempo practice tool | Skill |
| Drone note | Sustained pitch for practice | Harmony, Skill |
| Circle of Fifths | Tonal and harmonic reference | Harmony |

The pillar mapping is an organising aid, not a statement that the current interface uses GHOST names.

## Confirmed behavior noted in project documentation

The existing [future-ideas.md](../future-ideas.md) records these as implemented:

- Exercises support optional per-note technique annotations. Annotations are highlighted with the current note during exercise and routine playback. Shortcuts are H (hammer-on), P (pull-off), T (tap), D (downstroke) and U (upstroke); downstrokes display as ↑ and upstrokes as ↓. Selection advances after a shortcut.
- Exercises and practice routines can be exported and imported as versioned JSON files. Routine files include their exercises. Imported items receive new IDs and do not overwrite existing items. The bundled built-in exercise catalog was removed.

Treat source code as authoritative if behavior and this summary differ.

## GHOST information architecture (current and proposed)

The current sidebar follows the five pillars in acronym order. Exercises sit under Technique; **GHOST Rituals** at the bottom contains Practice routines only. Organisation currently has a Learning pathways placeholder for future development. Other feature names and navigation remain unchanged until separately decided.

## Requirements to define before implementation

For each proposed feature, capture its user, purpose, entry point, core interactions, saved data, accessibility needs, success criteria and relationship to existing app behavior. Prioritise these areas in planning:

- GHOST Rituals and routine building
- Personalised learning paths (suggested name: GHOST Pathways)
- AI tutor (suggested name: GHOST Guide)
- Progress and goals
- Challenges and technique practice
- Interactive fretboard and music theory tools

Names other than GHOST Rituals remain proposals. No detailed requirements for these proposed features have been agreed yet.

## Product questions

- What does a user need to accomplish in each pillar?
- Which current features belong in the first GHOST information architecture?
- How should routines adapt to a learner's goals, available time and progress?
- Which content or activities need saving, export or import?
- What should progress represent, and how should it be measured?
- What are the functional and privacy boundaries for AI assistance?
