import { Registry } from '../registry'
import type { Key, Look, Mark, Plane, Station } from './vehicles'

/**
 * Bodies of the street cars (medium and max): saloon, small hatchback, estate and a tall off-road car, each with its own
 * roof line, doors, lamps and wheels. Proportions were read off the reference sheets in assets-src/vehicles;
 * shapes are generic, without badges or lettering, plates are blank. Metres, front towards -z, wheels on y = 0.
 */
export interface Body {
  id: string
  /** Real length, width without mirrors, and height. */
  length: number
  width: number
  height: number
  wheel: Look['wheel']
  /** Colour of the rims. */
  rim: number
  /** Lower body along z, and the greenhouse on it with how far its sides lean in. */
  keys: Key[]
  cabin: Station[]
  tumble: number
  marks: Mark[]
  /** Projectors in the head lamps and light bars in the tail lamps: x, y, z, half-width, half-height. */
  beams: Lamp[]
  tails: Lamp[]
  mirror: [x: number, y: number, z: number]
  /** Door handles along z, and their height. */
  handles: number[]
  grip: number
  /** Front and rear seat backs. */
  seats: [number, number]
  /** Roof rails: x, y, from, to. */
  rails?: [number, number, number, number]
  sill?: number
  clad?: number
  /** May carry a taxi's roof light. */
  sign?: boolean
}
type Lamp = [x: number, y: number, z: number, w: number, h: number]
export const bodies = new Registry<Body>()

export const line = (plane: Plane, a0: number, b0: number, a1: number, b1: number, v = 0.75, w = 0.0045): Mark => ({ kind: 'line', plane, pts: [a0, b0, a1, b1], w, v })
export const quad = (kind: Mark['kind'], plane: Plane, pts: number[], w = 0.02, v = 0.1): Mark => ({ kind, plane, pts, w, v })
export const rect = (kind: Mark['kind'], plane: Plane, a0: number, b0: number, a1: number, b1: number, w = 0.02, v = 0.1) => quad(kind, plane, [a0, b0, a1, b0, a1, b1, a0, b1], w, v)
/** Gaps of the doors: hinge line a, pillar b, rear edge c, which follows the rear arch down to d; belt and sill heights. */
const doors = (a: number, b: number, c: number, d: number, belt: number, sill: number) => [
  line('side', a, sill, a, belt),
  line('side', b, sill, b, belt),
  line('side', c, belt, c, sill + 0.42),
  line('side', c, sill + 0.42, d, sill),
  line('side', a, sill, d, sill, 0.55),
]
/** Gaps of the bonnet from the cowl to its front edge. */
const bonnet = (cowl: number, front: number) => [line('top', 0.72, cowl, 0.66, front), line('top', -0.1, front, 0.66, front, 0.6)]
export const lamp = (plane: Plane, kind: 1 | 2, pts: number[]) => quad('lamp', plane, pts, 0.03, kind)

bodies.register({
  id: 'sedan',
  length: 4.3,
  width: 1.76,
  height: 1.45,
  wheel: { z: [-1.31, 1.22], y: 0.315, arch: 0.4, x: 0.77, half: 0.105 },
  rim: 0xb4b8be,
  keys: [
    [-2.15, 0.56, 0.24, 0.6],
    [-2.12, 0.73, 0.21, 0.7],
    [-2.02, 0.82, 0.2, 0.78],
    [-1.8, 0.862, 0.19, 0.865],
    [-1.4, 0.875, 0.2, 0.93],
    [-0.95, 0.88, 0.2, 0.97],
    [0, 0.88, 0.2, 0.985],
    [1, 0.88, 0.2, 1.02],
    [1.6, 0.872, 0.21, 1.055],
    [1.95, 0.845, 0.23, 1.05],
    [2.08, 0.79, 0.25, 1.0],
    [2.15, 0.62, 0.27, 0.76],
  ],
  cabin: [
    [-1.02, 0.78, 0.8, 0.96],
    [-0.6, 0.79, 0.8, 1.215],
    [-0.2, 0.795, 0.8, 1.395],
    [0.2, 0.8, 0.8, 1.448],
    [0.6, 0.8, 0.8, 1.45],
    [0.97, 0.795, 0.8, 1.39],
    [1.36, 0.785, 0.8, 1.225],
    [1.68, 0.77, 0.82, 1.05],
  ],
  tumble: 0.17,
  marks: [
    ...doors(-0.86, 0.17, 1.1, 0.78, 0.97, 0.25),
    ...bonnet(-0.98, -2.0),
    line('top', -0.1, 1.72, 0.7, 1.72),
    line('front', -0.1, 0.52, 0.82, 0.52, 0.5),
    line('rear', -0.1, 0.6, 0.78, 0.6, 0.6),
    quad('fill', 'front', [-1, 0.6, 0.27, 0.6, 0.34, 0.7, -1, 0.7], 0.03, 0.05),
    rect('fill', 'front', -1, 0.27, 0.5, 0.37, 0.03, 0.05),
    rect('fill', 'side', 0.11, 0.98, 0.23, 1.345, 0.005, 0.05),
    quad('glass', 'side', [-0.73, 0.985, 0.11, 1.0, 0.11, 1.335, -0.2, 1.3], 0.04),
    quad('glass', 'side', [0.23, 1.0, 1.24, 1.035, 0.95, 1.27, 0.23, 1.335], 0.05),
    rect('glass', 'front', -1, 0.985, 0.7, 1.365, 0.06),
    rect('glass', 'rear', -1, 1.075, 0.62, 1.35, 0.06),
    rect('plate', 'front', -1, 0.4, 0.25, 0.5, 0.01),
    rect('plate', 'rear', -1, 0.72, 0.25, 0.82, 0.01),
    lamp('front', 1, [0.4, 0.61, 0.84, 0.6, 0.84, 0.79, 0.46, 0.7]),
    lamp('side', 1, [-2.3, 0.6, -2.0, 0.6, -1.64, 0.81, -2.3, 0.78]),
    lamp('rear', 2, [0.44, 0.7, 0.9, 0.7, 0.9, 0.99, 0.5, 0.95]),
    lamp('side', 2, [1.95, 0.7, 2.3, 0.7, 2.3, 0.99, 1.86, 0.99]),
  ],
  beams: [[0.62, 0.665, -2.075, 0.062, 0.05]],
  tails: [[0.66, 0.9, 2.07, 0.12, 0.022]],
  mirror: [0.95, 1.02, -0.62],
  handles: [0.0, 0.93],
  grip: 0.86,
  seats: [0.12, 0.9],
  sign: true,
})
bodies.register({
  id: 'hatch',
  length: 3.95,
  width: 1.72,
  height: 1.48,
  wheel: { z: [-1.25, 1.36], y: 0.305, arch: 0.385, x: 0.755, half: 0.1 },
  rim: 0xa9adb3,
  keys: [
    [-1.975, 0.55, 0.23, 0.6],
    [-1.94, 0.72, 0.205, 0.71],
    [-1.83, 0.805, 0.2, 0.8],
    [-1.62, 0.842, 0.19, 0.885],
    [-1.3, 0.855, 0.2, 0.955],
    [-0.95, 0.86, 0.2, 0.985],
    [0, 0.86, 0.2, 0.99],
    [1, 0.86, 0.2, 1.02],
    [1.5, 0.852, 0.21, 1.03],
    [1.8, 0.825, 0.23, 1.03],
    [1.9, 0.78, 0.25, 0.98],
    [1.975, 0.62, 0.27, 0.66],
  ],
  cabin: [
    [-1.12, 0.765, 0.8, 0.965],
    [-0.75, 0.775, 0.8, 1.2],
    [-0.35, 0.78, 0.8, 1.385],
    [0.05, 0.785, 0.8, 1.465],
    [0.55, 0.785, 0.8, 1.48],
    [1.1, 0.78, 0.8, 1.462],
    [1.5, 0.765, 0.8, 1.42],
    [1.66, 0.755, 0.8, 1.32],
    [1.86, 0.74, 0.82, 1.0],
  ],
  tumble: 0.17,
  marks: [
    ...doors(-0.82, 0.22, 1.12, 0.92, 0.98, 0.25),
    ...bonnet(-1.06, -1.8),
    line('rear', -0.1, 0.6, 0.62, 0.6, 0.6),
    line('front', -0.1, 0.5, 0.8, 0.5, 0.5),
    quad('fill', 'front', [-1, 0.61, 0.2, 0.61, 0.3, 0.7, -1, 0.7], 0.03, 0.05),
    rect('fill', 'front', -1, 0.26, 0.52, 0.36, 0.04, 0.05),
    rect('fill', 'side', 0.16, 0.99, 0.28, 1.375, 0.005, 0.05),
    quad('glass', 'side', [-0.86, 0.985, 0.16, 1.0, 0.16, 1.365, -0.32, 1.3], 0.04),
    quad('glass', 'side', [0.28, 1.0, 1.36, 1.05, 1.26, 1.33, 0.28, 1.365], 0.06),
    rect('glass', 'front', -1, 0.99, 0.69, 1.385, 0.06),
    rect('glass', 'rear', -1, 1.05, 0.6, 1.33, 0.06),
    rect('plate', 'front', -1, 0.39, 0.25, 0.49, 0.01),
    rect('plate', 'rear', -1, 0.46, 0.25, 0.56, 0.01),
    lamp('front', 1, [0.4, 0.62, 0.86, 0.6, 0.86, 0.84, 0.62, 0.8]),
    lamp('side', 1, [-2.1, 0.62, -1.78, 0.64, -1.5, 0.85, -2.1, 0.8]),
    lamp('rear', 2, [0.58, 0.7, 0.9, 0.7, 0.9, 1.01, 0.62, 1.01]),
    lamp('side', 2, [1.78, 0.7, 2.1, 0.7, 2.1, 1.01, 1.68, 1.01]),
  ],
  beams: [[0.6, 0.69, -1.885, 0.062, 0.055]],
  tails: [[0.71, 0.9, 1.875, 0.05, 0.08]],
  mirror: [0.93, 1.03, -0.68],
  handles: [0.06, 0.96],
  grip: 0.86,
  seats: [0.16, 1.05],
})
bodies.register({
  id: 'estate',
  length: 4.3,
  width: 1.76,
  height: 1.5,
  wheel: { z: [-1.34, 1.24], y: 0.32, arch: 0.405, x: 0.77, half: 0.108 },
  rim: 0xb9bdc3,
  keys: [
    [-2.15, 0.58, 0.23, 0.62],
    [-2.12, 0.74, 0.21, 0.71],
    [-2.0, 0.825, 0.2, 0.8],
    [-1.8, 0.865, 0.19, 0.87],
    [-1.4, 0.875, 0.2, 0.935],
    [-0.95, 0.88, 0.2, 0.975],
    [0, 0.88, 0.2, 0.99],
    [1, 0.88, 0.2, 1.02],
    [1.6, 0.872, 0.21, 1.04],
    [1.96, 0.845, 0.23, 1.04],
    [2.08, 0.79, 0.25, 0.98],
    [2.15, 0.64, 0.27, 0.68],
  ],
  cabin: [
    [-1.04, 0.78, 0.8, 0.965],
    [-0.62, 0.79, 0.8, 1.22],
    [-0.2, 0.795, 0.8, 1.4],
    [0.2, 0.8, 0.8, 1.46],
    [0.7, 0.8, 0.8, 1.475],
    [1.2, 0.795, 0.8, 1.455],
    [1.6, 0.78, 0.8, 1.4],
    [1.76, 0.77, 0.8, 1.3],
    [2.02, 0.75, 0.82, 1.0],
  ],
  tumble: 0.17,
  marks: [
    ...doors(-0.88, 0.17, 1.08, 0.8, 0.98, 0.25),
    ...bonnet(-1.0, -1.98),
    line('rear', -0.1, 0.58, 0.66, 0.58, 0.6),
    quad('fill', 'front', [-1, 0.36, 0.26, 0.36, 0.36, 0.72, -1, 0.72], 0.05, 0.05),
    rect('fill', 'front', 0.46, 0.27, 0.76, 0.38, 0.03, 0.06),
    rect('fill', 'side', 0.11, 0.99, 0.23, 1.36, 0.005, 0.05),
    quad('glass', 'side', [-0.75, 0.99, 0.11, 1.0, 0.11, 1.35, -0.22, 1.31], 0.04),
    quad('glass', 'side', [0.23, 1.0, 1.02, 1.03, 0.97, 1.34, 0.23, 1.35], 0.04),
    quad('glass', 'side', [1.09, 1.035, 1.66, 1.06, 1.42, 1.31, 1.05, 1.335], 0.04),
    rect('glass', 'front', -1, 0.99, 0.7, 1.38, 0.06),
    rect('glass', 'rear', -1, 1.06, 0.62, 1.32, 0.06),
    rect('plate', 'front', -1, 0.42, 0.25, 0.52, 0.01),
    rect('plate', 'rear', -1, 0.74, 0.25, 0.84, 0.01),
    lamp('front', 1, [0.44, 0.61, 0.9, 0.61, 0.9, 0.81, 0.48, 0.77]),
    lamp('side', 1, [-2.3, 0.61, -1.96, 0.62, -1.76, 0.81, -2.3, 0.81]),
    lamp('rear', 2, [0.42, 0.74, 0.9, 0.7, 0.9, 0.97, 0.46, 0.93]),
    lamp('side', 2, [1.96, 0.71, 2.3, 0.71, 2.3, 0.97, 1.84, 0.97]),
  ],
  beams: [
    [0.6, 0.69, -2.06, 0.055, 0.05],
    [0.73, 0.69, -2.01, 0.045, 0.045],
  ],
  tails: [[0.68, 0.87, 2.07, 0.1, 0.022]],
  mirror: [0.95, 1.03, -0.64],
  handles: [0.0, 0.91],
  grip: 0.86,
  seats: [0.12, 0.98],
  rails: [0.52, 1.435, 0.0, 1.36],
})
bodies.register({
  id: 'suv',
  length: 4.35,
  width: 1.8,
  height: 1.65,
  wheel: { z: [-1.36, 1.26], y: 0.36, arch: 0.45, x: 0.785, half: 0.115 },
  rim: 0x8d9198,
  keys: [
    [-2.175, 0.66, 0.38, 0.82],
    [-2.14, 0.79, 0.32, 0.95],
    [-2.03, 0.86, 0.3, 1.02],
    [-1.8, 0.888, 0.3, 1.055],
    [-1.4, 0.898, 0.3, 1.085],
    [-0.95, 0.9, 0.3, 1.11],
    [0, 0.9, 0.3, 1.115],
    [1, 0.9, 0.3, 1.13],
    [1.7, 0.895, 0.31, 1.14],
    [2.03, 0.87, 0.34, 1.13],
    [2.12, 0.81, 0.38, 1.05],
    [2.175, 0.7, 0.42, 0.72],
  ],
  cabin: [
    [-0.98, 0.8, 0.9, 1.09],
    [-0.7, 0.81, 0.9, 1.32],
    [-0.42, 0.815, 0.9, 1.51],
    [-0.1, 0.82, 0.9, 1.595],
    [0.5, 0.82, 0.9, 1.61],
    [1.2, 0.82, 0.9, 1.605],
    [1.75, 0.81, 0.9, 1.57],
    [1.9, 0.8, 0.9, 1.46],
    [2.06, 0.785, 0.92, 1.1],
  ],
  tumble: 0.12,
  marks: [
    ...doors(-0.83, 0.17, 1.1, 0.78, 1.1, 0.4),
    ...bonnet(-0.95, -2.0),
    line('rear', -0.1, 0.66, 0.8, 0.66, 0.6),
    rect('fill', 'front', -1, 0.74, 0.42, 0.94, 0.03, 0.05),
    rect('fill', 'front', -1, 0.4, 0.56, 0.54, 0.04, 0.05),
    rect('fill', 'side', 0.11, 1.12, 0.23, 1.5, 0.005, 0.05),
    quad('glass', 'side', [-0.72, 1.12, 0.11, 1.13, 0.11, 1.49, -0.42, 1.44], 0.05),
    rect('glass', 'side', 0.23, 1.13, 1.0, 1.49, 0.05),
    quad('glass', 'side', [1.08, 1.135, 1.76, 1.16, 1.64, 1.46, 1.08, 1.49], 0.06),
    rect('glass', 'front', -1, 1.125, 0.72, 1.5, 0.06),
    rect('glass', 'rear', -1, 1.16, 0.66, 1.48, 0.06),
    rect('plate', 'front', -1, 0.58, 0.25, 0.69, 0.01),
    rect('plate', 'rear', -1, 0.8, 0.25, 0.91, 0.01),
    lamp('front', 1, [0.46, 0.76, 0.95, 0.76, 0.95, 0.95, 0.46, 0.94]),
    lamp('side', 1, [-2.3, 0.76, -1.95, 0.76, -1.85, 0.95, -2.3, 0.95]),
    lamp('rear', 2, [0.6, 0.76, 0.95, 0.76, 0.95, 1.08, 0.6, 1.08]),
    lamp('side', 2, [2.0, 0.76, 2.3, 0.76, 2.3, 1.08, 1.96, 1.08]),
  ],
  beams: [[0.64, 0.85, -2.105, 0.062, 0.06]],
  tails: [[0.75, 0.97, 2.09, 0.05, 0.08]],
  mirror: [0.98, 1.17, -0.6],
  handles: [0.0, 0.93],
  grip: 0.98,
  seats: [0.14, 1.05],
  rails: [0.58, 1.575, 0.05, 1.6],
  sill: 0.46,
  clad: 0.055,
})
