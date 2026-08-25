# Changelog

All notable changes to **PixelSpace** are documented in this file.

---

## [1.8.6] - 2026-08-25

### ⚡ Fixes & UI Enhancements

- **📁 Contextual Folder Preview Controls**:
  - Automatically hidden the `👁️ Preview` action button when the input item is a folder, with visual folder icon differentiation (`📂`) and main-process directory validation.
- **📐 Button Layout & Height Normalization**:
  - Corrected the height, padding, and vertical baseline on the `Cancel` button during active batch processing to match the `Optimizing...` button seamlessly (`align-items: stretch`).
- **🏷️ Filter Tab Typography Polish**:
  - Added `white-space: nowrap` and `flex-shrink: 0` to result filter tabs to prevent awkward line breaks in `Success (1)` and count badges.

---

## [1.8.0] - 2026-08-25

### ⚡ Highlights & Major Features

- **🎮 Hardware Acceleration (Hybrid GPU + CPU Engine)**:
  - Added dedicated **WebGL2 / WebGPU** image scaling engine (`gpuProcessor.js`) using hardware-accelerated `OffscreenCanvas`.
  - Added a **3-Way Hardware Acceleration Selector** in the UI:
    - ⚡ **Auto**: Automatically routes image resizing through the GPU when available.
    - 🎮 **GPU**: Forces WebGL2 / WebGPU hardware pipeline.
    - 💻 **CPU**: Pure parallel libvips multi-core C++ SIMD engine.
  - Added runtime GPU hardware capability detection (identifies GPU vendor and model in UI status badges).

- **🛡️ Crash-Safe Atomic File Writes**:
  - Implemented safe atomic file write pipeline: images are compressed into isolated temporary `.tmp` files, verified for non-zero integrity, and atomically moved via `fs.promises.rename`. Prevents partial/corrupted files during crashes, sleep mode, or power loss.

- **🖥️ Native Desktop OS Integrations**:
  - **Taskbar & Dock Progress Bar**: Real-time progress percentage reflected on the Windows Taskbar and macOS Dock (`mainWindow.setProgressBar`).
  - **Native Desktop Notifications**: Audio and visual desktop completion alerts with image count and status summaries.
  - **System File Associations**: Registered OS file associations in `electron-builder.yml` (`.jpg`, `.png`, `.webp`, `.avif`, `.heic`, `.tiff`) for native "Open with PixelSpace" file explorer integration.

- **🧩 Clean SOLID React Architecture**:
  - Refactored monolithic `App.jsx` into 5 decoupled domain custom hooks:
    - `useTheme` (Dark/Light mode, View Transitions, storage persistence).
    - `useHardwareAcceleration` (GPU state, hardware device polling, persistence).
    - `useAutoUpdater` (IPC lifecycle, background downloads, restart actions).
    - `useImageBatch` (Files and folder drag-and-drop ingestion, deduplication).
    - `useOptimizer` (Batch loop execution, GPU/CPU routing, cancellation, notifications).

- **🎨 ICC Color-Space Normalization**:
  - Standardized color management by embedding standard `icc: 'srgb'` color profiles during metadata preservation, eliminating color shifting or washing across HDR and Display-P3 screens.

- **🔒 Security Hardening & Strict CSP**:
  - Hardened `index.html` with an explicit Content Security Policy (CSP) restricting scripts, styles, workers, and blob origins.

- **🧪 Automated Unit Testing & CI/CD**:
  - Integrated **Vitest** with 10 automated unit test cases verifying aspect ratio calculations, scale percentages, format mappings, and byte formatters.
  - Created `.github/workflows/build-release.yml` with multi-OS build matrix for Windows, macOS, and Linux.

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
