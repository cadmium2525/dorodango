import css from './arena/arena.css';
import { duel, forecast, lineup, LIMIT, plan, prepareArena, preset, STEP, TACTICS } from './arena/physics.js';
import { createStage } from './arena/stage.js';

const score = side => `
  <article>
    <div class="duelLabel"><b>${side}</b><span></span><em></em></div>
    <div class="duelLife"><strong>100</strong><div class="duelMeter"><i></i></div></div>
  </article>`;
const slider = (title, name, min, max, value) => `
  <label>${title}<input type="range" aria-label="${title}" name="${name}" min="${min}" max="${max}" value="${value}"><output></output></label>`;

function announce(event, state) {
  const [a, b] = state.fighters;
  if (event.type === 'charge') return (event.index ? '相手' : '自分') + 'が★を獲得！ 次の一撃に＋8！';
  if (event.type === 'appear') return '後半戦！ 金の星が反対側に出現！';
  if (event.skill) return (event.index === 0 ? '自分の' : '相手の') + event.skill + 'が発動！';
  if (event.charged >= 0) return (event.charged ? '相手' : '自分') + 'の必殺！ 耐久を' + event.damage[1-event.charged] + '削った！';
  if (event.lead != null) return event.lead ? '逆転を許した！ まだ巻き返せる！' : '反撃が決まった！ 耐久で逆転！';
  if (state.hits === 1) return event.speed >= 11 ? '真っ向勝負！　芯まで響く一撃！' : '横からかすめて、まずは一撃！';
  if (a.hp < 20 && b.hp < 20) return '両者とも限界！　次で決まるか？';
  if (a.hp < 20) return 'ひびが広がる！　持ちこたえろ！';
  if (b.hp < 20) return '相手に深いひび！　あと一息だ！';
  if (event.speed <= 5) return 'ぶつかりながら軌道が変わる！';
  if (state.hits % 3 === 0) return a.hp > b.hp ? '耐久力でリードを奪った！' : 'まだまだ逆転のチャンスだ！';
  if (state.hits % 3 === 1) return '土が飛び散る激しい攻防！';
  return '再び激突！　土俵が揺れる！';
}

/** Mount one offline match. Match data is isolated from the saved balls. */
export function mountArena(container, { player, opponent, stage, sound, onFinish, seed = Math.floor(Math.random() * 4294967296) }) {
  const root = document.createElement('section');
  root.className = 'duelUI';
  root.innerHTML = `
    <style>${css}</style>
    <div class="duelScore">${score('YOU')}${score('CPU')}<span class="duelVS">VS</span></div>
    <div class="duelView" aria-label="土俵上をドラッグして角度と勢いを調整"></div>
    <div class="duelAim">
      <div class="duelRead"><span></span><b>★を取ると次の一撃 ＋8</b></div>
      <div class="duelTactics" role="group" aria-label="戦法">
        ${TACTICS.map(({ name }, i) => `<button type="button" data-tactic="${i}">${name}</button>`).join('')}
      </div>
      <div class="duelHint" role="status"></div>
      ${slider('角度', 'angle', -26, 26, 0)}
      ${slider('勢い', 'power', 40, 100, 80)}
      ${slider('回転', 'spin', -100, 100, 0)}
      <button type="button" class="duelFire" disabled><span>準備中…</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 3h6l7 9-7 9H1l7-9zm10 0h6l7 9-7 9h-6l7-9z"/></svg></button>
    </div>
    <div class="duelBroadcast" hidden>
      <div class="duelLine"><b></b><span></span></div>
      <div class="duelCall" role="status"></div>
    </div>`;
  container.replaceChildren(root);
  const $ = selector => root.querySelector(selector);
  const host = $('.duelView');
  const fire = $('.duelFire');
  const call = $('.duelCall');
  const board = $('.duelLine span');
  const scoreboards = [...root.querySelectorAll('.duelScore article')];
  const inputs = [...root.querySelectorAll('input')];
  const tactics = [...root.querySelectorAll('[data-tactic]')];
  const aim = { tactic: 0 };
  const opening = plan(seed, opponent);
  let state = { fighters: lineup(player, opponent), hits: 0, t: 0, result: null, star: opening.star };
  let prediction;
  scoreboards[1].querySelector('em').textContent = TACTICS[opening.cpu.tactic].name;
  $('.duelLine b').textContent = stage;
  for (const [i, article] of scoreboards.entries()) {
    article.querySelector('.duelLabel span').textContent = state.fighters[i].ball.name;
  }
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const view = createStage(host, state.fighters, reducedMotion);
  let match, raf, dirty = true, destroyed = false, pointer = null;
  let last = 0, accumulator = 0, slow = 0, end = 0, elapsed = 0;
  const observer = new ResizeObserver(() => { dirty = true; });
  observer.observe(host);

  function refreshAim() {
    for (const input of inputs) {
      const value = input.valueAsNumber;
      aim[input.name] = value;
      const offset = (value - input.min) / (input.max - input.min) * 100;
      const center = input.name === 'power' ? 0 : 50;
      input.style.setProperty('--lo', Math.min(offset, center) + '%');
      input.style.setProperty('--hi', Math.max(offset, center) + '%');
      const label = value < 0 ? '左' : value > 0 ? '右' : '';
      const show = input.name === 'power' ? value + '%'
        : input.name === 'spin' && !value ? 'なし'
        : label + Math.abs(value) + (input.name === 'angle' ? '°' : '%');
      input.nextElementSibling.textContent = show;
      input.setAttribute('aria-valuetext', show);
    }
    prediction = forecast(state.fighters, aim, opening);
    $('.duelRead span').textContent = '初撃予想　' + prediction.kind;
    $('.duelRead b').textContent = prediction.first === null ? '★を取ると次の一撃 ＋8'
      : (prediction.first === 0 ? '★自分が先取' : '★相手が先取') + ' ・ 次の一撃 ＋8';
    dirty = true;
  }
  function pick(i) {
    aim.tactic = i;
    tactics.forEach((button, j) => button.setAttribute('aria-pressed', String(i === j)));
    const settings = preset(i, Math.sign(opening.star.x));
    inputs.forEach(input => { input.value = settings[input.name]; });
    scoreboards[0].querySelector('em').textContent = TACTICS[i].name;
    $('.duelHint').textContent = TACTICS[i].hint;
    refreshAim();
  }
  tactics.forEach((button, i) => { button.onclick = () => { if (!match) { pick(i); sound.play('tap'); } }; });
  function drag(e) {
    if (match || e.pointerId !== pointer) return;
    const position = view.aimAt(e.clientX, e.clientY);
    inputs[0].value = position.angle;
    inputs[1].value = position.power;
    refreshAim();
  }
  host.onpointerdown = e => {
    if (match || pointer !== null || e.button !== 0) return;
    host.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    drag(e);
  };
  host.onpointermove = drag;
  host.onlostpointercapture = host.onpointerup = host.onpointercancel = e => {
    if (pointer === e.pointerId) pointer = null;
  };
  for (const input of inputs) input.oninput = refreshAim;
  pick(0);
  prepareArena().then(() => {
    if (destroyed) return;
    fire.disabled = false;
    fire.querySelector('span').textContent = '発射！';
  }).catch(() => {
    if (destroyed) return;
    fire.querySelector('span').textContent = '対戦を読み込めません';
    $('.duelHint').textContent = 'WebAssembly 対応のブラウザで開いてください';
  });

  fire.onclick = () => {
    if (match || destroyed || fire.disabled) return;
    match = duel(player, opponent, aim, seed);
    state = match.state;
    root.classList.add('duelLive');
    $('.duelAim').hidden = true;
    $('.duelBroadcast').hidden = false;
    host.removeAttribute('aria-label');
    call.textContent = '勝負開始！ 金の星をつかむのはどっちだ！';
    sound.play('launch');
    last = performance.now();
  };

  function updateLife() {
    for (const [index, article] of scoreboards.entries()) {
      const hp = Math.max(0, Math.ceil(state.fighters[index].hp));
      article.querySelector('strong').textContent = hp;
      article.querySelector('i').style.width = hp + '%';
    }
  }
  function progress(dt) {
    elapsed += dt;
    if (state.result) { end += dt; return dt * 0.74; }
    const speed = slow > 0 ? 0.28 : 1;
    slow -= dt;
    accumulator += dt * speed;
    const start = state.t;
    while (accumulator >= STEP && !state.result) {
      accumulator -= STEP;
      const event = match.step();
      if (!event) continue;
      call.textContent = announce(event, state);
      if (event.type === 'impact') {
        view.impact(event, state);
        updateLife();
        if (!reducedMotion && state.hits <= 12) slow = event.charged >= 0 ? 0.82 : 0.46;
        if (state.result?.reason !== '破壊') sound.play('hit');
      } else sound.play(event.type === 'charge' ? 'rare' : 'tap');
    }
    if (state.result) {
      const { win, reason } = state.result;
      if (reason === '破壊') sound.play('break');
      call.classList.add('duelFinal');
      call.textContent = state.fighters.every(p => p.hp <= 0) ? '同時に砕けた！　損傷の差で決着！'
        : reason === '破壊' ? (win ? '相手の泥団子を粉砕！' : '泥団子が砕けた！')
        : reason === '場外' ? (win ? '見事に押し出した！' : '無念の場外！')
        : '時間切れ！　残りの耐久で判定！';
    }
    const score = '衝突 ' + state.hits + '回　残り ' + Math.max(0, Math.ceil(LIMIT - state.t)) + '秒';
    if (score !== board.textContent) board.textContent = score;
    return state.t - start;
  }
  function frame(now) {
    if (destroyed) return;
    const dt = Math.max(0, Math.min(0.12, (now - last) / 1000));
    last = now;
    if (!document.hidden && !document.querySelector('dialog[open]')) {
      if (match) {
        const delta = progress(dt);
        view.render(state, null, dt, delta, end);
        if (end > 1.25) {
          onFinish({ ...state.result, seconds: Math.round(elapsed * 10) / 10 });
          return;
        }
      } else if (dirty) {
        view.render(state, prediction, dt, 0, end);
        dirty = false;
      }
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return () => {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(raf);
    observer.disconnect();
    match?.dispose();
    view.dispose();
    root.remove();
  };
}
