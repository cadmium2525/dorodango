// BGM and effects load from the local game directory, even on GitHub project pages.
// The extra audio around each loop guards against encoder padding at both ends.
const loops = { home: 32, grow: 60, battle: 30 }
const offset = 0.12 + 1105 / 44100
const effects = new Set([
  'tap', 'start', 'mix', 'water', 'press', 'shape', 'polish', 'dry',
  'good', 'rare', 'finish', 'launch', 'hit', 'break', 'win', 'lose',
])
const volumes = { tap: 0.47, mix: 0.72, polish: 0.75, dry: 0.75 }
const cache = new Map()
let ctx, bus, bg, requested = null, muted = false, generation = 0
let direct = false, track, loopTimer
const playing = new Set()
const path = name => window.dangoAssets?.[name] || `./assets/audio/${name}.mp3`

// On file://, browsers normally block fetch of local files. Native media
// elements can still play the bundled MP3s in a double-clicked desktop build.
function directMusic() {
  clearTimeout(loopTimer)
  if (track) track.pause()
  if (!requested || muted || document.hidden) return
  if (track?.dataset.id !== requested) {
    const name = requested
    const player = track = new Audio(path(name))
    player.dataset.id = name
    player.currentTime = offset
    player.volume = 0.53
    player.loop = true
    player.onplaying = () => {
      if (player !== track || player.paused) return
      clearTimeout(loopTimer)
      loopTimer = setTimeout(() => {
        if (player === track && !player.paused) player.currentTime = offset
      }, (loops[name] + offset - player.currentTime) * 1000)
    }
  }
  track.play().catch(() => {})
}

function stopEffects() {
  for (const audio of playing) audio.pause()
  playing.clear()
}

function directEffect(name) {
  const audio = new Audio(path(name))
  audio.volume = volumes[name] ?? 0.88
  playing.add(audio)
  audio.onended = audio.onerror = () => playing.delete(audio)
  audio.play().catch(() => playing.delete(audio))
}

function read(name) {
  if (!cache.has(name)) {
    const loading = fetch(path(name))
      .then(response => {
        if (!response.ok) throw Error('Missing game audio')
        return response.arrayBuffer()
      })
      .then(data => ctx.decodeAudioData(data))
      .catch(() => {
        cache.delete(name)
        return null
      })
    cache.set(name, loading)
  }
  return cache.get(name)
}

function voice(buffer, volume, fade = 0) {
  const source = ctx.createBufferSource()
  const level = ctx.createGain()
  source.buffer = buffer
  source.connect(level).connect(bus)
  level.gain.setValueAtTime(fade ? 0 : volume, ctx.currentTime)
  if (fade) level.gain.linearRampToValueAtTime(volume, ctx.currentTime + fade)
  source.onended = () => {
    source.disconnect()
    level.disconnect()
  }
  return { source, level }
}

async function updateMusic() {
  if (direct) return directMusic()
  const token = ++generation
  if (bg) {
    const { level, source } = bg
    level.gain.cancelScheduledValues(ctx.currentTime)
    level.gain.setTargetAtTime(0, ctx.currentTime, 0.035)
    source.stop(ctx.currentTime + 0.19)
    bg = null
  }
  if (!ctx || !requested || muted) return
  const name = requested
  const data = await read(name)
  // Keep only the playing BGM decoded. A minute of stereo PCM takes ~23MB.
  cache.delete(name)
  if (!data || token !== generation) return
  bg = voice(data, 0.53, 0.16)
  const { source } = bg
  source.loop = true
  source.loopStart = offset
  source.loopEnd = offset + loops[name]
  source.start(0, offset)
}

function resume() {
  if (ctx && ctx.state !== 'running' && !document.hidden && !muted) {
    ctx.resume().catch(() => {})
  }
}

export const sound = {
  unlock() {
    if (direct) {
      if (track?.paused) directMusic()
      return
    }
    if (ctx) return resume()
    try {
      if (window.location.protocol !== 'file:') {
        ctx = new (window.AudioContext || window.webkitAudioContext)()
      }
    } catch {
      // Some browsers restrict Web Audio, even if its constructor exists.
    }
    if (!ctx) {
      direct = true
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stopEffects()
        directMusic()
      })
      directMusic()
      return
    }
    bus = ctx.createGain()
    bus.gain.value = muted ? 0 : 1
    bus.connect(ctx.destination)
    // iOS accepts this start call because it happens within the user gesture.
    const silent = ctx.createBufferSource()
    silent.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
    silent.connect(bus)
    silent.start()
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ctx.suspend().catch(() => {})
      else resume()
    })
    resume()
    updateMusic()
  },

  music(name) {
    if (name != null && !Object.prototype.hasOwnProperty.call(loops, name)) return
    if (requested === name) return
    requested = name
    updateMusic()
  },

  async play(name) {
    if (muted || !effects.has(name) || document.hidden) return
    if (direct) return directEffect(name)
    if (!ctx) return
    const buffer = await read(name)
    if (!buffer || muted || document.hidden) return
    const { source } = voice(buffer, volumes[name] ?? 0.88)
    source.start(0, 0.03)
  },

  mute(value) {
    if (muted === Boolean(value)) return
    muted = Boolean(value)
    if (direct) {
      if (muted) stopEffects()
      return directMusic()
    }
    if (!ctx) return
    bus.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.01)
    if (!muted) resume()
    updateMusic()
  },
}
