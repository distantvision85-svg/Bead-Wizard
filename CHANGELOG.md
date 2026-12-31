# Changelog

All notable changes to **Bead-Wizard** are documented in this file.

## [2.0.5] - 2026-12-31
### Fixed
- **Grid Dimension `Enter` Key Undo Duplication (`src/components/SidebarLeft.tsx`)**: Removed the redundant `commitColsDraft()` / `commitRowsDraft()` call before `.blur()` inside the `Enter` handler so committing a typed dimension pushes a single undo snapshot.
- **Staggered Two-Finger Pinch Guard (`src/components/CanvasArea.tsx`)**: Deferred touch `startPainting` by `45ms` (flushed immediately on quick tap release, canceled if a second finger lands) so slightly staggered pinch-zoom gestures no longer paint a stray bead.

## [2.0.4] - 2026-12-31
### Fixed
- **Single-Fire Pointer Painting (`src/components/CanvasArea.tsx`)**: Unified DOM bead start interaction onto `onPointerDown` (`e.isPrimary`) with pinch-zoom guard, eliminating mobile touch+mouse double-firing that duplicated Undo snapshots and broke the Eyedropper (`pipette`) tool on phones.
- **Safe Grid Dimension Editing & Preset Undo (`src/components/SidebarLeft.tsx`)**: Buffered Bead Columns/Rows inputs in local drafts committed on `onBlur`/`Enter` so clearing a number mid-keystroke no longer crops the grid to `4`, and pushed an Undo snapshot before applying Standard Grid Sizes presets.

### Added
- **3D Preview Pinch-to-Zoom (`src/components/Simulation3D.tsx`)**: Added two-finger pinch-to-zoom on the 3D canvas matching the 2D Editor.
- **Native Share Fallback for SKU Shopping List (`src/components/SidebarRight.tsx`)**: Routed Shopping List copy failures on Android WebView to the native Share/Save sheet as a `.txt` export.

## [2.0.3] - 2026-12-31
### Fixed
- **IndexedDB Hydration & Resize Safety (`src/App.tsx`)**: Gated image reprocessing and auto-save behind an `isHydrated` flag so initial mount image processing can never overwrite restored hand-painted drafts, and synced `prevDimsRef` on hydration, project load, import, create, and backup restore so post-load resizes never scramble bead layouts.
- **Pure Undo/Redo Stack Updates (`src/App.tsx`)**: Moved `undoStack`/`redoStack` transitions out of nested React state updaters to prevent StrictMode or concurrent double-pushes.
- **Android Back Navigation for Editor Drawers (`src/App.tsx`)**: Closed open mobile Left/Right Editor drawers on hardware Back before returning to the Dashboard.
- **Project Switch & Pattern Import Hygiene (`src/App.tsx`, `src/utils/patternImport.ts`)**: Cleared stale `rowOffsets`, `highlightedColor`, `targetFormLabel`, and `closureInstructions` on new/loaded/imported projects, merged `PatternLibrary` featured colors into the active palette, and validated imported `style` and `rowOffsets` bounds.
- **3D Preview Robustness & Parity (`src/components/Simulation3D.tsx`)**: Guarded touch handlers against empty `touches` lists, applied `simulateColorVision` in 3D mode, skipped empty ghost beads in Freeform Mode, and removed unused `setCameraDistance` state.
- **Image Processor, FileReader & Repo Hygiene (`src/imageProcessor.ts`, `Dashboard.tsx`, `PreferencesModal.tsx`, `SidebarLeft.tsx`, `tsconfig.tsbuildinfo`)**: Guarded zero-dimension SVG ratios, added `FileReader.onerror` handlers, and untracked `tsconfig.tsbuildinfo`.

## [2.0.2] - 2026-12-31
### Fixed
- **Editor Toolbar & Palette Strip (`src/components/CanvasArea.tsx`)**: Removed the misplaced duplicate palette strip from the top toolbar and wired the existing bottom scrollable palette bar to `simulateColorVision` so swatches match active color-vision simulation modes.
- **Native Share Cancel & Export Error Handling (`src/utils/nativeBridge.ts`, `src/components/PatternPrintView.tsx`)**: Handled Capacitor Android Share-sheet dismissal (`Share canceled` / `AbortError`) gracefully without throwing false backup errors, and added `try/catch` error feedback across PDF, SVG, PNG, and Project JSON exports.
- **Color-Vision Bead Symbol Contrast (`src/components/CanvasArea.tsx`, `src/components/FastGridCanvas.tsx`)**: Computed bead symbol contrast against the simulated display color rather than the raw hex value so symbols remain legible in Protanopia, Deuteranopia, and Tritanopia modes.
- **Bench Make Mode Swipe Threshold (`src/components/MakeMode.tsx`)**: Tracked both horizontal and vertical touch deltas (`|dx| >= 52px` and `|dx| > 1.5 * |dy|`) so vertical scrolling no longer triggers accidental step skips.
- **Offline PDF Legend & SVG Rasterization (`src/utils/pdfExporter.ts`)**: Expanded 3-digit hex colors (`#rgb`) in the PDF SKU legend and preferred `naturalWidth`/`naturalHeight` when rasterizing SVG charts.
- **Version Fallbacks & Cleanup (`src/components/Dashboard.tsx`, `src/components/PreferencesModal.tsx`, `src/components/SidebarRight.tsx`)**: Updated fallback version strings to `2.0.2` and removed a stale BOM comment.

## [2.0.1] - 2026-12-29
### Fixed
- **GitHub Pages Deployment Reliability (`.github/workflows/deploy.yml`)**: Split `Build and Deploy to GitHub Pages` into separate `build` and `deploy` (`needs: build`) jobs with `cancel-in-progress: false` to avoid the same-job artifact metadata race in `actions/deploy-pages@v4`.

## [2.0.0] - 2026-12-29
### Added
- **True Offline Client-Side PDF Export (`src/utils/pdfExporter.ts`)**: Replaced the dead Android WebView `window.print()` path with a native `jsPDF` multi-page pattern exporter (embedded high-DPI bead chart, SKU Bill of Materials table, and RLE Word Chart) routed through Android's Share/Save sheet and Web downloads.
- **Real Color-Vision Simulation & Conflict Warnings (`src/utils/colorVision.ts`)**: Implemented Machado/Viénot linear-RGB simulation matrices for Protanopia, Deuteranopia, and Tritanopia across both DOM and FastGrid canvases, plus automatic low-contrast palette pair warnings inside Preferences.
- **Direct `.beadwizard.json` Pattern Import (`src/utils/patternImport.ts`)**: Added validated one-tap **Import Pattern** support directly on the Dashboard.
- **Inline One-Thumb Palette Strip (`src/components/CanvasArea.tsx`)**: Docked a horizontally scrollable active color swatch bar beneath the 2D canvas so phone users can switch bead colors without opening the Right Drawer.
- **One-Handed Swipe in Bench Make Mode (`src/components/MakeMode.tsx`)**: Added horizontal swipe gestures on the active bead run card to step forward/backward one-handed.

### Changed
- **Unified Mobile Shell (`src/App.tsx`, `src/components/MobileNavBar.tsx`)**: Matched `MobileNavBar` to the flush translucent top bar, added the active screen label in the mobile header, and fixed `safe-top` padding cascade.
- **Action-First Dashboard & Palette-First Right Drawer (`src/components/Dashboard.tsx`, `src/components/SidebarRight.tsx`)**: Turned `Active Workspace` into a clickable Resume CTA with an above-the-fold quick-action bar, and moved the Live BOM & Palette panel to the top of the Right Drawer.
- **Touch Target & Readability Floor (`src/components/CanvasArea.tsx`, `src/components/SidebarLeft.tsx`, `src/components/PreferencesModal.tsx`)**: Increased primary drawing/undo button targets, raised `8px`/`9px` labels to `11px`, and expanded Preferences on phones to `82dvh` with responsive grids.

## [1.6.4] - 2026-12-29
### Added
- **In-App Update Checker in Preferences**: Added an **App Updates** section inside Preferences showing the installed version and runtime (`Android APK` / `Web PWA`), with a **Check for Updates** button that queries GitHub Releases (gracefully handling offline mode) and surfaces a one-tap **Download Android APK** link when a newer release is available.

## [1.6.3] - 2026-12-29
### Fixed
- **Mobile Top Bar Redesign**: Replaced the oversized floating mobile header with a sleek, slim (`48px`) flush bar displaying the Bead Wizard ring emblem and app title cleanly on phones.
- **Dashboard Save Button Overhang**: Made the Saved Projects draft input `flex-1 min-w-0` with a compact `Save` button on narrow screens so it never overhangs the card or screen edge, and tightened Saved Projects header wrapping.

## [1.6.0] - 2026-12-29
### Added
- **Offline Android App (Capacitor)**: Added Capacitor 6 Android wrapper (`com.distantvision.beadwizard`) that bundles the compiled studio and 4,597-SKU bead catalog directly inside `bead-wizard-v1.6.0-android.apk` for 100% offline installation and first launch.
- **Native Android Share/Save Bridge**: Routed SVG, PNG, pattern JSON, and full studio backup exports through `@capacitor/filesystem` + `@capacitor/share` on Android while preserving Blob downloads on Web/PWA.
- **Android Hardware Back Button**: Wired `@capacitor/app` back-button handling to close Preferences and Export modals first, return from sub-screens to the Dashboard, and minimize cleanly from the Dashboard.
- **Automated APK Release Pipeline**: Updated GitHub Actions `release.yml` to compile and attach `bead-wizard-vX.Y.Z-android.apk` alongside `bead-wizard-vX.Y.Z-dist.zip` on every release.

## [1.5.1] - 2026-12-28
### Fixed
- **PWA Update Activation**: Wired `updateSW(true)` from `src/main.tsx` into an interactive **Reload to Update** banner so waiting Service Workers activate immediately.
- **Scoped Factory Reset**: Limited `localStorage` reset in Preferences to Bead-Wizard keys so sibling apps on the same origin are unaffected.
- **Resize Data Preservation**: Centralized `resizeGridPreservingBeads` in `src/utils/patternTools.ts` and wired it into `App.tsx` and `PreferencesModal` to prevent accidental canvas wipes when adjusting spacing bounds or grid dimensions.
- **Dimension Bounds & Lattice Math**: Unified `MIN_GRID_DIM = 4` / `MAX_GRID_DIM = 200` across `ProjectCreator` and `SidebarLeft`, and fixed swapped width/height physical millimeter calculations in `ProjectCreator` via `getStitchLattice`.
- **Undo/Redo Reliability**: Upgraded undo/redo snapshots to store `{ cols, rows, gridData }` (making resizes undoable) and guarded global `Ctrl+Z` / `Ctrl+Y` shortcuts when modals are open.

### Changed
- Injected `__APP_VERSION__` from `package.json` into the Dashboard version badge and backup `schemaVersion`.
- Updated PWA `theme-color` and `icon.svg` to `#023c40`, removed duplicate manifest tag from `index.html`, and added `192x192`, `512x512`, and `apple-touch-icon` PNG icons.
- Centralized `EMPTY_BEAD_COLOR` across all 12 source files, removed unused `AppState` fields, and added unmount cleanup for remaining timers.

## [1.5.0] - 2026-12-28
- Added shape drawing tools (Line, Rectangle, Ellipse), marquee selection with copy/paste/rotate/flip, multi-panel loom chart splitting, finish badges, freeform mode, and color highlighting.

## [1.4.0] - 2026-12-28
- Full UI/UX overhaul across 22 files: inline 2-click confirmations replacing native dialogs, touch-friendly Pointer Events, colorblind symbols, screen Wake Lock and hands-free bench Make Mode, and CIEDE2000 catalog quantization.
