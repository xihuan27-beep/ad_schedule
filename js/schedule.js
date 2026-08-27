const DEFAULT_ITEMS = [
  { id: 1, name: '광고주 OT',       daysAfterPrev: 0,  isFirst: true },
  { id: 2, name: '1차 제안',         daysAfterPrev: 15 },
  { id: 3, name: '크리 최종 확정',   daysAfterPrev: 5  },
  { id: 4, name: '감독 트리트먼트',  daysAfterPrev: 5  },
  { id: 5, name: '대행사 PPM',       daysAfterPrev: 5  },
  { id: 6, name: '광고주 PPM',       daysAfterPrev: 1  },
  { id: 7, name: '촬영',             daysAfterPrev: 5,  duration: 1 },
  { id: 8, name: '1차 시사',         daysAfterPrev: 10 },
  { id: 9, name: '최종 시사',        daysAfterPrev: 5  },
  { id: 10, name: '온에어',          daysAfterPrev: 5,  isLast: true },
];

let nextId = 11;

function newId() { return nextId++; }

function subtractBusinessDays(date, n) {
  const d = new Date(date);
  let count = 0;
  while (count < n) {
    d.setDate(d.getDate() - 1);
    if (!isNonWorkingDay(d)) count++;
  }
  return d;
}

function addBusinessDays(date, n) {
  const d = new Date(date);
  let count = 0;
  while (count < n) {
    d.setDate(d.getDate() + 1);
    if (!isNonWorkingDay(d)) count++;
  }
  return d;
}

// Returns items array with .date and .barEndDate set
function calculateSchedule(onAirDateStr, items) {
  if (!onAirDateStr || !items.length) return [];

  const result = items.map(item => ({ ...item, date: null, barEndDate: null }));
  const last = result.length - 1;

  result[last].date = parseDate(onAirDateStr);

  for (let i = last - 1; i >= 0; i--) {
    const gap = result[i + 1].daysAfterPrev || 0;
    result[i].date = gap > 0
      ? subtractBusinessDays(result[i + 1].date, gap)
      : new Date(result[i + 1].date);
  }

  // barEndDate: last day of the "work period" for each item (day before next item)
  for (let i = 0; i < result.length - 1; i++) {
    const nextDate = new Date(result[i + 1].date);
    nextDate.setDate(nextDate.getDate() - 1);
    result[i].barEndDate = nextDate;
  }
  result[last].barEndDate = result[last].date;

  return result;
}
