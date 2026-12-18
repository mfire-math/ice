// ══════════════════════════════════════════
//  정기고사 성적분석 프로그램 4.0 — analysis.js (분석/계산)
// ══════════════════════════════════════════

// ── 통계 계산 ──
function calcStats(arr) {
  const n=arr.length;
  if (!n) return {mean:0,std:0,min:0,max:0,median:0};
  const scores=arr.map(s=>s.total).sort((a,b)=>a-b);
  const mean=scores.reduce((s,v)=>s+v,0)/n;
  const std=Math.sqrt(scores.reduce((s,v)=>s+(v-mean)**2,0)/n);
  return {mean:Math.round(mean*100)/100,std:Math.round(std*100)/100,min:scores[0],max:scores[n-1],
    median:Math.round((n%2===0?(scores[n/2-1]+scores[n/2])/2:scores[Math.floor(n/2)])*10)/10};
}

// 동점자 처리(내신 석차등급 규정): 등급은 "중간석차"(동석차 중 최고순위 + (동점자수-1)/2)를
// 기준으로 산출해 동점자 전원이 같은 등급을 받도록 한다. 화면에 보여주는 석차(rank)는 관행대로
// 공동 최고순위를 그대로 쓴다(예: 공동 1위 2명이면 둘 다 "1위"로 표시하되, 등급은 중간석차 1.5로 계산).
function assignRankAndGrade(list, scoreKey, rankKey, gradeKey, n) {
  const sorted = [...list].sort((a,b)=>b[scoreKey]-a[scoreKey]);
  const firstIdx = new Map(), tieCount = new Map();
  sorted.forEach((s,i) => {
    const v = s[scoreKey];
    if (!firstIdx.has(v)) firstIdx.set(v, i);
    tieCount.set(v, (tieCount.get(v)||0)+1);
  });
  list.forEach(s => {
    const v = s[scoreKey];
    const topRank = firstIdx.get(v) + 1;
    const medianRank = topRank + (tieCount.get(v)-1)/2;
    s[rankKey] = topRank;
    s[gradeKey] = calcGrade(medianRank, n);
  });
}

function calcGrade(rank, total) {
  const sys=parseInt(document.querySelector('input[name="gradeSystem"]:checked').value);
  if (sys===5) {
    const cuts=[0.10,0.34,0.66,0.90].map(p=>Math.round(total*p));
    if(rank<=cuts[0])return 1;if(rank<=cuts[1])return 2;if(rank<=cuts[2])return 3;if(rank<=cuts[3])return 4;return 5;
  } else {
    const cuts=[0.04,0.11,0.23,0.40,0.60,0.77,0.89,0.96].map(p=>Math.round(total*p));
    if(rank<=cuts[0])return 1;if(rank<=cuts[1])return 2;if(rank<=cuts[2])return 3;if(rank<=cuts[3])return 4;
    if(rank<=cuts[4])return 5;if(rank<=cuts[5])return 6;if(rank<=cuts[6])return 7;if(rank<=cuts[7])return 8;return 9;
  }
}

function calcAchieve(ex, score) {
  const ab=parseFloat(el(ex,'cutAB').value), bc=parseFloat(el(ex,'cutBC').value);
  const cd=parseFloat(el(ex,'cutCD').value), de=parseFloat(el(ex,'cutDE').value);
  if([ab,bc,cd,de].some(isNaN)) throw new Error('분할점수 입력 필요: A/B, B/C, C/D, D/E를 모두 입력해주세요.');
  if(score>=ab)return 'A';if(score>=bc)return 'B';if(score>=cd)return 'C';if(score>=de)return 'D';
  if(el(ex,'useEI').checked) {
    const ei=parseFloat(el(ex,'cutEI').value);
    if(isNaN(ei)) throw new Error('E/I 경계값을 입력해주세요.');
    return score>=ei?'E':'I';
  }
  return 'E';
}

// ── 분석 시작 ──
// 성적파일 여러 개(예: 강의실별로 나뉜 파일들)를 합칠 때 같은 반/번호가 두 파일에 겹쳐
// 들어있으면(업로드 실수, 명단 중복 등) 같은 학생이 두 명처럼 이중 집계된다. 이름이 서로
// 달라도(오타·정정 등) 반/번호를 동일 인물 기준으로 보고, 먼저 나온 값만 남긴다.
function dedupeStudentsByKey(rows) {
  const seen = new Map();
  const dupLabels = [];
  rows.forEach(r => {
    const key = `${r.classNum}/${r.bangNo}`;
    if (seen.has(key)) {
      const prev = seen.get(key);
      dupLabels.push(prev.name && r.name && prev.name!==r.name ? `${key}(${prev.name}/${r.name})` : key);
    } else {
      seen.set(key, r);
    }
  });
  const dupWarning = dupLabels.length
    ? ` <span style="color:#c0392b;">⚠️ 중복 반/번호 ${dupLabels.length}건 — 먼저 나온 값만 사용됨: ${dupLabels.slice(0,5).join(', ')}${dupLabels.length>5?' 외':''}</span>`
    : '';
  return { students: [...seen.values()], dupWarning };
}

function analyzeExam(ex) {
  const d=getD(ex);
  const rawStudents = d.currentScoreMode==='simple' ? d.simpleFiles.flatMap(f=>f.rows) : d.scoreFiles.flatMap(f=>f.rows);
  if (!rawStudents.length) { el(ex,'status-msg').innerHTML='<span class="status-err">성적 파일을 업로드해 주세요.</span>'; return; }
  try { calcAchieve(ex,50); } catch(err) { el(ex,'status-msg').innerHTML=`<span class="status-err">${err.message}</span>`; return; }
  const { students: allStudents, dupWarning } = dedupeStudentsByKey(rawStudents);
  d.students=allStudents;
  const n=d.students.length, stats=calcStats(d.students);
  assignRankAndGrade(d.students, 'total', 'rank', 'grade', n);
  d.students.forEach(s => {
    s.z=stats.std>0?Math.round(((s.total-stats.mean)/stats.std)*1000)/1000:0;
    s.achieve=calcAchieve(ex,s.total);
  });
  const hasNoName=allStudents.some(s=>!s.hasName);
  el(ex,'no-name-notice').style.display=hasNoName?'block':'none';
  el(ex,'status-msg').innerHTML=`<span class="status-ok">✓ ${n}명 분석 완료</span>${dupWarning}`;
  // 정오표를 먼저 올려서 성취기준 분석이 이미 한 번 돌았을 수 있는데, 그때는 성적 데이터
  // (d.students)가 없어서 정오표에 마킹 안 된 문항(서답형 등)의 부분점수 보정을 못 했다.
  // 성적 분석이 끝난 지금 다시 돌려서 보정된 값으로 갱신한다.
  if (d.oxData && d.itemData?.length) analyzeOX(ex);
  renderDashboard(ex); renderStudentTable(d.students,ex); renderDistribution(ex);
  if (ex==='mid') { updateFinEstMidDistInfo(); checkMidEstimateAccuracy(); }
  switchSubTab(ex,'dashboard');
}


function calcSynthesis() {
  const midW=parseFloat(document.getElementById('synth-midW').value)/100||0;
  const perfW=parseFloat(document.getElementById('synth-perfW').value)/100||0;
  const finW=parseFloat(document.getElementById('synth-finW').value)/100||0;
  // 기말 반영비율 0% = 이번 학기는 기말고사가 없다는 뜻(중간고사만, 또는 중간+수행평가로
  // 학기말을 산출). 그 경우엔 기말고사 데이터가 없어도 정상이므로 막지 않는다.
  if (finW>0 && !finData.students.length) { document.getElementById('synth-status').innerHTML='<span class="status-err">기말고사 분석을 먼저 실행해주세요. (📗 기말고사 탭 → 분석 시작)</span>'; return; }
  if (!midData.students.length) { document.getElementById('synth-status').innerHTML='<span class="status-err">중간고사 데이터를 먼저 입력하세요. (📘 중간고사 탭 → 분석 시작)</span>'; return; }
  if(Math.abs(midW+perfW+finW-1)>0.015) {
    document.getElementById('synth-status').innerHTML=`<span class="status-err">반영비율 합이 100%가 되어야 합니다. (현재: ${Math.round((midW+perfW+finW)*100)}%)</span>`; return;
  }
  if(perfW>0&&!perfData.students.length) {
    document.getElementById('synth-status').innerHTML='<span class="status-err">수행평가 반영비율 > 0%이면 수행평가 점수 파일을 📊 수행평가 탭에서 불러와주세요.</span>'; return;
  }
  const perfScale = 100 / getPerfMaxScore(perfW);
  const midMap={},perfMap={},finMap={};
  midData.students.forEach(s=>{ midMap[`${s.classNum}/${s.bangNo}`]=s; });
  perfData.students.forEach(s=>{ perfMap[`${s.classNum}/${s.bangNo}`]=s; });
  if (finW>0) finData.students.forEach(s=>{ finMap[`${s.classNum}/${s.bangNo}`]=s; });

  // 명단 기준: 기말고사가 있으면(기존 방식) 기말 응시자 명단을 기준으로 삼고(전학 등으로
  // 기말 명단이 중간과 다를 수 있어 기존 동작을 유지), 기말이 없으면(0%) 중간고사 명단을
  // 기준으로 삼는다.
  const baseList = finW>0 ? finData.students : midData.students;
  synthStudents=baseList.map(base=>{
    const key=`${base.classNum}/${base.bangNo}`;
    const mid=midMap[key];
    const perf=perfMap[key];
    const fin=finW>0?finMap[key]:null;
    const midScore=mid?(mid.total??null):null;
    const perfScore=perfW>0?(perf?perf.total:null):0;
    // 수행평가는 만점이 파일마다 달라(20점·60점 등) 100점 기준으로 환산해 반영한다.
    const finScore=finW>0?(fin?(fin.total??null):null):null;
    const canCalc=midScore!==null&&(perfW===0||perfScore!==null)&&(finW===0||finScore!==null);
    const synthTotal=canCalc?Math.round((midScore*midW+(perfScore||0)*perfScale*perfW+(finScore||0)*finW)*10)/10:null;
    // 이름은 중간고사 기록을 기준으로 삼는다 — 기말 쪽 이름이 다르게 들어와도(오타·정정 등)
    // 같은 반/번호면 동일 인물로 보고 중간고사 이름을 우선 표시한다.
    const name = mid?.name || fin?.name || base.name;
    return{...base,name,midScore,perfScore:perfW>0?perfScore:null,finScore,synthTotal};
  });

  const valid=synthStudents.filter(s=>s.synthTotal!==null);
  const sortedS=[...valid].sort((a,b)=>b.synthTotal-a.synthTotal);
  const ns=sortedS.length;
  assignRankAndGrade(valid, 'synthTotal', 'synthRank', 'synthGrade', ns);
  valid.forEach(s=>{
    s.synthAchieve=calcSynthAchieve(s.synthTotal,midW,perfW,finW);
  });
  synthStudents.filter(s=>s.synthTotal===null).forEach(s=>{ s.synthRank=null; s.synthGrade=null; s.synthAchieve=null; });

  renderSynthesis(valid,sortedS,midW,perfW,finW,ns);
  document.getElementById('synthesis-result').style.display='block';
  switchSynthTab('dashboard');
  renderSynthDistribution(valid, sortedS);
  renderSynthAchieveDetail(valid);
  const label=perfW>0?`중간 ${Math.round(midW*100)}% + 수행 ${Math.round(perfW*100)}% + 기말 ${Math.round(finW*100)}%`:`중간 ${Math.round(midW*100)}% + 기말 ${Math.round(finW*100)}%`;
  document.getElementById('synth-status').innerHTML=`<span class="status-ok">✓ 학기말 성적 산출 완료 — ${label} | ${valid.length}명</span>`;
  updateSynthChips();
}

function calcSynthAchieve(synthTotal, midW, perfW, finW) {
  const mAB=parseFloat(el('mid','cutAB').value),mBC=parseFloat(el('mid','cutBC').value);
  const mCD=parseFloat(el('mid','cutCD').value),mDE=parseFloat(el('mid','cutDE').value);
  const pAB=parseFloat(document.getElementById('perf-cutAB').value)||0;
  const pBC=parseFloat(document.getElementById('perf-cutBC').value)||0;
  const pCD=parseFloat(document.getElementById('perf-cutCD').value)||0;
  const pDE=parseFloat(document.getElementById('perf-cutDE').value)||0;
  const fAB=parseFloat(el('fin','cutAB').value),fBC=parseFloat(el('fin','cutBC').value);
  const fCD=parseFloat(el('fin','cutCD').value),fDE=parseFloat(el('fin','cutDE').value);
  // 기말고사가 없는 학기(반영비율 0%)는 기말 분할점수 입력칸이 비어 있는 게 정상이다 —
  // 가중치가 0인 시험의 분할점수는 최종 경계 계산에 반영되지 않으므로 값이 없어도 막지 않는다.
  if((midW>0&&isNaN(mAB))||(finW>0&&isNaN(fAB))) return '-';
  const safe=(v,fb=0)=>isNaN(v)?fb:v;
  // 수행평가 분할점수도 점수와 같은 만점 기준이라 100점 기준으로 환산해 합친다.
  const pS=100/getPerfMaxScore(perfW);
  const cAB=safe(mAB)*midW+safe(pAB)*pS*perfW+safe(fAB)*finW;
  const cBC=safe(mBC)*midW+safe(pBC)*pS*perfW+safe(fBC)*finW;
  const cCD=safe(mCD)*midW+safe(pCD)*pS*perfW+safe(fCD)*finW;
  const cDE=safe(mDE)*midW+safe(pDE)*pS*perfW+safe(fDE)*finW;
  if(synthTotal>=cAB)return 'A';if(synthTotal>=cBC)return 'B';
  if(synthTotal>=cCD)return 'C';if(synthTotal>=cDE)return 'D';
  // E/I 분기 — 반영비율이 있는(가중치>0) 시험들이 전부 E/I를 사용해야 통합 E/I 경계를 가중합산한다.
  const midEI=el('mid','useEI').checked?parseFloat(el('mid','cutEI').value):null;
  const perfEI=document.getElementById('perf-useEI').checked?parseFloat(document.getElementById('perf-cutEI').value):null;
  const finEI=el('fin','useEI').checked?parseFloat(el('fin','cutEI').value):null;
  const eiReady=(midW===0||midEI!==null)&&(finW===0||finEI!==null)&&(midW>0||finW>0);
  if(eiReady) {
    const cEI=(midW>0?midEI:0)*midW+(perfEI??pDE)*pS*perfW+(finW>0?finEI:0)*finW;
    return synthTotal>=cEI?'E':'I';
  }
  return 'E';
}


// ── 객관식 "우연히 맞힘" 보정 가중치 ──────────────────────────────
// 선택형은 전부 5지선다(찍어서 맞힐 확률 1/5)라서 정답 하나의 증거 가치를 0.8로
// 낮춰 잡는다. 서답형은 우연히 맞힐 수 없으므로 최대 가중치(1).
function itemGuessWeight(item) {
  return item.isEssay ? 1 : 0.8;
}

// ── 서답형 배점 보정 ───────────────────────────────────────────────
// 문항정보표에 서답형 문항별 배점이 각각 기재되지 않고(빈칸) 서답형 "총점"만
// 알려진 경우, 개별 배점을 1점으로 취급하면 실제 배점보다 크게 왜곡된다.
// 선택형 배점 합계와 시험 총점(또는 서답형 총점)을 감안해, 남은 배점을 배점
// 미기재 서답형 문항들에 균등 배분한다. 개별 배점이 모두 기재돼 있으면 그대로 둔다.
function effectiveItemScores(items, basicInfo) {
  const essayItems = items.filter(it => it.isEssay);
  const missing = essayItems.filter(it => it.score === null || it.score === undefined);
  if (!missing.length) return items;

  const choiceSum = items.filter(it => !it.isEssay && it.score != null)
                          .reduce((s, it) => s + it.score, 0);
  const knownEssaySum = essayItems.filter(it => it.score != null)
                                   .reduce((s, it) => s + it.score, 0);
  let essayTotal = basicInfo?.essayMax > 0 ? basicInfo.essayMax : null;
  if (essayTotal === null && basicInfo?.maxScore > 0 && choiceSum > 0) {
    essayTotal = basicInfo.maxScore - choiceSum; // 선택형 배점 합계를 감안해 서답형 총점 역산
  }
  if (essayTotal === null || essayTotal <= knownEssaySum) return items; // 판단 근거 부족 — 보정하지 않음

  const perItem = (essayTotal - knownEssaySum) / missing.length;
  return items.map(it => (it.isEssay && (it.score === null || it.score === undefined))
    ? { ...it, score: Math.round(perItem * 10) / 10 }
    : it);
}

// ── 체감난이도 계산 ────────────────────────────────────────────────
function effectiveDiff(officialDiff, rate) {
  if(rate === null || rate === undefined) return officialDiff || '';
  if(rate < 20) return '매우 어려움';
  if(rate < 40) return '어려움';
  if(rate < 60) return '보통';
  if(rate < 80) return '쉬움';
  return '매우 쉬움';
}

// ── O/X 분석 엔진 ─────────────────────────────────────────────────
function analyzeOX(ex) {
  const d = getD(ex);
  if(!d.oxData || !d.itemData?.length) return;

  const items = effectiveItemScores(d.itemData, d.basicInfo);
  const {students: oxStudents} = d.oxData;

  // 문항별 통계
  const qStat = items.map((item, qi) => {
    const marks = oxStudents.map(s => s.marks[qi] ?? null).filter(m => m !== null);
    const obsRate = marks.length ? (marks.reduce((a,b)=>a+b,0)/marks.length*100) : null;
    const adjDiff = effectiveDiff(item.diff, obsRate);
    return { ...item, obsRate, adjDiff, n: marks.length };
  });

  // 정오표에 아예 마킹 데이터가 없는(전체 학생 marks가 전부 null인) 문항 — 서답형은
  // O/X 대신 총점만 기록하는 학교 형식이 실제로 흔함. 이런 문항을 "틀림(0점)"으로 단정하면
  // 정답률·학습유형·세특 근거가 실제 총점보다 크게 낮게 왜곡된다(실측 사례: 평균 12%p 이상
  // 차이). 그래서 이 문항들은 정답률/성취기준/난이도가중치 계산에서 "판단 불가"로 빼고,
  // 대신 실제 총점(성적파일)에서 역산한 부분점수로 총점만 보정한다.
  const untracked = new Set(qStat.map((q,qi)=>qi).filter(qi => qStat[qi].n === 0));
  const scoreMap = new Map();
  (d.students||[]).forEach(x => scoreMap.set(`${x.classNum}/${x.bangNo}`, x));

  // 성취기준별 그룹핑
  const stdMap = {};
  qStat.forEach((q,qi) => {
    const key = q.stdCode || q.area || `기타_${qi}`;
    if(!stdMap[key]) stdMap[key] = {code:q.stdCode||'', text:q.stdText||q.area||'', area:q.area||'', qs:[]};
    stdMap[key].qs.push({...q, qi});
  });

  // 학생별 분석
  const studentStats = oxStudents.map(s => {
    const correct = items.map((_,qi) => s.marks[qi] === 1);

    const trackedScore = items.reduce((sum,item,qi) => untracked.has(qi) ? sum : sum + (correct[qi] && item.score ? item.score : 0), 0);
    const trackedPossible = items.reduce((sum,item,qi) => untracked.has(qi) ? sum : sum + (item.score||1), 0);
    const untrackedPossible = items.reduce((sum,item,qi) => untracked.has(qi) ? sum + (item.score||1) : sum, 0);
    let untrackedEarned = 0;
    if (untrackedPossible > 0) {
      const examStu = scoreMap.get(`${s.ban}/${s.no}`);
      if (examStu && typeof examStu.total === 'number') {
        untrackedEarned = Math.max(0, Math.min(untrackedPossible, examStu.total - trackedScore));
      }
    }
    const totalScore = trackedScore + untrackedEarned;
    const totalPossible = trackedPossible + untrackedPossible;

    const stdPerf = {};
    Object.entries(stdMap).forEach(([key,std]) => {
      const trackedQs = std.qs.filter(q => !untracked.has(q.qi));
      const got = trackedQs.filter(q => correct[q.qi]).length;
      const rawRate = trackedQs.length ? got/trackedQs.length : 0;
      // 우연히 맞힐 확률이 높은(선택지 적은) 문항의 정답은 증거 가치를 낮춰서
      // 강점/약점 판단에 반영 — buildSpecDraft에서 rate를 판단 기준으로 사용.
      let wSum=0, wGot=0;
      trackedQs.forEach(q => { const w=itemGuessWeight(q); wSum+=w; if(correct[q.qi]) wGot+=w; });
      const rate = wSum ? wGot/wSum : rawRate;
      stdPerf[key] = {correct:got, total:trackedQs.length, rate, rawRate};
    });

    const hardQs = qStat.filter((q,qi)=>!untracked.has(qi) && (q.adjDiff==='어려움'||q.adjDiff==='매우 어려움'));
    const hardGot = hardQs.filter(q => correct[q.qi]).length;

    const overallRate = totalPossible ? totalScore/totalPossible : 0;
    const stdRates = Object.values(stdPerf).map(p=>p.rate);
    const maxR = Math.max(...stdRates, 0), minR = Math.min(...stdRates, 1);
    const variance = stdRates.length > 1 ? maxR - minR : 0;

    let learningType = '기초보강필요형';
    if(overallRate >= 0.85)                              learningType = '우수·심화형';
    else if(overallRate >= 0.70 && variance < 0.25)     learningType = '안정·성실형';
    else if(overallRate >= 0.55 && variance >= 0.35)    learningType = '영역편차형';
    else if(overallRate >= 0.55 && hardGot >= 1)        learningType = '도전·잠재형';
    else if(overallRate >= 0.45)                         learningType = '발전가능형';

    // 난이도 가중 정답률 — 마킹된 문항은 문항별로, 마킹 안 된(서답형 등) 부분은 역산한
    // 부분점수 비율을 평균 난이도가중치로 묶어서 같이 합산한다(무시하지 않고 반영).
    const diffW = {'매우 어려움':3,'어려움':2.5,'보통':1.5,'쉬움':1,'매우 쉬움':0.8};
    let wC=0, wT=0;
    items.forEach((item,qi) => {
      if(untracked.has(qi)) return;
      if(s.marks[qi]===null||s.marks[qi]===undefined) return;
      const w=(diffW[qStat[qi].adjDiff]||1)*(item.score||1);
      wT+=w; if(s.marks[qi]===1) wC+=w;
    });
    if (untrackedPossible > 0) {
      const untrackedDiffs = items.map((item,qi)=>qi).filter(qi=>untracked.has(qi)).map(qi=>qStat[qi].adjDiff);
      const avgW = untrackedDiffs.length ? untrackedDiffs.reduce((s2,dl)=>s2+(diffW[dl]||1),0)/untrackedDiffs.length : 1;
      const w = avgW * untrackedPossible;
      wT += w; wC += w * (untrackedEarned/untrackedPossible);
    }
    const weightedRate = wT ? wC/wT*100 : overallRate*100;
    const hardRate = hardQs.length ? hardGot/hardQs.length*100 : null;

    // 문항별 상세
    const itemMarks = items.map((item,qi) => ({
      num: item.num, origNum: item.origNum, isEssay: item.isEssay||false,
      correct: s.marks[qi]===1, unknown: s.marks[qi]===null,
      diff: qStat[qi].adjDiff, area: item.area,
      stdCode: item.stdCode, stdText: item.stdText,
      obsRate: qStat[qi].obsRate, score: item.score
    }));

    return {ban:s.ban, no:s.no, name:s.name, correct, totalScore, totalPossible,
      overallRate, weightedRate, hardRate, stdPerf, hardGot, hardTotal:hardQs.length,
      learningType, itemMarks};
  });

  // 고난도 정복 순위 계산
  const hardSorted = [...studentStats].sort((a,b)=>b.hardGot-a.hardGot||(b.hardRate||0)-(a.hardRate||0));
  studentStats.forEach(s=>{ s.hardRank=hardSorted.findIndex(x=>x.ban===s.ban&&x.no===s.no)+1; });

  d.oxAnalysis = {qStat, stdMap, studentStats};
  renderAchieve(ex);
  // 학생목록도 다시 그려서 분석 버튼 표시
  if(d.students.length) renderStudentTable(d.students, ex);
}


// ══════════════════════════════════════════
//  기말고사 사전 분할점수 추정 — 시험을 치르기 전, 문항정보표(정답 없이 난이도·배점·
//  성취기준만)와 중간고사 실측 데이터를 근거로 예상 원점수 컷을 통계적으로 계산한다.
//  숫자 자체는 여기서 결정론적으로 계산하고, AI(LLM)는 그 결과를 설명하는 역할만
//  맡는다(추정 숫자를 AI가 임의로 만들어내지 않도록).
// ══════════════════════════════════════════

// 목표 등급 비율(상위% 누적) — A/E는 교사가 입력한 값, 나머지(B/C/D)는 균등 배분, I는 사용하지 않음.
function finEstimateTarget(aPct, ePct) {
  const a = aPct/100, e = ePct/100;
  const mid = Math.max(0, (1 - a - e) / 3);
  return { aTop: a, bTop: a + mid, cTop: a + mid * 2, dTop: a + mid * 3 }; // = 상위 누적비율(A/B, B/C, C/D, D/E 경계)
}

// 표준정규분포 역함수(quantile) 근사 — Acklam's algorithm.
function invNormCDF(p) {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
  const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
  const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
  const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
  const pLow = 0.02425, pHigh = 1 - pLow;
  let q, r;
  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
  } else if (p <= pHigh) {
    q = p - 0.5; r = q*q;
    return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
  } else {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
  }
}

// 표준정규분포 누적분포함수(CDF) 근사(Abramowitz & Stegun 7.1.26) — 양극화 분포 계산에 사용.
function normCDF(z) {
  const sign = z < 0 ? -1 : 1;
  const az = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * az);
  const y = 1 - (((((1.061405429*t - 1.453152027)*t) + 1.421413741)*t - 0.284496736)*t + 0.254829592)*t*Math.exp(-az*az);
  return 0.5 * (1 + sign*y);
}
// "양극화"(수준차 큰 반) 분포 — 전체 평균/표준편차는 그대로 두되, 상/하위 두 집단(각 50%)이
// 떨어져 있다고 가정한 2-성분 혼합정규분포. 분산의 70%는 두 집단 간 거리, 30%는 집단 내
// 산포로 배분한다(분산 분해: 전체분산 = 집단내분산 + 집단간분산). 시험 전이라 참고할 실측
// 분포가 없을 때만 쓰며, 정규분포 대신 교사가 선택할 수 있게 한다.
function bimodalCDF(x, mean, std, sepRatio) {
  const d = std * Math.sqrt(sepRatio);
  const sw = Math.max(std * Math.sqrt(1 - sepRatio), 0.01);
  return 0.5*normCDF((x-(mean-d))/sw) + 0.5*normCDF((x-(mean+d))/sw);
}
function bimodalInverseCutoff(targetCDF, mean, std, maxTotal, sepRatio) {
  let lo = 0, hi = maxTotal;
  for (let i = 0; i < 50; i++) {
    const mid = (lo+hi)/2;
    if (bimodalCDF(mid, mean, std, sepRatio) < targetCDF) lo = mid; else hi = mid;
  }
  return (lo+hi)/2;
}
// 분포 형태 선택(라디오 id)에 따라 목표 상위비율(topPct)에 해당하는 점수를 계산하는 공용 함수.
// 양극화 선택 시, 모의고사 가채점 분석(전체통계)에서 보여주는 "양극화지수"를 교사가 그대로
// 입력하면 그 값을 집단간분산 비율로 쓴다(비우면 기본 70%).
function distCutoff(shapeInputId, topPct, mean, std, maxTotal) {
  const shape = document.querySelector(`input[name="${shapeInputId}"]:checked`)?.value || 'normal';
  if (shape === 'bimodal') {
    const polarEl = document.getElementById(shapeInputId.replace('DistShape','PolarIndex'));
    const polarPct = parseFloat(polarEl?.value);
    const sepRatio = !isNaN(polarPct) && polarPct >= 0 && polarPct <= 100 ? polarPct/100 : 0.7;
    return bimodalInverseCutoff(1-topPct, mean, std, maxTotal, sepRatio);
  }
  return mean + invNormCDF(1-topPct) * std;
}

// 중앙값 기준 상/하위 두 집단으로 나눠 분산분해(between/total variance)로 양극화 정도를 0~100%로 계산.
// mock-exam(가채점 분석 프로그램)의 전체통계 탭과 동일한 산식 — 직전학기 참고용 계산에 사용.
function calcPolarizationIndex(scores) {
  const valid = scores.filter(v => v != null && !isNaN(v));
  const n = valid.length;
  if (n < 4) return null;
  const sorted = [...valid].sort((a,b)=>a-b);
  const median = n % 2 === 0 ? (sorted[n/2-1]+sorted[n/2])/2 : sorted[(n-1)/2];
  const mean = valid.reduce((a,b)=>a+b,0)/n;
  const totalVar = valid.reduce((s,v)=>s+(v-mean)**2,0)/n;
  if (totalVar === 0) return 0;
  const lower = valid.filter(v => v <= median), upper = valid.filter(v => v > median);
  if (!lower.length || !upper.length) return 0;
  const lowerMean = lower.reduce((a,b)=>a+b,0)/lower.length;
  const upperMean = upper.reduce((a,b)=>a+b,0)/upper.length;
  const betweenVar = (lower.length*(lowerMean-mean)**2 + upper.length*(upperMean-mean)**2) / n;
  return Math.max(0, Math.min(100, Math.round(betweenVar/totalVar*100)));
}

// 중간고사 실측 데이터로 "체감난이도(±성취기준) → 평균 정답률" 매핑을 만든다.
function buildMidDifficultyRateMap() {
  const qStat = midData.oxAnalysis?.qStat || [];
  const byDiffStd = {}, byDiff = {};
  let sum = 0, n = 0;
  qStat.forEach(q => {
    if (q.obsRate === null || q.obsRate === undefined) return;
    sum += q.obsRate; n++;
    const diffKey = q.adjDiff || q.diff || '보통';
    (byDiff[diffKey] ||= []).push(q.obsRate);
    if (q.stdCode) { const k = q.stdCode+'|'+diffKey; (byDiffStd[k] ||= []).push(q.obsRate); }
  });
  const avg = arr => arr.reduce((s,v)=>s+v,0)/arr.length;
  return {
    overall: n ? sum/n : 55,
    byDiff: Object.fromEntries(Object.entries(byDiff).map(([k,v])=>[k,avg(v)])),
    byDiffStd: Object.fromEntries(Object.entries(byDiffStd).map(([k,v])=>[k,avg(v)])),
  };
}

async function estimateFinCutoffs() {
  const resultEl = document.getElementById('finPreEstimateResult');
  const btn = document.getElementById('finPreEstimateBtn');
  if (!finData.itemData?.length) {
    alert('기말고사 문항정보표를 먼저 업로드해주세요(정답은 포함하지 마세요).');
    return;
  }
  const midW = (parseFloat(document.getElementById('synth-midW')?.value)||0)/100;
  const perfW = (parseFloat(document.getElementById('synth-perfW')?.value)||0)/100;
  const finW = (parseFloat(document.getElementById('synth-finW')?.value)||0)/100;
  if (Math.abs(midW+perfW+finW-1) > 0.02) {
    alert('상단의 "학기말 반영비율" 합이 100%가 아닙니다. 먼저 맞춰주세요.');
    return;
  }
  if (finW <= 0) {
    alert('기말고사 반영비율이 0%입니다. 상단 반영비율을 확인해주세요.');
    return;
  }
  // 중간고사 반영비율이 0%면(지필고사를 한 번만 보는 과목 등) 중간고사 데이터 없이도 계산할 수
  // 있게 한다 — 그 경우 개인별 능력 투영 없이 문항 난이도+교사 예상치 기반 모집단 분포로
  // 바로 퍼센타일 컷을 계산한다(있으면 수행평가를 능력 기준으로 대신 사용).
  const useMidAnchor = midW > 0;
  const usePerfAnchor = !useMidAnchor && perfW > 0;
  if (useMidAnchor && (!midData.oxAnalysis || !midData.students?.length)) {
    alert('중간고사 반영비율이 0%보다 큽니다. 먼저 중간고사 정오표 분석과 "▶ 분석 시작"을 완료해주세요.');
    return;
  }
  if (perfW > 0 && !perfData.students?.length) {
    alert('수행평가 반영비율이 0%보다 큽니다. 학기말 종합 기준으로 추정하려면 수행평가 탭에서 성적을 먼저 업로드해주세요.');
    return;
  }

  // 학기말 종합 성취수준은 calcSynthAchieve와 동일하게, 각 시험 자체 분할점수를 반영비율로
  // 가중합산한 절대 기준선(cAB 등)과 비교해서 정해진다 — 중간고사 분할점수(반영비율>0이면 필수)와
  // 수행평가 분할점수(반영비율>0이면 필수)를 그대로 읽어와야 정확한 역산이 가능하다.
  let mAB=0, mBC=0, mCD=0, mDE=0;
  if (useMidAnchor) {
    mAB=parseFloat(document.getElementById('mid-cutAB').value); mBC=parseFloat(document.getElementById('mid-cutBC').value);
    mCD=parseFloat(document.getElementById('mid-cutCD').value); mDE=parseFloat(document.getElementById('mid-cutDE').value);
    if ([mAB,mBC,mCD,mDE].some(isNaN)) {
      alert('중간고사 탭 "2. 예상 분할 점수"에서 A/B~D/E를 먼저 입력해주세요.');
      return;
    }
  }
  let pAB=0, pBC=0, pCD=0, pDE=0;
  if (perfW > 0) {
    pAB=parseFloat(document.getElementById('perf-cutAB').value);
    pBC=parseFloat(document.getElementById('perf-cutBC').value);
    pCD=parseFloat(document.getElementById('perf-cutCD').value);
    pDE=parseFloat(document.getElementById('perf-cutDE').value);
    if ([pAB,pBC,pCD,pDE].some(isNaN)) {
      alert('수행평가 반영비율이 0%보다 큽니다. 수행평가 탭에서 분할점수(A/B~D/E)도 먼저 입력해주세요.');
      return;
    }
  }

  const teacherMeanInput = parseFloat(document.getElementById('finEstExpectedMean')?.value);
  if (isNaN(teacherMeanInput)) {
    alert('기말고사 예상 평균 점수를 입력해주세요(필수) — 체감 난이도·학생 준비 상황 등을 고려한 선생님의 예상치이며, 문항 기반 추정과 함께 반영됩니다.');
    return;
  }
  const mockExamMeanRaw = document.getElementById('finEstMockExamMean')?.value.trim();
  const mockExamMean = mockExamMeanRaw ? parseFloat(mockExamMeanRaw) : null; // 선택 입력(모의고사 등 객관적 참고 점수, 100점 환산 기준)

  const aPct = parseFloat(document.getElementById('finEstA')?.value);
  const ePct = parseFloat(document.getElementById('finEstE')?.value);
  const targetA = isNaN(aPct) ? 23 : Math.max(0, Math.min(100, aPct));
  const targetE = isNaN(ePct) ? 10 : Math.max(0, Math.min(100, ePct));
  if (targetA + targetE > 100) {
    alert('목표 A비율 + E비율의 합이 100%를 넘을 수 없습니다.');
    return;
  }
  const target = finEstimateTarget(targetA, targetE);
  const teacherNote = document.getElementById('finEstTeacherNote')?.value.trim() || '';

  // 1) 중간고사 난이도→정답률 매핑을 기말고사 문항 구성에 적용한 "문항 기반" 예상평균 계산
  const map = buildMidDifficultyRateMap();
  const items = finData.itemData;
  let itemBasedMean = 0, maxTotal = 0;
  const itemDetails = items.map(it => {
    const diffKey = it.diff || '보통';
    const stdKey = it.stdCode ? it.stdCode+'|'+diffKey : null;
    const rate = (stdKey && map.byDiffStd[stdKey] != null) ? map.byDiffStd[stdKey]
               : (map.byDiff[diffKey] != null) ? map.byDiff[diffKey]
               : map.overall;
    const score = it.score || 1;
    itemBasedMean += (rate/100) * score;
    maxTotal += score;
    return { num: it.origNum||it.num, diff: diffKey, rate: Math.round(rate*10)/10, score, stdCode: it.stdCode||'' };
  });
  let midMean=0, midStd=0, cv=0.15;
  if (useMidAnchor) {
    const midTotals = midData.students.map(s=>s.total).filter(v=>typeof v==='number');
    midMean = midTotals.reduce((s,v)=>s+v,0)/midTotals.length;
    midStd = Math.sqrt(midTotals.reduce((s,v)=>s+(v-midMean)**2,0)/midTotals.length);
    cv = midMean > 0 ? midStd/midMean : 0.15;
  }

  // 2) 문항 기반 추정 + 교사가 입력한 예상평균을 절반씩(모의고사 평균도 입력했으면 3분의 1씩)
  //    반영해 최종 예상평균으로 사용
  const meanSignals = [itemBasedMean, teacherMeanInput];
  if (mockExamMean != null && !isNaN(mockExamMean)) meanSignals.push(mockExamMean/100*maxTotal);
  let finMean = Math.max(0, Math.min(maxTotal, meanSignals.reduce((s,v)=>s+v,0)/meanSignals.length));
  let finStd = Math.max(finMean * cv, 0.01);
  const round1 = v => Math.round(v*10)/10;
  const clampScore = v => Math.max(0, Math.min(maxTotal, v));

  // Stage 3: 중간고사 사전 추정 때 저장해둔 "예상 대비 실제 오차"(jeonggi_mid_calibration)가
  // 있으면, 이 교사/이 학급의 예측이 평소 실제와 얼마나 다른 경향이 있는지를 기말 예상에도
  // 반영한다(만점이 다르면 비율로 환산). 데이터가 없으면 그냥 넘어간다.
  let calibration = null;
  try { const raw = localStorage.getItem('jeonggi_mid_calibration'); if (raw) calibration = JSON.parse(raw); } catch(e) {}
  if (calibration && calibration.maxTotal > 0) {
    const scale = maxTotal / calibration.maxTotal;
    finMean = clampScore(finMean + calibration.meanError * scale);
    finStd = Math.max(finStd * (calibration.stdRatio || 1), 0.01);
  }

  // 3) 중간고사(또는, 중간고사가 없으면 수행평가)를 개인별 능력 기준으로 삼아 그 상대적
  //    위치(z-score)를 기말고사 예상분포에 투영해 개인별 예상 기말 점수를 만들고, 실제
  //    반영되는 점수와 합쳐 예상 학기말 종합점수를 계산한다. 중간·수행 둘 다 반영비율이
  //    0%면(기말고사 한 번만 보는 경우) 개인별 투영 없이 모집단 분포로 바로 퍼센타일 컷을 낸다.
  const perfMap = {};
  (perfData.students||[]).forEach(s=>{ perfMap[`${s.classNum}/${s.bangNo}`]=s; });
  let sims = null;
  if (useMidAnchor) {
    sims = midData.students.map(mid => {
      const z = midStd>0 ? (mid.total-midMean)/midStd : 0;
      const estFin = clampScore(finMean + z*finStd);
      let perfScore = 0;
      if (perfW > 0) {
        const perf = perfMap[`${mid.classNum}/${mid.bangNo}`];
        if (!perf) return null;
        perfScore = perf.total;
      }
      const synthTotal = mid.total*midW + perfScore*perfW + estFin*finW;
      return { estFin, synthTotal };
    }).filter(Boolean);
  } else if (usePerfAnchor) {
    const perfTotals = perfData.students.map(s=>s.total);
    const perfMean = perfTotals.reduce((s,v)=>s+v,0)/perfTotals.length;
    const perfStd = Math.sqrt(perfTotals.reduce((s,v)=>s+(v-perfMean)**2,0)/perfTotals.length);
    sims = perfData.students.map(perf => {
      const z = perfStd>0 ? (perf.total-perfMean)/perfStd : 0;
      const estFin = clampScore(finMean + z*finStd);
      const synthTotal = perf.total*perfW + estFin*finW;
      return { estFin, synthTotal };
    });
  }
  if (sims && !sims.length) { alert('시뮬레이션할 학생 데이터가 없습니다(수행평가 매칭 실패 등).'); return; }

  // 4) 목표 퍼센타일의 학기말종합 총점(cAB* 등)을 구한 뒤, calcSynthAchieve와 같은 공식으로
  //    기말고사 분할점수를 역산: cAB* = mAB*midW + pAB*perfW + fAB*finW  →  fAB = (cAB*-mAB*midW-pAB*perfW)/finW
  //    (개인별 투영이 없는 단일시험 케이스는 모집단 정규분포 percentile을 cAB* 대신 바로 쓴다.)
  const rawSolve = (mCut, pCut, cStar) => (cStar - mCut*midW - pCut*perfW) / finW;
  let synthAt;
  if (sims) {
    sims.sort((a,b)=>b.synthTotal-a.synthTotal);
    const ns = sims.length;
    synthAt = topPct => sims[Math.min(ns-1, Math.max(0, Math.round(ns*topPct)-1))].synthTotal;
  } else {
    synthAt = topPct => distCutoff('finEstDistShape', topPct, finMean, finStd, maxTotal);
  }
  const rawAB = rawSolve(mAB, pAB, synthAt(target.aTop));
  const rawBC = rawSolve(mBC, pBC, synthAt(target.bTop));
  const rawCD = rawSolve(mCD, pCD, synthAt(target.cTop));
  const rawDE = rawSolve(mDE, pDE, synthAt(target.dTop));

  // 중간/수행 자체 등급컷 간격이 기말고사 반영비율 몫보다 넓으면 역산값이 역전될 수 있다
  // (예: A/B컷이 B/C컷보다 낮게 나옴) — 클램프(0~만점 제한) 전, raw 값 단계에서 먼저
  // A/B>=B/C>=C/D>=D/E가 되도록 강제 보정한다.
  let cutsAdjusted = false;
  let abV = rawAB, bcV = rawBC, cdV = rawCD, deV = rawDE;
  if (bcV > abV) { bcV = abV; cutsAdjusted = true; }
  if (cdV > bcV) { cdV = bcV; cutsAdjusted = true; }
  if (deV > cdV) { deV = cdV; cutsAdjusted = true; }

  // 상위권 학생들이 중간·수행에서 이미 만점 근처에 몰려있는 경우(천장 효과) 등, 여러 구간의
  // raw 값이 전부 만점을 넘거나 0 밑으로 내려가면 단순히 0~만점으로만 자를 때 서로 같은 값이
  // 될 수 있다. 등급 경계는 반드시 서로 달라야 하므로, 0.1점 최소 간격을 두고 순서대로
  // 만점/0점부터 잘라낸다 — A/B부터 만점을 기준으로, 그 아래로 0.1점씩 여유를 두고 내려간다.
  const MIN_GAP = 0.1;
  const satBeforeGap = new Set([round1(Math.min(maxTotal,abV)), round1(Math.min(maxTotal,bcV)), round1(Math.min(maxTotal,cdV)), round1(Math.min(maxTotal,deV))]).size < 4;
  let abC = Math.min(maxTotal, abV);
  let bcC = Math.min(abC - MIN_GAP, bcV);
  let cdC = Math.min(bcC - MIN_GAP, cdV);
  let deC = Math.min(cdC - MIN_GAP, deV);
  const cuts = {
    AB: round1(Math.max(0, abC)),
    BC: round1(Math.max(0, bcC)),
    CD: round1(Math.max(0, cdC)),
    DE: round1(Math.max(0, deC)),
  };
  const cutValues = [cuts.AB, cuts.BC, cuts.CD, cuts.DE];
  const cutsCollapsed = satBeforeGap || new Set(cutValues).size < cutValues.length;
  const midPct = Math.round((100 - targetA - targetE) / 3 * 10) / 10;
  const weightLabel = `중간 ${Math.round(midW*100)}% · 수행 ${Math.round(perfW*100)}% · 기말 ${Math.round(finW*100)}%`;

  resultEl.innerHTML = `<div style="font-size:12px;color:#7a5c00;">📊 통계 계산 완료 — AI가 설명을 작성하는 중...</div>`;
  if (btn) btn.disabled = true;

  const summaryHtml = `
    <div class="alert alert-green" style="font-size:12.5px;">
      <strong>추정 결과(학기말 종합 기준, 반영비율 ${weightLabel})</strong><br>
      기말고사 예상평균 ${finMean.toFixed(1)}점(문항기반 ${itemBasedMean.toFixed(1)}점 + 선생님 예상 ${teacherMeanInput.toFixed(1)}점${mockExamMean!=null&&!isNaN(mockExamMean)?` + 모의고사 환산 ${(mockExamMean/100*maxTotal).toFixed(1)}점`:''}의 평균${calibration?', 중간고사 실측 오차 보정 적용':''}) · 예상표준편차 ${finStd.toFixed(1)} · 만점 ${maxTotal}점<br>
      기말고사 추천 분할점수 — A/B: <strong>${cuts.AB}</strong> · B/C: <strong>${cuts.BC}</strong> · C/D: <strong>${cuts.CD}</strong> · D/E: <strong>${cuts.DE}</strong>
      <div style="font-size:11px;color:#888;margin-top:4px;">${useMidAnchor?`중간 A/B~D/E(${mAB}/${mBC}/${mCD}/${mDE})`:'기말고사 한 번만 보는 것으로 간주(중간고사 미반영)'}${perfW>0?` · 수행 A/B~D/E(${pAB}/${pBC}/${pCD}/${pDE})`:''}를 반영비율로 가중합산한 학기말 종합 기준선이 목표 비율(상위 누적: A ${targetA}% · B/C/D 각 ${midPct}% · E ${targetE}%)에 오도록 기말고사 컷을 역산한 값입니다.</div>
      ${calibration?`<div style="font-size:11px;color:#0c447c;margin-top:4px;">📐 중간고사 사전 추정 때 저장된 실측 오차(${calibration.meanError>=0?'+':''}${calibration.meanError.toFixed(1)}점, 표준편차 비율 ${calibration.stdRatio.toFixed(2)}배)를 이 교사·이 학급의 예측 경향으로 보고 기말 예상치에 반영했습니다.</div>`:''}
      ${cutsAdjusted?`<div style="font-size:11px;color:#c47c00;font-weight:700;margin-top:4px;">⚠️ 중간·수행 자체 등급컷 간격이 넓어 역산값이 역전돼 순서를 보정했습니다(A/B≥B/C≥C/D≥D/E). 이 경우 목표 비율을 정확히 맞추기 어려울 수 있으니 중간·수행 분할점수 간격도 함께 검토해보세요.</div>`:''}
      ${cutsCollapsed?`<div style="font-size:11px;color:#c0392b;font-weight:700;margin-top:4px;">🚫 상위권 학생들이 중간·수행에서 이미 만점 근처에 몰려있어(천장 효과) 여러 등급 경계가 만점(또는 0점) 근처로 겹칠 뻔했습니다 — 등급 경계는 서로 달라야 하므로 0.1점 최소 간격만 두고 표시했습니다(참고용 계산: A/B ${round1(rawAB)}점 · B/C ${round1(rawBC)}점 · C/D ${round1(rawCD)}점, 만점 ${maxTotal}점 기준). 중간·수행 분할점수 간격을 좁히거나, 기말고사 반영비율을 높이거나, 목표 A비율을 낮춰서 다시 시도해보세요.</div>`:''}
      <div style="font-size:11px;color:#c0392b;font-weight:700;margin-top:4px;">⚠️ 통계적 추정치일 뿐입니다 — 실제 기말고사 결과로 반드시 재확인하세요.</div>
    </div>`;

  if (!getApiConfig()?.apiKey) {
    resultEl.innerHTML = summaryHtml + `<div style="font-size:11px;color:#888;margin-top:6px;">(AI 설명은 "⚙ AI 설정"에서 API 키를 등록하면 함께 표시됩니다.)</div>`;
    if (btn) btn.disabled = false;
    return;
  }

  const midDist = useMidAnchor ? ['A','B','C','D','E','I'].map(lv=>{
    const cnt = midData.students.filter(s=>s.achieve===lv).length;
    return cnt>0 ? `${lv} ${(cnt/midData.students.length*100).toFixed(1)}%` : null;
  }).filter(Boolean).join(', ') : null;
  const evidenceLines = itemDetails.map(d => `  ${d.num}번 [${d.stdCode||'-'}] 난이도:${d.diff} 배점:${d.score} 예상정답률:${d.rate}%`).join('\n');
  const prompt = `당신은 고등학교 교사의 기말고사 분할점수(성취수준 경계) 설정을 돕는 보조입니다.
목표는 "기말고사 자체"가 아니라 "학기말 종합"(중간 ${Math.round(midW*100)}% + 수행 ${Math.round(perfW*100)}% + 기말 ${Math.round(finW*100)}% 가중합) 성취수준 비율을 목표에 맞추는 것입니다. 실제 계산은 각 시험 분할점수를 반영비율로 가중합산한 기준선과 비교하는 방식입니다.
아래는 통계적으로 이미 계산된 값입니다. 이 숫자를 그대로 인용하고, 절대 다른 숫자를 새로 만들어내지 마세요.

${useMidAnchor?`[중간고사 현재 성취수준 분포] ${midDist} (평균 ${midMean.toFixed(1)}점, 표준편차 ${midStd.toFixed(1)}, 분할점수 A/B ${mAB} B/C ${mBC} C/D ${mCD} D/E ${mDE})\n`:'[중간고사] 미반영 — 기말고사를 한 번만 보는 것으로 간주\n'}${perfW>0?`[수행평가 분할점수] A/B ${pAB} B/C ${pBC} C/D ${pCD} D/E ${pDE} (반영비율 ${Math.round(perfW*100)}%)\n`:''}[기말고사 문항 구성 및 예상 정답률(중간고사 난이도-정답률 관계 적용)]
${evidenceLines}
[기말고사 예상평균] 문항 기반 추정 ${itemBasedMean.toFixed(1)}점, 선생님이 입력한 예상 ${teacherMeanInput.toFixed(1)}점${mockExamMean!=null&&!isNaN(mockExamMean)?`, 모의고사 참고 환산 ${(mockExamMean/100*maxTotal).toFixed(1)}점`:''}${calibration?`, 중간고사 사전추정 대비 실측 오차 보정(${calibration.meanError>=0?'+':''}${calibration.meanError.toFixed(1)}점) 적용`:''} → 최종 사용값 ${finMean.toFixed(1)}점(표준편차 ${finStd.toFixed(1)}점, 만점 ${maxTotal}점)
[계산된 추천 분할점수(학기말 종합 목표를 맞추기 위해 역산한 기말고사 원점수)] A/B ${cuts.AB} · B/C ${cuts.BC} · C/D ${cuts.CD} · D/E ${cuts.DE} (학기말 종합 목표 비율: A ${targetA}%, B/C/D 각 ${midPct}%, E ${targetE}%)${cutsAdjusted?' — 주의: 중간·수행 자체 등급컷 간격이 넓어 역산값 순서가 뒤집혀서 강제로 보정된 값입니다.':''}${cutsCollapsed?' — 경고: 상위권 학생들이 중간·수행에서 이미 만점 근처에 몰려있어(천장 효과) 여러 분할점수가 만점 근처에서 0.1점 최소 간격으로만 겨우 구분됩니다.':''}
${teacherNote ? `[교사가 남긴 의견] ${teacherNote}` : ''}

이 결과를 교사에게 3~4문장으로 설명해주세요: (1) 중간고사 분포와 선생님이 입력한 예상평균 대비 왜 이런 기말고사 컷이 나왔는지(예: 중간에서 A가 이미 많이 나왔으면 기말 컷이 더 엄격해진다는 점) 근거 요약, (2) 실제 기말고사 결과가 나오면 반드시 재확인해야 한다는 점, (3) 성취기준 충족도 등 정성적 판단이 병행돼야 한다는 점${teacherNote ? ', (4) 교사가 남긴 의견을 참고해서 컷을 그대로 쓸지 살짝 조정해볼지에 대한 제안(단, 계산된 숫자 자체를 새로 만들지 말고 "조금 더 낮춰/높여 잡는 것도 고려해볼 만하다" 정도로만 언급)' : ''}. 숫자는 위에서 준 값만 언급하세요.`;

  try {
    const explanation = await callLLM(prompt, 500);
    resultEl.innerHTML = summaryHtml + `<div style="margin-top:8px;padding:10px;background:#f7f8ff;border:1px solid #d0d8f0;border-radius:8px;font-size:12px;line-height:1.7;">🤖 ${(explanation||'').trim()}</div>`;
  } catch (e) {
    resultEl.innerHTML = summaryHtml + `<div style="font-size:11px;color:#c0392b;margin-top:6px;">AI 설명 생성 실패: ${describeApiError(e)}</div>`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ══════════════════════════════════════════
//  중간고사 사전 분할점수 추정 — 참고할 이전 시험이 없으므로(첫 지필고사), 문항정보표의
//  난이도 라벨에 일반적인 기준 정답률을 적용하고, 선생님 예상평균(+모의고사 평균, 선택)과
//  종합해 예상 평균/표준편차를 만든 뒤 목표 등급 비율에 맞는 원점수 컷을 정규분포로 추정한다.
//  (기말고사 추정과 달리 학기말 종합 가중합 개념은 아직 적용되지 않는다 — 중간고사 자체 추정.)
// ══════════════════════════════════════════
const GENERIC_DIFFICULTY_RATE = { '매우 쉬움': 90, '쉬움': 75, '보통': 55, '어려움': 35, '매우 어려움': 20 };
let _midPreEstimate = null; // 나중에(Stage 2) 실측 오차를 계산할 때 재사용할 수 있도록 마지막 추정 결과 보관

async function estimateMidCutoffs() {
  const resultEl = document.getElementById('midPreEstimateResult');
  const btn = document.getElementById('midPreEstimateBtn');
  if (!midData.itemData?.length) {
    alert('중간고사 문항정보표를 먼저 업로드해주세요(정답은 포함하지 마세요).');
    return;
  }
  const teacherMeanInput = parseFloat(document.getElementById('midEstExpectedMean')?.value);
  if (isNaN(teacherMeanInput)) {
    alert('중간고사 예상 평균 점수를 입력해주세요(필수) — 학생 준비 상황 등을 고려한 선생님의 예상치입니다.');
    return;
  }
  const mockExamMeanRaw = document.getElementById('midEstMockExamMean')?.value.trim();
  const mockExamMean = mockExamMeanRaw ? parseFloat(mockExamMeanRaw) : null;

  const aPct = parseFloat(document.getElementById('midEstA')?.value);
  const ePct = parseFloat(document.getElementById('midEstE')?.value);
  const targetA = isNaN(aPct) ? 23 : Math.max(0, Math.min(100, aPct));
  const targetE = isNaN(ePct) ? 10 : Math.max(0, Math.min(100, ePct));
  if (targetA + targetE > 100) {
    alert('목표 A비율 + E비율의 합이 100%를 넘을 수 없습니다.');
    return;
  }
  const target = finEstimateTarget(targetA, targetE);
  const teacherNote = document.getElementById('midEstTeacherNote')?.value.trim() || '';

  const items = midData.itemData;
  let itemBasedMean = 0, maxTotal = 0;
  const itemDetails = items.map(it => {
    const diffKey = it.diff || '보통';
    const rate = GENERIC_DIFFICULTY_RATE[diffKey] ?? 55;
    const score = it.score || 1;
    itemBasedMean += (rate/100) * score;
    maxTotal += score;
    return { num: it.origNum||it.num, diff: diffKey, rate, score, stdCode: it.stdCode||'' };
  });

  // 문항기반 추정은 "일반적인 기준 정답률"(매우쉬움90%~매우어려움20%)이라는 거친 가정일 뿐이라
  // 실측 검증에서 실제 평균(68.3점)보다 크게 낮게(약 46점) 나오는 경우가 있었다. 이걸 교사
  // 예상치와 그냥 절반씩 섞으면, 교사가 정확히 입력해도 부정확한 문항기반 추정이 절반의
  // 무게로 끌어내려버린다. 그래서 문항기반은 참고 비중만 낮게(모의고사 없으면 교사70:문항30,
  // 모의고사도 있으면 교사40:모의고사40:문항20) 준다.
  const mean = mockExamMean != null && !isNaN(mockExamMean)
    ? Math.max(0, Math.min(maxTotal, itemBasedMean*0.2 + teacherMeanInput*0.4 + (mockExamMean/100*maxTotal)*0.4))
    : Math.max(0, Math.min(maxTotal, itemBasedMean*0.3 + teacherMeanInput*0.7));
  // 참고할 실측 시험이 없어 표준편차를 가정해야 하는데, 실제 검증(59명 실측 데이터)에서
  // 변동계수 25%는 실제(36.6%)보다 너무 좁게 잡혀 A등급이 목표의 2배 넘게 나오는 문제가
  // 있었다. 32%로 올려 잡되, 교사가 표준편차를 직접 알고 있으면(작년 시험, 모의고사 등)
  // 그 값을 우선한다 — 시험/과목마다 편차가 커서 고정값 하나로는 한계가 있기 때문.
  const stdOverrideRaw = parseFloat(document.getElementById('midEstStdOverride')?.value);
  const std = !isNaN(stdOverrideRaw) && stdOverrideRaw > 0 ? stdOverrideRaw : Math.max(mean * 0.32, 0.01);

  const round1 = v => Math.round(v*10)/10;
  const clamp = v => Math.max(0, Math.min(maxTotal, round1(v)));
  const cuts = {
    AB: clamp(distCutoff('midEstDistShape', target.aTop, mean, std, maxTotal)),
    BC: clamp(distCutoff('midEstDistShape', target.bTop, mean, std, maxTotal)),
    CD: clamp(distCutoff('midEstDistShape', target.cTop, mean, std, maxTotal)),
    DE: clamp(distCutoff('midEstDistShape', target.dTop, mean, std, maxTotal)),
  };
  let cutsAdjusted = false;
  if (cuts.BC > cuts.AB) { cuts.BC = cuts.AB; cutsAdjusted = true; }
  if (cuts.CD > cuts.BC) { cuts.CD = cuts.BC; cutsAdjusted = true; }
  if (cuts.DE > cuts.CD) { cuts.DE = cuts.CD; cutsAdjusted = true; }
  const cutValues = [cuts.AB, cuts.BC, cuts.CD, cuts.DE];
  const cutsCollapsed = new Set(cutValues).size < cutValues.length;
  const midPct = Math.round((100 - targetA - targetE) / 3 * 10) / 10;

  _midPreEstimate = { mean, std, maxTotal, cuts, targetA, targetE, ts: Date.now() };
  try { localStorage.setItem('jeonggi_mid_preestimate', JSON.stringify(_midPreEstimate)); } catch(e) {}

  resultEl.innerHTML = `<div style="font-size:12px;color:#7a5c00;">📊 통계 계산 완료 — AI가 설명을 작성하는 중...</div>`;
  if (btn) btn.disabled = true;

  const summaryHtml = `
    <div class="alert alert-green" style="font-size:12.5px;">
      <strong>추정 결과</strong><br>
      중간고사 예상평균 ${mean.toFixed(1)}점(문항기반 ${itemBasedMean.toFixed(1)}점 + 선생님 예상 ${teacherMeanInput.toFixed(1)}점${mockExamMean!=null&&!isNaN(mockExamMean)?` + 모의고사 환산 ${(mockExamMean/100*maxTotal).toFixed(1)}점, 선생님·모의고사 위주로 가중`:', 선생님 예상 위주로 가중'}) · 예상표준편차 ${std.toFixed(1)}(${!isNaN(stdOverrideRaw)&&stdOverrideRaw>0?'선생님 입력값':'변동계수 32% 가정'}) · 만점 ${maxTotal}점<br>
      추천 분할점수 — A/B: <strong>${cuts.AB}</strong> · B/C: <strong>${cuts.BC}</strong> · C/D: <strong>${cuts.CD}</strong> · D/E: <strong>${cuts.DE}</strong>
      <div style="font-size:11px;color:#888;margin-top:4px;">목표 비율(상위 누적): A ${targetA}% · B/C/D 각 ${midPct}% · E ${targetE}%</div>
      ${cutsAdjusted?`<div style="font-size:11px;color:#c47c00;font-weight:700;margin-top:4px;">⚠️ 역산값 순서가 역전돼 보정했습니다(A/B≥B/C≥C/D≥D/E).</div>`:''}
      ${cutsCollapsed?`<div style="font-size:11px;color:#c0392b;font-weight:700;margin-top:4px;">🚫 추천 분할점수 중 일부가 겹칩니다 — 목표 A/E 비율을 더 벌려서 다시 시도해보세요.</div>`:''}
      <div style="font-size:11px;color:#c0392b;font-weight:700;margin-top:4px;">⚠️ 첫 시험이라 참고할 실측 데이터가 없어 불확실성이 큽니다 — 통계적 추정치일 뿐이니 반드시 재확인하세요.</div>
    </div>`;

  if (!getApiConfig()?.apiKey) {
    resultEl.innerHTML = summaryHtml + `<div style="font-size:11px;color:#888;margin-top:6px;">(AI 설명은 "⚙ AI 설정"에서 API 키를 등록하면 함께 표시됩니다.)</div>`;
    if (btn) btn.disabled = false;
    return;
  }

  const evidenceLines = itemDetails.map(d => `  ${d.num}번 [${d.stdCode||'-'}] 난이도:${d.diff} 배점:${d.score} 기준정답률:${d.rate}%`).join('\n');
  const prompt = `당신은 고등학교 교사의 중간고사 분할점수(성취수준 경계) 설정을 돕는 보조입니다.
이 학급의 첫 지필고사라 참고할 이전 시험 데이터가 없어, 일반적인 난이도-정답률 기준(매우쉬움90%~매우어려움20%)을 사용했습니다. 아래는 통계적으로 이미 계산된 값입니다. 숫자를 그대로 인용하고 새로 만들어내지 마세요.

[문항 구성 및 기준 정답률]
${evidenceLines}
[계산된 예상] 평균 ${mean.toFixed(1)}점(문항기반 ${itemBasedMean.toFixed(1)}점, 선생님 예상 ${teacherMeanInput.toFixed(1)}점${mockExamMean!=null&&!isNaN(mockExamMean)?`, 모의고사 참고 ${(mockExamMean/100*maxTotal).toFixed(1)}점`:''}), 표준편차 ${std.toFixed(1)}점, 만점 ${maxTotal}점
[계산된 추천 분할점수] A/B ${cuts.AB} · B/C ${cuts.BC} · C/D ${cuts.CD} · D/E ${cuts.DE} (목표 비율: A ${targetA}%, B/C/D 각 ${midPct}%, E ${targetE}%)${cutsAdjusted?' — 주의: 역산값 순서가 뒤집혀 보정됨':''}${cutsCollapsed?' — 경고: 일부가 겹침':''}
${teacherNote ? `[교사가 남긴 의견] ${teacherNote}` : ''}

이 결과를 교사에게 3~4문장으로 설명해주세요: (1) 첫 시험이라 불확실성이 크다는 점과 왜 이런 수치가 나왔는지 근거 요약, (2) 실제 시험 결과가 나오면 반드시 재확인해야 한다는 점, (3) 성취기준 충족도 등 정성적 판단이 병행돼야 한다는 점${teacherNote ? ', (4) 교사가 남긴 의견을 참고한 제안(단, 숫자 자체를 새로 만들지 말 것)' : ''}. 숫자는 위에서 준 값만 언급하세요.`;

  try {
    const explanation = await callLLM(prompt, 500);
    resultEl.innerHTML = summaryHtml + `<div style="margin-top:8px;padding:10px;background:#f7f8ff;border:1px solid #d0d8f0;border-radius:8px;font-size:12px;line-height:1.7;">🤖 ${(explanation||'').trim()}</div>`;
  } catch (e) {
    resultEl.innerHTML = summaryHtml + `<div style="font-size:11px;color:#c0392b;margin-top:6px;">AI 설명 생성 실패: ${describeApiError(e)}</div>`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

// Stage 2: 중간고사 사전 추정(Stage 1) 결과와 실제 분석 결과를 비교해 "예상 대비 실제 오차"를
// 계산·표시하고, 저장해둬서 Stage 3(기말고사 추정 보정)에서 재사용한다. `_midPreEstimate`는
// 새로고침하면 사라지므로 localStorage(jeonggi_mid_preestimate)에서도 찾아본다.
function checkMidEstimateAccuracy() {
  const infoEl = document.getElementById('midEstAccuracyInfo');
  if (!infoEl) return;
  let pre = _midPreEstimate;
  if (!pre) {
    try { const raw = localStorage.getItem('jeonggi_mid_preestimate'); if (raw) pre = JSON.parse(raw); } catch(e) {}
  }
  if (!pre || !midData.students?.length) { infoEl.innerHTML = ''; return; }

  const totals = midData.students.map(s=>s.total).filter(v=>typeof v==='number');
  const realMean = totals.reduce((s,v)=>s+v,0)/totals.length;
  const realStd = Math.sqrt(totals.reduce((s,v)=>s+(v-realMean)**2,0)/totals.length);
  const meanError = realMean - pre.mean;
  const stdRatio = pre.std > 0 ? realStd / pre.std : 1;

  const calibration = { estMean: pre.mean, estStd: pre.std, realMean, realStd, meanError, stdRatio, maxTotal: pre.maxTotal, ts: Date.now() };
  try { localStorage.setItem('jeonggi_mid_calibration', JSON.stringify(calibration)); } catch(e) {}

  const sign = meanError >= 0 ? '+' : '';
  infoEl.innerHTML = `<div class="alert" style="font-size:12px;background:#fdf8e1;border-color:#f0d97a;color:#7a5c00;">
    📐 <strong>사전 추정 대비 실제 결과</strong>: 예상평균 ${pre.mean.toFixed(1)}점 → 실제평균 ${realMean.toFixed(1)}점 (오차 ${sign}${meanError.toFixed(1)}점) · 예상표준편차 ${pre.std.toFixed(1)} → 실제 ${realStd.toFixed(1)}점
    <div style="font-size:11px;color:#999;margin-top:2px;">이 오차는 저장돼 기말고사 사전 추정에 참고 보정값으로 자동 반영됩니다.</div>
  </div>`;
}

