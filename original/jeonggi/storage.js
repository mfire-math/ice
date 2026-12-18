// ══════════════════════════════════════════
//  정기고사 성적분석 프로그램 4.0 — storage.js (저장/불러오기)
// ══════════════════════════════════════════

// ── CSV 내보내기 ──
function exportCSV(ex, type) {
  const d=getD(ex);
  if(!d.students.length) { alert('먼저 데이터를 분석해 주세요.'); return; }
  const year=d.basicInfo.year!=='-'?d.basicInfo.year:'', subj=d.basicInfo.subject!=='미지정'?d.basicInfo.subject:'';
  let csv='﻿', fn=`${ex==='mid'?'중간':'기말'}성적_${subj}_${type}.csv`;

  if(type==='students') {
    const hasName=d.students.some(s=>s.hasName);
    csv+=hasName?'반,번호,이름,반,선택형,서답형,합계,석차,등급,Z점수,성취수준\n':'반,번호,반,합계,석차,등급,Z점수,성취수준\n';
    d.students.forEach(s=>{
      csv+=hasName?`${s.classNum},${s.bangNo},${s.name},${s.room},${s.choice},${s.essay},${s.total},${s.rank},${s.grade},${s.z},${s.achieve}\n`
        :`${s.classNum},${s.bangNo},${s.room},${s.total},${s.rank},${s.grade},${s.z},${s.achieve}\n`;
    });
  } else if(type==='dashboard') {
    const stats=calcStats(d.students), n=d.students.length;
    const sys=parseInt(document.querySelector('input[name="gradeSystem"]:checked').value);
    csv+=`1. 평균\n학년,과목명,예상평균(A),실제평균(B),표준편차,오차(B-A)\n${year},${subj},,${stats.mean},${stats.std},\n\n`;
    const b1=d.students.filter(s=>s.total>=90).length,b2=d.students.filter(s=>s.total>=80&&s.total<90).length;
    const b3=d.students.filter(s=>s.total>=70&&s.total<80).length,b4=d.students.filter(s=>s.total>=60&&s.total<70).length;
    const b5=d.students.filter(s=>s.total>=50&&s.total<60).length,b6=d.students.filter(s=>s.total>=40&&s.total<50).length;
    const b7=d.students.filter(s=>s.total<40).length;
    csv+=`2. 도수분포표\n학년,과목명,100~90,90~80,80~70,70~60,60~50,50~40,40미만,재적\n${year},${subj},${b1},${b2},${b3},${b4},${b5},${b6},${b7},${n}\n\n`;
    const sortedDescCSV=[...d.students].sort((a,b)=>b.total-a.total);
    const pctCSV=sys===5?[0,0.10,0.34,0.66,0.90,1]:[0,0.04,0.11,0.23,0.40,0.60,0.77,0.89,0.96,1];
    const gradeCount=sys===9?9:5;
    const gradeHeaders=Array.from({length:gradeCount},(_,i)=>`${i+1}등급`).join(',');
    csv+=`3. 등급별 인원 분포\n학년,과목명,${gradeHeaders}\n`;
    const gradeCells=Array.from({length:gradeCount},(_,i)=>{
      const cnt=d.students.filter(s=>s.grade===i+1).length;
      const ci=Math.min(Math.round(n*pctCSV[i+1])-1,n-1);
      const cut=sortedDescCSV[Math.max(0,ci)]?.total??'-';
      return `${cnt}(${cut})`;
    });
    csv+=`${year},${subj},`+gradeCells.join(',')+'\n\n';
    csv+=`4. 총평\n학년,과목명,교수학습방법 타당성 점검 및 향후 보완 대책\n${year},${subj},\n`;
    fn=`${ex==='mid'?'중간':'기말'}성적_${subj}_평가결과분석표.csv`;
  } else if(type==='distribution') {
    if(d.rateData?.questions) { csv+='문항,정답률\n'; d.rateData.questions.forEach(q=>csv+=`${q.num},${q.avg}\n`); }
  }
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));
  a.download=fn; document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

function exportSynthCSV() {
  // 대시보드 → 평가결과분석표 형식
  if(!synthStudents.length) { alert('학기말 성적을 먼저 산출해주세요.'); return; }
  const valid = synthStudents.filter(s=>s.synthTotal!==null);
  const n = valid.length;
  if(!n) { alert('유효한 학기말 성적 데이터가 없습니다.'); return; }

  const year = (finData.basicInfo?.year&&finData.basicInfo.year!=='-')?finData.basicInfo.year
    :((midData.basicInfo?.year&&midData.basicInfo.year!=='-')?midData.basicInfo.year:'');
  const subj = (finData.basicInfo?.subject&&finData.basicInfo.subject!=='미지정')?finData.basicInfo.subject
    :((midData.basicInfo?.subject&&midData.basicInfo.subject!=='미지정')?midData.basicInfo.subject:'');

  // 1. 평균·표준편차
  const avg = valid.reduce((s,x)=>s+x.synthTotal,0)/n;
  const std = Math.sqrt(valid.reduce((s,x)=>s+(x.synthTotal-avg)**2,0)/n);

  // 2. 도수분포표 (100~90 / 90~80 / ... / 40미만)
  const bins = [
    valid.filter(s=>s.synthTotal>=90).length,
    valid.filter(s=>s.synthTotal>=80&&s.synthTotal<90).length,
    valid.filter(s=>s.synthTotal>=70&&s.synthTotal<80).length,
    valid.filter(s=>s.synthTotal>=60&&s.synthTotal<70).length,
    valid.filter(s=>s.synthTotal>=50&&s.synthTotal<60).length,
    valid.filter(s=>s.synthTotal>=40&&s.synthTotal<50).length,
    valid.filter(s=>s.synthTotal<40).length,
  ];

  // 3. 등급별 인원 분포 (인원수(해당등급 최저점수))
  const gradeGroups = Array.from({length:9},(_,i)=>valid.filter(s=>+s.synthGrade===i+1));
  const gradeStr = gradeGroups.map(g=>{
    const cnt=g.length;
    if(!cnt) return `0(−)`;
    const minScore=Math.min(...g.map(s=>s.synthTotal));
    return `${cnt}(${Math.round(minScore)})`;
  }).join(',');

  let csv=`﻿1. 평균\n학년,과목명,예상평균(A),실제평균(B),표준편차,오차(B-A)\n${year},${subj},,${avg.toFixed(2)},${std.toFixed(2)},\n\n`;
  csv+=`2. 도수분포표\n학년,과목명,100~90,90~80,80~70,70~60,60~50,50~40,40미만,재적\n${year},${subj},${bins.join(',')},${n}\n\n`;
  csv+=`3. 등급별 인원 분포\n학년,과목명,1등급,2등급,3등급,4등급,5등급,6등급,7등급,8등급,9등급\n${year},${subj},${gradeStr}\n\n`;
  csv+=`4. 총평\n학년,과목명,교수학습방법 타당성 점검 및 향후 보완 대책\n${year},${subj},\n`;

  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));
  const school=getSchoolName();
  a.download=`${school}_학기말종합_${subj}_평가결과분석표.csv`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

function csvField(v) {
  // 세특처럼 줄바꿈·쉼표·따옴표가 들어갈 수 있는 값을 CSV 규격에 맞게 감싼다
  const s = (v??'').toString();
  return /[",\n\r]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s;
}

function exportSynthStudentCSV() {
  // 학생목록 탭 → 학생별 성적 명단 (선택 학생 세특 일괄 AI 다듬기를 실행했다면 그 결과도 함께 담는다)
  if(!synthStudents.length) { alert('학기말 성적을 먼저 산출해주세요.'); return; }
  let csv='﻿반,번호,이름,중간점수,수행평가,기말점수,학기말점수,학기말석차,학기말등급,학기말성취수준,종합세특(AI)\n';
  synthStudents.forEach(s=>{
    const cached = _synthAiCache[s.classNum+'-'+s.bangNo] || {};
    csv+=`${s.classNum},${s.bangNo},${s.name||''},${s.midScore??''},${s.perfScore??''},${s.finScore??''},${s.synthTotal??''},${s.synthRank??''},${s.synthGrade??''},${s.synthAchieve??''},${csvField(cached.combined)}\n`;
  });
  const a=document.createElement('a');
  const subj=(finData.basicInfo?.subject&&finData.basicInfo.subject!=='미지정')?finData.basicInfo.subject:'';
  const school=getSchoolName();
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));
  a.download=`${school}_학기말종합_${subj}_학생명단.csv`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

// ── 저장 ──
function saveAsHtml() {
  const subj=finData.basicInfo.subject!=='미지정'?finData.basicInfo.subject:(midData.basicInfo.subject!=='미지정'?midData.basicInfo.subject:'성적분석');
  const year=finData.basicInfo.year!=='-'?finData.basicInfo.year:(midData.basicInfo.year!=='-'?midData.basicInfo.year:'');
  const sem=finData.basicInfo.semester!=='-'?finData.basicInfo.semester:(midData.basicInfo.semester!=='-'?midData.basicInfo.semester:'');
  document.getElementById('saveFileName').value=`${year?year+'학년도_':''}${sem?sem+'학기_':''}${subj}`;
  document.getElementById('saveModal').style.display='flex';
  setTimeout(()=>document.getElementById('saveFileName').select(),50);
}
function closeSaveModal() { document.getElementById('saveModal').style.display='none'; }

// ── 전역 복원 함수 ─────────────────────────────────────────────────
function restoreExSnap(ex, s) {
  if(!s) return;
  const d=getD(ex);
  if(s.basicInfo) {
    d.basicInfo=s.basicInfo; updateInfoDisplay(ex);
    const ms=document.getElementById(ex+'-manual-maxScore');
    const cm=document.getElementById(ex+'-manual-choiceMax');
    const em=document.getElementById(ex+'-manual-essayMax');
    if(ms) ms.value=s.basicInfo.maxScore!==100?s.basicInfo.maxScore:'';
    if(cm) cm.value=s.basicInfo.choiceMax!==75?s.basicInfo.choiceMax:'';
    if(em) em.value=s.basicInfo.essayMax!==25?s.basicInfo.essayMax:'';
  }
  ['AB','BC','CD','DE','EI'].forEach(k=>{ if(s['cut'+k]!==undefined) el(ex,'cut'+k).value=s['cut'+k]; });
  if(s.useEI) { el(ex,'useEI').checked=true; toggleEI(ex); }
  if(s.rateData) { d.rateData=s.rateData; if(s.ratePasteArea) el(ex,'ratePasteArea').value=s.ratePasteArea; renderRatePreview(ex); }
  if(s.currentScoreMode) {
    d.currentScoreMode=s.currentScoreMode;
    el(ex,'mode-neis').classList.remove('active'); el(ex,'mode-simple').classList.remove('active');
    el(ex,'mode-'+s.currentScoreMode).classList.add('active');
    const subInput=document.getElementById(ex+'-sub-input');
    subInput.querySelectorAll('.mode-tab-btn').forEach(b=>b.classList.remove('active'));
    const activeBtn=Array.from(subInput.querySelectorAll('.mode-tab-btn')).find(b => {
      try { return JSON.parse(b.dataset.onclickArgs||'[]').includes(s.currentScoreMode); } catch(e) { return false; }
    });
    if(activeBtn) activeBtn.classList.add('active');
  }
  if(s.scoreFilesData?.length) { d.scoreFiles=s.scoreFilesData.map(f=>({name:f.name,rows:f.rows})); updateScoreUI(ex,'neis'); }
  if(s.simpleFilesData?.length) { d.simpleFiles=s.simpleFilesData.map(f=>({name:f.name,rows:f.rows,meta:f.meta})); updateScoreUI(ex,'simple'); renderSimplePreview(ex,d.simpleFiles.flatMap(f=>f.rows),{}); }
  if(s.itemData?.length) d.itemData=s.itemData;
  // oxAnalysis는 학생 표를 그리기 전에 먼저 넣어야 한다 — renderStudentTable이 그 자리에서
  // d.oxAnalysis 유무로 "📋 분석" 버튼을 넣을지 정하는데, 순서가 뒤바뀌어 있어서 복원 직후엔
  // 이 버튼이 아예 안 보이는(정오표를 다시 안 올리면 학생 세특·AI 다듬기 모달을 열 방법이
  // 없는) 문제가 있었다(2026-09-28 확인·수정).
  if(s.oxAnalysis) d.oxAnalysis=s.oxAnalysis;
  if(s.students?.length) {
    d.students=s.students;
    el(ex,'status-msg').innerHTML=`<span class="status-ok">✓ ${d.students.length}명 복원됨</span>`;
    renderDashboard(ex); renderStudentTable(d.students,ex); renderDistribution(ex);
  }
  if(s.oxAnalysis) renderAchieve(ex);
}

function restorePerfSnap(s) {
  if(!s) return;
  if(s.filesData?.length) {
    perfData.files=s.filesData.map(f=>({name:f.name,rows:f.rows}));
    perfData.students=perfData.files.flatMap(f=>f.rows);
    updatePerfUI();
  } else if(s.students?.length) {
    perfData.students=s.students;
  }
  ['AB','BC','CD','DE'].forEach(k=>{ const el2=document.getElementById('perf-cut'+k); if(el2&&s['cut'+k]!==undefined) el2.value=s['cut'+k]; });
  if(s.useEI) { const cb=document.getElementById('perf-useEI'); if(cb){cb.checked=true;togglePerfEI();} }
  const ei=document.getElementById('perf-cutEI'); if(ei&&s.cutEI!==undefined) ei.value=s.cutEI;
  const mx=document.getElementById('perf-maxScore'); if(mx&&s.maxScore!==undefined) mx.value=s.maxScore;
}

// ── HTML 파일에서 스냅샷 추출 ──────────────────────────────────────
function extractSnapFromHtml(htmlText) {
  const m=htmlText.match(/<script[^>]*id="__savedState__"[^>]*>([\s\S]*?)<\/script>/i);
  if(!m) return null;
  try { return JSON.parse(m[1]); } catch(e) { return null; }
}

// ── HTML 통째로 불러오기 ─────────────────────────────────────────────
// 예전엔 탭마다(중간/기말/수행평가) 따로 "이전 파일 불러오기"가 있어서 그 탭 데이터만
// 부분 복원됐는데, 화면 맨 위에 저장·불러오기를 한 쌍만 두기로 하면서(2026-09-28) 전부
// 이 함수 하나로 합쳤다 — "현재 상태 저장"으로 만든 파일은 중간·수행·기말·반영비율을
// 전부 담고 있으므로 restoreSavedState()의 전체 복원 로직을 그대로 재사용한다.
function loadAllHtml() {
  const inp=document.createElement('input');
  inp.type='file'; inp.accept='.html';
  inp.onchange=e=>{
    const file=e.target.files[0]; if(!file) return;
    const reader=new FileReader();
    reader.onload=ev=>{
      const snap=extractSnapFromHtml(ev.target.result);
      if(!snap) { alert('저장된 데이터를 찾을 수 없습니다.\n이 프로그램에서 저장한 HTML 파일인지 확인하세요.'); return; }
      if(snap.gradeSystem) {
        const radio=document.querySelector(`input[name="gradeSystem"][value="${snap.gradeSystem}"]`);
        if(radio) { radio.checked=true; handleSystemChange(); }
      }
      restoreExSnap('mid', snap.mid || (snap.version ? null : snap));
      restoreExSnap('fin', snap.fin);
      if(snap.perf) restorePerfSnap(snap.perf);
      if(snap.synthWeights) {
        document.getElementById('synth-midW').value=snap.synthWeights.midW||40;
        document.getElementById('synth-perfW').value=snap.synthWeights.perfW||20;
        document.getElementById('synth-finW').value=snap.synthWeights.finW||40;
      }
      if(snap.synthAiCache) _synthAiCache=snap.synthAiCache;
      if(snap.specAiCache) _specAiCache=snap.specAiCache;
      // 데이터는 이 시점에 이미 다 복원됐지만(midData/finData), 화면이 "📝 데이터 입력"
      // 서브탭에 멈춰 있으면 결과가 안 보인다. "분석 시작"을 누르면 보이는 것도 사실
      // 재분석이 아니라 analyzeExam()이 내부에서 이 switchSubTab을 호출하기 때문이었다
      // (2026-09-28 확인 — "불러왔는데 데이터가 없다"처럼 보인 진짜 원인).
      if(midData.students?.length) switchSubTab('mid','dashboard');
      if(finData.students?.length) switchSubTab('fin','dashboard');
      const statusEl=document.getElementById('synth-status');
      if(statusEl) statusEl.innerHTML=`<span class="status-ok">✓ ${escapeHtml(file.name)}에서 중간·수행·기말 전체 복원됨 — "학기말 성적 산출"을 다시 눌러주세요.</span>`;
    };
    reader.readAsText(file, 'utf-8');
  };
  inp.click();
}

// 탭 하나(중간고사 또는 기말고사)의 상태 스냅샷 — 전체 저장(confirmSave)과
// 탭별 JSON 저장/불러오기(saveExamJson/loadExamJson) 양쪽에서 공용으로 사용.
function getExSnap(ex) {
  const d=getD(ex);
  return {
    basicInfo:d.basicInfo,
    cutAB:el(ex,'cutAB').value,cutBC:el(ex,'cutBC').value,
    cutCD:el(ex,'cutCD').value,cutDE:el(ex,'cutDE').value,
    cutEI:el(ex,'cutEI').value,useEI:el(ex,'useEI').checked,
    rateData:d.rateData,ratePasteArea:el(ex,'ratePasteArea').value,
    scoreFilesData:d.scoreFiles.map(f=>({name:f.name,rows:f.rows})),
    simpleFilesData:d.simpleFiles.map(f=>({name:f.name,rows:f.rows,meta:f.meta})),
    currentScoreMode:d.currentScoreMode,
    students:d.students,
    itemData:d.itemData,
    oxAnalysis:d.oxAnalysis
  };
}

// ── 탭별 JSON 저장/불러오기 ─────────────────────────────────────────
function saveExamJson(ex) {
  const d=getD(ex);
  if(!d.students?.length) { alert('먼저 분석을 실행해주세요.'); return; }
  const label = ex==='mid' ? '중간고사' : '기말고사';
  const subj = (d.basicInfo?.subject && d.basicInfo.subject!=='미지정') ? d.basicInfo.subject : '성적분석';
  const year = (d.basicInfo?.year && d.basicInfo.year!=='-') ? d.basicInfo.year+'학년도_' : '';
  const sem = (d.basicInfo?.semester && d.basicInfo.semester!=='-') ? d.basicInfo.semester+'학기_' : '';
  const name = `${year}${sem}${label}_${subj}`.replace(/[\\/:*?"<>|]/g,'_') + '.json';
  const blob = new Blob([JSON.stringify(getExSnap(ex))], {type:'application/json;charset=utf-8;'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=name;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
}

function loadExamJson(ex) {
  const inp=document.createElement('input');
  inp.type='file'; inp.accept='.json,application/json';
  inp.onchange=e=>{
    const file=e.target.files[0]; if(!file) return;
    const reader=new FileReader();
    reader.onload=ev=>{
      let snap;
      try { snap=JSON.parse(ev.target.result); } catch(err) { alert('올바른 JSON 파일이 아닙니다.'); return; }
      restoreExSnap(ex, snap);
      el(ex,'status-msg').innerHTML=`<span class="status-ok">✓ ${escapeHtml(file.name)}에서 복원됨</span>`;
      switchSubTab(ex, 'dashboard');
    };
    reader.readAsText(file, 'utf-8');
  };
  inp.click();
}

// 첫 시험(참고할 실측 데이터 없음)일 때, 직전학기에 저장해둔 JSON(saveExamJson 결과물)에서
// 평균/표준편차(변동계수)/양극화지수를 읽어 참고용 숫자만 화면에 보여준다. 학생 구성은 달라도
// 같은 학교·과목의 분산 구조(CV, 양극화 정도)는 비슷하게 유지되는 경우가 많다는 전제 —
// 입력칸을 자동으로 채우지는 않고, 교사가 보고 직접 판단해서 입력하도록 숫자만 제공한다.
function loadRefExamJson(ex) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const infoEl = document.getElementById(`${ex}EstRefInfo`);
      let snap;
      try { snap = JSON.parse(ev.target.result); } catch(err) {
        if (infoEl) infoEl.innerHTML = `<span style="color:#c0392b;">올바른 JSON 파일이 아닙니다.</span>`;
        return;
      }
      const scores = (snap.students || []).map(s => s.total).filter(v => typeof v === 'number');
      if (scores.length < 4) {
        if (infoEl) infoEl.innerHTML = `<span style="color:#c0392b;">이 파일에서 학생 점수 데이터를 찾을 수 없습니다.</span>`;
        return;
      }
      const mean = scores.reduce((a,b)=>a+b,0) / scores.length;
      const std = Math.sqrt(scores.reduce((s,v)=>s+(v-mean)**2,0) / scores.length);
      const cv = mean > 0 ? Math.round(std/mean*1000)/10 : null;
      const polar = calcPolarizationIndex(scores);
      if (infoEl) {
        infoEl.innerHTML = `<div style="font-size:11px;color:#5B3FA0;background:#f2effa;border:1px solid #d8cef0;border-radius:6px;padding:6px 8px;margin-top:4px;">
          📂 ${escapeHtml(file.name)} 참고 수치 — 평균 ${mean.toFixed(1)}점 · 표준편차 ${std.toFixed(1)}점(변동계수 ${cv}%) · 양극화지수 ${polar}%
          <div style="font-size:10px;color:#888;margin-top:2px;">※ 학생이 달라 그대로 쓸 순 없지만, 같은 학교·과목의 분산 구조를 가늠하는 참고치입니다. 위 표준편차/양극화지수 입력칸에는 자동으로 채워지지 않으니, 참고해서 직접 입력하세요.</div>
        </div>`;
      }
    };
    reader.readAsText(file, 'utf-8');
  };
  inp.click();
}

function confirmSave() {
  let name=document.getElementById('saveFileName').value.trim();
  if(!name) { alert('파일 이름을 입력해주세요.'); return; }
  name=name.replace(/[\\/:*?"<>|]/g,'_');
  if(!name.toLowerCase().endsWith('.html')) name+='.html';

  const snapshot={
    version:'3.0',
    gradeSystem:document.querySelector('input[name="gradeSystem"]:checked').value,
    mid:getExSnap('mid'),
    fin:getExSnap('fin'),
    perf:{
      students:perfData.students,
      filesData:perfData.files.map(f=>({name:f.name,rows:f.rows})),
      cutAB:document.getElementById('perf-cutAB').value,
      cutBC:document.getElementById('perf-cutBC').value,
      cutCD:document.getElementById('perf-cutCD').value,
      cutDE:document.getElementById('perf-cutDE').value,
      useEI:document.getElementById('perf-useEI').checked,
      cutEI:document.getElementById('perf-cutEI').value,
      maxScore:document.getElementById('perf-maxScore').value
    },
    synthWeights:{
      midW:document.getElementById('synth-midW').value,
      perfW:document.getElementById('synth-perfW').value,
      finW:document.getElementById('synth-finW').value
    },
    // AI로 다듬거나 손으로 고친 세특 문장들 — 예전엔 여기 빠져 있어서 저장했다 불러오면
    // 전부 사라졌다(2026-09-28 확인·수정).
    synthAiCache:_synthAiCache,
    specAiCache:_specAiCache
  };

  const existing=document.getElementById('__savedState__'); if(existing) existing.remove();
  const stateScript=document.createElement('script');
  stateScript.id='__savedState__'; stateScript.type='application/json';
  stateScript.textContent=JSON.stringify(snapshot);
  document.head.appendChild(stateScript);
  const html='<!DOCTYPE html>\n'+document.documentElement.outerHTML;
  stateScript.remove();
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8;'}));
  a.download=name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(a.href); closeSaveModal();
}

// ── 상태 복원 ──
(function restoreSavedState() {
  const elState=document.getElementById('__savedState__'); if(!elState) return;
  try {
    const snap=JSON.parse(elState.textContent);
    if(snap.gradeSystem) {
      document.querySelector(`input[name="gradeSystem"][value="${snap.gradeSystem}"]`).checked=true;
      document.querySelectorAll('.grade-system-label').forEach(e=>e.textContent=`(${snap.gradeSystem}등급제 선택됨)`);
    }

    restoreExSnap('mid', snap.mid || (snap.version ? null : snap));
    restoreExSnap('fin', snap.fin);
    if(snap.perf) { restorePerfSnap(snap.perf); }
    // 데이터는 여기서 이미 복원됐지만 화면은 기본값인 "📝 데이터 입력" 서브탭에 있어
    // 결과가 안 보인다 — 결과가 있는 탭만 대시보드로 넘겨서 바로 보이게 한다
    // (2026-09-28 추가, loadAllHtml의 같은 수정과 동일한 이유).
    if(midData.students?.length) switchSubTab('mid','dashboard');
    if(finData.students?.length) switchSubTab('fin','dashboard');
    if(snap.synthWeights) {
      document.getElementById('synth-midW').value=snap.synthWeights.midW||40;
      document.getElementById('synth-perfW').value=snap.synthWeights.perfW||20;
      document.getElementById('synth-finW').value=snap.synthWeights.finW||40;
    }
    if(snap.synthAiCache) _synthAiCache=snap.synthAiCache;
    if(snap.specAiCache) _specAiCache=snap.specAiCache;

    // Legacy V2.x single-exam save (기말고사 saved file loaded in score drop zone)
    if(!snap.version && snap.students?.length && !snap.fin) {
      // Treat as fin data
      finData.students=snap.students;
      if(snap.basicInfo) finData.basicInfo=snap.basicInfo;
    }
  } catch(e) { console.error('상태 복원 오류:', e); }
})();

// ── 학기말 종합 파일 입력 이벤트 ──
['mid','perf','fin'].forEach(type=>{
  const inp=document.getElementById('synth-load-'+type+'-input');
  if(inp) inp.addEventListener('change',function(){ if(this.files[0]) handleSynthLoadFile(this.files[0],type); });
  const zone=document.getElementById('synth-load-'+type+'-zone');
  if(zone) {
    zone.addEventListener('dragover',e=>{e.preventDefault();zone.style.opacity='0.7';});
    zone.addEventListener('dragleave',()=>{zone.style.opacity='1';});
    zone.addEventListener('drop',e=>{ e.preventDefault(); zone.style.opacity='1'; const f=e.dataTransfer.files[0]; if(f) handleSynthLoadFile(f,type); });
  }
});

document.getElementById('saveModal').addEventListener('click',function(e){if(e.target===this)closeSaveModal();});
document.getElementById('saveFileName').addEventListener('keydown',function(e){if(e.key==='Enter')confirmSave();});


// ── CSP 대응 이벤트 위임 화이트리스트 ──────────────────────────────────────
// onAttr()/onAttrStop()로 만든 data-on* 속성이 실제로 호출할 수 있는 함수 전부.
// 파일 맨 위의 위임 리스너(_dispatchOnAttr)가 이 안에 있는 함수만 호출한다 — 이 밖의
// 이름은 설령 data-on* 속성에 잘못 들어가더라도 절대 실행되지 않는다(화이트리스트 방식).
const ON_EVENT_FNS = {
  aiRefineSpecDraft, aiRefineSynthSpec, aiRefineSynthSpecCombined, analyzeExam, applyManualInfo,
  batchAiRefineSynthSpec, calcSynthesis, cancelBatchAiRefine, checkSynthWeightSum, clearCutoffData, clearData, clearItemData,
  clearOXData, clearScoreData, clickElementById, closeApiSettingsModal, closeSaveModal, closeSpecModal,
  closeSynthSpecModal, confirmSave, copyFeedbackDraft, copySpecDraft, copySynthSpec, doPrint,
  deleteHistoryRecord, exportHistoryJson, importHistoryJson, renderHistoryTab, saveExamToHistory,
  estimateFinCutoffs, estimateMidCutoffs, exportCSV, exportSynthCSV, exportSynthStudentCSV, filterStudents,
  filterSynthTable, handleSystemChange, hideGradeDistTip, hoverGradeDist, loadAllHtml, loadExamJson,
  loadRefExamJson, openApiSettingsModal, openSynthSpecModal, parsePastedRate,
  printCurrentStudentReport, printSynthAllReport, printSynthSpecDraft, printSynthStudentReport,
  openSampleDataModal, closeSampleDataModal,
  printSynthStudentReportFromModal, removePerfFile, removeScoreFile, removeSimpleFile, saveAsHtml,
  saveExamJson, showStudentSpec, sortStudents, sortSynthStudents, switchMainTab, switchScoreMode,
  switchSpecTab, switchSubTab, switchSynthTab, toggleEI, toggleHideIdName, togglePerfEI,
  toggleSpecStdView, toggleSynthSelectAll, toggleSynthSelectKey, updateSchoolName, updateSpecCharCount, updateSynthChips, updateSynthSpecCount,
  generateExamOverallReview, generateSynthOverallReview,
};
