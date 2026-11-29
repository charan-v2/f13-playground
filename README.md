# F13 Playground — Interactive SVG Experimentation Lab

An interactive web-based experimentation lab built for the **Big Berlin Hack** to evaluate F13's unreleased **Espresso** text-to-SVG model: its capabilities, SVG structure, editability, aligned photo generation, and performance.

## Quick Start

```bash
npm install
cp .env.example .env.local
# Add your ESPRESSO_API_KEY and GEMINI_API_KEY in .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> **Note:** Both `ESPRESSO_API_KEY` and `GEMINI_API_KEY` are read strictly on the server inside Next.js Route Handlers (`/api/generate` and `/api/enhance-prompt`) and are never exposed to the browser, client bundle, or browser storage. F13 keys expire every 48 hours; the Gemini model is configurable via `GEMINI_MODEL` (default: `gemini-2.5-flash`).

## Features

### Prompt Studio & Reusable Style Profiles (Gemini)
- **Server-side Gemini integration** (`src/lib/gemini/client.ts` & `POST /api/enhance-prompt`) acting as a specialist prompt engineer for F13 Espresso.
- **Enhance prompt** button beside the prompt input: transforms raw descriptions into structured JSON containing an editable **Enhanced prompt**, **Visual specification** (perspective, composition, colour palette, outlines, shading, detail, background), and honest **Potential F13 limitations**.
- **Accept or Reject workflow**: inspect and edit the enhanced prompt before accepting it and sending to F13.
- **8 Reusable Style Profiles** (`Flat vector`, `Isometric`, `Cartoon`, `Pixel art`, `Technical illustration`, `Blueprint`, `Line art`, `Custom`) with local custom profile persistence (`localStorage`).

### Asset Consistency Lab & Deterministic SVG Normalization
- **Multi-object collection builder** applying one shared style profile across multiple subjects with rate-limit-paced non-streaming F13 execution (respecting the ≤2 req/s limit).
- **Gallery, Original vs. Enhanced (A/B), and Structure Matrix views** to inspect visual coherence, colour palettes, dimensions, viewBox, stroke widths, and element/path counts.
- **Requested vs. Observed Diagnostics** distinguishing requested style profile properties from what was actually emitted in the generated SVG.
- **Deterministic SVG Normalization** (`src/lib/svg/normalize.ts`) for perceptual palette snapping, uniform square viewBox + padding, and consistent stroke widths—always preserving the original generated SVG.

### Generation & F13 Espresso Integration
- **Reusable server-side client** (`src/lib/f13/client.ts`) calling `POST https://ls-espresso-openai-yezmxbhcwq-ew.a.run.app/v1/chat/completions` with `model: "espresso"`.
- **Zod-validated route handler** (`POST /api/generate`) with 300-second upstream timeout, automatic retries disabled, client-side request cancellation (`AbortController`), and elapsed-time counter (no simulated percentage progress).
- **Documented Espresso parameters**: `labels` (drawings, best effort), `language` (all 55 documented language codes), `photo` (drawings & diagrams, best effort), and **Reference Image** (PNG/JPEG/WebP up to 5 MB sent as an OpenAI `image_url` base64 data URL; text prompt optional).
- **Clear error handling** for missing/expired API key (`401`), unsupported prompts (`422`), rate limiting (`429` with `Retry-After`), timeouts (`504`), and upstream failures.
- **Categorized Example Prompt Library** distinguishing **Documented** F13 capabilities from **Experimental** prompts.

### Safe Inline SVG Rendering & Manipulation
- **SVG-aware sanitization** (`src/lib/svg/sanitize.ts`) using DOMPurify + strict XML DOM validation to strip `<script>`, `<foreignObject>`, `on*` event attributes, and external resource URLs while rejecting malformed SVG documents.
- **Separate document representations**: unmodified API response, sanitized original SVG, and current edited SVG.
- **Interactive SVG Canvas** with transparent checkerboard / white / dark backgrounds, zoom in/out, mouse-wheel zoom, pan mode, reset viewport, fullscreen preview, and click-to-select with live hover/selection outlines.
- **Hierarchical Layer Inspector** synchronized with the canvas (expand/collapse groups, filter by tag/ID/text, toggle visibility, non-rendered `<defs>` excluded from canvas selection).
- **Element Editing**: fill, stroke, stroke width, opacity, visibility, text content/size/weight/color, transforms (translate, rotate, uniform/independent scale, flip H/V — preserving existing `transform` attributes), duplicate, delete, reorder forward/backward, and per-element reset.
- **Global SVG Controls**: extracted colour palette with click-to-replace across the document, global scale/rotate/opacity/flip/grayscale/tint, and toggle all `<text>` elements.
- **Undo & Redo** (`⌘Z` / `⌘⇧Z` or `Ctrl+Z` / `Ctrl+Y`).

### Photo/Vector Comparison, Source, Metadata, History & Export
- **Photo vs. Vector Comparison** when F13 returns `generated_image.image.b64_json`: SVG-only, Photo-only, Side-by-side split, Overlay with opacity slider, and Before/After slider. Disabled with an explanation when no aligned PNG is returned.
- **SVG Source Editor**: syntax-highlighted viewer, formatted/minified toggle, Original API vs. Edited toggle, and editable source with validation + sanitization on apply.
- **Metadata & Diagnostics**: compares original F13 output against current editor modifications (duration, size, dimensions, viewBox, total elements, paths, groups, text nodes, explicit IDs, unique colors, tag breakdown).
- **Local Generation History (IndexedDB)**: reopen, rerun, clone prompt, delete, and compare any two generations side by side.
- **Local SVG Import & Export**: import `.svg` files locally (never sent to F13), download edited/original SVG, export 2× PNG, download aligned PNG, copy HTML embed snippet, or copy a valid TypeScript React component (with SVG-to-JSX attribute and style conversion).

## Scripts

```bash
npm run dev    # Start development server
npm run test   # Run Vitest unit & integration tests
npm run lint   # Run ESLint
npm run build  # Production build & TypeScript check
```

## Known Limitations
- **F13 API non-streaming**: Espresso returns a single JSON response with no progress updates; drawings can take up to 300 seconds.
- **Best-effort labels & photo**: Labels apply only to drawings, photo applies to drawings and diagrams, and neither is guaranteed on every response.
- **Text vs. component labels**: F13 does not guarantee semantic metadata differentiating component labels from other `<text>` nodes, so the global text toggle applies to all `<text>` elements.
- **Browser-local history**: History is stored in IndexedDB per browser profile and is not synced across devices.
