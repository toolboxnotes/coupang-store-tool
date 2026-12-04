// 점검 진행 표시 (상품 점검·광고 점검 공용)
//  단계 표시 + 전체 진행 막대 + 현재 단계 개수 + 경과 시간·남은 시간(추정)

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 실행(startedAt)별 상태: 막대가 뒤로 가지 않도록 최댓값, 남은 시간 추정용 첫 관측값
const runs = new Map();

export function elapsedText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : m ? `${m}분 ${String(s % 60).padStart(2, '0')}초` : `${s}초`;
}

// steps: [{ label, weight }], step: 현재 단계 index, done/total: 현재 단계 개수 (total 모르면 0)
// opts: { title, unit, startedAt, note, paused }
export function progressHtml({ title, steps, step = 0, done = 0, total = 0, unit = '', startedAt = null, note = '', paused = false }) {
  const sum = steps.reduce((a, s) => a + s.weight, 0) || 1;
  const before = steps.slice(0, step).reduce((a, s) => a + s.weight, 0);
  const frac = total > 0 ? Math.min(1, done / total) : 0;
  let pct = ((before + (steps[step] ? steps[step].weight : 0) * frac) / sum) * 100;

  // 같은 실행에서 막대가 뒤로 가지 않게 + 남은 시간 추정
  let eta = '';
  if (startedAt) {
    let r = runs.get(startedAt);
    if (!r) { r = { max: 0, firstPct: pct, firstAt: Date.now() }; runs.set(startedAt, r); }
    pct = Math.max(pct, r.max);
    r.max = pct;
    const gained = pct - r.firstPct;
    const spent = Date.now() - r.firstAt;
    if (!paused && gained >= 5 && spent > 15000 && pct < 99) {
      const left = (spent / gained) * (100 - pct);
      eta = `약 ${left < 60000 ? '1분 이내' : Math.round(left / 60000) + '분'} 남음`;
    }
  }
  const p = Math.round(pct);
  const indeterminate = !paused && total <= 0 && pct === 0;

  const stepsHtml = steps.map((s, i) => {
    const cls = i < step ? 'done' : i === step ? (paused ? 'cur paused' : 'cur') : '';
    return `<li class="${cls}"><span class="dot">${i < step ? '✓' : i + 1}</span>${esc(s.label)}</li>`;
  }).join('');
  const count = steps[step] ? `${esc(steps[step].label)} ${total > 0 ? `${done.toLocaleString()} / ${total.toLocaleString()}${esc(unit)}` : done ? `${done.toLocaleString()}${esc(unit)}` : ''}` : '';
  const time = startedAt && !paused ? `<span class="prog-time">경과 <span data-since="${esc(startedAt)}">${elapsedText(Date.now() - Date.parse(startedAt))}</span>${eta ? ` · ${esc(eta)}` : ''}</span>` : '';

  return `<div class="prog${paused ? ' paused' : ''}">
    <div class="prog-head">${paused ? '<span class="prog-ico">⏸</span>' : '<span class="spin"></span>'}<b>${esc(title)}</b>${time}</div>
    <ol class="prog-steps">${stepsHtml}</ol>
    <div class="prog-bar${indeterminate ? ' ind' : ''}"><i style="width:${indeterminate ? 30 : p}%"></i></div>
    <div class="prog-sub"><span>${count}</span><b>${indeterminate ? '' : p + '%'}</b></div>
    ${note ? `<div class="prog-note">${esc(note)}</div>` : ''}
  </div>`;
}

// 경과 시간 1초마다 갱신 (상태가 바뀌지 않아도 시간이 흐르는 게 보이도록)
let ticker = null;
export function startTicker() {
  if (ticker) return;
  ticker = setInterval(() => {
    for (const el of document.querySelectorAll('[data-since]')) el.textContent = elapsedText(Date.now() - Date.parse(el.dataset.since));
  }, 1000);
}
