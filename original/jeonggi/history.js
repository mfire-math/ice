// ══════════════════════════════════════════
//  정기고사 성적분석 프로그램 4.0 — history.js (학기별 성적 히스토리)
// ══════════════════════════════════════════
// 기존 데이터 저장 패턴을 그대로 따른다 — 이 앱은 서버에 아무것도 저장하지 않고(privacy.html
// "1. 최소한의 정보만 수집·처리" 참고), JEONGGI_HIDE_ID_NAME 같은 화면 설정도 localStorage에만
// 저장한다. Firestore는 visitor.js가 익명 방문자 수 카운터로만 쓰고 있어 성적 데이터를 얹기에
// 맞지 않는다(별도 보안 규칙 설계가 필요해지고, "서버에 보관 안 함" 정책과도 어긋남). 그래서
// 히스토리도 같은 원칙으로 브라우저 localStorage에만 쌓는다 — 학생 개인정보(이름·학번·원점수 등)는
// 저장하지 않고, 과목별 평균/표준편차 등 "집계 통계"만 남긴다.

const HISTORY_STORAGE_KEY = 'jeonggi_exam_history';

function loadHistoryRecords() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch(e) { return []; }
}

function saveHistoryRecords(records) {
  try { localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(records)); return true; }
  catch(e) { alert('히스토리 저장에 실패했습니다(브라우저 저장공간 문제일 수 있습니다): ' + e.message); return false; }
}

// 같은 연도·학기·구분(중간/기말)·과목 기록은 다시 저장하면 갱신(upsert)한다.
function _historyRecordId(rec) {
  return [rec.year, rec.semester, rec.type, rec.subject].join('__');
}

function upsertHistoryRecords(existing, incoming) {
  const map = new Map(existing.map(r => [_historyRecordId(r), r]));
  incoming.forEach(r => map.set(_historyRecordId(r), r));
  return [...map.values()];
}

// 시간순 정렬 키(연도 → 학기 → 중간(0)/기말(1))
function _historySortKey(rec) {
  return `${rec.year}-${rec.semester}-${rec.type==='중간'?0:1}`;
}

// 대시보드의 "🗂️ 히스토리에 저장" 버튼 — 학생 개인정보 없이 통계 요약만 저장한다.
function saveExamToHistory(ex) {
  const d = getD(ex);
  if (!d.students?.length) { alert('먼저 분석을 실행해주세요.'); return; }
  const stats = calcStats(d.students);
  const rec = {
    year: d.basicInfo?.year || '-',
    semester: d.basicInfo?.semester || '-',
    type: d.basicInfo?.type || (ex === 'mid' ? '중간' : '기말'),
    subject: (d.basicInfo?.subject && d.basicInfo.subject !== '미지정') ? d.basicInfo.subject : '미지정',
    n: d.students.length,
    mean: stats.mean,
    std: stats.std,
    savedAt: new Date().toISOString(),
  };
  const merged = upsertHistoryRecords(loadHistoryRecords(), [rec]);
  if (!saveHistoryRecords(merged)) return;
  const btn = document.getElementById(ex + '-saveHistoryBtn');
  if (btn) {
    const orig = btn.textContent;
    btn.textContent = '✅ 저장됨';
    setTimeout(() => { btn.textContent = orig; }, 1500);
  }
  if (document.getElementById('main-tab-history')?.classList.contains('active')) renderHistoryTab();
}

function deleteHistoryRecord(id) {
  if (!confirm('이 기록을 삭제할까요?')) return;
  const remaining = loadHistoryRecords().filter(r => _historyRecordId(r) !== id);
  saveHistoryRecords(remaining);
  renderHistoryTab();
}

let _historyChart = null;

function renderHistoryTab() {
  const records = loadHistoryRecords();
  const emptyEl = document.getElementById('history-empty');
  const chartWrap = document.getElementById('history-chart-wrap');
  const select = document.getElementById('history-subject-select');
  const tbody = document.getElementById('history-table-body');
  if (!emptyEl || !select || !tbody) return;

  if (!records.length) {
    emptyEl.style.display = 'block';
    if (chartWrap) chartWrap.style.display = 'none';
    select.innerHTML = '';
    tbody.innerHTML = '';
    if (_historyChart) { _historyChart.destroy(); _historyChart = null; }
    return;
  }
  emptyEl.style.display = 'none';
  if (chartWrap) chartWrap.style.display = 'block';

  // 과목 셀렉트 — 이전 선택값을 최대한 유지
  const subjects = [...new Set(records.map(r => r.subject))].sort();
  const prevSelected = select.value;
  select.innerHTML = subjects.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
  select.value = subjects.includes(prevSelected) ? prevSelected : subjects[0];

  const targetSubject = select.value;
  const seriesData = records
    .filter(r => r.subject === targetSubject)
    .sort((a, b) => _historySortKey(a) < _historySortKey(b) ? -1 : 1);
  const labels = seriesData.map(r => `${r.year}-${r.semester}학기 ${r.type}`);

  if (_historyChart) _historyChart.destroy();
  const ctx = document.getElementById('historyChart');
  if (ctx) {
    _historyChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: '평균', data: seriesData.map(r => r.mean), borderColor: '#3266ad', backgroundColor: '#3266ad', tension: 0.25, yAxisID: 'y' },
          { label: '표준편차', data: seriesData.map(r => r.std), borderColor: '#BA7517', backgroundColor: '#BA7517', tension: 0.25, yAxisID: 'y1', borderDash: [5,3] },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        scales: {
          y: { position: 'left', title: { display: true, text: '평균(점)' } },
          y1: { position: 'right', title: { display: true, text: '표준편차' }, grid: { drawOnChartArea: false } },
        },
      },
    });
  }

  // 전체 기록 표 — 최근 저장순
  const allSorted = [...records].sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
  tbody.innerHTML = allSorted.map(r => `<tr>
    <td>${escapeHtml(r.year)}</td><td>${escapeHtml(r.semester)}</td><td>${escapeHtml(r.type)}</td>
    <td>${escapeHtml(r.subject)}</td><td>${r.n}명</td><td>${r.mean.toFixed(1)}</td><td>${r.std.toFixed(1)}</td>
    <td style="font-size:11px;color:#888;">${new Date(r.savedAt).toLocaleString('ko-KR')}</td>
    <td><span style="cursor:pointer;color:#888;font-size:14px;" ${onAttr('click','deleteHistoryRecord',_historyRecordId(r))}>✕</span></td>
  </tr>`).join('');
}

function exportHistoryJson() {
  const records = loadHistoryRecords();
  if (!records.length) { alert('내보낼 히스토리가 없습니다.'); return; }
  const blob = new Blob([JSON.stringify(records, null, 2)], {type:'application/json;charset=utf-8;'});
  const a = document.createElement('a');
  const ymd = new Date().toISOString().slice(0,10).replace(/-/g,'');
  a.href = URL.createObjectURL(blob);
  a.download = `jeonggi_히스토리_${ymd}.json`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
}

// 다른 컴퓨터/브라우저에서 내보낸 히스토리 JSON을 가져와 병합(같은 연도·학기·구분·과목은 덮어씀).
function importHistoryJson(inputEl) {
  const file = inputEl?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const incoming = JSON.parse(e.target.result);
      if (!Array.isArray(incoming)) throw new Error('배열 형식이 아닙니다.');
      const valid = incoming.filter(r => r && typeof r.mean === 'number' && typeof r.std === 'number');
      if (!valid.length) throw new Error('유효한 히스토리 기록이 없습니다.');
      const merged = upsertHistoryRecords(loadHistoryRecords(), valid);
      saveHistoryRecords(merged);
      renderHistoryTab();
      alert(`${valid.length}건을 가져왔습니다.`);
    } catch(err) {
      alert('히스토리 파일을 읽을 수 없습니다: ' + err.message);
    } finally {
      inputEl.value = '';
    }
  };
  reader.readAsText(file, 'utf-8');
}
