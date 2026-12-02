# KneeQuest — Phase-by-Phase Build Plan

**Project:** KneeQuest — A low-cost dual-IMU exergame for home knee rehabilitation with clinician-validated movement quality and proprioception assessment
**Course:** BM4V37 Assistive Technology · Dept. of Biomedical Engineering, CIT Chennai · Guide: Ms. Shrinidhi G S
**Team:** Vignesh Ram R (software: web app, game, avatar, algorithms, analysis) · Ruben Samuel S (hardware: electronics, firmware, wearable)
**Plan version:** v1.1 — 30 Nov 2026 (v1.1 adds: clinician-validated movement-quality score, proprioception test mode, pain-gated progression; phone-camera calibration as a stretch goal; study logistics moved to Ruben) · **Build window:** Mon 30 Nov 2026 → Sun 24 Jan 2027 (8 weeks)

> This file is written to be read by both teammates **and** by Claude Code. Keep it in the repo at `docs/PLAN.md`.
> Tick boxes (`- [x]`) as you go: the file is your progress log, and the commit history becomes evidence of the work.

---

## 0. How to use this plan with Claude Code (VS Code)

1. Repo root has `CLAUDE.md` (auto-loaded by Claude Code every session), `docs/PLAN.md` (this file) and `docs/protocol.md` (the hardware↔software contract).
2. Start **every** task with a prompt of this shape:
   > Read CLAUDE.md, docs/protocol.md and Phase N of docs/PLAN.md. I'm doing task "N.x …". Propose a short plan (files to create/change, tests to write) and wait for my OK before coding.
3. Use plan mode for anything bigger than one file. Approve the plan, then let it code.
4. **One task → one branch → tests green → commit → `/clear`.** Small contexts give better code than one giant session.
5. For math (quaternions, angles, rep detection, SPARC), require **unit tests first**. Never accept "looks right".
6. Never let Claude Code (or anyone) type numbers into the report, poster or README that did not come out of `analysis/` scripts run on real recordings.
7. At the end of each phase, run the **Exit checklist**, then bring the results (screenshots, plots, errors, `git log --oneline`) back to the Claude chat for a review before starting the next phase.

---

## 1. Scope lock — what v1 is (and is not)

### v1 MUST (graded / CV-critical)
- Two IMU pods (thigh + shin) → ESP32 → BLE at 50 Hz.
- Web app (runs in Chrome/Edge on laptop and Android): connect, calibrate, live knee angle, live 3D leg avatar.
- One playable game where the knee angle is the controller, with rep counting and hold-time.
- **2 exercises fully supported:** (E1) seated knee extension, (E2) seated knee flexion / heel slide. (E3) mini-squat is dropped from v1 to make room for the v1.1 features.
- Session report: max flexion, max extension, ROM, reps, hold time, smoothness (SPARC), compensation events; history + adherence calendar.
- Rule-based adaptive difficulty with therapist-set limits, **pain-gated**: the patient rates pain 0–10 after each set and the rules use it (§7.3).
- Compensation detection for seated exercises (thigh movement), rule-based + an ML classifier compared against it.
- **Movement-quality score** per rep (good / compensated / poor, §7.7), validated against blind ratings from **2 physiotherapists** (§8). ← main research contribution
- **Proprioception mode (joint position sense test):** avatar and angle hidden, patient reproduces target angles; error reported per session and trended (§7.6).
- Validation: bench-jig test + human study on healthy volunteers vs Kinovea video (and goniometer spot checks) + clinician-agreement study + proprioception test–retest reliability.
- Public GitHub repo, hosted web demo with **Replay mode** (works without hardware), 2–3 min demo video, report, paper draft.

### v1 WON'T (say this out loud in reviews — it shows judgment)
- No testing on post-surgery patients (needs Institutional Ethics Committee approval and clinician supervision). v1 = healthy volunteers only.
- No Unity. One stack: web (React + three.js + Phaser).
- No cloud backend / login. Data stays on-device (IndexedDB) with CSV/JSON export.
- No trunk/pelvis compensation claims (no sensor there). Compensation = what the thigh IMU can see.
- No iOS support (Safari has no Web Bluetooth). Documented limitation.
- No "clinically validated", "first-ever" or "patent-pending" wording. Agreement with physiotherapists on healthy volunteers is not clinical validation, and novelty claims go only as far as `docs/prior-art.md` supports.

### Stretch (only if Phase 6 finishes early)
- **Snap-to-calibrate:** phone-camera pose estimation in the browser sets the sensor-to-segment alignment from one photo; compare its accuracy with functional calibration. Camera-assisted IMU calibration already exists in research, so frame it as "made practical at home in a browser", not as a first.
- Therapist view: load exported sessions, compare trends across days.
- Voice cues in Tamil/English (Web Speech API).
- Custom PCB for the controller pod.
- E3 mini-squat with simple sit-to-stand metrics.

---

## 2. Key technical decisions (changes from the Zeroth Review poster)

| # | Poster said | Decision for v1 | Why |
|---|---|---|---|
| D1 | MPU6050 / BNO055 | **BNO055** ×2 (+1 spare). MPU6050 only as emergency fallback | On-chip fusion gives quaternions directly; saves weeks of filter tuning. Two on one I²C bus via ADR pin (0x28 / 0x29). |
| D2 | ESP32 computes knee angle | ESP32 **streams both quaternions**; the **host** computes the angle | Raw orientation is logged, so algorithms can be changed and re-run offline on old recordings. Essential for validation and the paper. |
| D3 | θ = cos⁻¹(u_thigh·u_shin / ‖·‖‖·‖) | **Relative quaternion + functional flexion axis + swing–twist** (Method B). Keep cos⁻¹ as Method A baseline | cos⁻¹ is unsigned (cannot show hyperextension) and sensitive to strap misalignment. Comparing A vs B is a ready-made results section. |
| D4 | Three.js / Unity | **Web only:** Vite + React + TypeScript, three.js (avatar), Phaser 3 (game) | One codebase, runs on laptop + Android, deployable as a public link for the CV. |
| D5 | BLE / Wi-Fi | **BLE** (Web Bluetooth). USB-Serial CSV as debug fallback (Web Serial) | No router/pairing hassles; works at home. |
| D6 | "Adaptive using ROM trend and fatigue" + scikit-learn | **Adaptation = deterministic rules** within therapist limits. **ML only for compensation classification**, evaluated leave-one-subject-out | Explainable rules are clinically safer and defensible; ML where labels exist. |
| D7 | "Validation results (sample)" with RMSE 3.4°, R² 0.99 | Remove sample numbers from all slides until real data exists. Show **targets** instead (e.g., RMSE < 5°) | Reviewers read invented-looking numbers as results. Real numbers come in Phase 6. |
| D8 | Goal: patent | Goal: **publication + open-source + demo**. Patent = decide after a prior-art search (Phase 0/7) | Commercial IMU home-knee-rehab systems already exist (e.g., Sword Health, BPMpathway). A broad "adaptive rehab with compensation detection" claim is unlikely to be new. |
| D9 | — | **Clinician agreement as ground truth for movement quality.** 2 physiotherapists rate rep clips blind and independently; report algorithm–clinician vs clinician–clinician agreement (weighted κ) | Turns "we detect compensation" into a measurable claim. This is the headline result. |
| D10 | — | **Proprioception (JPS) test mode** | Software only; joint position sense is impaired after ACL injury / TKR; a goniometer can't measure it at home. |
| D11 | — | **Pain-gated progression** | Mirrors how physiotherapists progress patients; small, defensible safety rule. |
| D12 | — | **Camera calibration = stretch only** | Already shown in research and high effort; do it only if time remains. |

---

## 3. Ownership and interfaces

| Area | Owner | Reviewer |
|---|---|---|
| Electronics, wiring, power, enclosure, straps | Ruben | Vignesh |
| Firmware (`firmware/`, PlatformIO) | Ruben | Vignesh (protocol compliance) |
| BLE protocol (`docs/protocol.md`) | **Joint — frozen after Phase 0**; changes only by agreement + version bump | both |
| Web app, game, avatar (`web/`) | Vignesh | Ruben (usability) |
| Algorithms: angle, reps, adaptation, compensation, SPARC | Vignesh | Ruben |
| Analysis + validation (`analysis/`) | Vignesh | Ruben |
| Bench jig | **Joint** | — |
| Volunteer scheduling, consent forms, video recording, Kinovea marking | **Ruben (lead)** | Vignesh |
| Physiotherapist coordination | **Joint**: Ruben handles contact + logistics, Vignesh prepares clips + rating sheets | Guide |
| Report, poster, video, paper | **Joint** | Guide |

*Why the shift:* v1.1 adds about 1.5 weeks of software work (quality score, JPS mode, pain gating, clip tooling) to Vignesh, so study logistics move to Ruben.

**The rule that lets you work in parallel:** the whole web app depends only on a `DataSource` interface. Vignesh builds against `MockSource` (synthetic) and `ReplaySource` (CSV) from day 1; `BleSource` plugs in when the hardware is ready. Hardware delays never block software.

---

## 4. Repository layout

```
kneequest/
├── CLAUDE.md                  # context for Claude Code (auto-loaded)
├── README.md                  # public face of the project (written in Phase 7)
├── docs/
│   ├── PLAN.md                # this file
│   ├── protocol.md            # BLE + serial contract (frozen v1)
│   ├── decisions/             # short ADRs: 0001-bno055.md, 0002-host-side-angle.md …
│   ├── validation-protocol.md # Phase 6
│   └── images/
├── firmware/                  # PlatformIO project (Ruben)
│   ├── platformio.ini
│   └── src/main.cpp
├── hardware/                  # KiCad schematic, enclosure CAD (Solid Edge exports), BOM.csv
├── web/                       # Vite + React + TS (Vignesh)
│   ├── src/
│   │   ├── data/              # DataSource, BleSource, SerialSource, MockSource, ReplaySource, packet decode
│   │   ├── math/              # quaternion utils, kneeAngle (Method A/B), calibration
│   │   ├── exercise/          # rep FSM, exercise defs, adaptation + pain gating, compensation, quality score, JPS test
│   │   ├── metrics/           # SPARC, ROM, session summary
│   │   ├── avatar/            # three.js leg (react-three-fiber)
│   │   ├── game/              # Phaser scenes
│   │   ├── storage/           # IndexedDB (Dexie), CSV/JSON export
│   │   └── ui/                # pages: Connect, Calibrate, Play, Report, History, Settings
│   └── tests/                 # Vitest
├── analysis/                  # Python (Vignesh)
│   ├── requirements.txt
│   ├── kq/                    # shared python package: io, angle, sparc, sync, stats
│   ├── notebooks/
│   └── results/               # generated figures/tables ONLY (never hand-edited)
└── data/                      # recordings (raw/ gitignored if large; keep a few samples committed)
    └── samples/
```

---

## 5. Protocol summary (full spec in `docs/protocol.md`)

- Device name `KneeQuest-XXXX` (last 4 hex of MAC). Service UUID `dfbe5d6e-aa6b-4faf-af73-92f41e518f03`.
- **Data characteristic** (notify) `3b27d9a3-b9c0-4173-90ea-8cedaf93e0ed`: 20-byte little-endian packet at 50 Hz:
  `seq:u16 | thigh q(w,x,y,z):4×i16 | shin q(w,x,y,z):4×i16 | status:u8 | battery:u8` — quaternion scale 1/16384.
- **Control characteristic** (write) `b4fd5899-ca25-438c-a8d1-7711b6bb1f4a`: `0x01` start, `0x02` stop, `0x03` IMUPLUS mode, `0x04` NDOF mode.
- 20 bytes fits the default BLE payload, so no MTU negotiation is needed.
- USB-Serial debug at 115200 baud: one CSV line per sample with the same fields.

---

## 6. Phases

Each phase lists: **goal**, tasks for **Vignesh (SW)**, **Ruben (HW)**, **Joint**, the **Exit checklist** (do not move on until it is true), and **Claude Code prompts**.

---

### Phase 0 — Setup & contract (Sun 29 Nov, tonight + Mon 30 Nov morning)

**Goal:** Repo exists, contract frozen, parts ordered. Nothing else.

**Joint**
- [ ] 0.1 Agree this plan (read sections 1–3 together, 20 min). Note any disagreement in `docs/decisions/`.
- [ ] 0.2 Freeze `docs/protocol.md` v1.0 (both sign off in a commit message).
- [ ] 0.3 Order parts from the BOM (section 12) **today**. Include 1 spare BNO055.
- [ ] 0.4 Create GitHub repo `kneequest` (public or private-for-now), add both as collaborators, enable a Projects board with columns Backlog / This week / Doing / Review / Done.
- [ ] 0.5 Start a prior-art log `docs/prior-art.md`: search Google Patents + Google Scholar for "IMU knee rehabilitation game", "knee exergame compensation detection", "wearable knee flexion biofeedback". 10 entries, one line each. (Feeds the report intro and the patent decision.)
- [ ] 0.6 Ask the guide: is IEC/ethics approval or a consent form needed for healthy-volunteer testing in the department? Get the answer in writing.
- [ ] 0.6b Find **2 physiotherapists** (a physiotherapy college/department, or a hospital contact of the guide) willing to rate ~150 short rep clips (about 1–2 h each) between Mon 11 and Sun 17 Jan. Confirm names and availability by the end of W1. Fallback in §9.
- [ ] 0.6c Draft the consent form now. It must cover filming the leg (no faces) and sharing the clips with the physiotherapist raters.

**Vignesh (SW)**
- [ ] 0.7 Install: Node LTS, Python 3.11, Git, VS Code + Claude Code, Chrome. Create `web/` (Vite React TS) and `analysis/` venv.
- [ ] 0.8 Commit `CLAUDE.md`, `docs/PLAN.md`, `docs/protocol.md`.

**Ruben (HW)**
- [ ] 0.9 Install VS Code + PlatformIO. Create `firmware/` PlatformIO project for the chosen ESP32 board; blink + serial hello committed.

**Exit checklist**
- [ ] Repo has the three docs + empty `web/`, `firmware/`, `analysis/` skeletons.
- [ ] Parts ordered (screenshot of order in `docs/images/`).
- [ ] Protocol v1.0 frozen.

**Claude Code prompts**
- *"Read CLAUDE.md and docs/PLAN.md section 4. Scaffold the repository layout: Vite + React + TypeScript in web/ with Vitest configured, an analysis/ Python package skeleton `kq` with requirements.txt (numpy, scipy, pandas, matplotlib, scikit-learn, pingouin, jupyter), a .gitignore covering node, python, platformio and data/raw. Don't write features yet."*

---

### Phase 1 — Foundations in parallel (W1: Mon 30 Nov → Sun 6 Dec)

**Goal:** Software runs end-to-end on synthetic data; hardware streams one real IMU.

**Vignesh (SW)**
- [ ] 1.1 `data/packet.ts`: encode/decode the 20-byte packet exactly per protocol. Unit tests with hand-made byte arrays (including negative quaternion components and seq wrap-around at 65535).
- [ ] 1.2 `data/DataSource.ts` interface (`connect()`, `disconnect()`, `onSample(cb)`, `status`), plus `MockSource`: generates a realistic knee motion (e.g., 0→90→0° at 0.2–0.5 Hz with holds), converts it to thigh/shin quaternions with a configurable strap misalignment and noise, and can inject a "thigh lift" compensation. This is your test bench for everything later.
- [ ] 1.3 `ReplaySource`: plays a CSV recording at real speed or ×N.
- [ ] 1.4 `math/quat.ts`: multiply, conjugate, normalize, rotate vector, to/from axis-angle, slerp. Property-based tests (q ⊗ q* = identity, ‖q‖ = 1 after ops).
- [ ] 1.5 Live plot page (uPlot) showing simulated angle at 50 Hz with < 5 % CPU on a laptop.
- [ ] 1.6 Recorder: any DataSource → CSV (format in protocol.md §5) + session JSON metadata.

**Integration readiness (so the hardware drops in within days; see `docs/INTEGRATION.md`)**
- [ ] 1.6a **Continuous deployment:** a GitHub Actions workflow builds `web/` and publishes it to GitHub Pages on every push to `main` (Vite `base: '/kneequest/'`). Ruben tests from the link, with no install.
- [ ] 1.6b **Device Check page** (spec in INTEGRATION.md §2): rate, loss, quaternion norms, status bits, battery, two live 3D blocks (one per pod), raw hex, command buttons, "Save diagnostics" export. Works with Mock, Serial and BLE sources.
- [ ] 1.6c **`docs/protocol-vectors.json` drives the tests:** `packet.ts` tests load every case from this file. Add an `encodePacket()` and a "Vector player" MockSource mode that plays the vectors in a loop (mirrors Ruben's dummy firmware).
- [ ] 1.6d **SerialSource** (Web Serial) parsing the protocol.md §5 serial CSV, brought forward from Phase 2 because it's Ruben's first bring-up path.
- [ ] 1.6e **`firmware/examples/protocol_dummy`**: a minimal PlatformIO sketch that advertises the service and streams the vectors at 50 Hz with no sensors. Vignesh drafts it with Claude Code; **Ruben reviews and owns it**.

**Ruben (HW)** (start as soon as parts arrive; until then, do 1.10 and research)
- [ ] 1.7 ESP32 + one BNO055 on breadboard: read quaternion at 50 Hz over I²C, print CSV over serial.
- [ ] 1.8 Second BNO055 with ADR high (address 0x29). Both read in the same loop; measure actual loop rate.
- [ ] 1.9 BLE peripheral (NimBLE-Arduino) advertising the service; notify a **dummy** packet that matches the protocol (e.g., incrementing seq, identity quaternions) so Vignesh can test `BleSource` early.
- [ ] 1.10 KiCad schematic v0: ESP32, 2×BNO055 via 4-wire cables, LiPo + protected TP4056, switch, battery divider to ADC.

**Joint**
- [ ] 1.11 Friday integration: Vignesh's laptop connects to the dummy BLE stream; packets decode with zero errors for 2 minutes; seq gaps counted.

**Exit checklist**
- [ ] `npm test` green; packet + quaternion tests ≥ 20 cases.
- [ ] Mock data → live plot → CSV → replay works end-to-end.
- [ ] Firmware streams the dummy packet over BLE; laptop decodes it.
- [ ] The deployed link opens on Ruben's laptop; Device Check passes INTEGRATION.md Stage 0 with `protocol_dummy`.

**Claude Code prompts**
- *"Implement web/src/data/packet.ts per docs/protocol.md §3. Write Vitest tests first covering: identity quaternions, negative components, battery 255 = unknown, status bit unpacking, seq wrap 65535→0. Then implement until green."*
- *"Implement MockSource in web/src/data/. It should synthesise a knee flexion trajectory (configurable min/max angle, frequency, hold time), place a thigh frame and a shin frame with a configurable mounting rotation error (degrees) and Gaussian noise, and output protocol-shaped samples at 50 Hz. Add an option to inject thigh lift of N degrees during the movement phase. Include tests that the ground-truth angle is recoverable when misalignment = 0."*
- *"Build a minimal Live page: DataSource selector (Mock / Replay / BLE placeholder), a uPlot chart of the last 10 s of angle, and Record/Stop buttons that save CSV per docs/protocol.md §5."*

---

### Phase 2 — Real sensor pipeline + calibration (W2–W3: Mon 7 Dec → Sun 20 Dec)

**Goal:** Real two-IMU wearable data → calibrated, signed knee angle on screen, checked on a bench jig.

**Vignesh (SW)**
- [ ] 2.1 `BleSource` with Web Bluetooth: request device by service UUID, start notifications, send control commands, reconnect handling, packet-loss counter, battery + calibration status in the UI.
- [ ] 2.2 `SerialSource` (Web Serial) as debug fallback.
- [ ] 2.3 **Method A** (poster baseline): angle between segment long axes via cos⁻¹.
- [ ] 2.4 **Method B** (primary), see §7.1:
  - Static calibration: user sits with the leg straight (or stands upright) for 3 s → neutral relative orientation.
  - Functional calibration: 5 slow knee bends with the thigh still → estimate the flexion axis in the thigh-sensor frame (PCA of relative angular velocity).
  - Live angle = signed twist of the relative quaternion about that axis, minus the neutral offset.
- [ ] 2.5 Calibration wizard UI (3 steps, progress, "redo" button, quality score = how planar the calibration movement was).
- [ ] 2.6 Test both methods on MockSource with 10°/20° strap misalignment; expected result: Method B stays accurate, Method A degrades. Save this as a test.
- [ ] 2.7 Python `kq.angle` mirroring Method A/B so analysis can recompute angles from raw CSV. Cross-check TS vs Python on the same file (difference < 0.1°).

**Ruben (HW)**
- [ ] 2.8 Real 20-byte packets from both IMUs at 50 Hz; status byte with calibration levels; battery % from ADC.
- [ ] 2.9 Mode switching IMUPLUS / NDOF via control characteristic.
- [ ] 2.10 Move off the breadboard: controller pod (ESP32 + battery + charger + switch) and two sensor pods on cables. Strain relief on every cable.
- [ ] 2.11 **Bench jig:** two rigid arms (wood/acrylic) on a hinge with a printed protractor (0–120°, 15° marks), IMU mounts on each arm. This isolates algorithm/sensor error from skin movement.
- [ ] 2.12 Measure: battery life at 50 Hz streaming; BLE range in a room; any I²C dropouts over 20 min.

**Joint**
- [ ] 2.13 Bench test: static at 0, 15, 30 … 120° (3 repeats each) + slow sweeps, in IMUPLUS and NDOF. Record CSVs to `data/samples/bench/`.
- [ ] 2.14 First on-body recordings (each of you): E1 and E2, 10 reps each. Watch the live angle vs a goniometer at 0/45/90°.

**Exit checklist**
- [ ] Live signed knee angle from the real wearable, after a < 30 s calibration.
- [ ] Bench static error table generated by a script (`analysis/results/bench_static.csv`), with a decision recorded: IMUPLUS or NDOF.
- [ ] Packet loss < 1 % over a 5-min session at 1–2 m.
- [ ] TS and Python angle implementations agree.

**Claude Code prompts**
- *"Implement BleSource using the Web Bluetooth API per docs/protocol.md. Handle: user gesture requirement, gattserverdisconnected with auto-retry (3 attempts), notification decoding via packet.ts, seq-gap counting, and exposing battery/calibration status. Add a small React status bar component."*
- *"Implement kneeAngle Method B as described in docs/PLAN.md §7.1 in web/src/math/kneeAngle.ts, with calibration helpers in calibration.ts. Write tests using MockSource: with strap misalignment 0/10/20°, Method B RMSE vs ground truth must be < 2°. Also implement Method A and add a test that shows its error grows with misalignment."*
- *"Create analysis/kq/angle.py mirroring web/src/math/kneeAngle.ts, plus a script analysis/compare_ts_py.py that loads a CSV, computes angles in Python, and compares to the angle column written by the web recorder."*
- *"Write analysis/bench_static.py: load bench CSVs from data/samples/bench/, find static segments automatically, compare to the nominal jig angle, output a table (mean error, SD, max error per angle and mode) and a plot to analysis/results/."*

---

### Phase 3 — Avatar + first playable game (W4: Mon 21 Dec → Sun 27 Dec)

**Goal:** Put the wearable on, bend the knee, and a 3D leg and a game character respond in real time.

**Vignesh (SW)**
- [ ] 3.1 3D avatar (react-three-fiber): thigh + shin + foot built from simple primitives (capsules) in a seated pose. Knee joint driven by the angle; target arc and current angle overlay (like the poster). Optional later: a rigged humanoid model.
- [ ] 3.2 Smoothing for display only (one-euro filter or a short EMA). **Never** smooth the logged raw data.
- [ ] 3.3 Rep detector FSM (§7.2) for E1 and E2, with tests on MockSource (correct count with noise, no double counts on hesitation).
- [ ] 3.4 Game v1 (Phaser 3): side-scroller; character height/jump tied to knee angle; a star appears at the target angle and must be held for `hold_s`; HUD shows score, reps x/N, current angle. Pause and "rest" screens.
- [ ] 3.5 Latency check: tap the shin pod, film screen + leg at 60 fps, count frames. Target end-to-end < 100 ms.

**Ruben (HW)**
- [ ] 3.6 Wearable v1: enclosures (3D-printed or project box), neoprene/Velcro straps, consistent pod placement marks (e.g., lateral thigh mid-point, anterior-lateral shin below tibial tuberosity). Document placement with photos.
- [ ] 3.7 Charging and power switch, LED status (advertising / connected / low battery).
- [ ] 3.8 Firmware hardening: watchdog, I²C error recovery (re-init a sensor without rebooting), stable 50 Hz timing.

**Joint**
- [ ] 3.9 Play-test with 2–3 friends, 5 minutes each. Write down every confusion. Fix the top 3.

**Exit checklist**
- [ ] Wearable on → calibrate → play a full set of 10 reps without touching the laptop.
- [ ] Rep count matches manual count in 3 test sets.
- [ ] Measured latency recorded in `docs/`.
- [ ] 30-second screen recording saved (you will reuse it in the final video).

**Claude Code prompts**
- *"Create web/src/avatar/LegAvatar.tsx with react-three-fiber: a seated lower limb (thigh, shank, foot) built from capsule geometries, knee angle prop in degrees, a translucent arc showing the target range and a label with the current angle. Keep it under 200 lines and 60 fps on integrated graphics."*
- *"Implement the rep FSM in web/src/exercise/repDetector.ts per docs/PLAN.md §7.2. Tests: 10 clean reps → 10; reps with hesitation near threshold → no double count; incomplete reps flagged not counted; hold time measured within ±50 ms on synthetic data."*
- *"Create a Phaser 3 scene in web/src/game/ that receives knee angle and rep events through a small event bus (no direct imports of BLE code). Mechanics: …"* (paste 3.4)

---

### Phase 4 — Session engine, metrics, report (W5: Mon 28 Dec → Sun 3 Jan)

**Goal:** A complete session is planned, played, measured, stored and reported.

**Vignesh (SW)**
- [ ] 4.1 Exercise definitions (JSON): id, direction (extend/flex), start pose, default target, tolerance, hold time, reps × sets, rest time.
- [ ] 4.2 "Prescription" settings screen (acts as the therapist view): target range limits T_min/T_max, reps, sets, hold time.
- [ ] 4.3 Session flow: Connect → Calibrate → Warm-up rep → Sets with rests → Summary.
- [ ] 4.4 Metrics (§7.4): per rep (peak angle, ROM, duration, hold, mean/peak angular velocity, SPARC) and per session (max flexion, max extension, total reps, success rate, compensation count).
- [ ] 4.5 Storage: Dexie/IndexedDB tables `sessions`, `reps`, `raw_chunks`; export session as CSV + JSON; import back (for Replay and the therapist view).
- [ ] 4.6 Report page: summary tiles, angle-vs-time chart with reps marked, per-rep table, trend across sessions (ROM, reps, SPARC), adherence calendar (days with a completed session).
- [ ] 4.7 Python `kq.sparc` + tests against simple signals; check TS and Python SPARC agree.
- [ ] 4.7a **Pain check-in:** after each set, a 0–10 pain scale with big tap targets (works on a phone); stored per set; shown in the report and trend.
- [ ] 4.7b **Proprioception (JPS) mode** per §7.6: avatar and angle hidden during trials, 3 targets × 3 trials, response locked by holding still for 2 s (or a tap); absolute/constant/variable error in the report and trend.
- [ ] 4.7c **Movement-quality score** per rep per §7.7 (pure function), shown as a colour per rep in the report.

**Ruben (HW)**
- [ ] 4.8 Wearable v1.1 from play-test feedback (comfort, strap slip, cable snagging).
- [ ] 4.9 KiCad schematic final + BOM.csv with part numbers; enclosure CAD exported to `hardware/`.
- [ ] 4.10 Draft the hardware chapter of the report (block diagram, schematic, power budget, battery life measurement).

**Exit checklist**
- [ ] 3 full sessions on 3 different days stored and visible in History with trends.
- [ ] Exported CSV re-imports and replays identically.
- [ ] Metric functions have tests; SPARC TS vs Python agree.
- [ ] JPS test runs end-to-end on MockSource and on the real wearable; pain ratings are stored per set; every rep has a quality label.

**Claude Code prompts**
- *"Implement SPARC (spectral arc length, Balasubramanian et al. 2015) in analysis/kq/sparc.py with parameters fc=10 Hz, amplitude threshold 0.05, zero-padding 4. Tests: a minimum-jerk profile should be smoother (closer to 0) than the same profile with added 3 Hz tremor. Then port to web/src/metrics/sparc.ts and add a cross-check test using a shared fixture file."*
- *"Implement the proprioception (joint position sense) test per docs/PLAN.md §7.6: pure logic in web/src/exercise/jps.ts (random target order, learning trial, hold-still detection, absolute/constant/variable error) with Vitest tests on MockSource, then a React screen that hides the avatar and angle during response trials and shows results afterwards."*
- *"Implement web/src/exercise/quality.ts per docs/PLAN.md §7.7 as a pure function (rep record, personal baseline) → 'good' | 'compensated' | 'poor' with the reason. Table-driven tests covering every branch."*
- *"Design the Dexie schema and storage layer in web/src/storage/ for sessions, reps and raw data chunks, plus export to CSV/JSON and import. Then build the Report page with: summary tiles, angle-time chart with rep markers, rep table, trend charts across sessions and an adherence calendar."*

---

### Phase 5 — Adaptive difficulty + compensation detection (W6: Mon 4 Jan → Sun 10 Jan)

**Goal:** The game adjusts itself safely, and bad-form reps are flagged — with evidence for both.

**Vignesh (SW)**
- [ ] 5.1 Adaptation rules (§7.3, including pain gating) applied after every set, logged with the reason (e.g., "target +5°: 5/5 success, SPARC stable"). Unit-test every rule and the safety caps.
- [ ] 5.2 Compensation rules v1 (§7.5) for E1/E2 using thigh-IMU motion; real-time on-screen cue ("Keep your thigh still") + flag on the rep.
- [ ] 5.3 Feature extraction per rep → `analysis/` dataset builder.
- [ ] 5.4 ML: logistic regression and random forest on rep features; **leave-one-subject-out** cross-validation; per-class precision/recall/F1 and confusion matrix; compare against the rule-based detector. Pick the winner by data, not by preference.
- [ ] 5.5 If ML wins, export the model (small: thresholds/coefficients or a tiny tree) to JSON and run it in the browser.
- [ ] 5.5a **Freeze the movement-quality mapping (§7.7):** tune thresholds on the *tuning* subjects only (first 4 volunteers), then commit and tag `quality-v1` **before** any physiotherapist rating is seen. The subject split lives in `analysis/kq/subjects.py`.
- [ ] 5.5b Clip tool `analysis/make_clips.py`: cut each rep from the session video (using the sync offset) into numbered, shuffled clips from the *test* subjects; build a balanced sample of ~150 clips and a blank rating sheet (CSV or Google Form) with no algorithm output on it. Keep the clip-ID → rep mapping in a separate file the raters never see.

**Joint — data collection (needs consent forms from Phase 0.6)**
- [ ] 5.6 8–10 healthy volunteers (classmates). Per person, for E1 and E2: 10 correct reps + 5 reps each of deliberate compensations (thigh lift, thigh rotation, too fast). Label in the app before each block. Record IDs only, no names in files. **Film every block** (sagittal view, leg only, same rig and markers as §8): these videos feed both the Kinovea reference and the physiotherapist clips.
- [ ] 5.7 Same session: SUS (System Usability Scale) questionnaire after 5 minutes of play.
- [ ] 5.7a Same session: JPS test (3 targets × 3 trials) at the start and again at the end → test–retest data.

**Ruben (HW)**
- [ ] 5.8 Run the collection sessions (fitting, calibration, battery swaps); log any hardware faults.
- [ ] 5.9 Build a second set of straps in another size if fit is an issue.

**Exit checklist**
- [ ] Labelled dataset in `data/` with a README describing protocol and labels.
- [ ] `analysis/results/compensation_loso.csv` + confusion-matrix figure generated by script.
- [ ] Adaptation log visible in the session report.
- [ ] Git tag `quality-v1` exists and is older than the rating sheets; clips + rating guide ready to send by Mon 11 Jan.

**Claude Code prompts**
- *"Implement web/src/exercise/adaptation.ts per docs/PLAN.md §7.3 as a pure function (state, setResults, prescription) → (newTarget, reason). Exhaustive tests including caps at T_min/T_max, no two increases in a row, fatigue → decrease."*
- *"Write analysis/compensation.py: build per-rep features (listed in §7.5) from labelled CSVs, run leave-one-subject-out CV for logistic regression and random forest, and a rule-based baseline using the same thresholds as web/src/exercise/compensation.ts. Output a metrics table and confusion matrices to analysis/results/. Fix random seeds."*

---

### Phase 6 — Validation study (W7: Mon 11 Jan → Sun 17 Jan)

**Goal:** Real accuracy numbers you can defend in a viva and put in a paper.

Follow §8. Write `docs/validation-protocol.md` **before** collecting.

**Joint**
- [ ] 6.1 Bench jig final run (both modes decided earlier → use the chosen one).
- [ ] 6.2 Human validation: 8–10 volunteers, sagittal-plane video with skin markers, E1 + E2 × 10 reps, two sessions with re-strapping (repeatability).
- [ ] 6.3 Kinovea marking (Ruben leads; split the videos if needed) → export angle CSVs.
- [ ] 6.3a **Mon 11 Jan:** send the shuffled clips + rating guide to the 2 physiotherapists. The guide has plain-language definitions of good / compensated / poor with 3 example clips each (from tuning subjects). Raters work independently and blind to the algorithm and to each other. Ratings due **Sun 17 Jan**.

**Vignesh (SW)**
- [ ] 6.4 `analysis/sync.py`: align IMU and video via the tap-spike + cross-correlation; resample to a common rate.
- [ ] 6.5 `analysis/validation.py`: RMSE, MAE, peak-angle error, Bland–Altman (bias, 95 % limits of agreement), ICC(2,1), Pearson r; Method A vs Method B; IMUPLUS vs NDOF if both recorded. All figures generated by script.
- [ ] 6.5a `analysis/clinician_agreement.py`: quadratic-weighted Cohen's κ (algorithm vs each physio, physio vs physio), % agreement, confusion matrices; test subjects only; bootstrap 95 % CIs.
- [ ] 6.5b `analysis/jps.py`: JPS absolute/constant/variable error per target; test–retest ICC and SEM.
- [ ] 6.6 Update the poster/report with the **real** numbers (good or bad). Explain the error sources honestly (soft-tissue artefact, 2D video limits, marker placement).

**Ruben (HW)**
- [ ] 6.7 Camera rig: tripod perpendicular to the sagittal plane at ~3 m, knee height, 60 fps if the phone allows; marker kit.
- [ ] 6.8 Final battery life and drift test (20 min continuous).

**Exit checklist**
- [ ] `analysis/results/` contains validation table + Bland–Altman plots + Method A vs B comparison, all reproducible with one command.
- [ ] Clinician-agreement table + confusion matrices and JPS reliability table generated by script (if ratings arrive late, they run in W8; the scripts are ready and tested on dummy ratings).
- [ ] A one-paragraph results summary written in `docs/results-summary.md`.

**Claude Code prompts**
- *"Write analysis/sync.py: detect the 3-tap sync spike in shin angular velocity and in the Kinovea angle signal, estimate the offset, refine with cross-correlation over the whole trial, resample both to 60 Hz. Include a plot for visual confirmation per trial."*
- *"Write analysis/validation.py producing: per-subject and pooled RMSE/MAE, peak error, Bland–Altman plot, ICC(2,1) via pingouin, for Method A and B. Output CSV tables + PNG figures in analysis/results/. One entry point: python -m kq.validate data/validation/."*
- *"Write analysis/clinician_agreement.py: load the rating CSVs and the hidden clip-ID mapping, join with the algorithm's frozen quality labels (git tag quality-v1), compute quadratic-weighted Cohen's kappa (algorithm vs each rater, rater vs rater) with bootstrap 95 % CIs, % agreement and confusion matrices, test subjects only. First test it on randomly generated dummy ratings."*

---

### Phase 7 — Polish & deliverables (W8: Mon 18 Jan → Sun 24 Jan)

**Goal:** Everything a reviewer, recruiter or professor needs to judge the work in 2 minutes.

**Vignesh (SW)**
- [ ] 7.1 Deploy the web app (GitHub Pages or Vercel; HTTPS is required for Web Bluetooth). **Replay mode** with 2–3 bundled sample sessions so anyone can try it without hardware.
- [ ] 7.2 README: one-line pitch, GIF, architecture diagram, how to run, results table, limitations, team, licence.
- [ ] 7.3 Code cleanup: lint, remove dead code, test coverage report for `math/`, `exercise/`, `metrics/`.

**Ruben (HW)**
- [ ] 7.4 Build guide in `hardware/README.md`: BOM, wiring, flashing firmware, strap placement photos.
- [ ] 7.5 Final wearable photos on a clean background.

**Joint**
- [ ] 7.6 Demo video (2–3 min): problem (15 s) → wear + calibrate (30 s) → gameplay with avatar (40 s) → proprioception test (10 s) → report + validation and clinician-agreement numbers (30 s) → limitations + future (15 s).
- [ ] 7.7 Final report + updated poster with real results.
- [ ] 7.8 Paper draft (4–6 pages, IEEE conference format): intro + related work (from prior-art log), system, methods, results (validation + compensation), discussion, limitations.
- [ ] 7.9 Patent decision: review `docs/prior-art.md` with the guide. File only if a specific, narrow mechanism looks new; otherwise state "publication + open-source" as the outcome.
- [ ] 7.10 Retrospective: what to do in v2 (patients with IEC approval, therapist portal, PCB).

**Exit checklist**
- [ ] Public link works on a fresh laptop in Replay mode.
- [ ] Repo, video, report, poster, paper draft all done.
- [ ] CV bullet written (template in §11).

---

## 7. Algorithm reference

### 7.1 Knee angle — Method B (relative quaternion, functional axis, swing–twist)

Notation: `q_T`, `q_S` = thigh and shin sensor orientations (world ← sensor). `⊗` = quaternion product, `*` = conjugate.

1. **Relative orientation:** `q_R = q_T* ⊗ q_S` (shin sensor expressed in the thigh-sensor frame). Independent of where "world north" is.
2. **Neutral offset (static calibration):** average `q_R` over 3 s with the knee straight → `q_R0`.
3. **Flexion axis (functional calibration):** during 5 slow bends with the thigh still, compute incremental rotations `Δq_k = q_R,k ⊗ q_R,k-1*`, convert each to axis·angle vector `ω_k` (in the thigh-sensor frame), keep samples with |ω| above a small threshold, and take the principal component of {ω_k} → unit axis `a`. Choose the sign of `a` so that bending gives a positive angle. Quality score = variance explained by the first component (≥ 0.9 is good; else ask to redo).
4. **Twist about the axis:** for a quaternion `q = (w, v)`, the signed rotation about `a` is `θ(q) = 2·atan2(v·a, w)`, wrapped to (−180°, 180°].
5. **Knee flexion:** `θ_knee = θ(q_R) − θ(q_R0)`. Positive = flexion, negative = hyperextension.
6. **Sanity metric:** the swing (rotation not about `a`) should stay small during sagittal exercises; large swing = strap slip or non-planar movement → show a warning.

**Method A (baseline):** pick each sensor's axis aligned with the segment (from calibration), rotate to world, `θ = acos(clamp(u_T·u_S, −1, 1))`. Unsigned. Used only for comparison.

**Heading drift note (IMUPLUS mode):** each sensor's yaw drifts independently. Mostly outside the flexion axis for seated exercises, but quantify it on the bench (20-min test) and consider a re-zero at rest between sets.

### 7.2 Rep detection FSM

States: `REST → MOVING → AT_TARGET → RETURNING → REST`.
- Thresholds are relative to the calibrated start angle `θ_start` with hysteresis (e.g., leave REST when |θ − θ_start| > 15°; back to REST when < 8°).
- `AT_TARGET` when within `tolerance` (default 5°) of the target; count hold time while inside.
- Rep counted on return to REST. Store: peak, time to peak, hold achieved, duration, success = (reached target AND held ≥ hold_s AND no compensation).
- Rep < 0.8 s or > 15 s → flagged invalid (too fast / stalled).
- E1 (extension) works on decreasing angle; E2 (flexion) on increasing angle: one FSM, direction as a parameter.

### 7.3 Adaptive difficulty (rule-based, after each set of N reps)

- Inputs: success rate, peak trend across the set, SPARC vs the person's own baseline, compensation count.
- **Increase** target by +5° (toward the goal) if success ≥ 80 % AND compensation ≤ 1 AND SPARC not worse than baseline by > 15 %.
- **Decrease** by 5° if success ≤ 40 % OR fatigue flag.
- **Fatigue flag:** last-3-rep peak ROM < 85 % of first-3-rep peak ROM, OR mean angular velocity down > 25 %, OR rep duration up > 40 %.
- **Safety:** never outside therapist limits [T_min, T_max]; never two increases in a row; at most one change per set; every change logged with its reason.
- **Pain gating** (applied before the rules above): pain ≥ 5/10 → no increase and target −5°; pain up by ≥ 2 points since the first set → no increase; pain ≥ 7/10 → end the session with "Stop and contact your physiotherapist". These thresholds are placeholders: get the guide or the physiotherapists to confirm them and note who confirmed them.

### 7.4 Metrics

- ROM per rep = |peak − start|. Session max flexion / max extension.
- Angular velocity from the differentiated angle (Savitzky–Golay, window ~0.2 s).
- **SPARC** on the angular-velocity profile of each rep (more negative = less smooth). For UI only, map to a 0–100 "smoothness score" against the person's own best; report raw SPARC in the paper.
- Adherence = days with ≥ 1 completed session / days in the period.

### 7.5 Compensation (seated E1/E2)

The thigh should stay still while the shin moves. Per rep from the thigh IMU: pitch range, roll range, thigh angular-velocity RMS during the movement phase, correlation between thigh and shin angular velocity. Plus: rep duration, peak shin angular velocity (too fast).
- **Rule v1:** thigh pitch range > 8° OR thigh roll range > 8° → "thigh lift/rotation". Peak shin velocity > 200°/s → "too fast". Tune thresholds on Phase 5 data (training folds only).
- **ML:** same features; LOSO CV; report per-class F1 vs the rule baseline.

### 7.6 Proprioception — joint position sense (JPS) test

- Seated, E2 direction. Targets 30°, 45°, 60° flexion in random order, 3 trials each.
- **Learning trial:** the target is shown on the avatar; the patient moves there with feedback and holds 5 s, then returns to the start.
- **Response trial:** avatar and numbers hidden. The patient moves to where they think the target is and holds still (|ω| < 5°/s for ≥ 2 s, or taps) → the angle is recorded. No feedback until the test ends.
- **Metrics:** absolute error |θ − target| (main), constant error (signed bias), variable error (SD across trials). Per target and mean.
- **Reliability:** repeat at the end of the session → ICC + SEM (Phase 6). Compare only with your own healthy-volunteer values; make no clinical cut-off claims.
- Optional game wrapper: a "memory star" level that uses the same logic.

### 7.7 Movement-quality score (per rep)

Built from signals already computed (rep FSM, compensation, SPARC):
- **Poor:** target not reached (outside tolerance), OR rep invalid (too fast / stalled), OR ≥ 2 compensation flags.
- **Compensated:** target reached, but 1 compensation flag OR SPARC worse than the personal baseline by > 25 %.
- **Good:** otherwise.

Rules for an honest result:
1. Thresholds are tuned on tuning subjects only, then frozen at git tag `quality-v1` before any rating is seen.
2. The physiotherapist rating guide uses the same three labels with plain-language definitions, not your thresholds.
3. **Primary outcome:** quadratic-weighted κ, algorithm vs each physiotherapist, read against the physio-vs-physio κ (the "human ceiling"). If the algorithm gets close to the ceiling, that's your headline. If not, the per-class confusion matrix shows exactly where it fails, which is still publishable.

---

## 8. Validation protocol (summary; full version in `docs/validation-protocol.md`)

- **Participants:** 8–10 healthy adults, informed consent, no current knee injury. Record age range, sex and height only in aggregate. Participant IDs P01…P10.
- **Bench:** jig at 0–120° in 15° steps, 3 repeats, plus slow sweeps → static error and sweep RMSE (algorithm + sensor error without skin artefact).
- **Human:** markers on greater trochanter, lateral femoral epicondyle, lateral malleolus. Camera perpendicular to the sagittal plane, ~3 m, knee height, 60 fps. Sync: 3 sharp taps on the shin pod visible in the video. E1 and E2 × 10 reps, two sessions with re-strapping in between.
- **Reference:** Kinovea angle tool on the three markers. Goniometer only for static spot checks (it has its own ± few degrees of error, so it is not the gold standard).
- **Outcomes:** RMSE, MAE, peak-angle error, Bland–Altman bias and 95 % LoA, ICC(2,1), between-session repeatability; Method A vs B.
- **Target (pre-registered in the doc):** RMSE < 5° for Method B. Whatever you get, report it.
- **Usability:** SUS score (mean ± SD).
- **Subject split:** first 4 volunteers = tuning (thresholds, rating-guide examples); remaining volunteers = test (all reported agreement numbers).
- **Clinician agreement:** ~150 balanced rep clips from test subjects, shuffled, rated blind and independently by 2 physiotherapists (good / compensated / poor). Outcomes: quadratic-weighted κ (algorithm vs each rater; rater vs rater) with bootstrap 95 % CI, confusion matrices.
- **Proprioception reliability:** JPS test at the start and end of the session → ICC, SEM; absolute error per target.

---

## 9. Risk register

| Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|
| Parts arrive late / dead module | Med | High | Order day 0 with a spare; software runs on Mock/Replay | Ruben |
| BNO055 I²C issues on ESP32 (clock stretching, hangs) | Med | Med | 100 kHz bus, Wire timeout, sensor re-init on error; fallback BNO085 or MPU6050 | Ruben |
| Magnetic disturbance in NDOF mode | Med | Med | Bench-compare IMUPLUS vs NDOF in Phase 2; pick by data | Joint |
| Strap slip / soft tissue artefact | High | Med | Snug neoprene straps, placement marks, re-calibration each session, swing warning | Ruben |
| Web Bluetooth unsupported (iOS, Firefox) | Certain | Low | Document; target Chrome/Edge + Android; Serial fallback | Vignesh |
| Scope creep (Unity, backend, patients) | High | High | Section 1 "WON'T" list; anything new → Stretch | Both |
| Ethics/consent not cleared in time for Phase 5 | Med | High | Ask the guide in Phase 0; prepare the consent form early | Both |
| Exams/holidays in Dec–Jan | Med | Med | Phase 7 has slack; cut E3 and stretch goals first | Both |
| Physiotherapists unavailable or late | Med | High | Ask in Phase 0. Fallback: 1 physio rates all clips and re-rates a random 30 % a week later (intra-rater κ), or final-year physiotherapy students supervised by a faculty physio | Ruben |
| Tuning the quality score on the clinician test set by accident | Med | High | `quality-v1` tag before ratings; subject split enforced in code | Vignesh |
| Extra software load from v1.1 | High | Med | E3 dropped; therapist view and camera calibration stay stretch; Ruben owns study logistics | Both |
| AI-written code nobody understands (viva risk) | Med | High | Each person must be able to explain every module they own; review each other's PRs | Both |

---

## 10. Weekly rhythm

- **Monday (20 min):** look at the board, pick this week's tasks from the phase, flag blockers.
- **Daily:** push small commits; PRs reviewed by the other person within 24 h.
- **Friday (1 h):** integration test with real hardware + record one session into `data/samples/`. Update the ticks in this file.
- **End of phase:** run the Exit checklist; bring results to the Claude chat for review; short update to the guide.

---

## 11. CV/portfolio outputs (what makes this "one of the strongest projects")

1. **Live demo link** (Replay mode) + **GitHub repo** with clean README, tests and reproducible analysis.
2. **Real validation numbers** (bench + human, Bland–Altman, Method A vs B).
3. **Clinician-agreement result** for the movement-quality score (the headline).
4. **Proprioception test** with reliability numbers.
5. **Compensation classifier** with leave-one-subject-out evaluation.
6. **2–3 min demo video.**
7. **Paper draft / submission.**

CV bullet template (fill with your real numbers only):
> **KneeQuest — low-cost dual-IMU exergame for home knee rehabilitation** (team of 2, software lead). Built a BLE wearable and browser app (React, three.js, Phaser) with live 3D avatar, pain-gated adaptive exercise game and proprioception testing. Knee-angle RMSE __° vs video (n = __); movement-quality score agreed with 2 physiotherapists at weighted κ = __ (physio–physio κ = __); joint-position-sense test–retest ICC = __. [demo] [code]

---

## 12. Bill of materials (order in Phase 0)

| Qty | Item | Notes |
|---|---|---|
| 1 | ESP32 dev board (small form factor preferred, e.g., XIAO ESP32-C3/S3 or ESP32 DevKit) | BLE; small boards make the pod lighter |
| 3 | BNO055 breakout (2 + 1 spare) | Check the board exposes the ADR pin |
| 1 | 3.7 V LiPo, ~1000 mAh, with protection | |
| 1 | TP4056 charger module **with protection IC** (USB-C) | Don't charge while worn |
| 1 | Slide switch | |
| 2 | 4-core flexible cable, ~50–60 cm, + JST-PH connectors | Thigh and shin pods |
| 2 | Resistors for battery divider (e.g., 100 k + 100 k) | ADC battery % |
| 3 | Enclosures (3D-printed or small project boxes) | Controller + 2 sensor pods |
| 2–3 | Neoprene/Velcro straps | Two sizes if possible |
| 1 | Perfboard, headers, heat-shrink | |
| 1 | Marker stickers + tripod (borrow) | Validation |
| — | Optional: 2× MPU6050 | Emergency fallback only |

---

*End of plan. Update the version line at the top whenever a decision changes.*
