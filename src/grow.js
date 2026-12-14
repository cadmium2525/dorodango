// One run is plain JSON. Stat vectors are always 硬度, 重量, 真球度, 光沢, 粘り.
export const soils = [
  { name:'公園の土', place:'ひだまり公園', color:'#aa714a', rarity:1, unlock:0, desc:'扱いやすい万能型', stats:[22,22,22,18,22], water:44 },
  { name:'赤粘土', place:'夕焼けの土手', color:'#b45336', rarity:1, unlock:0, desc:'重くて粘り強い', stats:[18,29,15,12,32], water:54 },
  { name:'川砂', place:'せせらぎ河原', color:'#c49a6c', rarity:1, unlock:0, desc:'硬く転がりやすい', stats:[30,19,26,21,10], water:30 },
  { name:'黒土', place:'クヌギの林', color:'#594235', rarity:2, unlock:1, desc:'重量級の押し出し役', stats:[19,35,14,13,29], water:48 },
  { name:'白陶土', place:'白壁の採土場', color:'#ddc5aa', rarity:2, unlock:2, desc:'真球度と光沢に優れる', stats:[17,17,33,30,15], water:41 },
  { name:'火山砂', place:'火口の展望台', color:'#544c4c', rarity:3, unlock:3, desc:'鋭い一撃を狙う硬さ', stats:[37,22,26,15,16], water:29 },
  { name:'青粘土', place:'青葉湖のほとり', color:'#6e8a8b', rarity:4, unlock:5, desc:'衝撃に強く割れにくい', stats:[22,23,21,18,36], water:52 },
  { name:'雲母土', place:'星降る鉱山', color:'#ae8152', rarity:5, unlock:7, desc:'鉱物が輝く希少な土', stats:[27,23,24,35,14], water:37 },
]

export const tools = [
  { name:'細目のふるい', desc:'混ぜると重量+2、真球度+1', price:100 },
  { name:'霧吹き', desc:'水分調整で粘り+2、ひびをさらに5修復', price:140 },
  { name:'革手袋', desc:'握ると硬度+2、ひびを3軽減', price:220 },
  { name:'木ごて', desc:'整形で真球度+2、粘り+1', price:180 },
  { name:'鹿革の布', desc:'磨くと光沢+3', price:160 },
  { name:'日よけ', desc:'乾燥で硬度+1、ひびの増加を半減', price:250 },
]

export const skills = [
  { name:'鋼の外殻', desc:'衝突時の硬度が上がる', condition:'硬度80以上' },
  { name:'奇跡の真球', desc:'転がる軌道がぶれにくい', condition:'真球度80以上・ひび15未満' },
  { name:'ジャイアントキラー', desc:'自分より重い相手に強い', condition:'重量40以下・硬度70以上' },
  { name:'衝撃吸収', desc:'衝突時のダメージを軽減', condition:'粘り80以上' },
  { name:'不屈の泥魂', desc:'一度だけ破壊を耐える', condition:'ひび30以上・粘り60以上' },
  { name:'鏡面仕上げ', desc:'摩擦で減速しにくい', condition:'光沢80以上' },
  { name:'ロケットスタート', desc:'発射直後の速度が上がる', condition:'真球度70以上・硬度60以上' },
  { name:'土俵際の粘り', desc:'場外に押し出されにくい', condition:'重量70以上・粘り60以上' },
]

export const actions = [
  { name:'土を混ぜる', desc:'重量・粘り' },
  { name:'水分を調整する', desc:'粘り・ひび修復' },
  { name:'握って固める', desc:'硬度・重量' },
  { name:'形を整える', desc:'真球度・光沢' },
  { name:'表面を磨く', desc:'光沢・真球度' },
  { name:'乾燥させる', desc:'硬度・乾燥度' },
]

const clamp = (x, lo=0, hi=100) => Math.max(lo, Math.min(hi, x))
const blend = (a, b) => Math.round((a * 2 + b) / 3)
const channels = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16))
const rgb = values => '#' + values.map(x => clamp(Math.round(x),0,255).toString(16).padStart(2,'0')).join('')
const patterns = { '金砂':'#d8a144', '星空':'#383e75', '翡翠':'#3d9f85', '紅蓮':'#bf3528' }

// Separate deterministic draws keep previews, reloading and practice battles from rerolling events.
function draw(seed, slot) {
  let x = (seed + Math.imul(0x9e3779b9, slot)) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

function weather(seed, turn) {
  const block = 10 + Math.floor(Math.min(turn,11) / 3) * 3
  const [name,temp,humidity] = [
    ['晴れ',26,46], ['曇り',22,63], ['小雨',19,83], ['快晴',30,32],
  ][Math.floor(draw(seed,block) * 4)]
  return { name, temp:temp + Math.floor(draw(seed,block + 1) * 5),
    humidity:humidity + Math.floor(draw(seed,block + 2) * 11) }
}

function surface(run) {
  const main = channels(soils[run.soil].color)
  const sub = channels(soils[run.second ?? run.soil].color)
  const inherited=run.legacy && channels(run.legacy.color)
  const mixed = main.map((v,i) => {
    const base=blend(v, sub[i])
    return inherited ? Math.round((base*3+inherited[i])/4) : base
  })
  const tint = run.pattern ? channels(patterns[run.pattern]) : mixed
  const light = 1 + (run.dryness - 20) / 520 - (run.water - 40) / 280
  run.color = rgb(mixed.map((v,i) => blend(tint[i],v) * light))
}

export function newRun(soil, second=null, owned=[], seed=Math.floor(Math.random()*4294967296), legacy=null) {
  const main = soils[soil], sub = soils[second ?? soil]
  const water = blend(main.water,sub.water)
  const run = {
    soil, second, owned:[...owned], seed, turn:0,
    stats:main.stats.map((v,i) => blend(v, sub.stats[i])),
    water, dryness:Math.round(39 - 0.45 * water), cracks:0, weather:weather(seed,0),
    pattern:null, skills:[], history:[], event:null, seenEvents:[], matches:[],
  }
  if(legacy){
    run.legacy={...legacy}
    run.stats[legacy.stat]+=legacy.bonus
    if(legacy.skill)run.skills.push(legacy.skill)
    else run.stats[legacy.second]+=6
  }
  surface(run)
  return run
}

const gains = [
  [ 1,13,-2,-3, 8],
  [-1, 3, 1,-1,11],
  [12, 5, 1,-1, 3],
  [ 1, 1,14, 3, 1],
  [ 0,-1, 3,16, 0],
  [13,-2, 1, 3,-2],
]
const toolBoost = [[0,2,1,0,0],[0,0,0,0,2],[2,0,0,0,0],[0,0,2,0,1],[0,0,0,3,0],[1,0,0,0,0]]
const tips = [
  '土を足して重くする。表面は少し荒れる。',
  '水分を50に近づけ、ひびを埋める。',
  '水分30〜60で握ると芯まで硬くなる。',
  '水分25〜55で丸めると形が整いやすい。',
  '水分15〜40、乾燥度30以上でよく光る。',
  '乾燥で硬くなる。水分20未満では割れやすい。',
]

// The command screen previews a 70% minigame. Only positive gains scale with skill.
export function preview(run, action, quality=0.7) {
  const { temp, humidity } = run.weather
  const evaporation = Math.round((temp - 20) / 4 + (55 - humidity) / 11)
  const { water:w, dryness:d, cracks:c } = run
  const equipped = run.owned.includes(action)
  const amount = [...gains[action]]
  let water = -evaporation, dryness = Math.max(0,evaporation), cracks = 0
  let hint = tips[action]

  switch (action) {
    case 0:
      water -= 3
      dryness -= 7
      cracks -= 5
      if (w < 20) {
        amount[4] -= 6
        hint = '乾いた土はまとまりにくい。先に水分を調整しよう。'
      }
      break
    case 1:
      water = clamp(50 - w,-22,26)
      dryness = -Math.round(water * 0.55) - 3
      cracks -= equipped ? 22 : 17
      break
    case 2:
      water -= 3
      dryness += 4
      if (w < 30 || d > 80) {
        cracks += 11
        amount[4] = -4
        hint = '乾いたまま握るとひびが入る。水分を補おう。'
      } else if (w > 60) {
        amount[0] -= 6
        amount[2] -= 4
        hint = '水分が多すぎて固まりにくい。先に乾かそう。'
      } else {
        cracks -= 3
      }
      if (equipped) cracks -= 3
      break
    case 3:
      water -= 1
      if (w < 25 || w > 55) {
        amount[2] -= 6
        hint = '水分を25〜55に戻すと、きれいに丸められる。'
      } else {
        cracks -= 3
      }
      break
    case 4:
      water -= 2
      dryness += 3
      if (w > 40 || d < 30) {
        amount[3] -= 9
        hint = '表面が湿っている。少し乾かしてから磨こう。'
      } else if (w < 15) {
        amount[3] -= 6
        cracks += 8
        hint = '乾きすぎて表面がはがれそう。水分を補おう。'
      }
      break
    case 5:
      water -= 14
      dryness += 21
      if (w < 20 || d >= 70) {
        cracks += 19
        amount[0] -= 6
        amount[4] -= 6
        hint = 'これ以上乾かすとひび割れ、粘りも失う。'
      } else if (evaporation < 0) {
        dryness -= 8
        amount[0] -= 4
        hint = '湿度が高い日は乾燥の効果が下がる。'
      }
      if (equipped) cracks = Math.floor(cracks / 2)
      break
  }

  const past = trainingSteps(run)
  const repeated = past.at(-1)?.action === action && past.at(-2)?.action === action
  if (repeated) hint = '同じ作業を3回以上続けると伸びが鈍る。'
  const factor = (0.65 + clamp(quality,0,1) * 0.5) * (repeated ? 0.65 : 1)
  const stats = amount.map((gain,i) => {
    const scaled = gain > 0 ? Math.round(gain * factor) : gain
    return Math.max(0, run.stats[i] + scaled + (equipped ? toolBoost[action][i] : 0)) - run.stats[i]
  })
  return { stats, water:clamp(w+water)-w, dryness:clamp(d+dryness)-d, cracks:clamp(c+cracks)-c, hint }
}

function apply(run, delta) {
  // The five stats have no ceiling. Water, dryness and cracks stay within 0-100.
  run.stats = run.stats.map((v,i) => Math.max(0, v + (delta.stats?.[i] ?? 0)))
  for (const key of ['water','dryness','cracks']) run[key] = clamp(run[key] + (delta[key] ?? 0))
  if (delta.skill != null) grant(run, delta.skill)
}

function grant(run, i) {
  if (!run.skills.includes(skills[i].name)) run.skills.push(skills[i].name)
}

// Offer effects are kept in this table, outside the serialised choice prompt.
const events = [
  {
    title:'公園の泥団子名人', text:'「手のひらを貸してみな。ひとつだけ、奥義を教えよう」',
    choices:[
      { label:'芯の固め方を聞く', desc:'硬度+4・鋼の外殻', stats:[4,0,0,0,0], skill:0 },
      { label:'転がし方を聞く', desc:'真球度+4・奇跡の真球', stats:[0,0,4,0,0], skill:1 },
    ],
  },
  {
    title:'良質な土を発見！', text:'草むらの下に、きめ細かな土の層を見つけた。どの部分を使う？',
    choices:[
      { label:'重い土を混ぜ込む', desc:'重量+10・粘り+6', stats:[0,10,0,0,6] },
      { label:'軽い砂だけまぶす', desc:'重量−3・ジャイアントキラー', stats:[0,-3,0,0,0], skill:2 },
    ],
  },
  {
    title:'突然の雨', text:'大粒の雨で水分が15増えた。やわらかくなった表面をどうする？',
    onset:{ water:15, dryness:-8 },
    choices:[
      { label:'雨の力で練り直す', desc:'粘り+4・衝撃吸収', stats:[0,0,0,0,4], skill:3 },
      { label:'布で水を吸い取る', desc:'水分−15・ひび−10・光沢+8', water:-15, cracks:-10, stats:[0,0,0,8,0] },
    ],
  },
  {
    title:'表面がはがれた！', text:'磨きすぎて薄皮がめくれ、光沢が5下がった。中から硬い層が見えている。',
    onset:{ stats:[0,0,0,-5,0] },
    choices:[
      { label:'芯を残して削る', desc:'重量−3・硬度+6・不屈の泥魂', stats:[6,-3,0,0,0], skill:4 },
      { label:'細かい土で補修する', desc:'光沢+8・粘り+5', stats:[0,0,0,8,5] },
    ],
  },
  {
    title:'乾燥中のひび割れ', text:'表面を走る細い線。乾燥でひびが10増えた。まだ間に合う！',
    onset:{ cracks:10 },
    choices:[
      { label:'水をなじませる', desc:'水分+12・ひび−20・粘り+8', water:12, cracks:-20, stats:[0,0,0,0,8] },
      { label:'土をすり込む', desc:'ひび−8・土俵際の粘り', cracks:-8, skill:7 },
    ],
  },
  {
    title:'奇跡の輝き', text:'手の中の泥団子に流れる雲が映った。もうひと手間で仕上がりが変わりそうだ。',
    choices:[
      { label:'鏡のように磨く', desc:'光沢+6・鏡面仕上げ', stats:[0,0,0,6,0], skill:5 },
      { label:'回しながら整える', desc:'真球度+10・光沢+6', stats:[0,0,10,6,0] },
    ],
  },
  {
    title:'友達からの挑戦状', text:'「できたて同士で一勝負だ！」練習試合なら、壊れてもそのまま育成を続けられる。',
    practice:true,
    choices:[
      { label:'練習試合に挑む', desc:'勝つと硬度+8・ロケットスタート、負けても粘り+5', stats:[8,0,0,0,0], skill:6 },
      { label:'投げ方を観察する', desc:'真球度+6・硬度+4', stats:[4,0,6,0,0] },
    ],
  },
]

function rollEvent(run, action) {
  const { turn, seed } = run
  const dates = [2,4,7,10].map((start,i) => start + Math.floor(draw(seed,i+1) * [2,3,3,2][i]))
  if (!dates.includes(turn) || (turn === dates[1] && draw(seed,6) < 0.32)) return
  // Weather and technique bias which stories appear. No story repeats in one run.
  const candidates = [0,1,2,6]
  if (run.weather.name === '小雨') candidates.push(2,2)
  if (action === 4 && trainingSteps(run).filter(step => step.action === 4).length > 1) candidates.push(3,3,3)
  if (action === 5 && (run.dryness >= 50 || run.water <= 25)) candidates.push(4,4,4)
  if (run.stats[3] >= 40 || action === 4) candidates.push(5,5)
  const fresh = candidates.filter(id => !run.seenEvents.includes(id))
  const id = fresh[Math.floor(draw(seed,30 + turn) * fresh.length)]
  const story = events[id]
  if (story.onset) apply(run,story.onset)
  run.seenEvents.push(id)
  run.event = { id, title:story.title, text:story.text, practice:!!story.practice,
    choices:story.choices.map(({label,desc}) => ({label,desc})) }
}

function finish(run) {
  const [h,m,s,g,t] = run.stats
  const unlocked = [h >= 80, s >= 80 && run.cracks < 15, m <= 40 && h >= 70, t >= 80,
    run.cracks >= 30 && t >= 60, g >= 80, s >= 70 && h >= 60, m >= 70 && t >= 60]
  unlocked.forEach((ok,i) => { if (ok) grant(run,i) })
  if (draw(run.seed,50) < (run.second == null ? 0.06 : 0.12)) {
    run.pattern = Object.keys(patterns)[Math.floor(draw(run.seed,51) * 4)]
  }
}

// Keep the 12 recipe slots stable even if the new ball wins a different number
// of rounds. A bonus command belongs to the match that awarded it.
export const trainingCups = [
  {turn:6, name:'若葉杯', level:34, rivals:['砂場のタケル','つむじ風のリン','大岩ゴン太']},
  {turn:12, name:'輝石杯', level:62, rivals:['赤土のガク','流星のミオ','金剛のレオ']}
]

export function trainingSteps(run) {
  const steps = []
  run.history.forEach((action,i) => {
    steps.push({action,turn:i+1})
    for (const m of run.matches ?? []) {
      if (m.extra != null && trainingCups[m.index].turn === i+1)
        steps.push({action:m.extra, index:m.index, round:m.round})
    }
  })
  return steps
}

export function cupSeed(run) {
  const t=run.tour
  if (!t || t.bonus || run.event) return null
  return Math.floor(draw(run.seed,60+t.index*3+t.round)*4294967296)
}

export const winBoost = tour => tour.round === 2 ? 2 + tour.index : 1

export function settleCup(run,seed,match) {
  const t=run.tour
  if (!t || seed == null || seed !== cupSeed(run) || typeof match?.win !== 'boolean') return
  const {index,round}=t
  const champion=match.win && round===2
  const gain=match.win ? winBoost(t) : 0
  const delta=run.stats.map(()=>gain)
  apply(run,{stats:delta})
  run.matches.push({index,round,win:match.win,reason:match.reason})
  if (match.win && !champion) {
    t.round++
    t.bonus=true
  } else {
    delete run.tour
    if (index===1) finish(run)
  }
  surface(run)
  return {champion,gain,delta}
}

export function skipBonus(run) {
  if (run.tour?.bonus) run.tour.bonus=false
}

export function train(run,action,quality=0.7) {
  if (run.event || !Number.isInteger(action) || !actions[action]) return
  if (run.tour ? !run.tour.bonus : run.turn >= 12) return
  apply(run, preview(run,action,quality))
  if (run.tour) {
    run.matches.at(-1).extra=action
    run.tour.bonus=false
    surface(run)
    return
  }
  run.history.push(action)
  run.turn++
  const index=trainingCups.findIndex(c=>c.turn===run.turn)
  if (index!==-1) {
    run.matches ??= [] // Saves from before training tournaments.
    run.tour={index,round:0,bonus:false}
  }
  if (run.turn<12) rollEvent(run,action)
  run.weather = weather(run.seed, run.turn)
  surface(run)
}

export function choose(run,index,won=false) {
  if (!run.event || !Number.isInteger(index) || !run.event.choices[index]) return
  const story = events[run.event.id]
  const lost = story.practice && index === 0 && !won
  apply(run, lost ? { stats:[0,0,0,0,5] } : story.choices[index])
  run.event = null
  surface(run)
}

export function rankForScore(score) {
  return ['F','E','D','C','B','A','S','SS'][[25,40,50,60,70,80,90].filter(n => score >= n).length]
}

export function evaluate(run) {
  const [best,second] = [...run.stats].sort((a,b) => b-a)
  const mean = run.stats.reduce((a,b) => a+b,0) / 5
  const score = clamp(Math.round(0.8 * mean + 0.1 * (best + second)
    + Math.min(run.skills.length,4) - run.cracks * 0.2))
  return { rank:rankForScore(score), score }
}
