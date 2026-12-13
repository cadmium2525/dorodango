// Run from the game directory with Node.js 24. See README.md for the upstream revision.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { renderSong } from './.work/mp4mp3/daw/js/engine/mix.js'
import { renderAnySfx } from './.work/mp4mp3/daw/js/engine/sfx.js'
import { validateSong } from './.work/mp4mp3/daw/js/engine/validate.js'
import { loudness, truePeak } from './.work/mp4mp3/daw/js/engine/analyze.js'
import { compose } from './score.mjs'
import { effects } from './effects.mjs'

const encoder = readFileSync(new URL('./.work/mp4mp3/lib/lame.min.js', import.meta.url), 'utf8')
const { Mp3Encoder } = runInNewContext(encoder + '\nlamejs', { console })
const dir = new URL('../../assets/audio/', import.meta.url)
const work = new URL('./.work/', import.meta.url)
mkdirSync(dir, { recursive: true })
const sr = 48000

// Fold the reverb from the last bar into the first, then add 120ms of guard audio.
// sound.js starts playback after this guard and the MP3 filter delay.
function fold(track, n) {
  const pad = 0.12 * sr
  const out = new Float32Array(n + 2 * pad)
  for (let i = 0; i < track.length; i++) out[pad + i % n] += track[i]
  out.copyWithin(0, n, n + pad)
  out.copyWithin(n + pad, pad, pad * 2)
  return out
}

function encode(name, L, R, kbps) {
  const lu = loudness(L, R, sr)
  const peak = truePeak(L, R)
  if (!Number.isFinite(lu) || !Number.isFinite(peak) || peak > 1.0) throw Error(name + ': bad level')
  const limit = x => Math.max(-32767, Math.min(32767, Math.round(32767 * x)))
  const left = Int16Array.from(L, limit)
  const right = Int16Array.from(R, limit)
  const mp3 = new Mp3Encoder(2, sr, kbps)
  const blocks = []
  for (let i = 0; i < L.length; i += 1152) {
    blocks.push(Buffer.from(mp3.encodeBuffer(left.subarray(i, i + 1152), right.subarray(i, i + 1152))))
  }
  blocks.push(Buffer.from(mp3.flush()))
  const file = Buffer.concat(blocks)
  writeFileSync(new URL(name + '.mp3', dir), file)
  console.log(name, (L.length / sr).toFixed(2) + 's', lu.toFixed(1) + ' LUFS',
    (20 * Math.log10(peak)).toFixed(1) + ' dBTP', Math.round(file.length / 1000) + 'kB')
}

const selected = process.argv.slice(2)
for (const id of selected.length ? selected : ['home', 'grow', 'battle', ...Object.keys(effects)]) {
  if (Object.hasOwn(effects, id)) {
    const spec = effects[id]
    writeFileSync(new URL(id + '.json', work), JSON.stringify(spec, null, 2))
    const [L, R] = renderAnySfx(spec, sr)
    encode(id, L, R, 96)
  } else {
    const song = compose(id)
    const { errors } = validateSong(song)
    if (errors.length) throw Error(errors.join('\n'))
    writeFileSync(new URL(id + '.json', work), JSON.stringify(song, null, 2))
    const { L, R } = renderSong(song)
    const n = Math.round(sr * song.bars * 4 * 60 / song.bpm)
    encode(id, fold(L, n), fold(R, n), 112)
  }
}
