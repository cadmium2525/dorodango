// かなでる layer recipes. The menu, result and collection cues share a G-major motif.
const tone = (at, start, end, d, gain = 0) => ({
  at, src: 'sine', freq: [[0, start], [d * 0.3, end]], amp: { a: 0.002, d }, gain,
})
const grains = (at, density, end, gain, lp = 5000) => ({
  at, src: 'crackle', density, grain: 0.003, lp, width: 0.8, gain,
  amp: [[0, 0], [0.015, 1], [end * 0.53, 0.63], [end, 0]],
})
const brush = (at, start, end, length, gain = 0, pan = 0) => ({
  at, src: 'noise', width: 0.65, gain, pan,
  amp: [[0, 0], [length * 0.33, 0.94], [length * 0.73, 0.36], [length, 0]],
  filter: { type: 'bp', freq: [[0, start], [length, end]], q: 1.14 },
})
const note = (at, midi, length, gain, pan = 0) => ({
  at, src: 'modal', gain, pan,
  freq: 440 * 2 ** ((midi - 69) / 12),
  modes: [[1, length / 3, 1], [2, length / 7, 0.3], [3.03, length / 12, 0.22], [6.5, 0.01, 0.17]],
  amp: { a: 0.003, h: length * 0.1, d: length },
})
const music = (notes, spacing, length) => notes.flatMap((midi, index) => {
  const at = spacing * index
  const last = index === notes.length - 1
  const d = last ? length : 0.36
  return [note(at, midi, d, last ? 0 : -2), note(at + 0.007, midi - 12, d, -9, 0.14)]
})
const sfx = (layers, normalize = -5, seed = 41) => ({
  layers, normalize, seed, loudCap: -15,
})
const ring = (layers, amount = 0.1) => ({
  ...sfx(layers, -4),
  fx: [{ type: 'reverb', size: 0.85, decay: 0.62, mix: amount, damp: 4800 }],
})
const thump = (force = 0) => [
  { ...tone(0, 220 + force * 12, 65, 0.37), drive: 4 + force },
  tone(0.002, 435, 145, 0.17, -5),
  brush(0, 2300, 450, 0.095, -2),
  grains(0, 1100, 0.125, -5),
]

export const effects = {
  tap: sfx([tone(0, 315, 218, 0.08), note(0, 79, 0.13, -4), grains(0, 900, 0.04, -6)]),
  start: ring([...thump(), ...music([67, 71, 74, 79], 0.069, 0.48)]),
  mix: sfx([brush(0, 440, 1700, 0.204), brush(0.15, 1200, 280, 0.21),
    grains(0.01, 430, 0.393, -4, 2300), tone(0.117, 130, 238, 0.11, -8), tone(0.25, 220, 118, 0.094, -9)]),
  water: sfx([tone(0, 432, 1120, 0.13, -3), tone(0.083, 303, 742, 0.13),
    tone(0.15, 584, 1350, 0.14, -6), brush(0, 2600, 400, 0.26, -7), grains(0, 650, 0.26, -12)]),
  press: sfx([...thump(), tone(0.055, 155, 241, 0.1, -6), grains(0.023, 440, 0.21, -2, 1900)]),
  shape: sfx([brush(0, 990, 320, 0.198, -3, -0.4), brush(0.16, 1150, 420, 0.185, -3, 0.35),
    grains(0, 790, 0.39, -6, 1700), tone(0.012, 212, 96, 0.15, -8), tone(0.175, 251, 125, 0.16, -9)]),
  polish: sfx([brush(0, 2400, 4300, 0.142, -2, -0.26), brush(0.12, 4400, 1600, 0.158, -2, 0.22),
    brush(0, 530, 790, 0.29), grains(0, 1875, 0.28, -11)]),
  dry: sfx([brush(0, 329, 1700, 0.57), brush(0.22, 1000, 380, 0.49), grains(0.15, 48, 0.41, -8)]),
  good: sfx(music([74, 79], 0.084, 0.38)),
  rare: ring([...music([74, 76, 79, 83, 86], 0.078, 0.61),
    note(0.32, 79, 0.94, -4, -0.33), note(0.35, 83, 0.89, -7, 0.23), brush(0, 900, 9200, 0.53, -12)], 0.22),
  finish: ring([...music([67, 71, 74, 76, 79], 0.128, 0.96),
    note(0.519, 74, 1.2, -3), note(0.51, 71, 1.25, -7), note(0.52, 55, 1.1, -5),
    ...thump(), brush(0.036, 350, 5400, 0.59, -11)], 0.19),
  launch: sfx([...thump(2), brush(0, 3210, 180, 0.48), brush(0, 360, 2240, 0.19, -4),
    grains(0, 290, 0.48, -4), { ...tone(0, 175, 54, 0.49, -3), drive: 4 }], -3),
  hit: sfx([...thump(5), tone(0.013, 890, 104, 0.088, -3),
    grains(0, 1280, 0.21, 3), brush(0, 7000, 730, 0.094, 3),
    { ...tone(0.006, 85, 46, 0.57), drive: 2 }], -2, 72),
  break: ring([...thump(2), grains(0, 600, 0.7, 1), brush(0, 5600, 560, 0.29, 3),
    ...[0.02, 0.09, 0.14, 0.22, 0.33, 0.44, 0.65, 0.77].flatMap((at, i) => [
      tone(at, 265 + 67 * i, 86 + 30 * i, 0.106, -1 - i),
      grains(at, 1030, 0.115, 4 - i, 4700 - i * 230),
    ])]),
  win: ring([...music([67, 71, 74, 79, 78, 79, 86], 0.14, 1.22), ...thump(1),
    note(0.838, 79, 1.21, -1), note(0.846, 71, 1.22, -4), note(0.843, 55, 1.4, -2),
    brush(0.43, 1300, 7600, 0.79, -10)], 0.2),
  lose: ring([...music([71, 69, 67, 66, 64], 0.193, 1.1),
    note(0.77, 59, 1.06, -6), note(0.786, 55, 1.22, -5), brush(0, 870, 240, 0.83, -10)], 0.2),
}
