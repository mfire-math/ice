// ══════════════════════════════════════════
//  정기고사 성적분석 프로그램 4.0 — core.js (전역 상태·공통 헬퍼)
// ══════════════════════════════════════════

// ══════════════════════════════════════════
//  정기고사 성적분석 프로그램 4.0 — JavaScript
// ══════════════════════════════════════════

// ── 전역 상태 ──
const midData = {
  basicInfo: { year:'-', semester:'-', type:'중간', subject:'미지정', teacher:'-', maxScore:100, choiceMax:75, essayMax:25 },
  students:[], scoreFiles:[], simpleFiles:[], rateData:null, currentScoreMode:'neis',
  itemData:[], oxData:null, oxAnalysis:null,
  charts:{}, sort:{key:'rank', dir:1}
};
const finData = {
  basicInfo: { year:'-', semester:'-', type:'기말', subject:'미지정', teacher:'-', maxScore:100, choiceMax:75, essayMax:25 },
  students:[], scoreFiles:[], simpleFiles:[], rateData:null, currentScoreMode:'neis',
  itemData:[], oxData:null, oxAnalysis:null,
  charts:{}, sort:{key:'rank', dir:1}
};
const perfData = { students:[], files:[] };
let synthStudents = [], synthSort = {key:'rank', dir:1}, synthCharts = {};
// 학기말 종합 > 학생목록에서 "보고서 출력"용으로 체크한 학생들("반-번호" 키). 정렬·검색으로
// 목록이 다시 그려져도 선택이 풀리지 않게 렌더 함수 밖(전역)에 둔다.
let synthSelectedKeys = new Set();

// ── 학번(반/번호)·이름 가리기 모드(화면 전용) ──
// 모의고사(mock-exam)는 이름 가운데 글자만 마스킹(김*수)하는데, 정기고사는 화면 공유·판서 중
// 학번까지 특정될 수 있어 반/번호·이름을 통째로 안 보이게 가리는 모드로 둔다. 기본값 OFF —
// 필요할 때만 켜는 토글. CSV 내보내기·AI 세특 초안·인쇄용 리포트·개별 학생 상세 모달은
// (교사가 해당 학생을 특정해 연 화면이므로) 가리지 않고 항상 실명 그대로 표시한다.
let JEONGGI_HIDE_ID_NAME = localStorage.getItem('jeonggi_hideIdName') === 'on';
function dispStudentId(classNum, bangNo) { return JEONGGI_HIDE_ID_NAME ? '••/••' : `${classNum}/${bangNo}`; }
function dispStudentName(name) { return JEONGGI_HIDE_ID_NAME ? '〇〇〇' : (name || ''); }
function updateHideIdNameBtn() {
  const btn = document.getElementById('hideIdNameBtn');
  if (!btn) return;
  btn.innerHTML = JEONGGI_HIDE_ID_NAME ? '🙈 학번·이름 가림' : '👁️ 학번·이름 표시';
  btn.style.background = JEONGGI_HIDE_ID_NAME ? '#fdeaea' : '#faf8ff';
  btn.style.color = JEONGGI_HIDE_ID_NAME ? '#c0392b' : '#5B3FA0';
  btn.style.borderColor = JEONGGI_HIDE_ID_NAME ? '#f0b4b4' : '#d8cef0';
}
function toggleHideIdName() {
  JEONGGI_HIDE_ID_NAME = !JEONGGI_HIDE_ID_NAME;
  try { localStorage.setItem('jeonggi_hideIdName', JEONGGI_HIDE_ID_NAME ? 'on' : 'off'); } catch(e) {}
  updateHideIdNameBtn();
  try { if (midData.students.length) renderStudentTable(midData.students, 'mid'); } catch(e) {}
  try { if (finData.students.length) renderStudentTable(finData.students, 'fin'); } catch(e) {}
  try { if (synthStudents.length) { renderSynthTable(synthStudents); renderSynthAchieveDetail(synthStudents.filter(s=>s.synthTotal!==null)); } } catch(e) {}
}
document.addEventListener('DOMContentLoaded', updateHideIdNameBtn);

// ── CSP 대응: 인라인 이벤트 핸들러(onclick 등) 대신 이벤트 위임 ──────────────
// dorms-check 보안 점검이 CSP script-src에서 'unsafe-inline'을 없애야 통과되는데,
// 그러려면 onclick="foo(...)" 같은 인라인 HTML 속성을 전부 없애야 한다. eval/Function
// 생성자는 CSP의 script-src(unsafe-eval)에 걸리므로 쓰지 않고, 대신 함수 이름과 인자를
// data-on* 속성에 JSON으로 안전하게(따옴표 등 이스케이프) 저장해두고, document 레벨의
// 위임 리스너가 화이트리스트(ON_EVENT_FNS, 파일 맨 아래 정의)에 있는 함수만 실제로 호출한다.
// 템플릿 문자열에서 이 헬퍼로 속성을 만든다: `<button ${onAttr('click','showStudentSpec',ex,s.classNum)}>...`
// 인자로 클릭된 요소 자신이 필요하면 '@@this@@'를, oninput의 현재 값이 필요하면 '@@this.value@@'를 넘긴다.
function onAttr(evt, fnName, ...args) {
  const json = JSON.stringify(args);
  const escaped = json.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  return `data-on${evt}="${fnName}" data-on${evt}-args="${escaped}"`;
}
// 원래 onclick="event.stopPropagation();fn(...)" 이었던 자리(드롭존 안의 × 초기화 버튼 등,
// 부모 드롭존으로 클릭이 버블링돼 파일선택창이 같이 뜨는 걸 막아야 하는 경우) 전용.
function onAttrStop(evt, fnName, ...args) {
  return onAttr(evt, fnName, ...args) + ` data-on${evt}-stop="1"`;
}
function doPrint() { window.print(); }
// 세특 모달의 "문항별/성취기준별" 보기 전환(버튼 바로 다음 두 형제 div를 토글).
function toggleSpecStdView(btn, which) {
  const wrap = btn.parentElement;
  const view0 = wrap.nextElementSibling, view1 = view0?.nextElementSibling;
  if (view0) view0.style.display = which === 0 ? '' : 'none';
  if (view1) view1.style.display = which === 1 ? '' : 'none';
  wrap.querySelectorAll('button').forEach(b => b.classList.toggle('btn-primary', b === btn));
}
function _resolveOnAttrArgs(argsJson, el) {
  let args;
  try { args = JSON.parse(argsJson || '[]'); } catch(e) { return []; }
  return args.map(a => a === '@@this@@' ? el : a === '@@this.value@@' ? el.value : a);
}
function _dispatchOnAttr(evt, e) {
  const el = e.target.closest(`[data-on${evt}]`);
  if (!el) return;
  const fnName = el.getAttribute(`data-on${evt}`);
  const fn = ON_EVENT_FNS[fnName];
  if (!fn) { console.error('onAttr: 등록되지 않은 함수', fnName); return; }
  if (el.hasAttribute(`data-on${evt}-stop`)) e.stopPropagation();
  const args = _resolveOnAttrArgs(el.getAttribute(`data-on${evt}-args`), el);
  fn.apply(null, args);
}
['click','change','input'].forEach(evt => {
  document.addEventListener(evt, e => _dispatchOnAttr(evt, e));
});
// 숨겨진 <input type=file>를 클릭으로 여는 드롭존들이 공통으로 쓰는 헬퍼.
function clickElementById(id) { document.getElementById(id)?.click(); }
// 실습용 샘플 데이터 모달(2026-09-24 추가) — sample-data 폴더의 가상 데이터를 화면에서
// 바로 내려받게 한다. 파일은 예전부터 배포돼 있었지만 링크가 없어 찾을 수가 없었다.
function openSampleDataModal() {
  const m = document.getElementById('sampleDataModal');
  if (m) m.style.display = 'flex';
}
function closeSampleDataModal() {
  const m = document.getElementById('sampleDataModal');
  if (m) m.style.display = 'none';
}
// 모달들 — 배경(오버레이) 자체를 클릭했을 때만 닫는다(이벤트 위임 대상이 아니라 id로 직접 바인딩).
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('apiSettingsModal')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) closeApiSettingsModal();
  });
  document.getElementById('sampleDataModal')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) closeSampleDataModal();
  });
});
// mouseenter/mouseleave는 버블링하지 않으므로 캡처 단계에서 위임한다.
document.addEventListener('mouseover', e => {
  const el = e.target.closest('[data-onmouseenter]');
  if (el && !el.contains(e.relatedTarget)) _dispatchOnAttr('mouseenter', e);
}, true);
document.addEventListener('mouseout', e => {
  const el = e.target.closest('[data-onmouseleave]');
  if (el && !el.contains(e.relatedTarget)) {
    const fnName = el.getAttribute('data-onmouseleave');
    const fn = ON_EVENT_FNS[fnName];
    if (fn) fn.apply(null, _resolveOnAttrArgs(el.getAttribute('data-onmouseleave-args'), el));
  }
}, true);

// ══════════════════════════════════════════
//  Chart.js 공통 스타일 — 모의고사 가채점 분석 프로그램(mock-exam)과 톤을 맞춘다.
//  차트마다 옵션을 일일이 고치는 대신 Chart.defaults(전역 기본값)로 한 번에 적용하고,
//  막대 위 수치 라벨은 전역 플러그인으로 등록해 기존 7개 차트 생성 코드를 그대로 둔다.
// ══════════════════════════════════════════
if (typeof Chart !== 'undefined') {
  Chart.defaults.font.family = "'BinggraeMelona','Noto Sans KR',-apple-system,sans-serif";
  Chart.defaults.color = '#666';
  Chart.defaults.borderColor = 'rgba(0,0,0,.06)';
  Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(30,30,40,.92)';
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 8;
  Chart.defaults.plugins.tooltip.titleFont = { weight: '700', size: 12 };
  Chart.defaults.plugins.tooltip.bodyFont = { size: 12 };
  Chart.defaults.plugins.tooltip.displayColors = false;
  Chart.defaults.scale.grid.color = 'rgba(0,0,0,.06)';
  Chart.defaults.scale.grid.drawTicks = false;
  Chart.defaults.scale.ticks.font = { size: 11 };
  Chart.defaults.animation.duration = 500;
  Chart.defaults.animation.easing = 'easeOutQuart';

  Chart.register({
    id: 'valueLabels',
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      chart.data.datasets.forEach((ds, di) => {
        const meta = chart.getDatasetMeta(di);
        if (meta.hidden || chart.config.type !== 'bar') return;
        meta.data.forEach((bar, i) => {
          const v = ds.data[i];
          if (v === null || v === undefined || v === 0) return;
          ctx.save();
          ctx.fillStyle = '#888';
          ctx.font = "600 10.5px 'BinggraeMelona','Noto Sans KR',sans-serif";
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(String(v), bar.x, bar.y - 3);
          ctx.restore();
        });
      });
    },
  });
}

// ── 헬퍼 ──
function getD(ex) { return ex === 'mid' ? midData : finData; }
function el(ex, id) { return document.getElementById(ex + '-' + id); }

// XSS 방지 — 업로드 파일명, AI 응답 텍스트 등 외부/사용자 유래 문자열을 innerHTML에 넣기 전
// 반드시 이 함수로 이스케이프한다(HTML 태그로 해석될 수 있는 문자를 엔티티로 치환).
function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

// ── 학교명 ──
let schoolName = '경복여고';
function updateSchoolName(val) { schoolName = val.trim() || '경복여고'; }
function getSchoolName() { return document.getElementById('schoolNameInput')?.value.trim() || schoolName; }

