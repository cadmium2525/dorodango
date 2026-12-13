// Original score for 泥団子バトラー, expressed as かなでる song data.
// Each line of the melody is one bar of eighth notes. Dots are rests, dashes ties.
const chords = {
  G:   [43, 55, 59, 62, 69],
  D:   [38, 54, 57, 62, 64],
  Em:  [40, 55, 59, 62, 64],
  C:   [36, 52, 55, 60, 62],
  Am:  [45, 55, 60, 64, 69],
  Bm:  [35, 54, 57, 59, 62],
  B7:  [35, 54, 57, 59, 63],
  G6:  [43, 55, 59, 62, 64],
  F:   [41, 53, 57, 60, 65],
}

const mainTheme = [
  'G4 B4 D5 - . B4 A4 G4', 'A4 - D5 - . . A4 B4',
  'E5 - - D5 B4 - G4 .', 'A4 - G4 E4 - . D4 E4',
  'G4 B4 D5 - . G5 E5 D5', 'B4 - - . G4 B4 A4 G4',
  'E4 - G4 A4 - E5 - .', 'D5 - - . A4 . D4 E4',
  'G4 - - A4 G4 E4 - .', 'D4 B4 - A4 D5 - . B4',
  'E5 - - . A4 G4 A4 C5', 'D5 - - . . B4 A4 .',
  'G4 B4 E5 - D5 B4 A4 G4', 'A4 - D5 - . G5 F#5 D5',
  'E5 - D5 B4 - . G4 E4', 'D4 - - . D4 E4 G4 A4',
]
const summerTheme = [
  '. D4 G4 - B4 - A4 .', '. . F#4 A4 - D5 - .',
  'B4 - G4 . E4 . G4 B4', 'A4 - - G4 E4 - . .',
  '. E4 G4 . C5 E5 - .', 'D5 - A4 B4 - . D4 .',
  'G4 . B4 D5 - . B4 A4', 'G4 - - . . . . .',
  '. . E4 G4 - . B4 E5', 'D5 - B4 A4 - - . .',
  'G4 - . E4 C5 - G4 E4', '. . A4 . F#4 - . .',
  'B4 D5 - E5 - . B4 A4', 'G4 - E4 D4 . . . .',
  'E4 - G4 A4 - . C5 .', 'D5 - - . . . . .',
  '. B4 D5 . G5 - D5 .', 'A4 - D5 - . B4 A4 .',
  'G4 . B4 . E5 - B4 .', 'G4 - E4 - . . . .',
  'C5 B4 A4 G4 - E4 - .', 'D4 - A4 D5 - A4 - .',
  'G4 - - . E4 . D4 .', '. . . . . . . .',
]
const matchTheme = [
  'E4 B4 E5 - - D5 B4 .', 'G4 - - B4 C5 B4 G4 .',
  'A4 - D5 - . E5 D5 A4', 'B4 - - - . D5 B4 G4',
  'E4 B4 E5 - . G5 F#5 E5', 'D5 - B4 - . G4 A4 B4',
  'C5 - B4 A4 - G4 E4 G4', 'F#4 - - . B4 A4 F#4 D#4',
  'E4 - - . G4 B4 - .', 'A4 - - . D5 - - .',
  'C5 - - B4 A4 - G4 -', 'A4 - - - . . . .',
  'E4 G4 B4 - D5 E5 - .', 'D5 - - B4 F#5 E5 D5 B4',
  'A4 - C5 - . G5 E5 C5', 'D5 - - . D5 E5 F#5 D5',
  'G5 - E5 - - D5 B4 .', 'E5 - C5 - . G4 A4 C5',
  'D5 - C5 B4 A4 G4 A4 F#4', 'B4 - - . D#5 - - .',
]

const songs = {
  home: { name: '放課後ダッシュ', bpm: 120, melody: mainTheme,
    chords: 'G D Em C G Bm Am D C G Am D Em D C D' },
  grow: { name: '木漏れ日の工房', bpm: 96, melody: summerTheme,
    chords: 'G D Em C Am D G G6 Em Bm C D G Em Am D G D Em C Am D G6 D' },
  battle: { name: 'たった一度の一投', bpm: 160, melody: matchTheme,
    chords: 'Em C D G Em Bm Am B7 Em D C D Em Bm C D Em C D B7' },
}

export function compose(key) {
  const { name, bpm, melody, chords: progression } = songs[key]
  const grow = key === 'grow', battle = key === 'battle'
  const tracks = []
  function instrument(inst, volume, pan, reverb = 0.1) {
    const track = { id: 'tr' + tracks.length, inst, name: inst, volume, pan,
      sends: { reverb }, clips: [], humanize: { time: 0.005, vel: 0.03 } }
    tracks.push(track)
    return track
  }
  function drums(kit, volume) {
    const track = { id: 'tr' + tracks.length, kit, name: kit, volume, clips: [] }
    tracks.push(track)
    return track
  }

  const lead = instrument(battle ? 'trumpet' : grow ? 'marimba' : 'koto', 0, 0.05, 0.17)
  const echo = instrument(battle ? 'leadgtr' : grow ? 'nylon' : 'flute', -3, -0.14, 0.22)
  const bass = instrument(battle ? 'rockbass' : grow ? 'upright' : 'ebass', -2, 0, 0)
  const keys = instrument(battle ? 'spiccato' : 'epiano', -8, -0.26, 0.11)
  const strings = instrument(battle ? 'crunchgtr' : grow ? 'harp' : 'guitar', -7, 0.3, 0.14)
  strings.strum = 0.012
  if (battle) strings.double = true
  const kit = drums(battle ? 'rock' : grow ? 'jazz' : 'acoustic', grow ? -4 : -1)
  const taiko = drums('taiko', grow ? -12 : -6)
  progression.split(' ').forEach((symbol, i) => {
    const [bottom, ...tones] = chords[symbol]
    const at = i * 4, last = i % 4 === 3
    const notes = melody[i]
    if (notes.split(' ').length !== 8) throw Error('Check ' + name + ', bar ' + (i + 1))
    const secondary = grow ? (i >= 8 && i < 16) : battle ? (i >= 8 && i < 12) : (i >= 8 && i < 12)
    ;(secondary ? echo : lead).clips.push({ at, steps: notes, gate: grow ? 0.74 : 0.91 })
    if (!grow && i >= 12) echo.clips.push({ at, steps: notes, transpose: -12, vel: 0.72 })

    if (battle) {
      const root = bottom > 41 ? bottom - 12 : bottom
      strings.clips.push({ at, notes: [0, 0.5, 1, 1.5, 2.5, 3, 3.5].map((beat, n) =>
        [beat, [root + 12, root + 19], n === 3 ? 0.85 : 0.4, n % 3 ? 0.66 : 0.86, n % 3 ? 'pm' : null]) })
      keys.clips.push({ at, notes: [0, 1.5, 2.5, 3].map(beat => [beat, tones, 0.34, 0.78]) })
      bass.clips.push({ at, notes: Array.from({ length: 8 }, (_, n) =>
        [n * 0.5, root + (n === 7 ? 7 : n === 4 ? 12 : 0), 0.43, n % 2 ? 0.65 : 0.87]) })
      kit.clips.push({ at, grid: {
        kick: last ? 'X..x..x.X.......' : 'X..x..x.X.X..x..',
        snare: last ? '....X.......xx..' : '....X.......X...',
        hat: 'o.x.o.x.o.x.o.x.', tom1: last ? '..............x.' : '',
        tom3: last ? '...............X' : '',
        crash: i % 4 === 0 ? 'o...............' : '',
      } })
      taiko.clips.push({ at, grid: { odaiko: 'X.....o...X.....', shime: '....o.......o...' } })
    } else {
      const bassLine = [[0, bottom, 1.23, 0.82], [1.5, bottom + 7, 0.4, 0.54],
        [2, bottom + (i % 2 ? 7 : 12), 0.78, 0.66], [3.5, bottom, 0.41, 0.58]]
      bass.clips.push({ at, notes: grow && i % 2 ? bassLine.slice(0, 3) : bassLine })
      const rhythm = grow ? [0, 1.5, 3] : [0.5, 1, 2.5, 3.5]
      keys.clips.push({ at, notes: rhythm.map((beat, n) => [beat, tones, grow ? 0.93 : 0.38, n ? 0.5 : 0.63]) })
      const pattern = i % 2 ? [0, 2, 1, 3, 2] : [1, 0, 3, 2, 1]
      strings.clips.push({ at, notes: pattern.map((t, n) =>
        [[0, 0.75, 1.5, 2, 3][n], tones[t] + (grow ? 12 : 0), 0.68, n % 2 ? 0.43 : 0.61]) })
      kit.clips.push({ at, grid: grow ? {
        kick: 'x.........o.....', rim: '....o.......x...', shaker: 'g.o.g.o.g.o.g.o.',
      } : {
        kick: 'X.....o.X..o....', snare: last ? '....x.......x.og' : '....x.......x...',
        hat: 'o.x.o.g.o.x.o.g.', tamb: '....o.......o...',
      } })
      if (!grow || last) taiko.clips.push({ at, grid: {
        odaiko: last ? 'x.......o.......' : 'x...............',
        shime: last ? '......x...o.oo.x' : '......o.......o.',
      } })
    }
  })
  return { name, bpm, key: battle ? 'E minor' : 'G major', bars: melody.length, tracks, tail: 2.5,
    sends: { reverb: { size: 0.9, decay: 1.25, damp: 6000 } },
    master: { loudness: battle ? -16 : -17, ceiling: -2 } }
}
