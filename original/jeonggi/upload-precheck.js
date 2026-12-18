// ══════════════════════════════════════════
//  정기고사 성적분석 프로그램 4.0 — upload-precheck.js (업로드 사전 점검)
// ══════════════════════════════════════════
// 문항정보표(성취기준 분석 목록 대상)·정오표를 올린 직후, "▶ 분석 시작"을 누르기 전에
// 인식된 문항 수·누락된 성취기준 코드·정오표와의 문항 수 불일치 등을 요약해 보여준다.
// handleSpecFile/handleOXFile(upload-parse.js)이 d.itemData/d.oxData를 채운 직후 호출한다.

function renderUploadPrecheck(ex) {
  const box = document.getElementById(ex + '-upload-precheck');
  if (!box) return;
  const d = getD(ex);
  const items = d.itemData || [];
  const ox = d.oxData;

  if (!items.length && !ox) { box.style.display = 'none'; box.innerHTML = ''; return; }

  const rows = [];

  if (items.length) {
    const essayCount = items.filter(it => it.isEssay).length;
    rows.push(`인식된 문항 수: <strong>${items.length}문항</strong> (선택형 ${items.length - essayCount} · 서답형 ${essayCount})`);

    const missingStd = items.filter(it => !it.stdCode);
    if (missingStd.length) {
      const nums = missingStd.map(it => it.num).join(', ');
      rows.push(`<span style="color:#c0392b;">⚠️ 성취기준 코드 누락 문항 ${missingStd.length}개 — ${nums}번</span>`);
    } else {
      rows.push(`<span style="color:#1D9E75;">✅ 모든 문항에 성취기준 코드가 인식되었습니다.</span>`);
    }

    const missingScore = items.filter(it => it.score == null).length;
    if (missingScore) rows.push(`<span style="color:#c47c00;">⚠️ 배점 미인식 문항 ${missingScore}개 — 배점을 확인해주세요.</span>`);
  }

  if (ox) {
    rows.push(`정오표 인식: <strong>${ox.students.length}명 · ${ox.qCount}문항</strong>`);
  }

  if (items.length && ox && items.length !== ox.qCount) {
    rows.push(`<span style="color:#c0392b;">⚠️ 문항정보표(${items.length}문항)와 정오표(${ox.qCount}문항)의 문항 수가 서로 다릅니다 — 파일을 다시 확인해주세요.</span>`);
  }

  box.style.display = 'block';
  box.innerHTML = `<div class="alert" style="font-size:12px;background:#f4f7ff;border-color:#c8d4f0;color:#1a1a1a;margin-top:8px;">
    <strong>🔎 업로드 확인(분석 시작 전에 확인하세요)</strong><br>${rows.join('<br>')}
  </div>`;
}
