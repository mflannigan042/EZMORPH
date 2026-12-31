# Accessibility record

Target: WCAG 2.2 AA (PRD section 14), 44 px touch targets (PRD FR list). Audit run on 18 December 2026 against the web build. This is a record of what was checked and what is still open, not a certificate.

## How it was checked

- **axe-core 4** (WCAG 2.0/2.1/2.2 A and AA plus best-practice rules) on nine screens at 375 px wide: onboarding, sign-in, paywall, editor (all seven tabs, with a photo open), projects, settings, terms, support, delete account. axe lives outside the repo (it is not a dependency); to repeat, load `axe.min.js` into the page with Playwright and call `axe.run`.
- **Touch targets:** every link, button, tab, radio, slider and input measured with `getBoundingClientRect` at 375 px. Anything under 44 px in either direction was listed.
- **Contrast:** `src/constants/contrast.test.ts` computes WCAG ratios from the brand tokens in `src/constants/theme.ts`. It fails the build if a text color drops under 4.5:1 or a control border or selection mark under 3:1 on a background it is used on.
- **Keyboard:** Tab order and focus ring on settings and terms; arrow keys on a slider.
- **Reduced motion:** browser emulation of `prefers-reduced-motion: reduce`.
- **Zoom:** the exported page's viewport meta is read by `pageHtml` (`src/content/seoHtml.ts`), which refuses to build if it contains `maximum-scale` or `user-scalable=no`. It does not today. The photo preview itself takes pinches (`ownsTouch`), so page zoom has to start outside it.

## Found and fixed

| Finding | Fix |
| --- | --- |
| Footer links (Terms, Privacy, Support) 28 px tall | 44 px minimum (`LegalLinks`) |
| Reset link 36 × 16 px | 44 px target, negative margin keeps the row height (`resetBtn`) |
| Editor tabs squeezed to 33 px ("AI") | 48 px minimum, the row scrolls sideways when it does not fit |
| Chips narrower than 44 px (for example "X") | `minWidth: 44` |
| Sliders 20 px tall; border color swatches 36 px | 44 px |
| Slider had no value for assistive tech and could not be reached by keyboard | ARIA value, tab stop, arrow, Page, Home and End keys (`sliderKeys.ts`) |
| Selected chip, tab and plan were not exposed on web (react-native-web drops `accessibilityState`) | `aria-pressed`, `aria-selected`, `aria-checked` |
| Logo image had no alt text | Marked decorative; the heading carries the name |
| Step dots had a label but no role | `role="img"` |
| No page landmark | `role="main"` on every screen |
| Keyboard focus ring was near-black on a dark page (invisible) | 2 px orange ring, 9:1 on the page (`FOCUS_CSS`, added at export) |
| Input and sticker-button borders 1.2 to 1.35:1 | New `Colors.edge` token, 3.3:1 or more |
| No reduced-motion handling | Screen changes and the purchase spinner stop moving; on web a `prefers-reduced-motion` rule shortens CSS transitions and animations |
| Literal colors for selected states | `Colors.selected`, `Colors.planSelected` |

Result: zero axe violations and zero targets under 44 px on those screens, except the one noted below.

## Left alone on purpose

- The support email inside a paragraph (20 px tall) is an inline link. WCAG 2.5.8 exempts inline links, so it stays inline text.
- Text-on-photo and the Skia canvas are drawn by the user's own choices, so their contrast is the user's call.

## Still open

- **Arrow keys on the picture itself.** Crop, the photo, text, stickers and collage photos can all be moved with sliders (which arrow keys work), but the crop handles and the picture don't take arrow keys directly. (PRD wants keyboard crop handles.)
- **Screen-reader text for the canvas.** The preview is one drawing with a hint; crop size and what the picture shows are not announced.
- **Not tried with a screen reader.** No VoiceOver, TalkBack or NVDA run. Native slider and tab roles are untested on phones.
- **Phones.** Everything above was measured in Chrome. Target sizes, font scaling (large text) and the reduce-motion setting were not tried on iPhone or Android.
- **Text size.** Some 10 to 13 px text remains (chip sublabels, small notes). Contrast passes; size does not meet the PRD's "no 10 and 11 px text" aim.
- **Safari and Firefox** were not used.
