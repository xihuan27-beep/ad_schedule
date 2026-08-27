// ─── State ───────────────────────────────────────────────────────────
let state = {
  onAirDate: '',
  items: DEFAULT_ITEMS.map(it => ({ ...it })),
};

let schedule = [];
let dragSrc = null;

// ─── Init ─────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadFromStorage();
  renderAll();

  document.getElementById('onair-date').addEventListener('change', e => {
    state.onAirDate = e.target.value;
    recalc();
    saveToStorage();
  });

  document.getElementById('add-item').addEventListener('click', addItem);
  document.getElementById('download-ppt').addEventListener('click', downloadPPT);
});

// ─── Core ─────────────────────────────────────────────────────────────
function recalc() {
  schedule = state.onAirDate ? calculateSchedule(state.onAirDate, state.items) : [];
  renderCalendar();
  renderItemDates();
}

function renderAll() {
  document.getElementById('onair-date').value = state.onAirDate;
  renderItems();
  recalc();
}

// ─── Left Panel: Schedule Items ───────────────────────────────────────
function renderItems() {
  const list = document.getElementById('schedule-list');
  list.innerHTML = '';

  state.items.forEach((item, idx) => {
    const isFirst = idx === 0;
    const isLast  = idx === state.items.length - 1;

    const row = document.createElement('div');
    row.className = 'item-row' + (isFirst ? ' is-first' : '') + (isLast ? ' is-last' : '');
    row.dataset.idx = idx;
    row.draggable = !isLast;

    row.innerHTML = `
      <div class="item-top">
        <span class="drag-handle">${isLast ? '🔒' : '⠿'}</span>
        <input class="item-name-input" type="text" value="${esc(item.name)}"
               ${isLast ? 'readonly' : ''} data-field="name" data-idx="${idx}">
        <button class="btn-delete" data-idx="${idx}"
                ${isLast ? 'style="visibility:hidden"' : ''}>×</button>
      </div>
      <div class="item-bottom">
        ${!isFirst ? `
          <span class="days-label">이전 항목에서</span>
          <input class="days-input" type="number" min="0" value="${item.daysAfterPrev}"
                 data-field="days" data-idx="${idx}">
          <span class="days-label">영업일 후</span>
        ` : `<span class="days-label" style="color:#6B7280;font-size:11px">시작 시점</span>`}
        <span class="item-date-badge" id="date-badge-${idx}"></span>
      </div>
    `;

    // Events
    row.querySelector('.item-name-input')?.addEventListener('input', e => {
      state.items[idx].name = e.target.value;
      saveToStorage();
    });

    const daysInput = row.querySelector('.days-input');
    if (daysInput) {
      daysInput.addEventListener('input', e => {
        const val = parseInt(e.target.value) || 0;
        state.items[idx].daysAfterPrev = val;
        recalc();
        saveToStorage();
      });
    }

    const delBtn = row.querySelector('.btn-delete');
    if (delBtn && !isLast) {
      delBtn.addEventListener('click', () => deleteItem(idx));
    }

    // Drag and drop (skip last item)
    if (!isLast) {
      row.addEventListener('dragstart', e => {
        dragSrc = idx;
        setTimeout(() => row.classList.add('dragging'), 0);
        e.dataTransfer.effectAllowed = 'move';
      });
      row.addEventListener('dragend', () => {
        row.classList.remove('dragging');
        document.querySelectorAll('.item-row').forEach(r => r.classList.remove('drag-over'));
      });
    }

    row.addEventListener('dragover', e => {
      if (dragSrc === null || idx === state.items.length - 1) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      document.querySelectorAll('.item-row').forEach(r => r.classList.remove('drag-over'));
      row.classList.add('drag-over');
    });

    row.addEventListener('drop', e => {
      e.preventDefault();
      if (dragSrc === null || dragSrc === idx || idx === state.items.length - 1) return;
      const moved = state.items.splice(dragSrc, 1)[0];
      const target = idx > dragSrc ? idx : idx;
      state.items.splice(target > dragSrc ? target - 1 : target, 0, moved);
      dragSrc = null;
      renderItems();
      recalc();
      saveToStorage();
    });

    list.appendChild(row);
  });
}

function renderItemDates() {
  state.items.forEach((item, idx) => {
    const badge = document.getElementById(`date-badge-${idx}`);
    if (!badge) return;
    if (schedule[idx] && schedule[idx].date) {
      const d = schedule[idx].date;
      badge.textContent = `${d.getMonth()+1}/${d.getDate()} (${['일','월','화','수','목','금','토'][d.getDay()]})`;
      badge.className = 'item-date-badge computed';
    } else {
      badge.textContent = '';
      badge.className = 'item-date-badge';
    }
  });
}

function addItem() {
  const lastIdx = state.items.length - 1;
  const newItem = {
    id: newId(),
    name: '새 항목',
    daysAfterPrev: 5,
  };
  state.items.splice(lastIdx, 0, newItem);
  renderItems();
  recalc();
  saveToStorage();
  // Focus the name input of the new item
  const inputs = document.querySelectorAll('.item-name-input');
  inputs[lastIdx]?.focus();
  inputs[lastIdx]?.select();
}

function deleteItem(idx) {
  if (idx === state.items.length - 1) return;
  state.items.splice(idx, 1);
  renderItems();
  recalc();
  saveToStorage();
}

// ─── Right Panel: Calendar Preview ───────────────────────────────────
function renderCalendar() {
  const container = document.getElementById('calendar-preview');

  if (!schedule.length || !state.onAirDate) {
    container.innerHTML = `
      <div class="preview-empty">
        <div class="icon">📅</div>
        <p>온에어 날짜를 선택하면 스케줄이 표시됩니다.</p>
      </div>`;
    return;
  }

  const firstDate = schedule[0].date;
  const lastDate  = parseDate(state.onAirDate);
  const months    = getMonthRangeJS(firstDate, lastDate);

  // Build date→bars lookup
  const barMap = buildBarMap(schedule);

  let html = '<div class="calendar-months">';
  months.forEach(({ year, month }) => {
    html += renderMonthHTML(year, month, barMap);
  });
  html += '</div>';
  container.innerHTML = html;
}

function getMonthRangeJS(start, end) {
  const months = [];
  let y = start.getFullYear(), m = start.getMonth();
  const ey = end.getFullYear(), em = end.getMonth();
  while (y < ey || (y === ey && m <= em)) {
    months.push({ year: y, month: m });
    if (++m > 11) { m = 0; y++; }
  }
  return months;
}

function buildBarMap(sched) {
  const map = {};
  sched.forEach(item => {
    if (!item.date) return;
    let d = new Date(item.date);
    const end = item.barEndDate || item.date;
    while (d <= end) {
      const key = dateStr(d);
      if (!map[key]) map[key] = [];
      map[key].push({
        name: item.name,
        isStart: dateStr(d) === dateStr(item.date),
        isEnd:   dateStr(d) === dateStr(end),
        isLast:  item.isLast,
      });
      d = new Date(d);
      d.setDate(d.getDate() + 1);
    }
  });
  return map;
}

function renderMonthHTML(year, month, barMap) {
  const KO_MONTHS = ['1월','2월','3월','4월','5월','6월','7월','8월','9월','10월','11월','12월'];
  const DAY_LABELS = ['일','월','화','수','목','금','토'];

  const firstDow  = new Date(year, month, 1).getDay();
  const daysInMo  = new Date(year, month + 1, 0).getDate();

  let html = `<div class="cal-month">
    <div class="cal-month-title">${year}년 ${KO_MONTHS[month]}</div>
    <div class="cal-grid">`;

  // Headers
  DAY_LABELS.forEach((d, i) => {
    const cls = i === 0 ? 'sun' : i === 6 ? 'sat' : '';
    html += `<div class="cal-day-header ${cls}">${d}</div>`;
  });

  // Empty cells before first day
  for (let i = 0; i < firstDow; i++) {
    html += `<div class="cal-cell empty"></div>`;
  }

  // Day cells
  for (let day = 1; day <= daysInMo; day++) {
    const date   = new Date(year, month, day);
    const dow    = date.getDay();
    const key    = dateStr(date);
    const isWE   = dow === 0 || dow === 6;
    const isHol  = isHoliday(date);
    const bars   = barMap[key] || [];

    const numCls = dow === 0 || isHol ? 'sun-color' : dow === 6 ? 'sat-color' : '';
    const cellCls = isWE ? 'weekend' : isHol ? 'holiday' : '';

    html += `<div class="cal-cell ${cellCls}">
      <div class="cal-date-num ${numCls}">${day}</div>
      <div class="cal-bars">`;

    bars.forEach(bar => {
      const onairCls = bar.isLast ? ' onair' : '';
      const txt = bar.isStart ? esc(bar.name) : '';
      const contCls = !bar.isStart ? ' continuation' : '';
      html += `<div class="cal-bar${onairCls}${contCls}" title="${esc(bar.name)}">${txt}</div>`;
    });

    html += `</div></div>`;
  }

  // Fill trailing cells to complete last row
  const total = firstDow + daysInMo;
  const remainder = total % 7;
  if (remainder !== 0) {
    for (let i = 0; i < 7 - remainder; i++) {
      html += `<div class="cal-cell empty"></div>`;
    }
  }

  html += `</div></div>`;
  return html;
}

// ─── PPT Download ─────────────────────────────────────────────────────
function downloadPPT() {
  if (!schedule.length || !state.onAirDate) {
    alert('온에어 날짜를 먼저 선택해주세요.');
    return;
  }
  try {
    generatePPT(schedule, state.onAirDate);
  } catch (e) {
    console.error(e);
    alert('PPT 생성 중 오류가 발생했습니다.');
  }
}

// ─── Local Storage ────────────────────────────────────────────────────
function saveToStorage() {
  try {
    localStorage.setItem('ad_schedule_state', JSON.stringify({
      onAirDate: state.onAirDate,
      items: state.items,
    }));
  } catch (e) {}
}

function loadFromStorage() {
  try {
    const saved = localStorage.getItem('ad_schedule_state');
    if (!saved) return;
    const parsed = JSON.parse(saved);
    if (parsed.onAirDate) state.onAirDate = parsed.onAirDate;
    if (Array.isArray(parsed.items) && parsed.items.length) {
      state.items = parsed.items;
      nextId = Math.max(...state.items.map(it => it.id || 0)) + 1;
    }
  } catch (e) {}
}

// ─── Util ─────────────────────────────────────────────────────────────
function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
