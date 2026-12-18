// ══════════════════════════════════════════
//  정기고사 성적분석 프로그램 4.0 — upload-parse.js (업로드/파싱)
// ══════════════════════════════════════════


// ── 파일 이벤트 연결 ──
// mid/fin 탭의 파일 인풋(specFileInput 등)은 render.js가 나중에 동적으로 그려 넣는
// 요소라 이 스크립트가 실행되는 시점(render.js보다 먼저 로드됨)엔 아직 DOM에 없다.
// document.getElementById로 찾아 개별 addEventListener하던 방식은 그래서 조용히
// 실패했다(클릭으로 파일선택창은 뜨지만 change 이벤트가 아무 데도 안 붙어있어 선택
// 후 반응이 없던 원인). 드롭존 드래그앤드롭과 같은 방식으로 document 레벨에서
// change도 위임해 동적으로 생기는 인풋에도 항상 동작하게 한다.
const CHANGE_REGISTRY = {};
function setupFileInputChange(inputId, handler) {
  CHANGE_REGISTRY[inputId] = handler;
}
document.addEventListener('change', e => {
  const input = e.target;
  if (!input || !input.id || !CHANGE_REGISTRY[input.id]) return;
  if (!input.files || !input.files.length) return;
  CHANGE_REGISTRY[input.id](input.files);
});
['mid','fin'].forEach(ex => {
  setupFileInputChange(ex+'-specFileInput', files => handleSpecFile(ex, files[0]));
  setupFileInputChange(ex+'-cutoffFileInput', files => handleCutoffFile(ex, files[0]));
  setupFileInputChange(ex+'-scoreFileInput', files => handleScoreFiles(ex, files));
  setupFileInputChange(ex+'-simpleFileInput', files => handleSimpleFiles(ex, files));
  setupFileInputChange(ex+'-oxFileInput', files => handleOXFile(ex, files));
});
setupFileInputChange('perf-fileInput', files => handlePerfFiles(files));
setupFileInputChange('perf-cutoffFileInput', files => handlePerfCutoffFile(files[0]));

const DROP_ZONE_REGISTRY = {};
function setupDropZone(zoneId, handler, multiple) {
  DROP_ZONE_REGISTRY[zoneId] = { handler, multiple };
}
['dragover','dragenter'].forEach(ev => document.addEventListener(ev, e => {
  const zone = e.target.closest('.drop-zone');
  if (!zone || !DROP_ZONE_REGISTRY[zone.id]) return;
  e.preventDefault(); e.stopPropagation(); zone.classList.add('drag-over');
}));
document.addEventListener('dragleave', e => {
  const zone = e.target.closest('.drop-zone');
  if (!zone || !DROP_ZONE_REGISTRY[zone.id]) return;
  e.stopPropagation(); zone.classList.remove('drag-over');
});
document.addEventListener('drop', e => {
  const zone = e.target.closest('.drop-zone');
  if (!zone || !DROP_ZONE_REGISTRY[zone.id]) return;
  e.preventDefault(); e.stopPropagation(); zone.classList.remove('drag-over');
  const { handler, multiple } = DROP_ZONE_REGISTRY[zone.id];
  const files = e.dataTransfer.files;
  if (!files || !files.length) return;
  if (multiple) handler(files); else handler(files[0]);
});
['mid','fin'].forEach(ex => {
  setupDropZone(ex+'-specDropZone', f => handleSpecFile(ex, f), false);
  setupDropZone(ex+'-oxDropZone', f => handleOXFile(ex, f), true);
  setupDropZone(ex+'-cutoffDropZone', f => handleCutoffFile(ex, f), false);
  setupDropZone(ex+'-scoreDropZone', fl => handleScoreFiles(ex, fl), true);
  setupDropZone(ex+'-simpleDropZone', fl => handleSimpleFiles(ex, fl), true);
});
setupDropZone('perf-dropZone', files => handlePerfFiles(files), true);
setupDropZone('perf-cutoffDropZone', f => handlePerfCutoffFile(f), false);

// ── 문항정보표 파싱 ──
function handleSpecFile(ex, file) {
  const d = getD(ex);
  const reader = new FileReader();
  reader.onload = e => {
    try {
      // XLSX 워크북 한 번만 파싱 후 재사용
      const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
      const sh = wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json(sh, {header:1, defval:null});
      const rawText = raw.map(r => (r||[]).map(c=>c==null?'':String(c)).join(' ')).join('\n');

      // 기본 정보 추출
      const subjMatch = rawText.match(/\(\s*(.*?)\s*\)\s*과목/); if(subjMatch) d.basicInfo.subject = subjMatch[1].trim();
      const termMatch = rawText.match(/(\d+)년도\s*(\d+)학기\s*(중간|기말)/);
      if(termMatch) { d.basicInfo.year = termMatch[1]; d.basicInfo.semester = termMatch[2]; d.basicInfo.type = termMatch[3]; }
      const teacherMatch = rawText.match(/출제자\s*.*?\s*([가-힣]{2,5})\s*\(/); if(teacherMatch) d.basicInfo.teacher = teacherMatch[1].trim();
      const scoreMatch = rawText.match(/총점\s*([\d\.]+)\s*점.*?선택형\s*([\d\.]+)\s*점\s*서답형\s*([\d\.]+)\s*점/);
      if(scoreMatch) { d.basicInfo.maxScore = parseFloat(scoreMatch[1]); d.basicInfo.choiceMax = parseFloat(scoreMatch[2]); d.basicInfo.essayMax = parseFloat(scoreMatch[3]); }
      updateInfoDisplay(ex);

      // raw 배열을 직접 전달해 이중 파싱 방지
      const items = parseItemInfoFull(raw);
      if(items && items.length) {
        d.itemData = items;
        // 문항별 배점(배점 열)이 전부 기재돼 있으면, 헤더 문구 정규식보다 이 실제
        // 배점 합계가 더 정확하므로 선택형/서답형/총점을 여기서 다시 계산해 덮어쓴다.
        if(items.every(it => it.score != null)) {
          const choiceSum = items.filter(it=>!it.isEssay).reduce((s,it)=>s+it.score, 0);
          const essaySum  = items.filter(it=>it.isEssay).reduce((s,it)=>s+it.score, 0);
          d.basicInfo.choiceMax = Math.round(choiceSum*10)/10;
          d.basicInfo.essayMax  = Math.round(essaySum*10)/10;
          d.basicInfo.maxScore  = Math.round((choiceSum+essaySum)*10)/10;
          updateInfoDisplay(ex);
        }
        el(ex,'specDropZone').classList.add('loaded'); document.getElementById(ex+'-specWrap')?.classList.add('loaded');
        el(ex,'specDropZone').querySelector('.drop-zone-text').innerHTML = `✅ ${escapeHtml(file.name)}<br><span style="font-size:11px;color:#1D9E75;">${items.length}문항 인식됨</span>`;
        renderUploadPrecheck(ex);
        if(d.oxData) analyzeOX(ex);
      } else {
        el(ex,'specDropZone').classList.add('loaded'); document.getElementById(ex+'-specWrap')?.classList.add('loaded');
        el(ex,'specDropZone').querySelector('.drop-zone-text').innerHTML = `⚠️ ${escapeHtml(file.name)}<br><span style="font-size:10px;color:#c47c00;">기본 정보만 추출됨 — 문항번호 열을 찾지 못했습니다</span>`;
      }
    } catch(err) {
      console.error('문항정보표 파싱 오류:', err);
      el(ex,'specDropZone').querySelector('.drop-zone-text').innerHTML = `❌ 오류: ${err.message||String(err)}<br><span style="font-size:10px;color:#888;">.xlsx 파일인지 확인하고 F12 콘솔도 확인해주세요</span>`;
    }
  };
  reader.readAsArrayBuffer(file);
}

// ── 분할점수 파일 파싱 ──
function handleCutoffFile(ex, file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const wb = XLSX.read(e.target.result, { type: 'array' });
      const raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header:1, defval:null });
      const badge = el(ex, 'cutoff-source-badge');

      if (ex === 'fin') {
        // 기말: 스마트 파싱 (정기시험 + 수행평가 모두 추출)
        const result = parseSmartCutoffExcelFull(raw);
        if (result.final) {
          const f = result.final;
          ['AB','BC','CD','DE'].forEach(k => { if(f[k] !== null) el(ex,'cut'+k).value = f[k]; });
          let msg = `✅ ${escapeHtml(file.name)} — 기말(정기시험) A/B: ${f.AB} | B/C: ${f.BC??'-'} | C/D: ${f.CD??'-'} | D/E: ${f.DE??'-'}`;
          if (result.suhaeng) {
            const s = result.suhaeng;
            ['AB','BC','CD','DE'].forEach(k => { if(s[k] !== null) { const el2 = document.getElementById('perf-cut'+k); if(el2) el2.value = s[k]; } });
            msg += `<br>수행평가 A/B: ${s.AB} | B/C: ${s.BC??'-'} | C/D: ${s.CD??'-'} | D/E: ${s.DE??'-'}`;
            // 반영비율 자동 설정
            if (f.weight) { document.getElementById('synth-midW').value = f.weight; document.getElementById('synth-finW').value = f.weight; }
            if (s.weight) { document.getElementById('synth-perfW').value = s.weight; if(f.weight) document.getElementById('synth-finW').value = 100 - f.weight - s.weight; }
          }
          badge.style.display = 'block';
          badge.innerHTML = `<div class="alert alert-green">${msg}</div>`;
          el(ex,'cutoffDropZone').classList.add('loaded'); document.getElementById(ex+'-cutoffWrap')?.classList.add('loaded');
          el(ex,'cutoffDropZone').querySelector('.drop-zone-text').innerHTML = `✅ ${escapeHtml(file.name)}`;
        } else {
          alert('파일에서 분할점수를 찾지 못했습니다. 수동으로 입력해주세요.');
        }
      } else {
        // 중간: 단순 숫자 스캔 (4개)
        let scores = [];
        for (let i = 0; i < Math.min(25, raw.length); i++) {
          if (!raw[i]) continue;
          for (let j = 0; j < raw[i].length; j++) {
            const val = parseFloat(raw[i][j]);
            if (!isNaN(val) && val > 1 && val < 99 && !scores.includes(val)) scores.push(val);
          }
        }
        scores.sort((a,b) => b-a); scores = scores.slice(0,4);
        if (scores.length >= 4) {
          ['AB','BC','CD','DE'].forEach((k,i) => el(ex,'cut'+k).value = scores[i]);
          badge.style.display = 'block';
          badge.innerHTML = `<div class="alert alert-green">✅ ${escapeHtml(file.name)} — A/B: ${scores[0]} | B/C: ${scores[1]} | C/D: ${scores[2]} | D/E: ${scores[3]}</div>`;
          el(ex,'cutoffDropZone').classList.add('loaded'); document.getElementById(ex+'-cutoffWrap')?.classList.add('loaded');
          el(ex,'cutoffDropZone').querySelector('.drop-zone-text').innerHTML = `✅ ${escapeHtml(file.name)}`;
        } else {
          alert('파일에서 4개의 분할점수를 찾지 못했습니다.');
        }
      }
    } catch(err) { alert('파일 읽기 오류: ' + err.message); }
  };
  reader.readAsArrayBuffer(file);
}

// ── 수행평가 분할점수 파일 파싱(전용 업로드칸) ──
// 기말고사 탭과 달리 "수행평가"라는 라벨 구분이 필요 없다(이 칸에 올리는 파일은 전부 수행평가
// 기준이므로) — parseSmartCutoffExcelFull의 결과 중 있는 쪽(suhaeng 또는 final)을 그대로 쓴다.
function handlePerfCutoffFile(file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const wb = XLSX.read(e.target.result, { type: 'array' });
      const raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header:1, defval:null });
      const badge = document.getElementById('perf-cutoff-source-badge');
      const smart = parseSmartCutoffExcelFull(raw);
      const picked = smart.suhaeng || smart.final;
      if (picked) {
        ['AB','BC','CD','DE'].forEach(k => { if(picked[k] !== null) { const el2 = document.getElementById('perf-cut'+k); if(el2) el2.value = picked[k]; } });
        let msg = `✅ ${escapeHtml(file.name)} — A/B: ${picked.AB} | B/C: ${picked.BC??'-'} | C/D: ${picked.CD??'-'} | D/E: ${picked.DE??'-'}`;
        if (picked.weight) { document.getElementById('synth-perfW').value = picked.weight; msg += ` | 반영비율 ${picked.weight}%`; }
        badge.style.display = 'block';
        badge.innerHTML = `<div class="alert alert-green">${msg}</div>`;
        const zone = document.getElementById('perf-cutoffDropZone');
        zone.classList.add('loaded');
        zone.querySelector('.drop-zone-text').innerHTML = `✅ ${escapeHtml(file.name)}`;
      } else {
        alert('파일에서 분할점수를 찾지 못했습니다. 수동으로 입력해주세요.');
      }
    } catch(err) { alert('파일 읽기 오류: ' + err.message); }
  };
  reader.readAsArrayBuffer(file);
}

function parseSmartCutoffExcelFull(raw) {
  let abCol=-1, bcCol=-1, cdCol=-1, deCol=-1, rateCol=-1, headerRow=-1;
  for (let i = 0; i < Math.min(20, raw.length); i++) {
    if (!raw[i]) continue;
    for (let j = 0; j < raw[i].length; j++) {
      const cell = String(raw[i][j]??'').replace(/\s/g,'');
      if (cell==='A/B'||cell==='A/B경계') { abCol=j; headerRow=i; }
      if (cell==='B/C'||cell==='B/C경계') bcCol=j;
      if (cell==='C/D'||cell==='C/D경계') cdCol=j;
      if ((cell==='D/E'||cell==='D/E경계') && deCol<0) deCol=j;
      if (cell.includes('반영비율')||cell==='반영비율(%)') rateCol=j;
    }
    if (abCol>=0 && bcCol>=0 && cdCol>=0) break;
  }
  const result = { final:null, suhaeng:null };
  if (abCol>=0 && headerRow>=0) {
    for (let i = headerRow+1; i < Math.min(headerRow+20, raw.length); i++) {
      if (!raw[i]) continue;
      const ab = parseFloat(raw[i][abCol]);
      if (isNaN(ab)||ab<=0||ab>100) continue;
      const bc=bcCol>=0?parseFloat(raw[i][bcCol]):NaN, cd=cdCol>=0?parseFloat(raw[i][cdCol]):NaN;
      const de=deCol>=0?parseFloat(raw[i][deCol]):NaN, rate=rateCol>=0?parseFloat(raw[i][rateCol]):NaN;
      const entry = { AB:ab, BC:!isNaN(bc)?bc:null, CD:!isNaN(cd)?cd:null, DE:!isNaN(de)?de:null, weight:!isNaN(rate)?rate:null };
      const rowText = (raw[i]||[]).map(c=>String(c??'')).join('').replace(/\s/g,'');
      if (rowText.includes('수행평가')||rowText.includes('수행')) { result.suhaeng = result.suhaeng??entry; }
      else { result.final = result.final??entry; }
    }
  }
  if (!result.final) {
    let scores=[];
    for (let i=0;i<Math.min(25,raw.length);i++) { if(!raw[i]) continue; for(let j=0;j<raw[i].length;j++) { const v=parseFloat(raw[i][j]); if(!isNaN(v)&&v>1&&v<99&&!scores.includes(v)) scores.push(v); } }
    scores.sort((a,b)=>b-a);
    if (scores.length>=4) result.final={AB:scores[0],BC:scores[1],CD:scores[2],DE:scores[3],weight:null};
  }
  return result;
}

// ── 정답률 파싱 ──
function parsePastedRate(ex) {
  const d = getD(ex);
  const text = el(ex,'ratePasteArea').value.trim();
  if (!text) { alert('정답률 데이터를 입력해주세요.'); return; }
  let questions=[];
  const fmt1 = text.match(/(\d+)\s*[:：]\s*([\d.]+)/g);
  if (fmt1) {
    questions = fmt1.map(item => { const [n,v]=item.split(/[:：]/); return {num:parseInt(n.trim()),avg:parseFloat(v.trim())}; });
  } else {
    questions = text.split(/[,\s\n\t]+/).filter(v=>v.trim()&&!isNaN(parseFloat(v))).map((val,idx)=>({num:idx+1,avg:parseFloat(val)}));
  }
  if (!questions.length) { alert('정답률을 파싱할 수 없습니다.'); return; }
  d.rateData = {questions, rooms:[]};
  el(ex,'correctRate').value = questions.map(q=>`${q.num}:${q.avg}`).join(',');
  alert(`✓ 정답률 ${questions.length}문항 인식됨`);
  renderRatePreview(ex);
}

function renderRatePreview(ex) {
  const d = getD(ex);
  if (!d.rateData?.questions?.length) return;
  el(ex,'ratePreview').style.display='block';
  el(ex,'rateTableHead').innerHTML='<th>문항</th><th>정답률</th>';
  el(ex,'rateTableBody').innerHTML = d.rateData.questions.map(q => {
    const color = q.avg<40?'#E24B4A':q.avg<70?'#BA7517':'#1D9E75';
    return `<tr><td>${q.num}번</td><td style="color:${color};font-weight:600;">${q.avg.toFixed(1)}%</td></tr>`;
  }).join('');
}

// ── 수행평가 E/I ──
function togglePerfEI() {
  const cb=document.getElementById('perf-useEI');
  document.getElementById('perf-ei-box').style.display=cb.checked?'block':'none';
}

function updatePerfUI() {
  const zone=document.getElementById('perf-dropZone');
  const tags=document.getElementById('perf-fileTag');
  const info=document.getElementById('perf-info');
  if(!perfData.files.length) { tags.innerHTML=''; zone.classList.remove('loaded'); info.style.display='none'; return; }
  zone.classList.add('loaded'); zone.closest('.dz-wrap')?.classList.add('loaded');
  tags.innerHTML=perfData.files.map(f=>`<div class="file-tag">📊 ${escapeHtml(f.name)} (${f.rows.length}명) <span class="remove" ${onAttr('click','removePerfFile',f.name)}>✕</span></div>`).join('');
  const total=perfData.students.length;
  info.style.display='block';
  info.innerHTML=`✅ 수행평가 <strong>${perfData.files.length}개 파일</strong> — 총 <strong>${total}명</strong>`;
}

function removePerfFile(name) {
  perfData.files=perfData.files.filter(f=>f.name!==name);
  perfData.students=perfData.files.flatMap(f=>f.rows);
  updatePerfUI();
}

// ── 수행평가 만점 ──
// 학기말 종합은 시험·수행 점수를 100점 기준으로 바꿔 반영비율을 곱한다. 수행평가는 파일마다 만점이
// 다르므로(강의실별 일람표 합계는 보통 반영비율과 같은 20점, 교과목별 일람표는 '영역만점 : 60' 등)
// 파일에 '영역만점'이 적혀 있으면 그 값을 쓰고, 비어 있으면 반영비율 값을 만점으로 본다.
function detectPerfMaxScore(raw) {
  for (const row of raw) {
    if (!row) continue;
    for (const c of row) {
      const m = String(c ?? '').match(/영역\s*만점\s*[:：]?\s*([\d.]+)/);
      if (m && parseFloat(m[1]) > 0) return parseFloat(m[1]);
    }
  }
  return null;
}
function setPerfMaxScore(v, fileName) {
  const inp = document.getElementById('perf-maxScore');
  if (!inp) return;
  inp.value = v;
  const note = document.getElementById('perf-maxScore-note');
  if (note) note.textContent = fileName ? `${fileName}의 '영역만점'에서 자동 입력됨` : '';
}
function getPerfMaxScore(perfW) {
  const v = parseFloat(document.getElementById('perf-maxScore')?.value);
  return v > 0 ? v : (perfW > 0 ? perfW * 100 : 100);
}

// ── 수행평가 강의실별 일람표 파서 ──
function parsePerfXlsx(raw) {
  const skip=['응시생수','총 점','평 균','총점','평균','학과','소계','합 계'];
  // 1. 헤더 행 탐색 (반/번호 + 합 계 포함)
  let headerIdx=-1, nameCol=-1, totalCol=-1;
  for(let i=0;i<raw.length;i++){
    const row=raw[i];if(!row)continue;
    const cells=row.map(c=>String(c??'').trim());
    if(cells.some(c=>c.includes('반/번호')||c==='반/번')) {
      headerIdx=i;
      cells.forEach((c,j)=>{
        if(c.includes('반/번호')||c==='반/번') {} // classNum col (col B = 1)
        if(c.includes('성명')||c==='이름') nameCol=j;
        // 강의실별 일람표는 '합 계', 나이스 '수행평가 교과목별 일람표'(영역 하나)는 '점수' 열
        if(c.includes('합 계')||c==='합계'||c.includes('총점')||c.replace(/\s/g,'')==='점수') totalCol=j;
      });
      // 반/번호는 항상 두번째 비어있지 않은 컬럼
      if(nameCol<0) { for(let j=0;j<cells.length;j++) if(cells[j].includes('성명')){nameCol=j;break;} }
      break;
    }
  }
  if(headerIdx<0) return null; // 강의실별 형식 아님

  // totalCol 못 찾았으면 행 스캔으로 위치 재검색
  if(totalCol<0) {
    const hrow=raw[headerIdx].map(c=>String(c??'').trim());
    // '합 계'는 보통 마지막 숫자 컬럼
    for(let j=hrow.length-1;j>=0;j--) {
      if(hrow[j].replace(/\s/g,'').includes('합계')||hrow[j].replace(/\s/g,'').includes('총점')) { totalCol=j; break; }
    }
  }
  // 반/번호 컬럼 찾기 (B열이 보통 index 1)
  let bangCol=1;
  raw[headerIdx].forEach((c,j)=>{ if(String(c??'').includes('반/번')) bangCol=j; });

  const rows=[];
  for(let i=headerIdx+1;i<raw.length;i++){
    const row=raw[i]; if(!row)continue;
    const classCell=String(row[bangCol]??'').trim();
    if(!classCell||skip.some(s=>classCell.startsWith(s))||!/\d/.test(classCell)) continue;
    // 반/번호 파싱 "3/5" 또는 "3-5"
    const m=classCell.match(/(\d+)\s*[\/\-]\s*(\d+)/);
    if(!m)continue;
    const classNum=m[1], bangNo=m[2];
    const name=nameCol>=0?String(row[nameCol]??'').trim():'';
    let total=totalCol>=0?parseFloat(row[totalCol]):null;
    if(isNaN(total)||total===null) continue;
    rows.push({classNum,bangNo,name,total,hasName:!!name,choice:total,essay:0,room:classNum});
  }
  return rows.length?rows:null;
}

// ── 수행평가 파일 (다중) ──
function handlePerfFiles(fileList) {
  Array.from(fileList).forEach(file => {
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const wb = XLSX.read(e.target.result, {type:'array'});
        const raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header:1, defval:null});
        let rows = parsePerfXlsx(raw);
        if (!rows) { const res = parseSimpleXlsx(raw, file.name); rows = res.rows; }
        const detectedMax = detectPerfMaxScore(raw);
        if (detectedMax) setPerfMaxScore(detectedMax, file.name);
        if (!rows||!rows.length) { alert(`${file.name}: 수행평가 데이터를 인식할 수 없습니다.`); return; }
        perfData.files = perfData.files.filter(f=>f.name!==file.name);
        perfData.files.push({name:file.name, rows});
        perfData.students = perfData.files.flatMap(f=>f.rows);
        updatePerfUI();
      } catch(err) { alert('수행평가 파일 읽기 오류: ' + err.message); }
    };
    reader.readAsArrayBuffer(file);
  });
}

// ── 나이스 성적 파일 (xlsx + html) ──
// 정오표(OX)는 문항별 O/X(정답률·성취기준 분석)에만 쓰고 점수 계산에는 관여하지 않는다
// (handleOXFile 참고) — 성적/등급 계산은 항상 이 성적파일 업로드만으로 이뤄진다.

// 여러 파일을 한 번에 올리면 FileReader가 병렬로 읽혀서 "완료되는 순서"가 파일을
// "선택한 순서"와 다를 수 있다(파일 크기 등에 따라 매번 달라짐). d.scoreFiles가 완료
// 순서대로 쌓이면, 같은 반/번호가 여러 파일에 중복으로 들어있을 때 어느 값이 먼저
// 반영되는지가 매번 바뀌는 비결정적 결과가 된다. 그래서 완료 순서와 무관하게 선택한
// 순서대로 d.scoreFiles에 반영되도록, 파일 인덱스별 슬롯에 결과를 채운 뒤 전부 끝나면
// 한 번에 합친다.
function handleScoreFiles(ex, fileList) {
  const files = Array.from(fileList);
  if (!files.length) return;
  const d = getD(ex);
  d.scoreFiles = d.scoreFiles.filter(f=>!files.some(file=>file.name===f.name));
  const slots = new Array(files.length);
  let remaining = files.length;
  const finishOne = () => {
    if (--remaining > 0) return;
    slots.forEach(entry => { if (entry) d.scoreFiles.push(entry); });
    updateScoreUI(ex,'neis');
  };
  files.forEach((file, idx) => {
    const ext = file.name.split('.').pop().toLowerCase();
    const reader = new FileReader();
    if (ext==='html'||ext==='htm') {
      reader.onload = e => {
        try {
          const rows = parseScoreHtml(e.target.result, file.name);
          if (!rows||!rows.length) alert(`${file.name}: 데이터를 인식할 수 없습니다.`);
          else slots[idx] = {name:file.name, rows};
        } catch(err) { alert(file.name+' HTML 읽기 오류: '+err.message); }
        finishOne();
      };
      reader.readAsText(file,'utf-8');
    } else {
      reader.onload = e => {
        try {
          const wb = XLSX.read(e.target.result, {type:'array'});
          const raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header:1, defval:null});
          const rows = parseNeisScoreXlsx(raw, file.name);
          slots[idx] = {name:file.name, rows};
        } catch(err) { alert(file.name+' 파일을 읽을 수 없습니다: '+err.message); }
        finishOne();
      };
      reader.readAsArrayBuffer(file);
    }
  });
}

function parseScoreHtml(htmlText, fileName) {
  const stateMatch = htmlText.match(/<script[^>]*id="__savedState__"[^>]*>([\s\S]*?)<\/script>/i);
  if (stateMatch) {
    try {
      const snap = JSON.parse(stateMatch[1]);
      // V3.0 saved file — try mid or fin students
      const key = fileName.includes('기말')||fileName.includes('fin') ? 'fin' : 'mid';
      const examSnap = snap[key] || snap;
      if (examSnap.students?.length) return examSnap.students.map(s=>({...s,hasName:!!s.name}));
      if (examSnap.scoreFilesData?.length) return examSnap.scoreFilesData.flatMap(f=>f.rows);
      if (examSnap.simpleFilesData?.length) return examSnap.simpleFilesData.flatMap(f=>f.rows);
      // Legacy V2.x
      if (snap.students?.length) return snap.students.map(s=>({...s,hasName:!!s.name}));
    } catch(e) { /* fallthrough */ }
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlText,'text/html');
  for (const table of doc.querySelectorAll('table')) {
    const rows = parseNeisHtmlTable(table);
    if (rows.length>0) return rows;
  }
  return [];
}

function parseNeisHtmlTable(table) {
  const rows=[], trs=table.querySelectorAll('tr');
  if (trs.length<2) return rows;
  let banIdx=-1,nameIdx=-1,choiceIdx=-1,essayIdx=-1,totalIdx=-1;
  const headerCells=[...trs[0].querySelectorAll('th,td')].map(el=>el.textContent.replace(/\s/g,''));
  headerCells.forEach((h,i) => {
    if (h.includes('반/번호')||(h.includes('반')&&h.includes('번호'))) banIdx=i;
    if (h==='성명'||h==='이름') nameIdx=i;
    if (h.includes('선택형')) choiceIdx=i;
    if (h.includes('서답형')) essayIdx=i;
    if ((h.includes('합계')||h.includes('총점'))&&totalIdx<0) totalIdx=i;
  });
  if (banIdx<0) return rows;
  for (let i=1;i<trs.length;i++) {
    const cells=[...trs[i].querySelectorAll('td,th')].map(el=>el.textContent.trim());
    if (!cells[banIdx]) continue;
    const bangno=cells[banIdx].replace(/\s/g,'');
    if (!bangno.match(/^\d+\/\d+$/)) continue;
    const name=nameIdx>=0?cells[nameIdx].replace(/\[.*?\]/g,'').trim():'';
    const choice=choiceIdx>=0?parseFloat(cells[choiceIdx])||0:0;
    const essay=essayIdx>=0?parseFloat(cells[essayIdx])||0:0;
    const total=totalIdx>=0?parseFloat(cells[totalIdx])||(choice+essay):choice+essay;
    const sp=bangno.split('/');
    rows.push({classNum:sp[0],bangNo:sp[1],name,choice,essay,total:Math.round(total*10)/10,room:sp[0],hasName:!!name});
  }
  return rows;
}

function parseNeisScoreXlsx(raw, fileName) {
  let roomNum='';
  for (let i=0;i<Math.min(10,raw.length);i++) {
    const m=(raw[i]||[]).map(c=>String(c??'')).join(' ').match(/(\d+)\s*강의실/);
    if (m) { roomNum=m[1]; break; }
  }
  let banIdx=-1,nameIdx=-1,choiceIdx=-1,essayIdx=-1,totalIdx=-1;
  for (let i=0;i<Math.min(20,raw.length);i++) {
    if (!raw[i]) continue;
    raw[i].forEach((val,idx) => {
      const str=String(val??'').replace(/\s/g,'');
      if (str.includes('반/번호')) banIdx=idx;
      if (str==='성명'||str==='이름') nameIdx=idx;
      if (str.includes('선택형')) choiceIdx=idx;
      if (str.includes('서답형')) essayIdx=idx;
      if (totalIdx===-1 && (str==='점수'||str==='총점'||str==='합계'||str==='성적')) totalIdx=idx;
    });
  }
  if (banIdx===-1) banIdx=1; if (nameIdx===-1) nameIdx=2;
  // 선택형/서답형 컬럼을 하나도 못 찾았는데 "점수/총점/합계" 같은 단일 점수 컬럼이 있으면
  // (예: 반/번호,성명,점수만 있는 간단한 성적파일) 그 값을 총점으로 그대로 쓴다. 그마저도
  // 못 찾을 때만 마지막 수단으로 4/5번째 열을 선택형/서답형으로 가정한다.
  const useTotalOnly = choiceIdx===-1 && essayIdx===-1 && totalIdx!==-1;
  if (!useTotalOnly) { if (choiceIdx===-1) choiceIdx=4; if (essayIdx===-1) essayIdx=5; }
  const result=[];
  for (let i=0;i<raw.length;i++) {
    if (!raw[i]) continue;
    const bangno=String(raw[i][banIdx]??'').trim();
    if (!bangno.match(/^\d+\/\d+$/)) continue;
    let cleanName=String(raw[i][nameIdx]??'').replace(/\[.*?\]/g,'').replace('학교간공동교육과정','').trim();
    if (!cleanName||['결번','결시','미인정결','인정결시'].some(s=>cleanName.includes(s))) continue;
    let choice, essay;
    if (useTotalOnly) { choice = parseFloat(raw[i][totalIdx])||0; essay = 0; }
    else { choice = parseFloat(raw[i][choiceIdx])||0; essay = parseFloat(raw[i][essayIdx])||0; }
    const sp=bangno.split('/');
    result.push({classNum:sp[0],bangNo:sp[1],name:cleanName,choice,essay,total:Math.round((choice+essay)*10)/10,room:roomNum,hasName:true});
  }
  return result;
}

// ── 간편 입력 (교과목별 일람표) ──
function handleSimpleFiles(ex, fileList) {
  Array.from(fileList).forEach(file => {
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const wb=XLSX.read(e.target.result,{type:'array'});
        const raw=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:null});
        const {rows,meta}=parseSimpleXlsx(raw,file.name);
        if (!rows||!rows.length) { alert(`${file.name}: 데이터를 인식할 수 없습니다.`); return; }
        extractMetaFromSimple(ex, raw);
        const d=getD(ex);
        d.simpleFiles=d.simpleFiles.filter(f=>f.name!==file.name);
        d.simpleFiles.push({name:file.name,rows,meta});
        updateScoreUI(ex,'simple');
        renderSimplePreview(ex,rows,meta);
      } catch(err) { alert(file.name+' 파일을 읽을 수 없습니다: '+err.message); }
    };
    reader.readAsArrayBuffer(file);
  });
}

function parseSimpleXlsx(raw, fileName) {
  let headerRow=-1,banColStart=-1;
  const classCols=[];
  for (let i=0;i<Math.min(15,raw.length);i++) {
    if (!raw[i]) continue;
    for (let j=0;j<raw[i].length;j++) {
      const cell=String(raw[i][j]??'').replace(/\s/g,'');
      if (cell.includes('반')&&(cell.includes('번호')||cell.includes('번'))) { headerRow=i; banColStart=j; break; }
    }
    if (headerRow>=0) break;
  }
  if (headerRow<0) return {rows:[],meta:{}};
  const headerCells=raw[headerRow]||[];
  for (let j=banColStart+1;j<headerCells.length;j++) {
    const num=parseInt(headerCells[j]);
    if (!isNaN(num)&&num>=1&&num<=20) classCols.push({classNum:String(num),colIdx:j});
  }
  if (!classCols.length) return {rows:[],meta:{headerRow}};
  const rows=[],skip=['응시생수','총','평균','합계','응시'];
  for (let i=headerRow+1;i<raw.length;i++) {
    if (!raw[i]) continue;
    const bangStr=String(raw[i][banColStart]??'').trim();
    const bangNum=parseInt(bangStr);
    if (isNaN(bangNum)||bangNum<1||bangNum>99||skip.some(kw=>bangStr.includes(kw))) continue;
    classCols.forEach(({classNum,colIdx}) => {
      const score=parseFloat(raw[i][colIdx]);
      if (!isNaN(score)) rows.push({classNum,bangNo:String(bangNum),name:'',choice:score,essay:0,total:Math.round(score*10)/10,room:classNum,hasName:false});
    });
  }
  return {rows,meta:{headerRow,classCols:classCols.map(c=>c.classNum)}};
}

function extractMetaFromSimple(ex, raw) {
  const d=getD(ex);
  for (let i=0;i<Math.min(8,raw.length);i++) {
    const line=(raw[i]||[]).map(c=>String(c??'')).join(' ');
    const tm=line.match(/(\d{4})학년도\s*(\d)학기/);
    if (tm&&d.basicInfo.year==='-') { d.basicInfo.year=tm[1]; d.basicInfo.semester=tm[2]; }
    const sm=line.match(/교과목\s*[:：]?\s*([^\s　]+)/);
    if (sm&&d.basicInfo.subject==='미지정') d.basicInfo.subject=sm[1].replace(/\s/g,'');
  }
  updateInfoDisplay(ex);
}

function renderSimplePreview(ex,rows,meta) {
  if (!rows||!rows.length) { el(ex,'simplePreview').style.display='none'; return; }
  el(ex,'simplePreview').style.display='block';
  const classes=[...new Set(rows.map(r=>r.classNum))].sort((a,b)=>+a-+b);
  el(ex,'simpleGridInfo').innerHTML=`✅ <strong>${rows.length}명</strong> 인식됨 | 반: ${classes.join(', ')} | <span style="color:#7a5c00;">이름 없음</span>`;
  el(ex,'simplePreviewHead').innerHTML='<th>반</th><th>번호</th><th>점수</th>';
  el(ex,'simplePreviewBody').innerHTML=rows.slice(0,10).map(r=>`<tr><td>${r.classNum}반</td><td>${r.bangNo}번</td><td>${r.total.toFixed(1)}</td></tr>`).join('')
    +(rows.length>10?`<tr><td colspan="3" style="color:#aaa;text-align:center;">... 외 ${rows.length-10}명</td></tr>`:'');
}

function removeScoreFile(ex,name) { const d=getD(ex); d.scoreFiles=d.scoreFiles.filter(f=>f.name!==name); updateScoreUI(ex,'neis'); }
function removeSimpleFile(ex,name) { const d=getD(ex); d.simpleFiles=d.simpleFiles.filter(f=>f.name!==name); updateScoreUI(ex,'simple'); renderSimplePreview(ex,d.simpleFiles.flatMap(f=>f.rows),{}); }

function updateScoreUI(ex,mode) {
  if (mode==='neis') {
    const tags=el(ex,'scoreFileTags'),zone=el(ex,'scoreDropZone'),d=getD(ex);
    if (!d.scoreFiles.length) { tags.innerHTML=''; zone.classList.remove('loaded'); return; }
    zone.classList.add('loaded'); zone.closest('.dz-wrap')?.classList.add('loaded');
    tags.innerHTML=d.scoreFiles.map(f=>`<div class="file-tag">📄 ${escapeHtml(f.name)} (${f.rows.length}명) <span class="remove" ${onAttr('click','removeScoreFile',ex,f.name)}>✕</span></div>`).join('');
  } else {
    const tags=el(ex,'simpleFileTags'),zone=el(ex,'simpleDropZone'),d=getD(ex);
    if (!d.simpleFiles.length) { tags.innerHTML=''; zone.classList.remove('loaded'); return; }
    zone.classList.add('loaded'); zone.closest('.dz-wrap')?.classList.add('loaded');
    tags.innerHTML=d.simpleFiles.map(f=>`<div class="file-tag">📊 ${escapeHtml(f.name)} (${f.rows.length}명) <span class="remove" ${onAttr('click','removeSimpleFile',ex,f.name)}>✕</span></div>`).join('');
  }
}

// ── 개별 초기화 함수 ──
function _dzReset(ex, dzId) {
  const zone = document.getElementById(ex+'-'+dzId);
  if (zone) zone.classList.remove('loaded');
  const wrap = document.getElementById(ex+'-'+dzId.replace('DropZone','Wrap'));
  if (wrap) wrap.classList.remove('loaded');
  const inp = document.getElementById(ex+'-'+dzId.replace('DropZone','FileInput'));
  if (inp) inp.value='';
}

function _clearOXInjected(ex) {
  const d=getD(ex);
  const had = d.scoreFiles.some(f=>f._fromOX);
  d.scoreFiles = d.scoreFiles.filter(f=>!f._fromOX);
  d.rateData = null;
  el(ex,'ratePasteArea').value='';
  el(ex,'correctRate').value='';
  el(ex,'ratePreview').style.display='none';
  if(had) updateScoreUI(ex,'neis');
}

function clearItemData(ex) {
  if (!confirm('문항정보표 데이터를 초기화하시겠습니까?\n정오표·자동 인식 정답률도 함께 초기화됩니다.')) return;
  const d=getD(ex);
  d.itemData=[]; d.oxData=null; d.oxAnalysis=null;
  _clearOXInjected(ex);
  _dzReset(ex,'specDropZone');
  _dzReset(ex,'oxDropZone');
  const notice=el(ex,'achieve-upload-notice'); if(notice) notice.style.display='';
  const content=el(ex,'achieve-content'); if(content) content.style.display='none';
  el(ex,'achieve-tbody').innerHTML='<tr><td colspan="4" style="color:#aaa;text-align:center;padding:20px;">분析 후 확인 가능합니다.</td></tr>';
  el(ex,'info-text').textContent='없음 (기본값: 100점 / 선택형 75점 / 서답형 25점)';
  el(ex,'status-msg').textContent='문항정보표·정오표가 초기화되었습니다.';
  renderUploadPrecheck(ex);
  setTimeout(()=>{ const m=el(ex,'status-msg'); if(m) m.textContent=''; }, 2500);
}

function clearOXData(ex) {
  if (!confirm('정오표 데이터를 초기화하시겠습니까?\n자동 인식된 정답률도 함께 제거됩니다.')) return;
  const d=getD(ex);
  d.oxData=null; d.oxAnalysis=null;
  _clearOXInjected(ex);
  _dzReset(ex,'oxDropZone');
  const notice=el(ex,'achieve-upload-notice'); if(notice) notice.style.display='';
  const content=el(ex,'achieve-content'); if(content) content.style.display='none';
  el(ex,'achieve-tbody').innerHTML='<tr><td colspan="4" style="color:#aaa;text-align:center;padding:20px;">분析 후 확인 가능합니다.</td></tr>';
  el(ex,'status-msg').textContent='정오표가 초기화되었습니다.';
  renderUploadPrecheck(ex);
  setTimeout(()=>{ const m=el(ex,'status-msg'); if(m) m.textContent=''; }, 2500);
}

function clearCutoffData(ex) {
  if (!confirm('분할점수 데이터를 초기화하시겠습니까?\n입력된 분할점수가 모두 지워집니다.')) return;
  _dzReset(ex,'cutoffDropZone');
  ['cutAB','cutBC','cutCD','cutDE','cutEI'].forEach(id=>{ const e=el(ex,id); if(e) e.value=''; });
  el(ex,'cutoff-source-badge').style.display='none';
  el(ex,'achieve-tbody').innerHTML='<tr><td colspan="4" style="color:#aaa;text-align:center;padding:20px;">분석 후 확인 가능합니다.</td></tr>';
  el(ex,'cutoff-display').innerHTML='<p style="color:#aaa;font-size:13px;">분석 후 확인 가능합니다.</p>';
  el(ex,'status-msg').textContent='분할점수가 초기화되었습니다.';
  setTimeout(()=>{ const m=el(ex,'status-msg'); if(m) m.textContent=''; }, 2500);
}

function clearScoreData(ex) {
  if (!confirm('성적 파일을 초기화하시겠습니까?')) return;
  const d=getD(ex);
  d.students=[]; d.scoreFiles=[]; d.simpleFiles=[]; d.rateData=null;
  ['scoreFileTags','simpleFileTags'].forEach(id=>{ const e=el(ex,id); if(e) e.innerHTML=''; });
  _dzReset(ex,'scoreDropZone');
  _dzReset(ex,'simpleDropZone');
  el(ex,'ratePreview').style.display='none';
  el(ex,'correctRate').value='';
  el(ex,'ratePasteArea').value='';
  el(ex,'simplePreview').style.display='none';
  el(ex,'status-msg').textContent='성적 파일이 초기화되었습니다.';
  setTimeout(()=>{ const m=el(ex,'status-msg'); if(m) m.textContent=''; }, 2500);
}

function clearData(ex) {
  const d=getD(ex);
  d.students=[]; d.scoreFiles=[]; d.simpleFiles=[]; d.rateData=null;
  d.itemData=[]; d.oxData=null; d.oxAnalysis=null;
  ['scoreFileTags','simpleFileTags'].forEach(id=>{ const e=el(ex,id); if(e) e.innerHTML=''; });
  ['scoreDropZone','simpleDropZone','specDropZone','oxDropZone','cutoffDropZone'].forEach(id=>_dzReset(ex,id));
  el(ex,'ratePreview').style.display='none';
  el(ex,'correctRate').value='';
  el(ex,'ratePasteArea').value='';
  el(ex,'status-msg').textContent='';
  el(ex,'simplePreview').style.display='none';
  el(ex,'cutoff-source-badge').style.display='none';
  ['cutAB','cutBC','cutCD','cutDE','cutEI'].forEach(id=>{ const e=el(ex,id); if(e) e.value=''; });
  el(ex,'achieve-tbody').innerHTML='<tr><td colspan="4" style="color:#aaa;text-align:center;padding:20px;">분석 후 확인 가능합니다.</td></tr>';
  el(ex,'cutoff-display').innerHTML='<p style="color:#aaa;font-size:13px;">분석 후 확인 가능합니다.</p>';
  el(ex,'info-text').textContent='없음 (기본값: 100점 / 선택형 75점 / 서답형 25점)';
  const smallNotice=el(ex,'smallclass-notice'); if(smallNotice) smallNotice.style.display='none';
  const notice=el(ex,'achieve-upload-notice'); if(notice) notice.style.display='';
  const content=el(ex,'achieve-content'); if(content) content.style.display='none';
}



// ── 모달 이벤트 ──

// ══════════════════════════════════════════
//  V4.0 성취기준 분석 모듈
// ══════════════════════════════════════════

// ── 문항정보표 전체 파싱 (NEIS 실제 형식 대응) ──────────────────
function parseItemInfoFull(bufOrRaw) {
  // raw 배열 또는 ArrayBuffer/Uint8Array 모두 수용
  let raw;
  if(Array.isArray(bufOrRaw)) {
    raw = bufOrRaw;
  } else {
    const wb = XLSX.read(bufOrRaw instanceof Uint8Array ? bufOrRaw : new Uint8Array(bufOrRaw), {type:'array'});
    const sh = wb.Sheets[wb.SheetNames[0]];
    raw = XLSX.utils.sheet_to_json(sh, {header:1, defval:null});
  }

  // ① 헤더행 탐색: '문항번호' 또는 '번호' 포함 행
  let hRow = -1;
  for(let i=0; i<Math.min(30,raw.length); i++) {
    const r = (raw[i]||[]).map(c=>String(c||'').trim());
    if(r.some(c=>c==='문항번호'||c==='번호'||c==='No'||
               (c.includes('문항')&&(c.includes('번호')||c.includes('번'))))) {
      hRow = i; break;
    }
  }
  if(hRow < 0) return null;

  const header = (raw[hRow]||[]).map(c=>String(c||'').trim());
  const col = (kw) => header.findIndex(h=>h===kw||h.includes(kw));

  // ② 주요 컬럼 인덱스
  const cNum = (() => {
    let i = header.findIndex(h=>h==='문항번호'||h==='번호'||h==='No');
    if(i<0) i = header.findIndex(h=>h.includes('문항')&&h.includes('번'));
    return i;
  })();
  const cArea  = col('내용영역');
  // 성취기준 컬럼: 코드+텍스트가 같은 셀에 있는 NEIS 형식 지원
  const cStd   = (() => {
    let i = header.findIndex(h=>h==='성취기준코드'||h==='성취기준'||h==='기준코드');
    if(i<0) i = header.findIndex(h=>h.includes('성취기준')||h.includes('기준코드'));
    return i;
  })();
  const cScore = col('배점');
  const cRate  = (() => { let i=col('정답률'); if(i<0) i=col('정답 률'); return i; })();
  const cKind  = col('문항유형');

  if(cNum < 0) return null;

  // ③ 난이도: NEIS는 '어려움/보통/쉬움' 3개 하위 컬럼에 ○ 표시
  //    다음 행(hRow+1)에서 sub-header 탐색
  const diffLabels = ['어려움','보통','쉬움'];
  let cDiffCols = [];  // [{col, label}]
  const subHeaderRow = (raw[hRow+1]||[]).map(c=>String(c||'').trim());
  diffLabels.forEach(lbl => {
    const ci = subHeaderRow.findIndex(h=>h===lbl||h.includes(lbl));
    if(ci>=0) cDiffCols.push({c:ci, label:lbl});
  });
  // sub-header 없으면 단일 '난이도' 컬럼 사용
  const cDiffSingle = cDiffCols.length ? -1 : col('난이도');

  // ④ 데이터 시작 행 (sub-header 있으면 hRow+2, 없으면 hRow+1)
  const dataStart = cDiffCols.length ? hRow+2 : hRow+1;

  // ⑤ 스킵 키워드 (섹션 구분행, 합계행 등)
  const skipKeywords = ['총합계','비율','합계','소계','page','Page'];
  const essayKeywords = ['서답형','주관식'];

  const items = [];
  let seqNum = 0;
  let isEssay = false;  // 서답형 섹션 여부

  for(let i=dataStart; i<raw.length; i++) {
    const r = raw[i]||[];
    const numVal = r[cNum];
    if(numVal === null || numVal === undefined) continue;

    const numStr = String(numVal).trim();
    // 서답형 섹션 시작 감지
    if(essayKeywords.some(k=>numStr.includes(k))) { isEssay=true; continue; }
    // 선택형 섹션 (명시적)
    if(numStr.includes('선택형')) { isEssay=false; continue; }
    // 기타 스킵 키워드
    if(skipKeywords.some(k=>numStr.includes(k))) continue;

    // 문항번호: float(1.0) 또는 integer 모두 처리
    const num = typeof numVal === 'number' ? Math.round(numVal) : parseInt(numStr);
    if(isNaN(num) || num <= 0) continue;

    seqNum++;  // 연속 순번 (정오표 열 순서와 일치)

    // 난이도 결정
    let diff = '';
    if(cDiffCols.length) {
      const found = cDiffCols.find(dc => {
        const v = String(r[dc.c]||'').trim();
        return v==='○'||v==='◎'||v==='●'||v==='✓'||v==='O'||v==='o';
      });
      if(found) diff = found.label;
    } else if(cDiffSingle>=0) {
      diff = String(r[cDiffSingle]||'').trim();
    }

    // 성취기준: '[코드]텍스트' 형식 분리
    let stdCode = '', stdText = '';
    if(cStd>=0 && r[cStd]) {
      const raw_std = String(r[cStd]).trim();
      const m = raw_std.match(/^\[([^\]]+)\]\s*(.*)/s);
      if(m) { stdCode = m[1].trim(); stdText = m[2].trim(); }
      else   { stdText = raw_std; }
    }

    items.push({
      num: seqNum,
      origNum: num,
      isEssay,               // 서답형 여부
      area:    cArea>=0 && r[cArea] ? String(r[cArea]).trim() : '',
      stdCode,
      stdText,
      diff,
      score:   cScore>=0 && r[cScore] ? parseFloat(r[cScore])||null : null,
      rate:    cRate>=0  && r[cRate]  ? parseFloat(r[cRate])||null  : null,
      kind:    cKind>=0  && r[cKind]  ? String(r[cKind]).trim()     : '',
    });
  }
  return items.length ? items : null;
}

// ── 정오표(O/X) 파싱 — NEIS 정기시험 교과목별 학생답 정오표 형식 ──
function parseOXSheet(buf) {
  const wb = XLSX.read(buf, {type:'array'});
  const sh = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json(sh, {header:1, defval:null});

  // 1) 헤더행 찾기: '반/번호' 셀이 있는 행
  let hRow = -1;
  for(let i=0; i<Math.min(25,raw.length); i++) {
    const r = (raw[i]||[]).map(c=>String(c||'').replace(/\s/g,''));
    if(r.some(c=>c==='반/번호'||c==='반번호')) { hRow=i; break; }
  }
  if(hRow < 0) return null;

  const header = raw[hRow]||[];
  const headerStr = header.map(c=>String(c||'').replace(/\s/g,''));

  // 2) 문항 컬럼 인덱스: 헤더값이 정수(1~100)인 열만
  const qCols = [];
  for(let c=0; c<header.length; c++) {
    const v = header[c];
    if(typeof v === 'number' && v === Math.floor(v) && v >= 1 && v <= 100) qCols.push(c);
  }
  if(!qCols.length) return null;

  // 3) 점수 컬럼 찾기 (선택형점수, 서답형점수, 총점)
  const cChoice = headerStr.findIndex(h=>h.includes('선택형점수')||h.includes('선택형'));
  const cEssay  = headerStr.findIndex(h=>h.includes('서답형점수')||h.includes('서답형'));
  const cTotal  = headerStr.findIndex(h=>h.includes('과목총점')||h.includes('총점'));

  // 4) 반/번호·이름 컬럼: 첫 학생행에서 'N/N' 패턴으로 탐지
  let cBanNo = -1, cName = -1;
  for(let i=hRow+1; i<Math.min(hRow+6, raw.length); i++) {
    const r = raw[i]||[];
    for(let c=0; c<r.length; c++) {
      if(cBanNo < 0 && typeof r[c]==='string' && /^\d+\/\d+$/.test(r[c].trim())) cBanNo=c;
    }
    if(cBanNo >= 0) { cName = cBanNo + 1; break; }
  }
  if(cBanNo < 0) return null;

  // 5) 학생 행 파싱
  const students = [], scores = [];
  for(let i=hRow+1; i<raw.length; i++) {
    const r = raw[i]||[];
    const bannoStr = r[cBanNo];
    if(!bannoStr || typeof bannoStr !== 'string') continue;
    const m = bannoStr.trim().match(/^(\d+)\/(\d+)$/);
    if(!m) continue;
    const ban = parseInt(m[1]), no = parseInt(m[2]);
    const name = cName>=0 ? String(r[cName]||'').trim() : '';

    // O/X marks: '.' = 정답(1), 숫자 = 오답(0)
    const marks = qCols.map(c => {
      const v = r[c];
      if(v === null || v === undefined) return null;
      if(typeof v === 'string' && v.trim() === '.') return 1;
      if(typeof v === 'number') return 0;
      if(typeof v === 'string' && /^\d+$/.test(v.trim())) return 0;
      return null;
    });

    if(marks.some(mk=>mk!==null)) students.push({ban, no, name, marks});

    // 성적 데이터 추출
    const choice = cChoice>=0 ? (parseFloat(r[cChoice])||0) : 0;
    const essay  = cEssay>=0  ? (parseFloat(r[cEssay])||0)  : 0;
    const total  = cTotal>=0  ? (parseFloat(r[cTotal])||0)   : Math.round((choice+essay)*10)/10;
    if(total > 0) {
      scores.push({
        classNum: String(ban), bangNo: String(no), name,
        choice: Math.round(choice*10)/10,
        essay:  Math.round(essay*10)/10,
        total:  Math.round(total*10)/10,
        room: String(ban), hasName: !!name
      });
    }
  }

  return students.length ? {qCount: qCols.length, students, scores} : null;
}

// ── O/X 파일 핸들러 (여러 강의실 동시 업로드) ───────────────────
function handleOXFile(ex, fileOrList) {
  const d = getD(ex);
  const files = fileOrList instanceof FileList ? Array.from(fileOrList)
              : fileOrList instanceof File      ? [fileOrList]
              : Array.from(fileOrList||[]);
  if(!files.length) return;

  const zone = el(ex,'oxDropZone');
  const notice = el(ex,'achieve-upload-notice');
  // 여러 강의실 파일을 동시에 읽으면 FileReader 완료 순서가 선택 순서와 달라질 수 있어,
  // 파일 인덱스별 슬롯에 결과를 채운 뒤 전부 끝나면 선택한 순서대로 합친다(성적파일과
  // 동일한 이유 — handleScoreFiles 참고).
  const slots = new Array(files.length);
  let loaded = 0;
  let qCount = 0;

  files.forEach((file, idx) => {
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const result = parseOXSheet(e.target.result);
        if(result) {
          slots[idx] = result.students;
          qCount = Math.max(qCount, result.qCount);
        }
      } catch(err) { console.error('정오표 파싱 오류:', file.name, err); }
      loaded++;
      if(loaded === files.length) {
        // 같은 반/번호가 여러 강의실 파일에 겹쳐 들어있으면(업로드 실수 등) 같은 학생의
        // O/X가 이중으로 집계되어 문항별 정답률이 왜곡된다 — 반/번호 기준으로 먼저 나온
        // 값만 남긴다(성적파일의 dedupeStudentsByKey와 동일한 취지).
        const seen = new Set();
        const allStudents = [];
        let dupCount = 0;
        slots.forEach(list => (list||[]).forEach(s => {
          const key = `${s.ban}/${s.no}`;
          if (seen.has(key)) { dupCount++; return; }
          seen.add(key);
          allStudents.push(s);
        }));
        if(!allStudents.length) {
          alert('정오표 형식을 인식할 수 없습니다.\n헤더에 "반/번호" 열이 있는 NEIS 정오표인지 확인하세요.');
          return;
        }
        d.oxData = { qCount, students: allStudents };
        const dupNotice = dupCount > 0 ? ` <span style="color:#c0392b;">⚠️ 파일 간 중복 반/번호 ${dupCount}건 — 먼저 나온 값만 사용됨</span>` : '';
        // 정오표는 문항별 O/X(정답률·성취기준 분석)에만 쓴다 — 점수/등급 계산에는 반영하지
        // 않는다. 정오표 파일마다 "선택형점수/서답형점수" 컬럼 형식이 제각각이라 성적파일과
        // 자동으로 합산하면 컬럼을 잘못 집어 총점이 부정확해지는(예: 두 배로 뜨는) 위험이
        // 있어서, 성적은 항상 4번의 성적파일 업로드로만 받는다.

        // 드롭존 표시 — 중복 반/번호가 있었으면(분석 완료 시 자동으로 숨는 안내문 대신)
        // 항상 보이는 드롭존 텍스트에 경고를 남긴다.
        if(zone) {
          zone.classList.add('loaded'); zone.closest('.dz-wrap')?.classList.add('loaded');
          const names = files.map(f=>escapeHtml(f.name)).join(', ');
          zone.querySelector('.drop-zone-text').innerHTML =
            `✅ ${files.length}개 파일 (${allStudents.length}명 · ${qCount}문항)<br><span style="font-size:11px;color:#666;">${names}</span>${dupNotice?`<br>${dupNotice}`:''}`;
        }

        // ── 문항별 정답률 자동 계산 ───────────────────────────
        if(allStudents.length && qCount > 0) {
          const questions = [];
          for(let qi=0; qi<qCount; qi++) {
            const marks = allStudents.map(s=>s.marks[qi]).filter(m=>m!==null);
            const avg = marks.length ? Math.round(marks.reduce((a,b)=>a+b,0)/marks.length*1000)/10 : 0;
            questions.push({num: qi+1, avg});
          }
          d.rateData = {questions, rooms:[]};
          el(ex,'ratePasteArea').value = questions.map(q=>`${q.num}:${q.avg}`).join(',');
          renderRatePreview(ex);
        }

        renderUploadPrecheck(ex);
        if(d.itemData?.length) analyzeOX(ex);
        else if(notice) notice.innerHTML = '✅ 정오표 로드됨 — 정답률 자동 반영됨(점수는 미반영). <strong>문항정보표</strong>까지 업로드하면 성취기준 분석도 시작됩니다.';
      }
    };
    reader.readAsArrayBuffer(file);
  });
}

