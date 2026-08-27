const MONTHS_EN = ['January','February','March','April','May','June',
                   'July','August','September','October','November','December'];
const DAYS_EN = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

const C_PRIMARY   = '0C2790';
const C_BAR_TEXT  = 'FFFFFF';
const C_WEEKEND   = 'F2F4F8';
const C_HOLIDAY   = 'E53935';
const C_HDR_BG    = '0C2790';
const C_HDR_TEXT  = 'FFFFFF';
const C_GRID      = 'DEDEDE';
const C_DARK      = '111111';
const C_GRAY      = '999999';
const C_SUN       = 'CC2222';
const C_SAT       = '2255CC';

function generatePPT(schedule, onAirDateStr) {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = '광고 제작 스케줄';

  const firstDate = schedule[0].date;
  const lastDate  = parseDate(onAirDateStr);
  const months    = getMonthRange(firstDate, lastDate);

  months.forEach(({ year, month }) => {
    addMonthSlide(pptx, year, month, schedule);
  });

  const d = parseDate(onAirDateStr);
  const fname = `스케줄_온에어${d.getFullYear()}${pad2(d.getMonth()+1)}${pad2(d.getDate())}.pptx`;
  pptx.writeFile({ fileName: fname });
}

function pad2(n) { return String(n).padStart(2, '0'); }

function getMonthRange(start, end) {
  const months = [];
  let y = start.getFullYear(), m = start.getMonth();
  const ey = end.getFullYear(), em = end.getMonth();
  while (y < ey || (y === ey && m <= em)) {
    months.push({ year: y, month: m });
    if (++m > 11) { m = 0; y++; }
  }
  return months;
}

function addMonthSlide(pptx, year, month, schedule) {
  const slide = pptx.addSlide();

  const S_W = 13.33, S_H = 7.5;
  const MAR = 0.3;
  const TITLE_H = 0.55;
  const HDR_H   = 0.38;
  const GX = MAR;
  const GY = MAR + TITLE_H;
  const GW = S_W - MAR * 2;
  const GH = S_H - GY - 0.22;
  const CW = GW / 7;

  const firstDow   = new Date(year, month, 1).getDay();
  const daysInMo   = new Date(year, month + 1, 0).getDate();
  const totalRows  = Math.ceil((firstDow + daysInMo) / 7);
  const CH = (GH - HDR_H) / totalRows;

  // Background
  slide.addShape('rect', { x:0, y:0, w:S_W, h:S_H, fill:{color:'FFFFFF'}, line:{color:'FFFFFF'} });

  // Month title
  slide.addText(`${MONTHS_EN[month]} ${year}`, {
    x: GX, y: MAR, w: GW, h: TITLE_H,
    fontSize: 24, bold: true, color: C_DARK,
    fontFace: '맑은 고딕', valign: 'middle'
  });

  // Day headers
  DAYS_EN.forEach((label, col) => {
    slide.addShape('rect', {
      x: GX + col*CW, y: GY, w: CW, h: HDR_H,
      fill: { color: C_HDR_BG }, line: { color: C_HDR_BG }
    });
    slide.addText(label, {
      x: GX + col*CW, y: GY, w: CW, h: HDR_H,
      fontSize: 9.5, bold: true, color: C_HDR_TEXT,
      fontFace: '맑은 고딕', align: 'center', valign: 'middle'
    });
  });

  // Day cells
  for (let day = 1; day <= daysInMo; day++) {
    const date   = new Date(year, month, day);
    const dow    = date.getDay();
    const calIdx = firstDow + day - 1;
    const row    = Math.floor(calIdx / 7);
    const col    = calIdx % 7;
    const cx = GX + col * CW;
    const cy = GY + HDR_H + row * CH;

    const isWE  = dow === 0 || dow === 6;
    const isHol = isHoliday(date);

    // Cell bg
    slide.addShape('rect', {
      x: cx, y: cy, w: CW, h: CH,
      fill: { color: isWE ? C_WEEKEND : 'FFFFFF' },
      line: { color: C_GRID, width: 0.5 }
    });

    // Date number
    const numColor = (dow === 0 || isHol) ? C_SUN : dow === 6 ? C_SAT : C_DARK;
    slide.addText(String(day), {
      x: cx + 0.05, y: cy + 0.05, w: CW - 0.1, h: 0.22,
      fontSize: 8.5, color: numColor, fontFace: '맑은 고딕',
      align: 'right', bold: isHol
    });
  }

  // Task bars
  const BAR_H  = Math.min(0.26, CH * 0.28);
  const B_MAR  = 0.035;

  // Stack tracker: row → count of bars drawn
  const rowStack = {};

  schedule.forEach(item => {
    if (!item.date) return;

    const barStart  = item.date;
    const barEnd    = item.barEndDate || item.date;
    const mStart    = new Date(year, month, 1);
    const mEnd      = new Date(year, month + 1, 0);

    const effStart  = barStart < mStart ? mStart : barStart;
    const effEnd    = barEnd   > mEnd   ? mEnd   : barEnd;
    if (effStart > effEnd) return;

    // Split into week segments (Sun→Sat)
    let segStart = new Date(effStart);

    while (segStart <= effEnd) {
      // Segment ends at Saturday or effEnd, whichever first
      const segEnd = new Date(segStart);
      while (segEnd.getDay() !== 6 && segEnd < effEnd) {
        segEnd.setDate(segEnd.getDate() + 1);
      }
      if (segEnd > effEnd) { segEnd.setTime(effEnd.getTime()); }

      const startCol   = segStart.getDay();
      const endCol     = segEnd.getDay();
      const calIdx     = firstDow + segStart.getDate() - 1;
      const row        = Math.floor(calIdx / 7);

      const stackIdx   = rowStack[row] || 0;
      rowStack[row]    = stackIdx + 1;

      const bx = GX + startCol * CW + B_MAR;
      const bw = (endCol - startCol + 1) * CW - B_MAR * 2;
      const by = GY + HDR_H + row * CH + CH - (stackIdx + 1) * (BAR_H + B_MAR);

      slide.addShape('rect', {
        x: bx, y: by, w: bw, h: BAR_H,
        fill: { color: C_PRIMARY }, line: { color: C_PRIMARY }
      });

      const isSegStart = dateStr(segStart) === dateStr(item.date) ||
                         dateStr(segStart) === dateStr(effStart);
      if (isSegStart) {
        slide.addText(item.name, {
          x: bx + 0.05, y: by, w: bw - 0.06, h: BAR_H,
          fontSize: 7, color: C_BAR_TEXT, fontFace: '맑은 고딕',
          valign: 'middle', shrinkText: true
        });
      }

      segStart = new Date(segEnd);
      segStart.setDate(segStart.getDate() + 1);
    }
  });

  // Footer note
  slide.addText('* 상세 스케줄은 업무 진행 상황에 맞춰 변동될 가능성이 있습니다.', {
    x: MAR, y: S_H - 0.2, w: GW, h: 0.18,
    fontSize: 7, color: C_GRAY, fontFace: '맑은 고딕', italic: true
  });
}
