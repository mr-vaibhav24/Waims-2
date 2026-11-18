# WAIMS 2.0 Hindi Dictionary Licence & Attribution (P2-T09b)

## 1. Dictionary Source & Standards
The `hi_IN` Devanagari spell-checking dictionary bundled in WAIMS 2.0 is based on the open-source **Hunspell Hindi Dictionary** (`hi_IN`), originally developed under the Indic Language Technology (ILDC) and OpenOffice / LibreOffice localization initiatives.

- **Language Code**: `hi_IN` (Hindi - India)
- **Script**: Devanagari (Unicode U+0900 to U+097F)
- **Encoding**: UTF-8
- **Affix Rules**: Custom optimized affix rules (`hi_IN.aff`) handling Hindi nominal declensions, adjectival agreements, and verbal conjugations.

## 2. Licences
The dictionary wordlists and affix rules are distributed under the terms of:
- **GNU Lesser General Public License (LGPL) v2.1 or later**, and/or
- **Mozilla Public License (MPL) v1.1 or later**, and/or
- **GNU General Public License (GPL) v2 or later**.

### Permitted Uses
Under these open-source licences:
- The dictionary may be freely distributed, bundled, and executed inside self-hosted and cloud environments.
- Enhancements, morphological affix additions, and scholarly terminology updates are maintained within the WAIMS monorepo under `packages/db/src/grammar/dictionaries/` and `apps/worker/src/ai/grammar/dictionaries/`.
- **Zero Third-Party Leaks**: All spell-checking and morphological parsing runs strictly in-process or via the local containerized worker without transmitting author manuscripts to external APIs.

