// ══════════════════════════════════════════
//  정기고사 성적분석 프로그램 4.0 — forbidden-check.js (세특 금칙어 자동 검사)
// ══════════════════════════════════════════
// NEIS 학교생활기록부 기재요령은 교과 세특에 등급·석차·원점수·평균·표준점수·백분위 등
// 정량적 서열 정보를 직접 기재하지 못하도록 한다. 세특 초안 textarea에 이런 표현이
// 섞이면 정규식으로 잡아내 경고만 띄운다(자동 삭제는 하지 않음 — 오탐 가능성이 있어
// 교사가 직접 확인하고 고치도록 한다).

const FORBIDDEN_SPEC_PATTERNS = [
  { label: '등급', re: /\d\s*등급/g },
  { label: '석차/등수', re: /(전교|학급|반)\s*\d*\s*(등|위)|석차\s*\d+\s*(등|위)?|\d+\s*등(?!급)|\d+\s*위\b/g },
  { label: '점수/평균', re: /평균\s*\d+(\.\d+)?\s*점|\d+\s*점\s*만점|만점에\s*\d+|원점수\s*\d+|총점\s*\d+(\.\d+)?\s*점/g },
  { label: '백분위/표준점수', re: /백분위\s*\d+|표준점수\s*\d+/g },
];

// text 안에서 발견된 금칙 표현 목록을 [{label, matched}] 형태로 반환한다(중복 제거).
function checkForbiddenExpressions(text) {
  if (!text) return [];
  const found = [];
  const seen = new Set();
  FORBIDDEN_SPEC_PATTERNS.forEach(({ label, re }) => {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      const matched = m[0].trim();
      const key = label + ':' + matched;
      if (matched && !seen.has(key)) { seen.add(key); found.push({ label, matched }); }
      if (m.index === re.lastIndex) re.lastIndex++; // 무한루프 방지(빈 매치)
    }
  });
  return found;
}

// warnElId가 가리키는 div에 경고 박스를 표시/숨김한다. specModal-draft 등 세특 textarea들이
// updateSpecCharCount/updateSynthSpecCount(render.js)에서 글자수를 셀 때 같이 호출한다.
function renderForbiddenWarning(text, warnElId) {
  const el = document.getElementById(warnElId);
  if (!el) return;
  const found = checkForbiddenExpressions(text);
  if (!found.length) { el.style.display = 'none'; el.innerHTML = ''; return; }
  const list = found.map(f => `<strong>${escapeHtml(f.matched)}</strong>(${f.label})`).join(', ');
  el.style.display = 'block';
  el.style.cssText = 'display:block;margin-top:6px;font-size:11.5px;color:#c0392b;background:#fdeaea;border:1px solid #f0b4b4;border-radius:6px;padding:6px 10px;';
  el.innerHTML = `⚠️ 나이스 기재 금지 표현이 포함된 것 같습니다: ${list} — 서술형 표현으로 고쳐주세요.`;
}
