# EZMorph design tokens (appendix to PRD section 7)

No purple, violet or indigo. Contrast ratios are computed in `app/src/theme/tokens.test.ts` and must stay at or above the stated minimum.

## Colour

| Token | Light | Dark | Use | Min contrast |
|---|---|---|---|---|
| `bg` | `#FBFAF7` | `#0E1012` | page | n/a |
| `surface` | `#FFFFFF` | `#171A1D` | cards, sheets | n/a |
| `surfaceAlt` | `#F1EFE9` | `#1F2327` | wells, inputs | n/a |
| `line` | `#8C887C` | `#6B727A` | control borders | 3:1 vs bg (tested) |
| `text` | `#16181A` | `#F2F1ED` | body | 4.5:1 |
| `textMuted` | `#565B60` | `#A6ACB2` | secondary | 4.5:1 |
| `accent` | `#C2470A` | `#FF7A33` | primary action fill | text on it 4.5:1 (tested; first pick #D4510A failed at 4.2) |
| `accentText` | `#FFFFFF` | `#14100C` | text on accent | 4.5:1 |
| `info` | `#0B7A75` | `#3CC4BC` | links, info | 4.5:1 |
| `success` | `#17743F` | `#4CC083` | done | 4.5:1 |
| `warning` | `#8F5A00` | `#E8B04A` | caution | 4.5:1 |
| `danger` | `#B3321F` | `#FF7B68` | error | 4.5:1 |

## Type

| Role | Family (OFL, self-hosted) | Sizes |
|---|---|---|
| Display | Fraunces | 28, 40, 56 |
| UI | Inter | 12, 14, 16, 20 |
| Numbers | JetBrains Mono (tabular) | 12, 14, 16 |

## Space, radius, motion

Space 4 / 8 / 12 / 16 / 24 / 32 / 48. Radius 6 (controls), 12 (cards), 20 (sheets), 0 (the photo frame). Motion 120 / 200 / 320 ms, ease-out `cubic-bezier(0.2, 0, 0, 1)`; all motion off under reduced-motion. Breakpoints 480 / 768 / 1120.

## Fonts in the rough build

The rough build uses the system font stack so it ships with no font files; Fraunces, Inter and JetBrains Mono are bundled with `expo-font` in milestone M1. Source of truth for all values: `app/src/theme/tokens.ts`.
