<div align="center">
  <img alt="PixelSpace Logo" width="120" height="120" style="border-radius: 20px;" src="https://github.com/user-attachments/assets/4fa73555-1dc9-49b9-abcc-be15fedbd0f6" />

  <h1>PixelSpace</h1>
  <p><strong>Blazing‑fast, hardware-accelerated local batch image optimizer and resizer built for professionals.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/version-v1.8.0-06b6d4?style=for-the-badge" alt="Version" />
    <img src="https://img.shields.io/badge/Electron-191970?style=for-the-badge&logo=Electron&logoColor=white" alt="Electron" />
    <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
    <img src="https://img.shields.io/badge/WebGPU%20%2F%20WebGL2-E10098?style=for-the-badge&logo=webgl&logoColor=white" alt="GPU" />
    <img src="https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest" />
    <img src="https://img.shields.io/badge/License-MIT-4f46e5?style=for-the-badge" alt="License" />
  </p>
</div>
<br />

<div align="center">
  <img alt="PixelSpace Application Interface" src="https://github.com/user-attachments/assets/47366f21-3e84-4bd7-8007-95c698c0f94e" style="max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 4px 15px rgba(0,0,0,0.2);" />
</div>

<br />

## ⚡ The Professional’s Image Workflow, Reimagined

PixelSpace is a premium desktop tool engineered to process thousands of images with native C++ SIMD and GPU hardware acceleration—**entirely on your local machine**. No cloud uploads, no privacy compromises, no artificial limits. Built for designers, developers, and content creators who demand performance, control, and a seamless desktop experience.

---

### 🚀 Core Engineering Wins

- **⚡ Hybrid GPU + C++ SIMD Pipeline** – Switch dynamically between **Auto**, **GPU (WebGL2 / WebGPU)**, and **Multi-Core CPU (libvips)**. Resampling and scaling are offloaded to your graphics card while bitstream compression is handled by Sharp's C++ worker pool.
- **🛡️ Crash-Safe Atomic File Writes** – Output files are written to isolated temporary files, validated for non-zero integrity, and atomically renamed. If a crash or power loss occurs, your files are never left corrupted.
- **🖥️ Native OS Desktop Integration** – Real-time progress bar reflected on the Windows Taskbar and macOS Dock (`setProgressBar`), paired with desktop audio and visual completion notifications.
- **📁 System File Associations** – Right-click any `.jpg`, `.png`, `.webp`, `.avif`, `.heic`, or `.tiff` directly in File Explorer / Finder and open with PixelSpace.
- **🎨 ICC Color-Space Normalization** – Embeds standard sRGB ICC profiles (`icc: 'srgb'`) during metadata preservation, ensuring zero color shifting or washing across HDR and Display-P3 screens.
- **📱 Universal Apple HEIC/HEIF Ingestion** – Native and pure-decoding support for iPhone and modern smartphone formats (`.heic`, `.heif`, `.hif`, `.heics`), effortlessly converting them to standard WebP, AVIF, JPEG, or PNG.
- **📂 Fast Single-Layer Folder Ingestion** – Select or drop entire folders to instantly batch-process all supported images directly inside.
- **📐 Dual‑Mode Architecture** – Switch between **Batch Compress** (optimize for size/format) and **Exact Pixel Resizing** (anti‑blur logic, aspect‑ratio preservation, scaling presets) with a single click.
- **👁️ Live Previews & Split-Screen Comparison** – Interactive side-by-side quality comparison modal with real-time compression simulation and estimated byte savings.
- **🔄 Background Auto‑Updater** – Seamless updates delivered via `electron‑updater` and GitHub Releases.
- **🔒 Strict Content Security Policy (CSP)** – Fully sandboxed and hardened desktop security against XSS or arbitrary code execution.
- **100% Local & Private** – Your images never leave your computer. No internet required, no telemetry tracking.

---

## 🛠 Tech Stack

- **Desktop Runtime:** [Electron 39](https://www.electronjs.org/) + [electron-vite](https://electron-vite.org/)
- **UI Framework:** [React 19](https://react.dev/) + Custom Hooks Architecture
- **GPU Processing:** WebGPU & WebGL2 Hardware Accelerators (`OffscreenCanvas`)
- **C++ Image Engine:** [Sharp (libvips)](https://sharp.pixelplumbing.com/) + `heic-decode`
- **Testing:** [Vitest](https://vitest.dev/) Automated Unit Testing Suite
- **Packaging:** [electron-builder](https://www.electron.build/)

---

## 📦 Installation & Download

### For End Users (No Compilation Needed)

1. Visit the [Releases](https://github.com/SuyashSharma1710/PixelSpace/releases/latest) page.
2. Download the latest `PixelSpace‑Setup‑*.exe` (Windows) or platform installer.
3. Run the installer and start optimizing images immediately.

> [!NOTE]
>
> ### 🛡️ Note on Windows SmartScreen / macOS Gatekeeper Warnings
>
> Because PixelSpace is an independent open-source desktop tool and not signed with an expensive enterprise certificate, Windows SmartScreen or macOS Gatekeeper may display a prompt on first launch:
>
> - **On Windows ("Windows protected your PC"):**
>   1. Click **<u>More info</u>** in the blue dialog.
>   2. Click the **Run anyway** button.
> - **On macOS ("Apple could not verify..."):**
>   1. Right-click (or Control-click) the application icon and select **Open**.
>   2. Click **Open** in the confirmation prompt (or enable in _System Settings ➔ Privacy & Security_).
>
> _PixelSpace is completely open-source, safe, and operates 100% offline._

---

## 🧑‍💻 Developer Guide

### Clone and Run Locally

```bash
# Clone the repository
git clone https://github.com/SuyashSharma1710/PixelSpace.git
cd PixelSpace

# Install dependencies
npm install

# Start development server with hot-reload
npm run dev
```

### Running Tests & Linting

```bash
# Run Vitest unit tests
npm test

# Run ESLint validation
npm run lint

# Format codebase with Prettier
npm run format
```

### Building Production Installers

```bash
# Build for Windows (NSIS Installer)
npm run build:win

# Build for macOS (DMG / ZIP)
npm run build:mac

# Build for Linux (AppImage / DEB)
npm run build:linux
```

All compiled binaries are placed in the `dist/` directory.

---

## 🧩 Project Architecture

```
pixelspace/
├── .github/workflows/          # Automated GitHub Actions CI/CD matrix
├── build/                      # App icons and platform assets
├── dist/                       # Packaged executables & installers
├── src/
│   ├── main/
│   │   └── index.js            # Main process: worker pool, atomic I/O, IPC, taskbar & updater
│   ├── preload/
│   │   └── index.js            # Secure contextBridge API bridge
│   └── renderer/
│       ├── index.html          # HTML shell with strict CSP
│       └── src/
│           ├── assets/         # main.css, base.css, icons, animations
│           ├── components/     # UI components (DropZone, ResultsTable, PreviewModal, etc.)
│           ├── hooks/          # Domain custom hooks (useOptimizer, useHardwareAcceleration, etc.)
│           ├── utils/          # gpuProcessor.js (WebGL2/WebGPU image resizer)
│           ├── App.jsx         # Declarative root component
│           └── main.jsx        # React mounting entry
├── test/                       # Vitest automated unit test suite
├── electron-builder.yml        # Multi-OS packaging & file associations
├── electron.vite.config.mjs    # Vite bundling configuration
└── package.json
```

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---

<div align="center">
  <sub>Built with ❤️ for creators, developers, and photographers who value speed and privacy.</sub>
</div>
