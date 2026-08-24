# Changelog

All notable changes to **PixelSpace** are documented in this file.

---

## [1.3.0] - 2026-08-24

### 🚀 Highlights & Major Features

- **Universal Apple HEIC/HEIF Ingestion**: Full support for `.heic`, `.heif`, `.hif`, and `.heics` decoding with automatic conversion to WebP, AVIF, JPEG, or PNG.
- **Parallel Multi-Core Worker Pool**: Upgraded optimization engine from serial loop to a bounded parallel worker pool (`sharp` + CPU core concurrency control), dramatically reducing batch processing time without memory leaks.
- **Interactive Quality Preview Modal**: Added live Before/After comparison modal with interactive split-slider, format simulation, and instant savings estimation.
- **Rich Results Table**: Added comprehensive results view featuring total MB saved, percentage reduction, per-file status table, filter by success/error, and direct "View" actions.
- **Granular Image Controls**:
  - **Aspect Ratio Fit Modes**: `inside` (Preserve Ratio), `cover` (Crop to Fill), `contain` (Letterbox), and `fill` (Exact Stretch).
  - **Scaling Presets**: Instant resolution & scaling buttons (`25%`, `50%`, `75%`, `200%`, `1080p FHD`, `4K UHD`, `1:1 Square`).
  - **EXIF Metadata Toggle**: Option to preserve EXIF / color profiles or strip them for privacy.
  - **Lossless Toggle**: Added lossless mode for WebP and PNG formats.
- **Batch Cancellation**: Interactive "Cancel" button to abort in-flight batch jobs safely.
- **Feature Parity**: Full support for folder selection, custom output directory, and live progress bars in both Compress and Resize tabs.
- **Theme Persistence**: Theme preference (Dark / Light) is now persisted across sessions in `localStorage`.
- **Individual Item Removal**: Added `✕` button to remove single items from source list.

### 🛡️ Fixes & Security

- Sanitized sensitive token templates in build configuration.
- Clarified single-layer folder traversal in documentation.
- Removed unused legacy components and corrected version API integration in `Versions.jsx`.

---

## [1.2.0]

- Dual-mode architecture (Batch Compress & Exact Pixel Resizing).
- Cinematic UI with View Transitions API theme toggle.
- Auto-updater bridge via GitHub Releases.
