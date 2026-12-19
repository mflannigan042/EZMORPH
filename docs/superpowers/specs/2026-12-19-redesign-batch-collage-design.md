# EZMorph redesign, Batch and Collage: design

Status: draft for the owner's approval. Nothing in `src/` has changed yet.
Written 19 December 2026. Branch: `feat/redesign-batch-collage`.

## Intent

EZMorph works, but it looks like a phone form stretched across a browser. One screen holds seven text tabs and a 250 px scrolling panel. Compress and Upscale are hidden inside the Size and AI tabs. There is no home screen. The owner wants the app to feel like one finished product, built from the Instasize and PIXEDIT style references in `Desktop\mobile app design layouts` and `Desktop\webapp design layout`.

Why it matters: people judge a photo tool in the first ten seconds. The photo has to be on screen, the controls have to stay out of its way, and the result (size in pixels, format, file size) has to be visible without hunting. Reviews of the app EZMorph studies complain about popups blocking basic editing, so the editor never interrupts.

## What we are building

1. **One design language** across every screen: tokens, a small set of shared components, one set of rules for selection, buttons and spacing.
2. **Two workspace shells** from one codebase.
   - Phone and narrow web (under 960 px wide): photo on top, tool panel below it, a scrolling tool dock at the bottom, round back and export buttons.
   - Wide web (960 px and up): persistent left navigation, large canvas in the middle, settings for the selected tool on the right.
3. **A Home screen** that starts with the photo: upload area first, tool shortcuts second, recent exports third.
4. **Tools with their own controls**, not seven copies of one form:
   - Resize and Crop: platform cards that show the user's own photo in each shape, a Fit/Fill toggle, a custom-size panel, a crop grid with ratio pills.
   - Compress: format, quality slider, target file size, live "original to new" size, and a side-by-side comparison of the original and the file that would be saved.
   - Upscale: its own tool (it is a sub-option of AI today) with factor cards, resulting pixel size, progress, and a before/after slider after a real result exists.
   - AI edits: tool tiles with a short line on each.
   - Border, Filters, Text, Stickers: same rows, restyled to the new rules.
5. **Batch** (new): many photos, one set of settings, progress, individual downloads or one ZIP.
6. **Collage** (new): two to nine photos in about 25 layouts, with gap, corner radius, margin and background.
7. **An always-visible output bar** in the editor: pixels, aspect ratio, format, quality, file size.

## Non-goals

- No change to the access model. It stays onboarding, sign-in, paywall, then the app. No free tier, no guest mode (decided 17 December, in `DECISIONS.md`).
- No new Cloud Functions, no backend change, no new data leaving the device. Batch and Collage run on the device like ordinary editing, so the Privacy Policy stays true as written.
- No light theme (dark only is a recorded decision).
- No iPhone-only work (Apple sign-in, App Store) and no analytics.
- No platform logos. The references show Instagram and Facebook marks; we draw original icons (a monogram badge per platform group).
- Batch and Collage are not saved into Projects in this version. A collage is made and exported in one visit.

## Anti-goals (a failure even if it technically works)

- Any purple, violet or indigo. Any muddy brown or grey in light areas.
- Any popup, modal or blocking banner while someone is editing. Reset keeps its inline Reset or Keep line.
- A mocked "after" picture. Before/after views show only real pixels: the original and a real result.
- Exports that stop matching the chosen output size exactly (a preset, a custom size, or the photo's own size), or edits that stop surviving Undo, Reset and reopening a project.
- A Home screen that is in the way. From a fresh launch, a photo has to be on the canvas in two taps (one on a desktop with drag and drop).
- Screens that look like they came from different apps.

## Constraints

- One Expo codebase (SDK 58, React Native 0.88, react-native-web). No new native modules: Expo Go can't run the app, and a new native module would force a fresh development build. `react-native-svg` and `expo-linear-gradient` are native, so we don't add them.
- The Skia canvas stays the only place pixels are drawn, for preview and for export (`DECISIONS.md`).
- The `Doc` gets no new fields. `presetId` gains one new value, `'original'` (see Decisions), so saved projects open unchanged.
- The 72 existing tests, type check and lint must keep passing. Run `npm run typecheck`, `npx expo lint` and `npm test` before every commit.
- Public routes (`/terms`, `/privacy`, `/support`, `/delete-account`) must stay reachable signed out.
- This repository is public: no secrets, no temporary sign-in or Pro overrides in commits.
- Phones were never available to this project. Phone and native Skia behavior can't be checked here (see Verification).

## Approaches considered

**A. One workspace with tool modes (chosen).** The editor keeps one `Doc`, one undo history and one Skia canvas. Its panels move into their own files. A responsive shell lays them out. Home is the launcher. Batch and Collage are their own routes, because they work on many photos.
- Gain: Resize, Border, Compress and Export stay one edit; the tested export path stays; a project saved today opens unchanged.
- Cost: `editor.tsx` (1,720 lines) must be taken apart carefully.

**B. One screen per tool.** Simple screens, but edits do not carry between tools (resize, then compress, becomes two exports) and the canvas code is copied for each tool. Rejected.

**C. Rewrite the editor on new state.** Cleaner in theory; the riskiest, since export, pan and zoom, and undo would all need proving again, and the user would see no difference. Rejected.

## Decisions (the how)

The owner handed over the outcomes, so these are my calls. Each can be reversed before the plan is written.

| Decision | Reason |
| --- | --- |
| Desktop layout from 960 px wide, rail collapses to icons under 1,180 px | Fits a laptop with the right panel and still leaves a large canvas |
| Layout is chosen by window width, not by platform | A narrow desktop browser gets the phone layout, which is the tested one |
| Icons come from `@expo/vector-icons` (Ionicons set), added at the SDK 58 version | Font-based, no native module, no rebuild. Nothing else is installed |
| Primary buttons draw the ember gradient with CSS `backgroundImage` on web (react-native-web passes it through) and `experimental_backgroundImage` on native, falling back to solid `emberHot` | `expo-linear-gradient` is native. Web is checked in Chrome; native is unchecked |
| Home picks the photo, creates the project, then opens `/editor?project=…&tool=…` | The editor already opens projects by id; no second way to open a photo |
| `/editor` with no project goes back to Home. The built-in sample photo becomes a "Try a sample photo" link on Home | "Start with the image" means the user's image, not a placeholder |
| Crop moves into the Resize tool as a Size / Crop pill switch | Matches the "Format / Crop" pills in the references and the owner's "Resize & crop" |
| Upscale becomes its own tool; AI keeps Expand, background swap, object removal | The owner lists the four categories separately |
| Batch limit: 50 photos, processed one at a time, each decoded and freed in turn | Keeps memory at one full-size bitmap |
| Batch download: ZIP on web, each file saved to Photos on phones. ZIP is written by a small in-repo writer (store only, CRC-32), tested | No new package for about 70 lines |
| Collage layout thumbnails are plain Views, not Skia canvases | Many Skia canvases at once can exhaust browser graphics contexts |
| Collage and Batch are not stored in Projects (v1) | Different data shape; keeps this change finishable |
| Settings, My images and Home render inside the desktop shell. Auth, onboarding, paywall and legal pages use the centered `Screen` with the same tokens | Matches how people expect an app and a front door to differ |
| **Original size** is a new output: the photo's own pixels after rotation and crop, capped at 17 MP (the upscaler's limit). It is `presetId: 'original'`, handled like `custom`, with the size worked out by one tested function | Compress, Upscale and crop-only jobs would otherwise be shrunk or padded to Instagram Portrait, which is where every new project starts today. A card for it is pinned above the size groups |
| Opening Compress, Upscale or Crop from Home starts on Original size. Opening Resize keeps today's starting preset. A finished upscale switches to Original size | "Before 340 × 600, after 680 × 1200" has to be what gets saved |
| Carousel stays, inside Resize, Size, exactly as it works today (2 to 10 slides, one file per slide, Copy hidden). The output bar reads `3 slides · 1080 × 1350 each` | It is shipped and tested; cutting it was not asked for |
| Crop in this pass is fixed ratios (Original, 1:1, 4:5, 3:2, 4:3, 16:9, 9:16) with a thirds grid and corner brackets on the preview. Drag still moves the photo; pinch or wheel zooms. Free-form crop with draggable handles is not in this pass | A free rectangle needs new `Doc` fields and handle gestures that compete with pan and pinch. It can be added later without redoing anything here. The brackets are drawn as plain corners, not draggable dots, so the screen doesn't promise a gesture that isn't there. **Owner: say if you want handles now.** |
| Compress compare: left is the same render at full quality, right is the render at the chosen format and quality, each labelled with its size. The original file's size is its own line (`Your original file 4.4 MB`) | Only that pair lines up pixel for pixel and shows real compression artefacts. The headline percentage compares with the original file when output is Original size, and with full quality otherwise |
| Format, quality and file-size limit stay per-visit settings, as today: not in `Doc`, not undone by Undo or Reset. Batch and Collage start from the same defaults (JPG, 92) | Moving them into `Doc` would change the saved-project shape for no request |
| `FormatCard` thumbnails are plain image views of the raw photo (cover for Fill, contain for Fit). They hint at shape, not at rotation, filters or text. Only the open group's cards are drawn | About 55 Skia canvases is the risk already named for Collage. The preview and the export remain Skia only |
| Onboarding slide 3 shows the AI tool tiles with no result image. Slide 1's before/after is the sample photo really resized into two shapes | The AI function isn't deployed, and a pretend result is an anti-goal |
| A photo shared into the Android app lands on Home (as `+native-intent` already sends it to `/`), which opens it like a chosen photo. The editor keeps listening for shares too | Today only the editor consumes them; Home is now the landing screen |

## Design system

One rule set, applied everywhere. Brand colors stay (the logo and store icon use them).

**Surfaces.** Near-black chrome: `ink #0C1318` page, `panel #141E25` panels and docks, `raised #1B2830` tiles at rest, `line #26363F` hairlines. The photo is the only colorful thing on screen.

**Accent.** One orange: `emberHot #F0A54E` shading to `#E0763A` as the single gradient. It marks the primary action (one per screen), the active tool in the dock or rail, and nothing else. `glow #3CC3DC` (brand teal) marks "after" and "result" only (the after label, the estimated new size, a finished batch row). No purple anywhere.

**Selection.** Selected = cream pill or tile (`cream #F3EDE5`, dark text `#101820`), the way the references show a white pill. Unselected = `raised` with `muted` text. This one rule covers pills, cards, format chips, swatches, dock items and nav items.

**Shape.** Tiles 16 px, panels 24 px on their top corners on phones, buttons and pills fully round, icon buttons 40 px round.

**Type.** System font. Title 22/700, section label 12/700 uppercase muted, body 15 to 16, numbers always tabular. Dimensions and sizes read as `1080 × 1350 px · 4:5 · JPG 92% · ≈ 420 KB`.

**Touch and focus.** Targets at least 44 px. A visible cream focus ring on web (`:focus-visible`). Muted text on panel is about 6.6:1; any new color pair is checked at 4.5:1 or better.

**Motion.** Short fades and slides (150 to 200 ms). Nothing moves when the system asks for reduced motion.

**No interruptions.** Status lines and inline confirms only. The only full-screen gate in the product is the paywall, before the editor.

**Shared components** (new files in `src/components/`, restyling of `ui.tsx`):

| Component | Used for |
| --- | --- |
| `Icon`, `IconButton` | Every glyph and round button (back, undo, redo, export, close) |
| `Pill`, `SegmentedTabs` | Size/Crop, Fit/Fill, format, plan switch |
| `FormatCard` | A platform size shown as a mini frame in that shape, with the user's photo inside, name and pixel size |
| `ToolDock` | Phone bottom dock: icon over label, scrolls sideways |
| `SideRail` | Desktop left navigation |
| `SpecBar` | The output line under the canvas |
| `CompareSlider` | Before/after with a draggable handle and labelled sizes (Upscale, Compress) |
| `SliderRow` | Restyled slider with the value shown |
| `PrimaryButton` | Gradient action button |

Existing `Screen`, `Wordmark`, `Button`, `Chip`, `ChipRow`, `Label`, `PreviewNote` keep their names and props and are restyled so nothing else breaks mid-change.

## Layouts

Phone and narrow web:

```
┌──────────────────────────────┐
│ (←)  Resize     (↶)(↷)  [Export] │  round icon buttons, one primary
│                              │
│      ┌────────────────┐      │
│      │     photo      │      │  the preview gets the most height
│      └────────────────┘      │
│  1080 × 1350 px · 4:5 · JPG 92% · ≈ 420 KB │  SpecBar
│ ╭──────────────────────────╮ │
│ │ [ Size | Crop ]   Fit|Fill │ │  panel, at most ~38% of height, scrolls
│ │ Instagram                  │ │
│ │ ▯ Story  ▯ Portrait  ▯ …   │ │  cards in the user's own photo
│ ╰──────────────────────────╯ │
│  Resize Compress Upscale AI Border Filters Text … │  dock, scrolls sideways
└──────────────────────────────┘
```

Wide web (960 px and up):

```
┌────────────┬────────────────────────────────┬───────────────┐
│ EZMorph    │ photo-name   (↶)(↷) Reset     [Copy] [Export]    │
│ Home       ├────────────────────────────────┤ Resize & crop │
│ My images  │                                │ [Size | Crop] │
│ TOOLS      │                                │ Fit | Fill    │
│  Resize…   │          large canvas          │ cards grid    │
│  Compress  │                                │ Custom size   │
│  Upscale   │                                │               │
│  AI edits  │  1080 × 1350 px · 4:5 · JPG 92% · ≈ 420 KB      │
│ STYLE      │                                │ (panel scrolls)│
│  Border …  │                                │               │
│ CREATE     │                                │               │
│  Batch     │                                │               │
│  Collage   │                                │               │
│ Settings   │                                │               │
└────────────┴────────────────────────────────┴───────────────┘
 rail 232 px (72 px icons only under 1,180)       panel 340 px
```

Home (phone, then wide):

```
(☰)  EZMorph                (PRO)       Home content, wide: same blocks,
┌─────────────────────────────┐          upload card left, tool grid
│  Drop a photo here / Choose │          right, recent exports below
│  [ Choose photo ] [ Camera ]│
└─────────────────────────────┘
 Quick tools:  Resize  Crop  Compress  Upscale
               AI edit  Collage  Batch  Border
 Recent exports  ▯ ▯ ▯ ▯ ▯ →
```

Tapping a tool with no photo opens the picker, then the workspace on that tool. Batch and Collage open their own screens.

## Screens

| Screen | Change |
| --- | --- |
| Onboarding | Three slides built around real visuals: a before/after of a resize, a row of platform shapes, an AI result tile. Original artwork or the sample photo only |
| Sign-in | Same fields and flows, restyled to tokens, centered card on wide web |
| Paywall | Plan cards in the selection style, the tool list shown as the product (resize, compress, upscale, AI, batch, collage), trial terms stated plainly. Access model unchanged |
| Home | New (above) |
| Editor / workspace | Rebuilt on the shells; panels split out; Reset, Copy, Undo, Redo, drag and drop, paste, camera all keep working |
| My images (was Projects) | Grid of thumbnails, Recent exports row, Edit again; inside the desktop shell |
| Settings | Same content, restyled; a page inside the desktop shell, a sheet on phones |
| Terms, Privacy, Support, Delete account | Restyled text pages, still public |
| Batch | New |
| Collage | New |

## Tool specifics

**Resize and Crop.** Size tab: an Original size card pinned at the top (`3024 × 4032 px, your photo's own size`), the Fit/Fill toggle, then the existing groups (Popular, Instagram, Facebook, YouTube, TikTok, Pinterest, X, LinkedIn, Chat & streaming, Marketplaces, Print, Screens). The carousel slide-count row sits below the cards, unchanged. Each preset is a `FormatCard`: a mini frame at the preset's aspect ratio, the user's photo inside, name below, `1080 × 1350` under it. A group header carries an original monogram badge. The Custom size panel (units, DPI, lock, swap) becomes a card at the top of the Size tab. Crop tab: ratio pills (Original, 1:1, 4:5, 3:2, 4:3, 16:9, 9:16), rotate and flip, and a rule-of-thirds grid with corner brackets on the preview. A pending preset's `maxKB` (Amazon, Etsy) is shown as a note and pre-selects the file-size limit offer in Compress.

**Compress.** Format pills (JPG, WebP, PNG), quality slider, file-size limit pills (No limit, 100 KB, 200 KB, 500 KB, 1 MB, Custom). A result block shows `Original 4.4 MB → New ≈ 640 KB (−85%)` and the quality actually used. The estimate encodes the real render at the current settings after a short pause (about 600 ms after the last change), so the number is a measurement, not a guess. A "Compare" switch shows the full-quality render beside the decoded compressed file in a `CompareSlider`, each side labelled with its size. With a carousel, the estimate measures the first slide and says so (`≈ 410 KB per slide`). If encoding a large output is too slow to feel live (more than about 400 ms on a typical output in Chrome), the estimate runs only on the Compress tool and after an export, and the output bar shows the last export's size.

**Upscale.** Output is Original size (up to 17 MP, which matches the upscaler's own limit, so a result is never shrunk back). Factor cards (2x, 3x, 4x, only the ones under that limit, as today) each showing the resulting pixel size, and the existing note when the photo is already large. Button runs the existing `upscalePhoto`. While it runs, show progress text and keep the photo on screen. When a real result arrives, the workspace keeps the pre-upscale image in memory for this visit and shows a `CompareSlider` labelled `Before 340 × 600 px` and `After 680 × 1200 px`. The original still goes to Projects, as today. The Cloud Function is not deployed yet (roadmap), so until it is the button reports the existing "Can't reach EZMorph" error.

**AI edits.** Tiles for Expand, Background swap, Remove object, each with its blurb and the text field when it needs one. Monthly usage line and the Report panel stay.

**Border, Filters, Text, Stickers.** Same options and controls as today, laid out as scrolling cards and swatches in the new style. No behavior change.

**Output bar.** `SpecBar` under the canvas on both shells.

## Batch

Route `/batch`, listed in the rail and as a Home tile.

1. **Add photos**: drop several files, or choose several (web file dialog with `multiple`; `expo-image-picker` with `allowsMultipleSelection` on phones). Up to 50. Unsupported, over-limit (100 MP) and unreadable files are listed as skipped with a reason; the rest continue.
2. **Shared settings**: the same size picker (Original size, the presets, Custom; Original size alone makes Batch a bulk compressor), Fit/Fill with the blurred or colored background, format, quality, optional file-size limit. Rotation, crop, filters and text are not part of Batch.
3. **Run**: one photo at a time through the same render and encode code the editor uses. A progress bar (`12 of 40`), each row showing queued, working, done with its new file size, or failed with a reason. Cancel stops after the current photo. A failed photo never stops the others.
4. **Results**: totals (photos, size before, size after). Web: per-file download and Download all as one ZIP. Phones: all files saved to Photos in order. A summary names anything that failed.

Output files are named `EZMorph-<preset>-<date>-<nn>.<ext>`. The settings screen, state machine and ZIP writer have tests.

## Collage

Route `/collage`, listed in the rail and as a Home tile.

- Choose 2 to 9 photos (same multi-pick as Batch). The layout list is filtered to layouts for that count, about 25 in all, shown as plain-View thumbnails in a scrolling row.
- Layouts are data: a list of cells as fractions of the canvas, tested to cover the canvas with no overlaps. Gap, outer margin and corner radius are applied when drawing.
- Controls: layout row, Gap (0 to 40 px at 1080), Margin, Corner radius, Background color (swatches, with White and the brand colors), Shape (1:1, 4:5, 9:16, 16:9, or any platform size from the size groups), format and quality, Export.
- Interaction: tap a cell to select it, drag to move the photo inside it, pinch or wheel to zoom, Swap to replace its photo or exchange two cells.
- Drawing: a `CollageScene` in Skia, exported through the same `drawAsImage` path at the exact chosen pixel size.

## Architecture and file map

```
src/constants/theme.ts                tokens (names kept, new ones added)
src/components/ui.tsx                 restyled existing components
src/components/{Icon,IconButton,Pill,SegmentedTabs,FormatCard,SpecBar,
                CompareSlider,SliderRow,PrimaryButton}.tsx      new
src/components/layout/{layoutMode.ts,AppFrame.tsx,SideRail.tsx,
                ToolDock.tsx,Workspace.tsx}                     new, layoutMode.ts is pure + tested
src/features/export/renderExport.tsx  render + encode + size search, pulled out of editor.tsx
src/features/sizes/originalSize.ts     output size for Original size (rotation, crop, 17 MP cap), pure + tested
src/features/import/usePhotoPicker*.ts one place that picks, drops, pastes and takes photos
src/features/editor/panels/*.tsx      Resize, Crop, Compress, Upscale, Ai, Border, Filter, Text, Stickers
src/features/batch/*                  queue (pure, tested), zip.ts (pure, tested), runBatch.tsx
src/features/collage/*                layouts.ts (pure, tested), CollageScene.tsx
src/app/home.tsx, batch.tsx, collage.tsx   new routes
src/app/_layout.tsx, index.tsx        routes added inside the Pro-only group; Pro users land on Home
src/app/editor.tsx                    state and Doc stay; render replaced by the shell plus panels
```

The `Doc` shape, `useHistory`, `EditorScene`, `SlideScene`, `EditorCanvas`, the project stores and the AI client are not changed, so saved projects open as before. The one difference in saved data is the new `presetId` value `'original'`, and the preset lookup in `editor.tsx` learns to resolve it. The extraction of panels and of `renderExport` is its own commit with no behavior change, proved by type check, lint, the existing tests and an export at a known preset before and after.

## Verification

Every claim is checked in Claude in Chrome against a local build (the Firebase Auth emulator for sign-in; Pro forced by a temporary local patch that is never committed, as in earlier sessions, since the Firestore emulator needs Java).

- Screenshots and DOM bounds at 1440, 768 and 375 px for Home, the workspace on each tool, My images, Settings, Onboarding, Sign-in, Paywall, a legal page, Batch and Collage.
- Click through: photo in from Home (choose, drop, paste), each tool, Undo and Redo, Reset, export at three presets (exact pixel size read back), Compress estimate against the saved file's real size, Batch of 6 photos including one unsupported file, ZIP opened and counted, Collage of 4 photos exported at the exact size.
- Console: no errors on any screen. No horizontal overflow at 375 px.
- Keyboard: tab through the workspace, visible focus. Reduced motion respected.
- Tests: all 72 existing pass, plus new ones for `layoutMode`, `zip`, collage layouts, the batch queue and the compress arithmetic.
- Skills at the end: Hallmark audit and `sloplint --render`, `accessibility-audit`, a code review of the diff, and the code-cleanup pass logged in `CHECKLIST.md`.

**Not verifiable here, and said so in the handover:** a real phone (touch, pinch, camera, share-in, Photos saving), the native Skia build, Safari and Firefox, the gradient on native, and a real upscale result (the function is not deployed, so the Upscale slider is checked with a stand-in result in a local-only patch and by unit tests of its geometry).

## Left to the builder

Exact icon choices, the ember gradient's end color, panel heights, the order of Home tiles, the final list of 25 collage layouts, whether the output bar's size estimate runs on every tool (see the timing rule under Compress), how the panels receive state (props or a small context), and the wording of microcopy (run through the `human-writing` skill and the Humanizer plugin).

## Calls I made that you may want to check

1. Cropping lives inside Resize as a pill switch.
2. Upscale is promoted to its own tool.
3. The editor has no built-in sample photo any more; Home offers one.
4. Batch caps at 50 and Batch and Collage are not saved to My images.
5. The desktop breakpoint is 960 px, and a narrow desktop window gets the phone layout.
6. The paywall keeps the no-free-tier model; the "see what you get" intent is met by showing the real tools there and in onboarding.
7. Original size is a new output, and Compress, Upscale and Crop open on it.
8. Free-form crop handles are left out of this pass (ratios, thirds grid and corner brackets are in). This is the one item that is your call: it is visible in your "pinch zoom crop" reference.
9. Compress compares full quality against the chosen quality, not the source photo.
10. Format, quality and file-size limit stay per-visit, as today.
11. Carousel stays where it is, inside Resize.
