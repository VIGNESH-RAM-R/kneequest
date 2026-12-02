import { describe, expect, it } from 'vitest'
import vectors from '../../../docs/protocol-vectors.json'
import { decodePacket, encodePacket, isDuplicate, seqGap } from './packet'
import type { Sample } from './types'

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, '')
  const bytes = new Uint8Array(clean.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ')
}

function toSample(decoded: (typeof vectors.cases)[number]['decoded']): Sample {
  return {
    seq: decoded.seq,
    thigh: decoded.thigh as Sample['thigh'],
    shin: decoded.shin as Sample['shin'],
    thighCalib: decoded.thigh_calib,
    shinCalib: decoded.shin_calib,
    thighOk: decoded.thigh_ok,
    shinOk: decoded.shin_ok,
    mode: decoded.mode as Sample['mode'],
    battery: decoded.battery,
  }
}

describe('decodePacket / encodePacket against protocol-vectors.json', () => {
  for (const testCase of vectors.cases) {
    it(`decodes ${testCase.name}`, () => {
      const bytes = hexToBytes(testCase.hex)
      const sample = decodePacket(bytes)
      const expected = toSample(testCase.decoded)

      expect(sample.seq).toBe(expected.seq)
      expect(sample.thighCalib).toBe(expected.thighCalib)
      expect(sample.shinCalib).toBe(expected.shinCalib)
      expect(sample.thighOk).toBe(expected.thighOk)
      expect(sample.shinOk).toBe(expected.shinOk)
      expect(sample.mode).toBe(expected.mode)
      expect(sample.battery).toBe(expected.battery)

      for (let i = 0; i < 4; i++) {
        expect(sample.thigh[i]).toBeCloseTo(expected.thigh[i], 5)
        expect(sample.shin[i]).toBeCloseTo(expected.shin[i], 5)
      }
    })

    it(`encodes ${testCase.name} back to the same bytes`, () => {
      const expected = toSample(testCase.decoded)
      const encoded = encodePacket(expected)
      expect(bytesToHex(encoded)).toBe(testCase.hex)
    })
  }
})

describe('decodePacket length validation', () => {
  it('throws a clear error for a buffer shorter than 20 bytes', () => {
    expect(() => decodePacket(new Uint8Array(19))).toThrow(/20 bytes/)
  })

  it('throws a clear error for a buffer longer than 20 bytes', () => {
    expect(() => decodePacket(new Uint8Array(21))).toThrow(/20 bytes/)
  })

  it('accepts a DataView of exactly 20 bytes', () => {
    const bytes = hexToBytes(vectors.cases[0].hex)
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    expect(() => decodePacket(view)).not.toThrow()
  })
})

describe('seqGap', () => {
  it('returns 0 for consecutive sequence numbers', () => {
    expect(seqGap(1, 2)).toBe(0)
  })

  it('returns the count of lost packets', () => {
    expect(seqGap(1, 4)).toBe(2)
  })

  it('treats wrap-around 65535 -> 0 as no gap', () => {
    expect(seqGap(65535, 0)).toBe(0)
  })

  it('returns 0 for a duplicate sequence number', () => {
    expect(seqGap(5, 5)).toBe(0)
  })
})

describe('isDuplicate', () => {
  it('is true when next equals prev', () => {
    expect(isDuplicate(5, 5)).toBe(true)
  })

  it('is false when next differs from prev', () => {
    expect(isDuplicate(5, 6)).toBe(false)
  })
})
