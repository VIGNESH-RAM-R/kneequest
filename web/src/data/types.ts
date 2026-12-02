export type FusionMode = 'IMUPLUS' | 'NDOF'

export interface Sample {
  seq: number
  thigh: [number, number, number, number]
  shin: [number, number, number, number]
  thighCalib: number
  shinCalib: number
  thighOk: boolean
  shinOk: boolean
  mode: FusionMode
  battery: number | null
}
