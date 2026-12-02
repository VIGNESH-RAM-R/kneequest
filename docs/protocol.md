# KneeQuest — Hardware ↔ Software Protocol

**Version:** 1.1 (frozen) — v1.1 adds recorder event labels only; the BLE packet and commands are unchanged from 1.0 · **Owners:** Ruben Samuel S (firmware), Vignesh Ram R (web)
**Change rule:** any change needs both owners' agreement, a version bump here, and matching updates to `firmware/` and `web/src/data/packet.ts` in the same PR.

---

## 1. Transport

- **Primary:** Bluetooth Low Energy (ESP32 = peripheral, browser = central via Web Bluetooth).
- **Debug fallback:** USB serial, 115200 baud, CSV lines (section 4).
- **Sample rate:** 50 Hz, driven by a hardware timer on the ESP32 (not `delay()`).

## 2. GATT layout

| Item | UUID | Properties |
|---|---|---|
| Device name | `KneeQuest-XXXX` (XXXX = last 4 hex digits of the MAC) | advertised |
| KneeQuest service | `dfbe5d6e-aa6b-4faf-af73-92f41e518f03` | primary, advertised |
| Data characteristic | `3b27d9a3-b9c0-4173-90ea-8cedaf93e0ed` | notify |
| Control characteristic | `b4fd5899-ca25-438c-a8d1-7711b6bb1f4a` | write (with response) |

Streaming starts only after the host writes `0x01` (start) to the control characteristic and has subscribed to notifications.

## 3. Data packet (20 bytes, little-endian)

| Offset | Size | Type | Field | Notes |
|---|---|---|---|---|
| 0 | 2 | uint16 | `seq` | Increments by 1 per sample, wraps 65535 → 0. Host uses it to detect lost packets. |
| 2 | 2 | int16 | `qt_w` | Thigh quaternion, scale 1/16384 (BNO055 native) |
| 4 | 2 | int16 | `qt_x` | |
| 6 | 2 | int16 | `qt_y` | |
| 8 | 2 | int16 | `qt_z` | |
| 10 | 2 | int16 | `qs_w` | Shin quaternion, scale 1/16384 |
| 12 | 2 | int16 | `qs_x` | |
| 14 | 2 | int16 | `qs_y` | |
| 16 | 2 | int16 | `qs_z` | |
| 18 | 1 | uint8 | `status` | see below |
| 19 | 1 | uint8 | `battery` | 0–100 %, 255 = unknown |

**`status` bits**

| Bits | Meaning |
|---|---|
| 0–1 | Thigh BNO055 system calibration level (0–3) |
| 2–3 | Shin BNO055 system calibration level (0–3) |
| 4 | Thigh sensor OK (1) / read error this sample (0) |
| 5 | Shin sensor OK (1) / read error this sample (0) |
| 6 | Fusion mode: 0 = IMUPLUS, 1 = NDOF |
| 7 | Reserved (0) |

If a sensor read fails, the firmware repeats that sensor's last good quaternion and clears its OK bit.

The packet is exactly 20 bytes, so it fits the default BLE ATT payload without MTU negotiation.

**Host timestamps:** the host stamps each packet on arrival (`performance.now()`), and uses `seq × 20 ms` as the canonical sample time for analysis.

## 4. Control commands (1 byte written to the control characteristic)

| Byte | Command |
|---|---|
| `0x01` | Start streaming |
| `0x02` | Stop streaming |
| `0x03` | Set fusion mode IMUPLUS (accel + gyro, no magnetometer) |
| `0x04` | Set fusion mode NDOF (9-axis) |

Unknown bytes are ignored. Mode changes take effect within 100 ms; the `status` bit 6 confirms the change.

## 5. Serial debug format and recording CSV

**Firmware serial line (one per sample):**

```
seq,qt_w,qt_x,qt_y,qt_z,qs_w,qs_x,qs_y,qs_z,status,battery
```

Quaternion values are printed as floats (already divided by 16384), 5 decimals.

**Web recorder CSV** (what the app saves, and what `analysis/` reads):

```
host_ms,seq,qt_w,qt_x,qt_y,qt_z,qs_w,qs_x,qs_y,qs_z,status,battery,angle_a_deg,angle_b_deg,event
```

- `angle_a_deg` / `angle_b_deg` = Method A / Method B angles computed live (may be empty before calibration).
- `event` = optional label: `calib_static_start`, `calib_functional_start`, `rep_start`, `rep_end`, `label:<name>`, `tap_sync`, `set_end`, `pain:<0-10>` (after each set), `jps_learn:<deg>`, `jps_target:<deg>` (response trial starts), `jps_response:<deg>` (locked answer), `quality:<good|compensated|poor>` (on `rep_end`) …
- Each CSV has a sibling `<same-name>.json` with session metadata: participant ID, exercise, side (L/R), fusion mode, calibration results (neutral quaternion, flexion axis, quality score), app + firmware versions.

## 6. Test vectors (both sides must pass)

The complete, machine-readable set lives in **`docs/protocol-vectors.json`** (hex bytes + expected decoded values). Web tests load it directly, and the firmware encoder must reproduce every case byte-for-byte. The table below is a human-readable summary.

| Case | Bytes (hex) | Decoded |
|---|---|---|
| Identity, seq 1 | `01 00 00 40 00 00 00 00 00 00 00 40 00 00 00 00 00 00 3F 64` | seq=1, both q=(1,0,0,0), status=0x3F (both calib 3, both OK, IMUPLUS), battery=100 |
| Seq wrap | `FF FF …` | seq=65535; the next packet is seq=0 and is **not** a gap |
| Negative component | `qt_x = 00 C0` | qt_x = −16384/16384 = −1.0 |
| Unknown battery | last byte `FF` | battery = unknown |
