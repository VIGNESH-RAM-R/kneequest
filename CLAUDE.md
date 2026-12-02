# CLAUDE.md — KneeQuest

You are helping build **KneeQuest**: a low-cost dual-IMU exergame for home knee rehabilitation, with a live 3D avatar, an angle-controlled game, pain-gated adaptive difficulty, a proprioception (joint position sense) test, and a per-rep movement-quality score validated against physiotherapist ratings. College project (BM4V37 Assistive Technology, Biomedical Engineering, CIT Chennai), team of 2, 8-week build (30 Nov 2026 → 24 Jan 2027). It is also meant to become a portfolio project and a paper, so code quality, tests and reproducibility matter.

## Read first
- `docs/PLAN.md` — phases, tasks, exit checklists, algorithm reference (§7). Work on the task the user names; don't jump ahead.
- `docs/protocol.md` — the frozen BLE/serial contract. **Never change it** unless the user explicitly says the team agreed; if a change seems needed, stop and explain why.
- `docs/protocol-vectors.json` — exact byte-level test cases; packet tests must load them, never hand-copy them.
- `docs/INTEGRATION.md` — Ruben's hardware bring-up guide. Anything it references (Device Check page, Serial/BLE sources, deployed link, diagnostics export) must keep working on `main`.

## Team / ownership
- **Vignesh** (usually the person talking to you): `web/`, `analysis/`, algorithms.
- **Ruben**: `firmware/`, `hardware/`. If asked to edit firmware, keep it compliant with `docs/protocol.md` and mention that Ruben should review.

## Stack
- `web/`: Vite + React + TypeScript (strict), react-three-fiber/three.js (avatar), Phaser 3 (game), uPlot (live plots), Chart.js or similar (reports), Dexie (IndexedDB), Vitest (tests). Web Bluetooth + Web Serial. Target Chrome/Edge desktop + Android Chrome.
- `analysis/`: Python 3.11, package `kq` (numpy, scipy, pandas, matplotlib, scikit-learn, pingouin). Scripts write outputs only to `analysis/results/`.
- `firmware/`: PlatformIO, Arduino-ESP32, NimBLE-Arduino, Adafruit BNO055.

## Architecture rules
1. The app consumes data only through the `DataSource` interface (`web/src/data/`). Implementations: `MockSource`, `ReplaySource`, `BleSource`, `SerialSource`. UI, game and avatar never import BLE code directly.
2. Pure logic (math, rep FSM, adaptation, compensation, metrics) lives in plain TS modules with no React/DOM imports, so it is unit-testable.
3. The game and avatar talk to the rest of the app through a small typed event bus (angle updates, rep events, set events).
4. Raw samples are always logged unsmoothed. Smoothing is for display only.
5. Every algorithm implemented in TS that analysis depends on (knee angle Method A/B, SPARC) has a Python twin in `analysis/kq/` and a cross-check test on a shared fixture.
6. Angles are in degrees at module boundaries; radians only inside math helpers. Knee flexion positive, hyperextension negative.
7. **Integration-first:** `main` must always build and deploy. Never break the Device Check page or the DataSource contract. When changing something INTEGRATION.md describes, update INTEGRATION.md in the same commit.

## Working style
- For any task bigger than one small file: propose a short plan (files, functions, tests) and wait for approval.
- Math and logic: write tests first, then implement until green. Use MockSource with known ground truth for algorithm tests.
- Keep changes focused on the named task; list any follow-ups instead of doing them.
- After finishing: run tests, show the summary, suggest a commit message (`feat(web): …`, `fix(analysis): …`, `test: …`, `docs: …`).
- Explain non-obvious code briefly in comments — both teammates must be able to explain every module in a viva.

## Hard rules
- **Never invent data, results or metrics.** No placeholder accuracy numbers in README, report text, UI copy or slides. Results come only from scripts in `analysis/` run on real recordings. If numbers are missing, write `TBD (Phase 6)`.
- No participant names or personal identifiers in files — use IDs like P01.
- Don't add a backend, accounts, Unity, or new major dependencies without asking.
- Don't claim clinical efficacy or patient testing; v1 is validated on healthy volunteers only. Never write "clinically validated", "first-ever" or "patent-pending".
- **Honest evaluation:** the movement-quality mapping (`web/src/exercise/quality.ts` and the compensation thresholds it uses) is frozen at git tag `quality-v1`. Don't change those thresholds after the tag without the user's explicit OK. Tune only on tuning subjects; the split lives in `analysis/kq/subjects.py`. Never tune anything on test subjects or on physiotherapist ratings.
- Rating sheets and clips given to physiotherapists must never contain algorithm output; keep the clip-ID → rep mapping in a separate file.
- Pain-gating thresholds in `adaptation.ts` are placeholders until the guide or the physiotherapists confirm them; keep a comment saying so.

## Commands (update as the project grows)
```bash
# web
cd web && npm install
npm run dev          # local dev server (https needed for BLE on non-localhost)
npm test             # vitest
npm run build

# analysis
cd analysis && python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
pytest

# firmware
cd firmware && pio run -t upload && pio device monitor -b 115200
```

## Current phase
Phase 0 (plan v1.1) — update this line as phases complete.
