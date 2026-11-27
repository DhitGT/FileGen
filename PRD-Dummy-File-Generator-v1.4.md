# PRD — Advanced Dummy File Generator

Version: 1.4 | Platform: Web Application

## 1. Overview
Aplikasi untuk menghasilkan file dummy dengan format, ukuran, durasi, resolusi, konten, dan metadata yang dapat dikustomisasi. Ditujukan untuk developer, QA engineer, designer, dan pengguna umum yang membutuhkan sample file tanpa mencari di internet.

## 2. Generation Modes
- Valid File: struktur dan encoding valid, dapat dibuka atau diputar.
- Raw File: ukuran byte presisi, ekstensi bebas, konten zero-filled, random, repeating, atau custom hexadecimal.
- Corrupted File: header invalid, truncated file, random byte corruption, empty file, atau MIME/extension mismatch untuk testing.

## 3. Supported File Categories

| Category | Formats | Custom parameters |
|---|---|---|
| Audio | MP3, WAV, FLAC, AAC, M4A, OGG, OPUS | Duration, target size, bitrate, sample rate, bit depth, channels, volume, metadata |
| Video | MP4, WebM, MOV, MKV, AVI | Duration, target size, resolution, FPS, codec, bitrate, audio track, metadata |
| Image | PNG, JPEG, WebP, GIF, BMP, TIFF, SVG, AVIF | Width, height, size, quality, transparency, color depth, DPI |
| Document | PDF, DOCX, TXT, RTF, MD, HTML | Pages, word count, character count, size, orientation, text, images |
| Dataset | CSV, TSV, JSON, JSONL, XML, XLSX, SQL | Rows, columns, schema, types, nulls, duplicates, seed, target size |
| Archive | ZIP, TAR, TAR.GZ, GZIP, 7Z | File count, folder depth, compression, individual size, total size |
| Binary | BIN, DAT, RAW, custom extension | Exact bytes, filename, byte pattern, seed |

Format availability depends on encoder and runtime support. Unsupported combinations must be disabled.

### Audio content
Silence, white/pink/brown noise, sine/square/triangle wave, frequency sweep, periodic beep, stereo channel test. Custom frequency and volume where applicable.

### Video content
Solid color, black screen, color bars, gradient, random noise, moving shapes, bouncing ball, frame counter, timecode, test pattern.

### Image content
Solid color, gradient, random noise, checkerboard, geometric pattern, placeholder text, resolution label.

### Document and dataset content
Lorem ipsum, custom text, blank pages, tables, synthetic names, emails, UUIDs, dates, numbers, booleans, URLs, enums. All personal data must be synthetic.

## 4. Size Control
- Exact Size: raw files must match requested bytes exactly. Valid files only when format-compliant padding or encoding permits.
- Target Size: optimize bitrate, compression, content complexity or compliant padding to approach target.
- Natural Size: derive size from selected parameters.
- Units: B, KB, MB, GB, KiB, MiB, GiB. Decimal and binary units must be distinguished.
- Parameter locking: user chooses which parameters are fixed; never silently change locked parameters.
- Detect impossible combinations before encoding and offer alternatives.
- Show actual size, target size, deviation and achievable tolerance. Never label approximate output as exact.

For compressed audio, estimated payload bytes = bitrate (bits/s) × duration (s) / 8. For PCM WAV, payload bytes = sample rate × channels × bit depth / 8 × duration. Container overhead is additional. Example: 300 seconds at 256 kbps yields about 9.6 MB before overhead.

## 5. User Flow and UI
1. Select category and format.
2. Select generation mode.
3. Configure filename, content, size and category-specific parameters.
4. Review live estimated output and validation warnings.
5. Generate, monitor progress, or cancel.
6. Inspect actual output and preview.
7. Download individual files or ZIP batch.

UI includes basic/advanced settings, responsive layout, parameter locks, dynamic supported options, clear errors, and states: idle, validating, generating, encoding, verifying, completed, failed, cancelled.

### 5.1 Visual Direction — Isometric Pixel Art Animal Office
Design reference: https://onepagelove.com/kizupi. Use it as a visual inspiration reference, not a requirement to copy its assets or layout. Proposed direction: playful retro pixel-art, warm cream backgrounds, dark outlines, colorful accents, compact typography and crisp pixel sprites. Use Nuxt UI components with custom Tailwind theme tokens; keep form labels and controls highly readable. Create original mascot sprites and office assets.

### 5.2 Workspace Layout
- Header: product identity, category navigation and settings.
- Desktop: configuration panel alongside an animated isometric pixel-art animal office, with output inspection and download controls below. Mobile: stacked panels, compact office scene.
- Office contains reception/planning desk, production stations, quality-control desk and packaging/dispatch station.
- Use pixel sprites with integer scaling and `image-rendering: pixelated`. Animate sprite sheets using CSS steps or Canvas 2D. Avoid heavy 3D engines.

### 5.2.1 Isometric Scene Requirements
- Fixed orthographic 2.5D isometric camera, classic 2:1 diamond pixel tiles, proposed 64×32 logical pixels. No perspective distortion or camera rotation required.
- Render a cohesive miniature cutaway office with two visible walls, tiled floor, desks, computers, plants, shelves, audio booth, encoding machine, inspection desk and dispatch counter.
- Use a shared tile coordinate system, walkable paths, furniture collision, depth sorting by ground contact point and occlusion behind furniture. Characters must walk between stations rather than teleport.
- Original cute anthropomorphic animal sprites with oversized heads, tiny bodies, expressive ears and tails, simple outfits and distinct silhouettes. No human mascots. Four diagonal walking directions, idle, typing, carrying, operating, checking, cheering and error animations.
- Use Canvas 2D client-only Nuxt component or equivalent lightweight sprite renderer; nearest-neighbor scaling, consistent lighting and pixel grid. Keep forms as accessible Nuxt UI DOM components.
- Desktop office is a prominent visual workspace beside the configuration form; mobile uses a scaled scene or compact static view without hiding progress or download controls.

### 5.2.2 Animal Staff (proposed roster)
| Mascot | Animal | Role |
|---|---|---|
| Mochi | Cat | Reception and job validation |
| Finn | Fox | File production |
| Momo | Rabbit | Courier between stations |
| Boba | Bear | Encoding and compression |
| Ollie | Owl | Quality inspection |
| Pudding | Panda | Packaging and dispatch |

Each worker has an assigned station and role-specific props. Courier carries a visible ticket or file package; receiving worker acknowledges the handoff. Idle behaviors include coffee, stretching, watering plants and chatting. During active jobs, workers cooperate in a causally connected sequence; unrelated staff may remain idle. Audio jobs use headphones and sound equipment; video jobs use editing screens; image jobs use drawing desks; dataset jobs use sorting equipment. On completion, panda brings a package to the download counter and workers briefly celebrate. Failure and cancellation interrupt choreography safely. No artificial delays or invented progress.

### 5.3 Mascot Choreography
Mascots are coworkers in one connected production workflow, not independent looping decorations. A visible job ticket or package moves between stations as real job events arrive.

| Job state | Office activity |
|---|---|
| Idle | Workers sit, stretch, sip coffee or organize desks |
| Validating | Receptionist reads job ticket and checks specifications |
| Generating | Receptionist hands ticket to production worker; worker types or operates machine |
| Encoding | Production worker transfers material to encoder station; machine operates and coworkers coordinate |
| Verifying | Inspector receives file package and checks size, format and metadata |
| Completed | Inspector approves package; dispatch worker boxes it and brings it to download counter |
| Failed | Inspector flags problem; worker returns ticket with error indicator |
| Cancelled | Workers stop the job, clear the ticket and return to idle |

Audio jobs use a sound workstation; image jobs use a pixel drawing desk; video jobs use an editing station; datasets use a sorting desk; binary jobs use a byte assembly machine. Batch jobs may show multiple tickets, but visual activity must reflect actual concurrency. For jobs that skip encoding, skip the corresponding handoff. Never delay a completed download just to finish animation.

### 5.4 Animation Architecture
- Shared job state machine: idle → validating → generating → encoding (optional) → verifying → completed; failed/cancelled terminal states.
- Worker/backend emits job ID, stage, actual progress (nullable), completed units and error details. Nuxt composable `useGenerationJob` owns state; `useOfficeAnimation` maps events to sprite actions and handoffs.
- Use a short transition queue with interruption support. On fast jobs, collapse or skip intermediate animations; on slow jobs, loop the active work animation without fabricating progress.
- Show indeterminate progress when exact progress is unavailable. Animation must never be the only source of status information.
- Respect prefers-reduced-motion, provide pause animation control, suspend animation when hidden, and keep generation independent of rendering.

## 6. Batch Generation and Presets
Support multiple files, mixed formats, fixed/random size ranges, duration ranges, sequential naming, custom naming templates, deterministic seed where supported, individual and ZIP download. Presets: empty file, 10 MB/100 MB upload test, 1 GB storage test (subject to resource limits), five-minute silent audio, 1080p video, 4K image, 100,000-row CSV, corrupted file, MIME mismatch. Save custom presets locally.

## 7. Inspection and Preview
Inspect actual output: filename, extension, MIME, signature, actual size, target deviation, duration, resolution, codec, bitrate, SHA-256, optional MD5 for testing, generation time, validity. Preview audio player/waveform, video player, image, PDF, dataset table, JSON, hex viewer and archive tree. Limit previews for large files.

## 8. Proposed Technical Architecture
Frontend: Nuxt 4 (Vue 3), TypeScript, Tailwind CSS 4, Nuxt UI, Web Workers, WebAssembly, Streams API, OPFS/IndexedDB where supported. Use Nuxt composables for generation state and client-only workers for browser APIs.

Generation engines: native JS for binary/text, Web Audio API for synthesis, Canvas for images, FFmpeg.wasm for supported browser media encoding, native FFmpeg for heavy server encoding, PDF-lib, Faker.js, ExcelJS, fflate. Additional format-specific libraries may be needed.

Browser-first processing with optional Nuxt Nitro server API and dedicated Node.js encoding worker, job queue, temporary storage and streaming download for large files and unsupported codecs. Use chunked generation, backpressure, memory limits, cancellation and cleanup. Avoid buffering entire large files in memory.

## 9. Non-functional Requirements
No account required. UI must remain responsive. Progress reflects actual work. Validate all inputs, sanitize filenames, enforce CPU/memory/storage/time/concurrency limits, cap archive expansion ratio, avoid executable payloads and active macros/scripts. Backend files are temporary and automatically deleted. Do not collect user metadata without consent.

## 10. Acceptance Criteria
- Raw output matches requested byte count exactly.
- Valid output passes a compatible parser and can be opened or played.
- Media duration is verified against format-specific tolerance.
- Impossible locked parameter combinations are rejected with alternatives.
- Actual size and deviation are displayed.
- Corrupted outputs are clearly labeled.
- Batch count and naming match configuration.
- Cancellation stops work and cleans temporary resources.
- Download works without registration.
- Unsupported format/codec combinations are not advertised as available.

### UI and animation acceptance criteria
- Nuxt, Tailwind and Nuxt UI are used throughout; no React dependency for UI.
- Original cute animal pixel mascots have idle, four-direction walking, working, carrying, handoff and success/error states.
- Office uses a coherent fixed isometric 2:1 tile projection, correct depth ordering, walkable routes and furniture occlusion.
- At least one complete real job demonstrates coordinated animal-to-animal handoffs, with no teleportation during normal-speed playback.
- A real job event triggers each relevant office activity; handoffs follow actual stage order.
- Cancel/failure interrupts active animations and prevents stale success animations.
- Download becomes available immediately when verified output is ready.
- Reduced-motion mode preserves all functionality and textual status.
- Layout works on desktop and mobile; keyboard navigation and accessible labels are supported.

## 11. Roadmap
MVP: Nuxt UI shell, isometric animal office with core mascot sprites and event-driven handoffs, binary/custom extension/exact size, audio, image, TXT, CSV, inspection and download.
Phase 2: video, PDF, DOCX, JSON, XLSX, archives, batch, presets, advanced preview.
Phase 3: corruption modes, boundary tests, MIME mismatch, custom schema, API, CLI, large file streaming, reproducible generation.

## 12. Success Metrics
Generation success rate, valid-file verification rate, generation latency by category, target size deviation, download success, peak memory, failure rate, repeat usage.

## 13. Open Decisions
Browser-only versus hybrid deployment, maximum file size, batch limit, supported encoder matrix, format-specific tolerances and backend retention period must be confirmed before implementation. Nuxt, Tailwind, Nuxt UI and animated isometric pixel-art animal office are confirmed requirements. Isometric pixel-art perspective and cute animal mascots are confirmed requirements. Exact palette, animal species, names, number of workers, layout and animation implementation are proposed defaults. The reference website has not been visually verified; review it before finalizing design tokens. Other architecture and roadmap choices remain proposed defaults.

## Mandatory Animated Animal NPC System (v1.3)

This section is mandatory for the MVP and overrides any earlier optional animation wording. All mascots are cute animal characters rendered as isometric pixel-art sprites, not emoji or static illustrations.

### Sprite animation requirements
- Four diagonal facing directions: NE, NW, SE, SW. Walking and running must have actual alternating foot and arm frames, synchronized with movement speed.
- Idle: blinking, breathing, ear or tail movement. Sitting: approach chair, sit down, remain seated, stand up. Typing: alternating paw movements on keyboard with screen activity.
- Carrying: walk with visible package or document attached to the character. Handover: two characters meet, face each other, exchange the item, and update ownership.
- Additional clips: talking, thinking, inspecting with magnifier, operating machinery, packaging, drinking coffee, sleeping, celebrating, sweeping, watering plants.
- Suggested baseline: 4–8 frames per walk cycle at 8–12 FPS; 3–6 frames per typing loop at 6–10 FPS. These are adjustable art defaults, not fixed performance targets. Use nearest-neighbor scaling and consistent sprite anchors.

### Runtime behavior
- Implement a per-NPC finite state machine: idle, moving, arriving, interacting, working, waiting, carrying, handing_over, celebrating, recovering. Separate animation state from actual generation job state.
- Use tile-grid pathfinding, reserved workstation interaction tiles, collision avoidance and depth sorting by ground position. Characters must not teleport, overlap furniture or walk through walls.
- Workstations define approach tile, seat anchor, facing direction, supported action clips and prop anchors. Animate hands/paws, keyboard and screen in sync.
- Use a shared job ID and explicit handoff events to coordinate receptionist, courier, producer, encoder, inspector and packager. A handoff transfers the visible prop only once.
- Independent idle tasks can run concurrently when no job is active; interrupt them safely when work arrives. During long jobs, loop appropriate work clips and allow other NPCs to carry out related tasks.
- Real generation events drive progress, completion, failure and cancellation. Fast jobs may skip or shorten visual transitions; animation must never delay download readiness. Never fake processing progress or report success before validation.
- Use Canvas 2D with requestAnimationFrame, delta-time movement, sprite atlas and a Nuxt client-only component. Pause rendering when hidden, dispose resources on unmount, and support reduced motion and a pause-animation control.

### MVP acceptance tests
- Every mascot can walk in four diagonal directions with visible stepping frames and can stop at a workstation without teleporting.
- Receptionist and producer visibly sit and type; courier carries and hands over a document; inspector and packager perform distinct frame-based actions.
- At least one complete audio generation job demonstrates linked NPC actions from intake to delivery. Other file types use the same event-driven workflow with appropriate workstation activities.
- Error and cancellation interrupt work safely and release reserved tiles. Completion celebration occurs only after real success.
- Generation and downloads remain functional with animations disabled or assets unavailable. Missing assets must be reported as incomplete visual implementation, not treated as finished mascot functionality.


## Autonomous Idle Office Simulation (v1.4 — mandatory MVP)

When no generation job is active, the office must remain alive as a cozy animal simulation. Idle means autonomous leisure and maintenance activities, not simply standing still or looping a breathing animation.

### Idle activities and locations
| Activity | Location | Required animation and interaction |
|---|---|---|
| Sleeping | Sofa, nap corner, desk | Walk to spot, lie down or rest head, breathing and Z particles, wake up and stretch |
| Playing video games | Break room console or PC | Sit, move paws on controller or keyboard, animate screen, react to game events |
| Multiplayer gaming | Break room | Two NPCs reserve seats, play together and react to each other |
| Drinking coffee | Pantry | Walk to coffee machine, prepare drink, carry cup, sip |
| Reading | Sofa or desk | Pick up book, sit, turn pages |
| Socializing | Lounge | Approach another available NPC, face each other, alternate gestures |
| Office maintenance | Plants and floor | Water plants, sweep, tidy desk with visible props |
| Wandering and resting | Walkable office tiles | Walk naturally, pause, look around, choose another activity |

### Autonomous behavior engine
- Each animal has independent activity preferences, cooldowns and a weighted activity selector; avoid synchronized repetitive loops. Suggested defaults: activities last 8–30 seconds, naps 20–60 seconds, adjustable through configuration.
- Use actual pathfinding to activity anchors, reserve seats and props, and release reservations on completion or interruption. Multiplayer activities require both participants to be available; fall back to solo activities if necessary.
- Idle activity lifecycle: choose -> reserve -> walk -> enter pose -> perform loop -> exit pose -> release -> choose again. Use dedicated sprite clips and prop animations; no teleporting or static emoji substitutes.
- Example personalities (proposed): cat naps, fox plays games, rabbit socializes, bear drinks coffee, owl reads, panda waters plants. All may perform other compatible activities.
- When a job arrives, required NPCs interrupt leisure, wake up or put down controllers, release props and walk to their workstations. Nonessential NPCs may continue leisure. Actual processing starts immediately and never waits for animation.
- After completion, failure or cancellation, return available NPCs to autonomous leisure after a short appropriate transition. Do not show success celebrations for failed jobs.
- Use seeded randomness in tests, prevent starvation of activities, and recover from blocked paths. Pause visual updates when the tab is hidden; generation remains independent. Respect reduced-motion and animation pause controls.
- Games are decorative NPC activities with original animated pixel screens, not a requirement to build a playable game for users.

### Acceptance criteria
- With no job active, observe at least three distinct autonomous activities including sleeping and gaming in a deterministic test scenario.
- NPCs visibly walk to leisure areas, interact with props, and transition between activities without teleportation or overlapping reserved seats.
- Two NPCs can play together with coordinated animations; other NPCs can independently perform unrelated activities.
- Starting a job while a required NPC is asleep or gaming triggers a wake-up or exit animation and transition to work; file generation is not delayed.
- After a job ends, NPCs resume varied leisure activities. No stale reservations remain after interruption.
- All file generation functionality remains usable with animation disabled.
