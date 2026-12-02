import type { FusionMode, Sample } from './types'

const PACKET_BYTES = 20
const QUATERNION_SCALE = 16384

function toDataView(bytes: DataView | Uint8Array): DataView {
  const view = bytes instanceof DataView ? bytes : new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.byteLength !== PACKET_BYTES) {
    throw new Error(`KneeQuest packet must be exactly ${PACKET_BYTES} bytes, got ${view.byteLength}`)
  }
  return view
}

export function decodePacket(bytes: DataView | Uint8Array): Sample {
  const view = toDataView(bytes)

  const seq = view.getUint16(0, true)
  const thigh: Sample['thigh'] = [
    view.getInt16(2, true) / QUATERNION_SCALE,
    view.getInt16(4, true) / QUATERNION_SCALE,
    view.getInt16(6, true) / QUATERNION_SCALE,
    view.getInt16(8, true) / QUATERNION_SCALE,
  ]
  const shin: Sample['shin'] = [
    view.getInt16(10, true) / QUATERNION_SCALE,
    view.getInt16(12, true) / QUATERNION_SCALE,
    view.getInt16(14, true) / QUATERNION_SCALE,
    view.getInt16(16, true) / QUATERNION_SCALE,
  ]
  const status = view.getUint8(18)
  const rawBattery = view.getUint8(19)

  return {
    seq,
    thigh,
    shin,
    thighCalib: status & 0b11,
    shinCalib: (status >> 2) & 0b11,
    thighOk: ((status >> 4) & 1) === 1,
    shinOk: ((status >> 5) & 1) === 1,
    mode: ((status >> 6) & 1) === 1 ? 'NDOF' : 'IMUPLUS',
    battery: rawBattery === 255 ? null : rawBattery,
  }
}

export function encodePacket(sample: Sample): Uint8Array {
  const bytes = new Uint8Array(PACKET_BYTES)
  const view = new DataView(bytes.buffer)

  view.setUint16(0, sample.seq, true)
  for (let i = 0; i < 4; i++) {
    view.setInt16(2 + i * 2, Math.round(sample.thigh[i] * QUATERNION_SCALE), true)
    view.setInt16(10 + i * 2, Math.round(sample.shin[i] * QUATERNION_SCALE), true)
  }

  const modeBit: 0 | 1 = sample.mode === ('NDOF' satisfies FusionMode) ? 1 : 0
  const status =
    (sample.thighCalib & 0b11) |
    ((sample.shinCalib & 0b11) << 2) |
    ((sample.thighOk ? 1 : 0) << 4) |
    ((sample.shinOk ? 1 : 0) << 5) |
    (modeBit << 6)
  view.setUint8(18, status)
  view.setUint8(19, sample.battery === null ? 255 : sample.battery)

  return bytes
}

export function isDuplicate(prev: number, next: number): boolean {
  return next === prev
}

/** Number of packets lost between two sequence numbers, accounting for wrap-around at 65536. */
export function seqGap(prev: number, next: number): number {
  if (isDuplicate(prev, next)) return 0
  return (next - prev - 1 + 65536) % 65536
}
