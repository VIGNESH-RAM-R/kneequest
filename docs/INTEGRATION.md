# KneeQuest — Hardware Integration Guide

**For:** Ruben Samuel S (hardware/firmware) · **App owner:** Vignesh Ram R
**Goal:** connect the wearable to the KneeQuest app and confirm it works end-to-end in **≤ 3 days**, without needing Vignesh at your side.

Everything here assumes the contract in `docs/protocol.md` (v1.1) and the exact byte examples in `docs/protocol-vectors.json`. If your firmware reproduces those vectors, the app will understand it.

---

## 1. Open the app (pick one)

**Option A: no install (recommended).**
Open **https://vignesh-ram-r.github.io/kneequest/** in **Chrome or Edge** on a laptop (Windows 10/11 or macOS) or Android. Turn Bluetooth on. That's it. The link always runs the latest version from `main`.

**Option B: run it locally** (only if you need an unreleased branch).
```bash
git clone https://github.com/VIGNESH-RAM-R/kneequest.git
cd kneequest/web
npm ci
npm run dev
```
Open `http://localhost:5173` in Chrome/Edge.

> Not supported: Firefox, Safari, any iPhone/iPad browser (no Web Bluetooth). On Linux, Web Bluetooth may need enabling in Chrome flags.

---

## 2. The Device Check page

Open **Device Check** from the app menu. It is built for you. It shows:

| Panel | What it tells you | Pass |
|---|---|---|
| Connection | source (BLE / USB serial), device name, connected time | connected, name `KneeQuest-XXXX` |
| Rate | packets per second (5 s window) | 48–52 Hz |
| Loss | seq gaps / expected packets | < 1 % at 1–2 m |
| Quaternion norm | per sensor, should be 1.000 | 0.99–1.01 |
| Status | thigh/shin calibration (0–3), OK bits, fusion mode | both OK = 1 |
| Battery | % from your ADC | sensible, falls slowly |
| Pod orientation | two 3D blocks, one per sensor, rotating live | each block follows its pod |
| Raw | hex of the last packet + decoded fields | matches what you sent |
| Commands | Start / Stop / IMUPLUS / NDOF buttons | mode bit flips within 100 ms |
| Export | "Save diagnostics" → JSON + 60 s CSV | send these if something fails |

---

## 3. Bring-up stages (do them in order)

### Stage 0: Protocol check with dummy data (½ day)
1. Flash `firmware/examples/protocol_dummy` (sends the packets from `protocol-vectors.json` in a loop at 50 Hz, no sensors needed).
2. Device Check → **Connect (BLE)** → choose `KneeQuest-XXXX`.
3. Pass when: rate ≈ 50 Hz, loss < 1 %, the Raw panel shows the same hex as the vectors file, and the decoded fields match.

If this passes, the BLE layer and byte format are proven. Every later problem is sensors or wiring, not the protocol.

### Stage 1: Real sensors over USB serial (½ day)
1. Firmware prints the serial CSV from protocol.md §5 at 115200 baud.
2. Device Check → **Connect (USB serial)** → choose the COM port.
3. Rotate each pod by hand. Pass when each 3D block follows its own pod (thigh block ↔ thigh pod), with no jumps and norms ≈ 1.000.

### Stage 2: Real sensors over BLE (½ day)
Same checks as Stage 1, over BLE. Also:
- Leave it streaming for **20 min**: no disconnects, loss < 1 %, no I²C freezes (OK bits stay 1).
- Press IMUPLUS / NDOF: the mode in Status changes.

### Stage 3: On the body (½ day)
1. Strap the pods (placement photos in `hardware/README.md`).
2. App → **Calibrate** (3 steps) → **Live**.
3. Goniometer spot check at 0°, 45°, 90° (seated). Note the readings in `docs/integration-log.md`.

### Stage 4: Hand back real data (1 h)
Record 3 short sessions (E1 and E2, 10 reps each) → **Export** → commit them to `data/samples/hw/` with a one-line note on the firmware version.
Vignesh then develops against your real recordings with Replay mode, even when you're not around.

---

## 4. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Device doesn't appear in the Bluetooth chooser | Service UUID not in the advertisement, or another app is connected | Advertise the service UUID; disconnect phone apps such as nRF Connect |
| Connects, but no data | `0x01` start command not handled, or notifications not enabled | Handle the control write; make sure the data characteristic has notify + its descriptor (NimBLE adds it) |
| Rate well below 50 Hz | `delay()`-based loop, slow I²C, Serial prints in the BLE loop | Hardware timer at 20 ms; I²C 100–400 kHz; no prints in the hot path |
| Norm ≠ 1 or wild values | Wrong scale, byte order or field order | Must be little-endian, order w,x,y,z, scale 16384. Compare with the vectors file |
| A block rotates the wrong way / wrong pod | Sensors swapped (0x28 vs 0x29) or pod mislabelled | Thigh must be the first quaternion in the packet; label the pods |
| Loss > 1 % | Weak signal, long connection interval | Keep the ESP32 antenna clear of the battery/body; request a 7.5–15 ms connection interval |
| OK bit drops to 0 now and then | I²C glitch / clock stretching | Wire timeout + re-init that sensor without rebooting (PLAN §9) |
| Mode bit never changes | Control byte not applied to both sensors | Switch both BNO055s to CONFIG mode, then to the new mode |

---

## 5. What to send Vignesh when something fails
1. The exported diagnostics JSON + 60 s CSV from Device Check.
2. Firmware commit hash.
3. One line: what you did, what you expected, what happened.

Log every integration session in `docs/integration-log.md` (date, stage, result, issue). That log also becomes part of the report.
