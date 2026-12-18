// ══════════════════════════════════════════
//  정기고사 성적분석 프로그램 4.0 — render.js (렌더링)
// ══════════════════════════════════════════


// ── 중간고사/기말고사 탭 템플릿 (중복 마크업 통합) ──
// 두 탭은 id 접두사(mid/fin)와 라벨만 다를 뿐 구조가 동일해 하나의 템플릿으로 생성한다.
// 점수파일 업로드는 두 탭 모두 나이스 HTML(.html/.htm) 업로드 + 초기화 버튼을 지원한다.
// 분할점수 안내문은 기말고사만 수행평가 반영비율 자동입력을 언급한다(handleCutoffFile의 실제 동작과 일치).
function examTabTemplate(ex) {
  const label = ex === 'mid' ? '중간고사' : '기말고사';
  const cutoffHint = ex === 'fin'
    ? '기말고사 분할점수를 입력하세요. 분할점수 파일 업로드 시 수행평가 분할점수·반영비율도 자동 입력됩니다.'
    : '중간고사 분할점수를 입력하세요.';
  return `
  <div class="sub-tabs">
    <button id="${ex}-sub-btn-input" class="sub-tab-btn active" ${onAttr('click','switchSubTab',ex,'input')}>📝 데이터 입력</button>
    <button id="${ex}-sub-btn-dashboard" class="sub-tab-btn" ${onAttr('click','switchSubTab',ex,'dashboard')}>📊 대시보드</button>
    <button id="${ex}-sub-btn-students" class="sub-tab-btn" ${onAttr('click','switchSubTab',ex,'students')}>👩‍🎓 학생 목록</button>
    <button id="${ex}-sub-btn-distribution" class="sub-tab-btn" ${onAttr('click','switchSubTab',ex,'distribution')}>📈 분포 분석</button>
    <button id="${ex}-sub-btn-achieve" class="sub-tab-btn" ${onAttr('click','switchSubTab',ex,'achieve')}>📐 성취기준 분석</button>
  </div>
  <div id="${ex}-sub-input" class="sub-tab-content active">

  <div class="alert" style="background:#e8f4fd;border-color:#90caf9;color:#1a4f6e;font-size:12px;margin-bottom:4px;">
    <strong>📋 빠른 입력 (시험 1주 후)</strong> — 정오표(O/X 현황) 파일을 올리면 정답률·성취기준 분석이 자동 처리됩니다(점수는 반영 안 됨).<br>
    <strong>📁 즉시 입력</strong> — 3번에 성적 데이터 파일을 반드시 올려주세요(등급 산출은 이 파일 기준입니다).
  </div>

  <div class="card">
    <div class="card-title">1. 기본 정보 및 배점 자동 완성</div>
    <div class="alert">문항정보표를 업로드하면 학년도·학기·과목명·배점이 자동 추출됩니다. (생략 가능)</div>
    ${ex==='fin' ? `<div class="alert" style="background:#fdeaea;border-color:#f0b4b4;color:#8a1f1f;font-weight:600;">⚠️ 아직 치르지 않은 시험입니다 — 문항정보표에 <u>정답(정답 표시 열)이 포함돼 있다면 반드시 지우고</u> 올려주세요. 아래 배점·난이도·성취기준만 쓰고, 특히 "✨ AI 사전 추정"은 외부 AI API로 문항 정보를 전송하니 정답 유출에 더 주의해야 합니다.</div>` : ''}
    <div class="small-drop-zones one">
      <div class="dz-wrap" id="${ex}-specWrap">
        <div class="drop-zone" id="${ex}-specDropZone" ${onAttr('click','clickElementById',ex+'-specFileInput')} style="padding:14px;">
          <input type="file" id="${ex}-specFileInput" accept=".xlsx,.xls">
          <div class="drop-zone-icon" style="font-size:20px;">📋</div>
          <div class="drop-zone-text">문항정보표 업로드</div>
        </div>
        <button class="dz-clear-btn" title="초기화" ${onAttrStop('click','clearItemData',ex)}>×</button>
      </div>
    </div>
    <div id="${ex}-exam-info-display" style="font-size:13px;color:#555;background:#f8f8f6;padding:12px;border-radius:8px;border:1px solid #e5e5e3;">
      <strong style="color:#1a1a1a;">인식된 정보: </strong><span id="${ex}-info-text">없음 (기본값: 100점 / 선택형 75점 / 서답형 25점)</span>
    </div>
    <div id="${ex}-upload-precheck" style="display:none;"></div>
    <div style="margin-top:8px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
      <span style="font-size:12px;color:#888;">직접 입력:</span>
      <label style="font-size:12px;color:#555;">총점 <input type="number" id="${ex}-manual-maxScore" placeholder="100" style="width:60px;padding:3px 6px;border:1px solid #ccc;border-radius:4px;font-size:12px;"></label>
      <label style="font-size:12px;color:#555;">선택형 <input type="number" id="${ex}-manual-choiceMax" placeholder="75" style="width:60px;padding:3px 6px;border:1px solid #ccc;border-radius:4px;font-size:12px;"></label>
      <label style="font-size:12px;color:#555;">서답형 <input type="number" id="${ex}-manual-essayMax" placeholder="25" style="width:60px;padding:3px 6px;border:1px solid #ccc;border-radius:4px;font-size:12px;"></label>
      <button class="btn" style="padding:4px 12px;font-size:12px;" ${onAttr('click','applyManualInfo',ex)}>적용</button>
    </div>
  </div>

  <div class="card">
    <div class="card-title">
      2. ${label} 예상 분할 점수 (성취수준 경계)
      <label style="font-size:12px;font-weight:normal;cursor:pointer;color:#3266ad;">
        <input type="checkbox" id="${ex}-useEI" ${onAttr('change','toggleEI',ex)}> E / I 구간 사용
      </label>
    </div>
    <div class="alert alert-yellow" style="font-size:11px;margin-bottom:10px;">${cutoffHint}</div>
    ${ex==='mid' ? `
    <div style="border:1px solid #d8cef0;border-radius:10px;padding:14px;background:#faf8ff;margin-bottom:14px;">
      <div style="font-weight:700;color:#5B3FA0;margin-bottom:6px;font-size:13px;">✨ 중간고사 사전 분할점수 추정 (시험 전)</div>
      <div style="font-size:11.5px;color:#666;margin-bottom:8px;line-height:1.6;">
        첫 시험이라 참고할 이전 시험 데이터가 없으므로, 문항정보표(정답 없이 난이도·배점·성취기준만)의 난이도 라벨에 일반적인 기준 정답률(매우쉬움90%·쉬움75%·보통55%·어려움35%·매우어려움20%)을 적용하고,
        선생님이 입력한 예상 평균(+모의고사 평균이 있으면 함께)과 종합해 예상 평균/표준편차를 계산한 뒤, 목표 등급 비율에 맞는 원점수 컷을 정규분포로 추정합니다.
        <strong>숫자는 통계 계산 결과이고, AI는 근거 설명만 답니다.</strong> 추정값은 참고용이며 아래 입력칸에는 자동으로 채워지지 않습니다 — 확인 후 직접 입력하세요.
      </div>
      <div class="alert" style="background:#fdeaea;border-color:#f0b4b4;color:#8a1f1f;font-weight:600;">⚠️ 아직 치르지 않은 시험입니다 — 문항정보표에 <u>정답(정답 표시 열)이 포함돼 있다면 반드시 지우고</u> 올려주세요. 이 기능은 외부 AI API로 문항 정보를 전송하니 정답 유출에 더 주의해야 합니다.</div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
        <span style="font-size:11.5px;color:#555;">목표 등급비율:</span>
        <label style="font-size:11.5px;color:#555;">목표 A비율 <input type="number" id="midEstA" value="23" min="0" max="100" step="1" style="width:48px;padding:2px 4px;border:1px solid #ccc;border-radius:4px;font-size:11.5px;">%</label>
        <label style="font-size:11.5px;color:#555;">목표 E비율 <input type="number" id="midEstE" value="10" min="0" max="100" step="1" style="width:48px;padding:2px 4px;border:1px solid #ccc;border-radius:4px;font-size:11.5px;">%</label>
        <span style="font-size:10.5px;color:#999;">(B/C/D는 나머지를 균등 배분, I는 사용 안 함)</span>
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
        <label style="font-size:11.5px;color:#555;">중간고사 예상 평균(필수) <input type="number" id="midEstExpectedMean" placeholder="예: 65" style="width:64px;padding:2px 4px;border:1px solid #ccc;border-radius:4px;font-size:11.5px;">점</label>
        <label style="font-size:11.5px;color:#555;">모의고사 참고 평균(선택, 100점 환산) <input type="number" id="midEstMockExamMean" placeholder="예: 62" style="width:64px;padding:2px 4px;border:1px solid #ccc;border-radius:4px;font-size:11.5px;">점</label>
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
        <label style="font-size:11.5px;color:#555;">예상 표준편차(선택) <input type="number" id="midEstStdOverride" placeholder="비우면 변동계수 32% 가정" style="width:80px;padding:2px 4px;border:1px solid #ccc;border-radius:4px;font-size:11.5px;">점</label>
        <span style="font-size:10.5px;color:#999;">— 선택과목처럼 학생 수준 편차가 크면 40점 이상까지도 흔합니다. 작년 같은 시험이나 모의고사 표준편차를 아신다면 직접 입력해주세요.</span>
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:4px;">
        <button type="button" class="btn" ${onAttr('click','loadRefExamJson','mid')} style="font-size:11px;padding:3px 10px;border-color:#5B3FA0;color:#5B3FA0;">📂 직전학기 JSON 참고</button>
        <span style="font-size:10.5px;color:#999;">— 직전학기에 "💾 JSON 저장"으로 내려받아둔 파일을 올리면 표준편차·양극화지수 참고 수치만 보여줍니다(자동 반영 안 됨).</span>
      </div>
      <div id="midEstRefInfo" style="margin-bottom:8px;"></div>
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:8px;">
        <span style="font-size:11.5px;color:#555;">예상 점수 분포 형태(가르치시는 반 기준으로 선택):</span>
        <label style="font-size:11.5px;color:#555;cursor:pointer;"><input type="radio" name="midEstDistShape" value="normal" checked> 정규분포(고르게 퍼짐)</label>
        <label style="font-size:11.5px;color:#555;cursor:pointer;"><input type="radio" name="midEstDistShape" value="bimodal"> 양극화(상/하위 두 집단으로 갈림)</label>
        <label style="font-size:11.5px;color:#555;">양극화지수(선택) <input type="number" id="midEstPolarIndex" placeholder="비우면 70%" min="0" max="100" style="width:52px;padding:2px 4px;border:1px solid #ccc;border-radius:4px;font-size:11.5px;">% <span style="font-size:10px;color:#999;">(모의고사 가채점 분석 → 전체통계 하단 숫자 그대로 입력)</span></label>
      </div>
      <textarea id="midEstTeacherNote" placeholder="교사 의견(선택) — 예: 작년보다 준비를 잘 시킨 것 같다 / 새로 온 학생이 많아 수준을 가늠하기 어렵다 등. AI가 추정 설명에 참고합니다(숫자 자체를 바꾸진 않습니다)." style="width:100%;min-height:44px;font-size:11.5px;font-family:inherit;padding:6px 8px;border:1px solid #ccc;border-radius:6px;box-sizing:border-box;resize:vertical;margin-bottom:8px;"></textarea>
      <button class="btn" id="midPreEstimateBtn" ${onAttr('click','estimateMidCutoffs')} style="font-size:12px;padding:6px 12px;background:linear-gradient(135deg,#5B6EE1,#3F4EAD);color:#fff;border:none;">✨ AI 사전 추정 실행</button>
      <div style="font-size:11px;color:#c0392b;font-weight:700;margin-top:6px;">⚠️ 이 값은 통계적 추정치일 뿐입니다. 실제 중간고사 결과가 나오면 반드시 다시 확인하세요.</div>
      <div id="midPreEstimateResult" style="margin-top:10px;"></div>
      <div id="midEstAccuracyInfo" style="margin-top:8px;"></div>
    </div>` : ''}
    ${ex==='fin' ? `
    <div style="border:1px solid #d8cef0;border-radius:10px;padding:14px;background:#faf8ff;margin-bottom:14px;">
      <div style="font-weight:700;color:#5B3FA0;margin-bottom:6px;font-size:13px;">✨ 기말고사 사전 분할점수 추정 (시험 전)</div>
      <div style="font-size:11.5px;color:#666;margin-bottom:8px;line-height:1.6;">
        이 추정은 <strong>기말고사 자체가 아니라 "학기말 종합"(상단 반영비율로 중간+수행+기말을 합친 점수) 기준 목표 등급비율을 맞추기 위한 기말고사 컷</strong>을 계산합니다.
        예를 들어 중간고사에서 A가 이미 목표보다 많이 나왔다면, 기말고사 컷을 더 엄격하게 잡아야 학기말 종합 A비율이 목표에 맞춰집니다.
        중간고사의 "난이도 ↔ 실제 정답률" 관계와 학생별 성적 수준을 기말고사 문항정보표(정답 없이 난이도·배점·성취기준만)에 그대로 투영해 학생별 예상 기말 점수를 추정하고,
        상단 반영비율로 학생별 예상 학기말 종합점수를 계산해 목표 등급 비율에 해당하는 기말고사 원점수를 역산합니다. <strong>숫자는 통계 계산 결과이고, AI는 근거 설명만 답니다.</strong>
        추정값은 참고용이며 아래 입력칸에는 자동으로 채워지지 않습니다 — 확인 후 직접 입력하세요.
      </div>
      <div id="finEstMidDistInfo" style="font-size:11.5px;color:#0c447c;background:#e8f4fd;border:1px solid #b8dcf5;border-radius:6px;padding:8px 10px;margin-bottom:8px;">중간고사 데이터를 먼저 분석하면 여기에 현재 성취수준 분포가 표시됩니다.</div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
        <span style="font-size:11.5px;color:#555;">학기말 반영비율(상단 바): <strong id="finEstWeightPreview">-</strong></span>
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
        <span style="font-size:11.5px;color:#555;">목표(학기말 종합) 등급비율:</span>
        <label style="font-size:11.5px;color:#555;">목표 A비율 <input type="number" id="finEstA" value="23" min="0" max="100" step="1" style="width:48px;padding:2px 4px;border:1px solid #ccc;border-radius:4px;font-size:11.5px;">%</label>
        <label style="font-size:11.5px;color:#555;">목표 E비율 <input type="number" id="finEstE" value="10" min="0" max="100" step="1" style="width:48px;padding:2px 4px;border:1px solid #ccc;border-radius:4px;font-size:11.5px;">%</label>
        <span style="font-size:10.5px;color:#999;">(B/C/D는 나머지를 균등 배분, I는 사용 안 함)</span>
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
        <label style="font-size:11.5px;color:#555;">기말고사 예상 평균(필수) <input type="number" id="finEstExpectedMean" placeholder="예: 65" style="width:64px;padding:2px 4px;border:1px solid #ccc;border-radius:4px;font-size:11.5px;">점</label>
        <label style="font-size:11.5px;color:#555;">모의고사 참고 평균(선택, 100점 환산) <input type="number" id="finEstMockExamMean" placeholder="예: 62" style="width:64px;padding:2px 4px;border:1px solid #ccc;border-radius:4px;font-size:11.5px;">점</label>
        <span style="font-size:10.5px;color:#999;">— 중간고사가 없는(반영비율 0%) 경우에도 이 값들로 계산됩니다.</span>
      </div>
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:8px;">
        <span style="font-size:11.5px;color:#555;">예상 점수 분포 형태(중간고사 반영비율이 0%일 때만 사용됨):</span>
        <label style="font-size:11.5px;color:#555;cursor:pointer;"><input type="radio" name="finEstDistShape" value="normal" checked> 정규분포(고르게 퍼짐)</label>
        <label style="font-size:11.5px;color:#555;cursor:pointer;"><input type="radio" name="finEstDistShape" value="bimodal"> 양극화(상/하위 두 집단으로 갈림)</label>
        <label style="font-size:11.5px;color:#555;">양극화지수(선택) <input type="number" id="finEstPolarIndex" placeholder="비우면 70%" min="0" max="100" style="width:52px;padding:2px 4px;border:1px solid #ccc;border-radius:4px;font-size:11.5px;">% <span style="font-size:10px;color:#999;">(모의고사 가채점 분석 → 전체통계 하단 숫자 그대로 입력)</span></label>
      </div>
      <textarea id="finEstTeacherNote" placeholder="교사 의견(선택) — 예: 중간고사보다 학생들이 더 열심히 공부한 것 같다 / 이번엔 좀 더 어렵게 출제했다 / 반 분위기가 안 좋아졌다 등. AI가 추정 설명에 참고합니다(숫자 자체를 바꾸진 않습니다)." style="width:100%;min-height:44px;font-size:11.5px;font-family:inherit;padding:6px 8px;border:1px solid #ccc;border-radius:6px;box-sizing:border-box;resize:vertical;margin-bottom:8px;"></textarea>
      <button class="btn" id="finPreEstimateBtn" ${onAttr('click','estimateFinCutoffs')} style="font-size:12px;padding:6px 12px;background:linear-gradient(135deg,#5B6EE1,#3F4EAD);color:#fff;border:none;">✨ AI 사전 추정 실행</button>
      <div style="font-size:11px;color:#c0392b;font-weight:700;margin-top:6px;">⚠️ 이 값은 통계적 추정치일 뿐입니다. 실제 기말고사 결과가 나오면 반드시 다시 확인하고, 성취기준 충족도 등을 반영해 교사가 최종 결정하세요.</div>
      <div id="finPreEstimateResult" style="margin-top:10px;"></div>
    </div>` : ''}
    <div class="small-drop-zones one">
      <div class="dz-wrap" id="${ex}-cutoffWrap">
        <div class="drop-zone" id="${ex}-cutoffDropZone" ${onAttr('click','clickElementById',ex+'-cutoffFileInput')} style="padding:14px;">
          <input type="file" id="${ex}-cutoffFileInput" accept=".xlsx,.xls">
          <div class="drop-zone-icon" style="font-size:20px;">🎯</div>
          <div class="drop-zone-text">예상추정분할점수조회 업로드 <span style="background:#888;color:#fff;font-size:10px;padding:1px 6px;border-radius:8px;">선택</span><br>
            <span style="color:#888;font-size:10px;">올리면 아래 A/B~D/E 칸이 자동으로 채워집니다 · 없으면 직접 입력</span></div>
        </div>
        <button class="dz-clear-btn" title="초기화" ${onAttrStop('click','clearCutoffData',ex)}>×</button>
      </div>
    </div>
    <div id="${ex}-cutoff-source-badge" style="display:none;"></div>
    <div class="cutoff-grid" id="${ex}-cutoff-grid-container">
      <div class="cutoff-item"><div class="label">A / B 경계</div><input type="number" id="${ex}-cutAB" step="0.01"></div>
      <div class="cutoff-item"><div class="label">B / C 경계</div><input type="number" id="${ex}-cutBC" step="0.01"></div>
      <div class="cutoff-item"><div class="label">C / D 경계</div><input type="number" id="${ex}-cutCD" step="0.01"></div>
      <div class="cutoff-item"><div class="label">D / E 경계</div><input type="number" id="${ex}-cutDE" step="0.01"></div>
      <div class="cutoff-item" id="${ex}-ei-cutoff-box" style="display:none;background:#fbeaf0;border:1px solid #f1bacd;"><div class="label" style="color:#72243e;">E / I 경계</div><input type="number" id="${ex}-cutEI" step="0.01"></div>
    </div>
  </div>

  <div class="card">
    <div class="card-title">3. 📁 학생 성적 데이터 입력 (성적파일·정오표) <span style="background:#1D9E75;color:#fff;font-size:10px;padding:1px 6px;border-radius:8px;font-weight:normal;">시험 직후 가능</span></div>
    <div class="mode-tabs">
      <button class="mode-tab-btn active" ${onAttr('click','switchScoreMode',ex,'neis','@@this@@')}>
        📂 나이스 형식 업로드
        <div style="font-size:11px;font-weight:400;margin-top:2px;opacity:0.8;">엑셀(.xlsx) 또는 나이스 HTML 파일을 업로드하세요.</div>
      </button>
      <button class="mode-tab-btn" ${onAttr('click','switchScoreMode',ex,'simple','@@this@@')}>
        📊 간편 입력 (교과목별 일람표)
        <div style="font-size:11px;font-weight:400;margin-top:2px;opacity:0.8;">반·번호·점수만 있는 엑셀</div>
      </button>
    </div>
    <div id="${ex}-mode-neis" class="mode-content active">
      <div class="section-label" style="margin:4px 0 6px;">📂 성적파일 — 등급·성취수준 산출 기준</div>
      <div class="alert">나이스 [지필평가 성적관리]에서 내려받은 파일을 업로드하세요. 여러 파일 동시 선택 가능.</div>
      <div class="dz-wrap" id="${ex}-scoreWrap">
        <div class="drop-zone" id="${ex}-scoreDropZone" ${onAttr('click','clickElementById',ex+'-scoreFileInput')} style="padding:14px;">
          <input type="file" id="${ex}-scoreFileInput" accept=".xlsx,.xls,.html,.htm" multiple>
          <div class="drop-zone-icon" style="font-size:20px;">📂</div>
          <div class="drop-zone-text">성적 파일을 클릭하거나 여기에 끌어다 놓으세요</div>
          <div id="${ex}-scoreFileTags" style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;"></div>
        </div>
        <button class="dz-clear-btn" title="초기화" ${onAttrStop('click','clearScoreData',ex)}>×</button>
      </div>
    </div>
    <div id="${ex}-mode-simple" class="mode-content">
      <div class="alert alert-yellow">⚠️ <strong>이름 없는 간편 형식</strong> — 나이스 [지필평가 교과목별 일람표] 스타일. 헤더행에 <code>반/번호</code> 셀 포함.</div>
      <div class="drop-zone" id="${ex}-simpleDropZone" ${onAttr('click','clickElementById',ex+'-simpleFileInput')} style="padding:14px;">
        <input type="file" id="${ex}-simpleFileInput" accept=".xlsx,.xls" multiple>
        <div class="drop-zone-icon" style="font-size:20px;">📊</div>
        <div class="drop-zone-text">교과목별 일람표 엑셀 파일을 클릭하거나 여기에 끌어다 놓으세요</div>
        <div id="${ex}-simpleFileTags" style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;"></div>
      </div>
      <div id="${ex}-simplePreview" style="display:none;margin-top:12px;">
        <div class="simple-grid-info" id="${ex}-simpleGridInfo"></div>
        <div class="student-table-wrap"><table class="student-table"><thead><tr id="${ex}-simplePreviewHead"></tr></thead><tbody id="${ex}-simplePreviewBody"></tbody></table></div>
      </div>
    </div>
    <div class="section-label" style="margin:16px 0 6px;">📊 정오표(O/X 현황) — 성취기준별 정답률 분석용</div>
    <div class="small-drop-zones one">
      <div class="dz-wrap" id="${ex}-oxWrap">
        <div class="drop-zone" id="${ex}-oxDropZone" ${onAttr('click','clickElementById',ex+'-oxFileInput')} style="padding:14px;">
          <input type="file" id="${ex}-oxFileInput" accept=".xlsx,.xls" multiple>
          <div class="drop-zone-icon" style="font-size:20px;">📊</div>
          <div class="drop-zone-text" style="font-size:12px;">
            정오표(O/X 현황) 업로드 <span style="background:#9c27b0;color:#fff;font-size:10px;padding:1px 6px;border-radius:8px;">시험 1주 후</span><br>
            <span style="color:#9c27b0;font-size:10px;">여러 강의실 동시 선택 가능 · 정답률+성취기준 분석용(점수는 미반영, 위 성적파일이 등급 기준)</span>
          </div>
        </div>
        <button class="dz-clear-btn" title="초기화" ${onAttrStop('click','clearOXData',ex)}>×</button>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="card-title">4. 📊 문항별 정답률 <span style="font-size:11px;font-weight:normal;color:#888;">정오표·성적파일을 올리면 자동으로 채워짐 · 없으면 붙여넣기</span></div>
    <textarea id="${ex}-ratePasteArea" placeholder="예시 1: 84.7, 88.1, 86.2, 88.1, 67.6&#10;예시 2: 1:84.7 2:88.1 3:86.2&#10;예시 3: 엑셀에서 복사한 데이터 (탭/엔터로 분리)"></textarea>
    <div class="btn-row" style="margin-top:10px;">
      <button class="btn btn-primary" style="padding:7px 16px;font-size:12px;" ${onAttr('click','parsePastedRate',ex)}>정답률 적용</button>
      <span style="font-size:11px;color:#888;">쉼표·탭·엔터로 분리된 숫자 또는 1:84.7 형식 지원</span>
    </div>
    <div id="${ex}-ratePreview" style="margin-top:12px;display:none;">
      <div class="section-label" style="margin-bottom:6px;">인식된 정답률</div>
      <div style="overflow-x:auto;"><table class="student-table"><thead><tr id="${ex}-rateTableHead"></tr></thead><tbody id="${ex}-rateTableBody"></tbody></table></div>
    </div>
    <input type="hidden" id="${ex}-correctRate" value="">
    <div class="btn-row" style="margin-top:16px;">
      <button class="btn btn-primary" style="font-size:15px;padding:12px 24px;" ${onAttr('click','analyzeExam',ex)}>▶ 분석 시작</button>
      <button class="btn btn-danger" ${onAttr('click','clearData',ex)}>데이터 초기화</button>
      <button class="btn" ${onAttr('click','saveExamJson',ex)} style="border-color:#1D9E75;color:#1D9E75;" title="이 탭(${ex==='mid'?'중간고사':'기말고사'}) 데이터만 .json 파일로 따로 저장합니다(수행평가·반영비율 제외). 특정 시험만 보관·공유하거나 다른 학기에서 참고용으로 재사용할 때 씁니다.">💾 JSON 저장</button>
      <button class="btn" ${onAttr('click','loadExamJson',ex)} style="border-color:#1D9E75;color:#1D9E75;" title="'JSON 저장'으로 만든 .json 파일을 이 탭에 불러옵니다(HTML 파일은 읽을 수 없습니다).">📂 JSON 불러오기</button>
      <span id="${ex}-status-msg"></span>
    </div>
    <div style="font-size:11px;color:#888;margin-top:6px;">
      💾 화면 맨 위의 <strong>💾 Save</strong>(현재 상태 저장)는 중간·기말·수행평가·반영비율 전체를 한 파일(.html)에 백업합니다 — 전체를 통째로 이어서 작업할 때.
      &nbsp;|&nbsp; 📂 <strong>JSON 저장</strong>: 이 시험 하나만 .json으로 따로 저장 — 특정 시험만 보관·공유하거나 다른 학기 참고용으로 쓸 때.
    </div>
  </div>
  </div>
  <div id="${ex}-sub-dashboard" class="sub-tab-content">
  <div style="display:flex;gap:10px;align-items:center;margin-bottom:16px;flex-wrap:wrap;">
    <div class="info-bar" id="${ex}-info-bar">분석 결과가 여기에 표시됩니다.</div>
    <button class="btn" ${onAttr('click','exportCSV',ex,'dashboard')} style="border-color:#1D9E75;color:#1D9E75;font-weight:600;">📥 대시보드 CSV</button>
    <button class="btn" id="${ex}-aiReviewBtn" ${onAttr('click','generateExamOverallReview',ex)} style="border-color:#5B3FA0;color:#5B3FA0;font-weight:600;">🤖 AI 총평</button>
    <button class="btn" id="${ex}-saveHistoryBtn" ${onAttr('click','saveExamToHistory',ex)} style="border-color:#3266ad;color:#3266ad;font-weight:600;">🗂️ 히스토리에 저장</button>
  </div>
  <div id="${ex}-smallclass-notice" style="display:none;" class="alert alert-yellow">⚠️ 응시 인원이 13명 미만인 소인수 과목입니다. 상대평가 등급 산출 방식(교육부 지침)상 1등급이 나오지 않을 수 있으며, 등급은 참고용으로만 활용하세요.</div>
  <div id="${ex}-aiReviewResult" style="margin-bottom:16px;"></div>
  <div class="metric-grid" id="${ex}-metric-cards"></div>
  <div class="two-col">
    <div class="card"><div class="card-title">등급 분포 <span class="grade-system-label" style="font-size:12px;font-weight:normal;color:#888;">(5등급제)</span></div><div id="${ex}-grade-bars"></div></div>
    <div class="card"><div class="card-title">성취수준 분포</div><div id="${ex}-achieve-bars"></div></div>
  </div>
  <div class="card">
    <div class="card-title">점수 구간별 인원 분포</div>
    <div class="chart-wrap" style="height:220px;"><canvas id="${ex}-histChart"></canvas></div>
  </div>
  <div class="card">
    <div class="card-title">강의실별 분석</div>
    <div id="${ex}-room-analysis" style="display:none;">
      <div class="student-table-wrap"><table class="student-table">
        <thead><tr><th>반</th><th>인원</th><th>평균</th><th>표준편차</th><th>최고점</th><th>최저점</th><th>A 성취수준</th><th>1등급</th></tr></thead>
        <tbody id="${ex}-room-tbody"></tbody>
      </table></div>
    </div>
    <div id="${ex}-room-empty" style="color:#aaa;font-size:13px;padding:20px;text-align:center;">반 정보가 없거나 단일 반입니다.</div>
  </div>
  </div>
  <div id="${ex}-sub-students" class="sub-tab-content">
  <div class="search-sort-bar">
    <input type="text" id="${ex}-search-input" placeholder="이름 또는 반/번호 검색..." style="width:220px;" ${onAttr('input','filterStudents',ex)}>
    <button class="btn sort-btn" ${onAttr('click','sortStudents',ex,'rank','@@this@@')}>석차순</button>
    <button class="btn sort-btn" ${onAttr('click','sortStudents',ex,'score','@@this@@')}>점수순</button>
    <button class="btn sort-btn" ${onAttr('click','sortStudents',ex,'name','@@this@@')}>이름순</button>
    <button class="btn sort-btn" ${onAttr('click','sortStudents',ex,'class','@@this@@')}>반순</button>
    <span id="${ex}-student-count" style="font-size:12px;color:#888;margin-left:auto;margin-right:10px;"></span>
    <button class="btn" ${onAttr('click','exportCSV',ex,'students')} style="border-color:#1D9E75;color:#1D9E75;font-weight:600;">📥 학생 목록 CSV</button>
  </div>
  <div id="${ex}-no-name-notice" style="display:none;" class="alert alert-yellow">ℹ️ 간편 입력 모드 데이터입니다. 이름 정보가 없어 반/번호만 표시됩니다.</div>
  <div class="card" style="padding:0;overflow:hidden;">
    <div class="student-table-wrap">
      <table class="student-table">
        <thead><tr><th>반/번호</th><th>이름</th><th>반</th><th>선택형</th><th>서답형</th><th>합계</th><th>석차</th><th>등급</th><th>Z점수</th><th>성취수준</th></tr></thead>
        <tbody id="${ex}-student-tbody"><tr><td colspan="10" style="text-align:center;color:#aaa;padding:40px;">데이터를 입력하고 분석 시작을 눌러주세요.</td></tr></tbody>
      </table>
    </div>
  </div>
  </div>
  <div id="${ex}-sub-distribution" class="sub-tab-content">
  <div style="text-align:right;margin-bottom:12px;">
    <button class="btn" ${onAttr('click','exportCSV',ex,'distribution')} style="border-color:#1D9E75;color:#1D9E75;font-weight:600;">📥 분포 분석 CSV</button>
  </div>
  <div class="card">
    <div class="card-title">문항별 정답률</div>
    <div id="${ex}-correctRateSource" style="font-size:11px;color:#888;margin-bottom:8px;"></div>
    <div class="chart-wrap" style="height:240px;"><canvas id="${ex}-correctChart"></canvas></div>
  </div>
  <div class="card">
    <div class="card-title">Z점수 분포</div>
    <div class="chart-wrap" style="height:200px;"><canvas id="${ex}-zChart"></canvas></div>
  </div>
  <div class="card">
    <div class="card-title">등급별 등급컷 및 인원</div>
    <div id="${ex}-cutoff-display"><p style="color:#aaa;font-size:13px;">분석 후 확인 가능합니다.</p></div>
  </div>
  <div class="card">
    <div class="card-title">성취수준 분할점수</div>
    <table class="student-table">
      <thead><tr><th>성취수준</th><th>분할점수 이상</th><th>해당 인원</th><th>비율</th></tr></thead>
      <tbody id="${ex}-achieve-tbody"><tr><td colspan="4" style="color:#aaa;text-align:center;padding:20px;">분석 후 확인 가능합니다.</td></tr></tbody>
    </table>
  </div>
  <div class="card">
    <div class="card-title">난이도 분석 (정답률 기준)</div>
    <div id="${ex}-difficulty-analysis" style="display:none;">
      <div class="student-table-wrap"><table class="student-table">
        <thead><tr><th>문항번호</th><th>정답률</th><th>난이도</th><th>진단</th></tr></thead>
        <tbody id="${ex}-difficulty-tbody"></tbody>
      </table></div>
    </div>
    <div id="${ex}-difficulty-empty" style="color:#aaa;font-size:13px;padding:20px;text-align:center;">정답률 데이터를 입력하면 난이도 분석을 볼 수 있습니다.</div>
  </div>
  </div>
  <div id="${ex}-sub-achieve" class="sub-tab-content">
  <div class="card">
    <div id="${ex}-achieve-upload-notice" class="alert alert-yellow" style="font-size:12px;">
      📐 성취기준 분석을 보려면 데이터 입력 탭에서 <strong>정오표(O/X 현황)</strong> 파일을 업로드하세요.
      <br><span style="font-size:11px;color:#666;">문항정보표에 성취기준 코드·난이도가 포함되어 있어야 합니다.</span>
    </div>
    <div id="${ex}-achieve-content" style="display:none;">
      <div id="${ex}-std-chart-area" style="margin-bottom:20px;padding:4px 0;"></div>
      <div id="${ex}-diffcheck-area" style="margin-bottom:20px;overflow-x:auto;"></div>
      <div id="${ex}-learningtype-area" style="margin-bottom:12px;"></div>
    </div>
  </div>
  </div>`;
}
document.getElementById('main-tab-mid').innerHTML = examTabTemplate('mid');
document.getElementById('main-tab-fin').innerHTML = examTabTemplate('fin');

// ── 메인 탭 전환 ──
function switchMainTab(tab) {
  ['mid','perf','fin','synth','history'].forEach(t => {
    document.getElementById('main-btn-' + t).classList.toggle('active', t === tab);
    document.getElementById('main-tab-' + t).classList.toggle('active', t === tab);
  });
  if (tab === 'synth') updateSynthChips();
  if (tab === 'fin') updateFinEstMidDistInfo();
  if (tab === 'history') renderHistoryTab();
}

// 기말고사 "사전 분할점수 추정" 카드에, 목표비율을 정하기 전에 참고할 수 있도록
// 중간고사의 현재 성취수준 분포와 현재 학기말 반영비율을 보여준다.
function updateFinEstMidDistInfo() {
  const distEl = document.getElementById('finEstMidDistInfo');
  const weightEl = document.getElementById('finEstWeightPreview');
  if (weightEl) {
    const mw = document.getElementById('synth-midW')?.value, pw = document.getElementById('synth-perfW')?.value, fw = document.getElementById('synth-finW')?.value;
    weightEl.textContent = `중간 ${mw||'-'}% · 수행 ${pw||'-'}% · 기말 ${fw||'-'}%`;
  }
  if (!distEl) return;
  if (!midData.students?.length) { distEl.textContent = '중간고사 데이터를 먼저 분석하면 여기에 현재 성취수준 분포가 표시됩니다.'; return; }
  const n = midData.students.length;
  const parts = ['A','B','C','D','E','I'].map(lv => {
    const cnt = midData.students.filter(s=>s.achieve===lv).length;
    return cnt>0 ? `${lv} ${(cnt/n*100).toFixed(1)}%(${cnt}명)` : null;
  }).filter(Boolean);
  distEl.innerHTML = `📊 <strong>현재 중간고사 성취수준 분포</strong>: ${parts.join(' · ')} <span style="color:#888;">— 예를 들어 A비율이 목표보다 이미 높다면, 기말고사 목표 A비율을 낮게 잡거나 기말 컷을 엄격하게 잡아야 학기말 종합에서 목표에 맞춰집니다.</span>`;
}

// ── 서브 탭 전환 ──
function switchSubTab(ex, tab) {
  ['input','dashboard','students','distribution','achieve'].forEach(t => {
    document.getElementById(ex + '-sub-btn-' + t).classList.toggle('active', t === tab);
    document.getElementById(ex + '-sub-' + t).classList.toggle('active', t === tab);
  });
}

// ── 등급제 변경 ──
function handleSystemChange() {
  const sys = document.querySelector('input[name="gradeSystem"]:checked').value;
  document.querySelectorAll('.grade-system-label').forEach(el => el.textContent = `(${sys}등급제 선택됨)`);
  if (midData.students.length > 0) analyzeExam('mid');
  if (finData.students.length > 0) analyzeExam('fin');
}

// ── 정보 표시 업데이트 ──
function updateInfoDisplay(ex) {
  const d = getD(ex), t = el(ex, 'info-text');
  if (!t) return;
  const hasTermInfo = d.basicInfo.year !== '-';
  // 학년도/학기 문구는 못 읽었어도, 문항정보표의 배점 합산으로 총점/선택형/서답형만
  // 인식된 경우가 있으므로(예: 헤더에 "OOOO년도 O학기" 문구가 없는 파일) 그 경우도 표시한다.
  const hasScoreInfo = (d.itemData && d.itemData.length > 0) || d.basicInfo.choiceMax !== 75 || d.basicInfo.essayMax !== 25;
  if (!hasTermInfo && !hasScoreInfo) {
    t.innerHTML = '없음 (기본값: 100점 / 선택형 75점 / 서답형 25점)';
    return;
  }
  const termPart = hasTermInfo
    ? `<span style="color:#3266ad;font-weight:600;">${d.basicInfo.year}학년도 ${d.basicInfo.semester}학기 ${d.basicInfo.type}고사 | ${d.basicInfo.subject} | ${d.basicInfo.teacher} 선생님</span><br>`
    : '';
  t.innerHTML = `${termPart}<span style="color:#888;font-size:12px;">(총점 ${d.basicInfo.maxScore}점 = 선택형 ${d.basicInfo.choiceMax}점 + 서답형 ${d.basicInfo.essayMax}점)</span>`;
}
updateInfoDisplay('mid');
updateInfoDisplay('fin');

// ── 수기 배점 입력 ──
function applyManualInfo(ex) {
  const d = getD(ex);
  const maxScore  = parseFloat(document.getElementById(ex+'-manual-maxScore')?.value);
  const choiceMax = parseFloat(document.getElementById(ex+'-manual-choiceMax')?.value);
  const essayMax  = parseFloat(document.getElementById(ex+'-manual-essayMax')?.value);
  if(!isNaN(maxScore)  && maxScore  > 0) d.basicInfo.maxScore  = maxScore;
  if(!isNaN(choiceMax) && choiceMax >= 0) d.basicInfo.choiceMax = choiceMax;
  if(!isNaN(essayMax)  && essayMax  >= 0) d.basicInfo.essayMax  = essayMax;
  // 합계 검증
  const sum = (isNaN(choiceMax)?d.basicInfo.choiceMax:choiceMax) + (isNaN(essayMax)?d.basicInfo.essayMax:essayMax);
  const max = isNaN(maxScore)?d.basicInfo.maxScore:maxScore;
  if(Math.abs(sum - max) > 0.01) {
    alert(`선택형(${d.basicInfo.choiceMax}) + 서답형(${d.basicInfo.essayMax}) = ${sum}점이지만 총점은 ${max}점입니다.\n총점을 합계에 맞게 조정하거나 배점을 다시 확인하세요.`);
  }
  // info-text에 반영
  const t = el(ex,'info-text');
  if(t) t.innerHTML = `<span style="color:#c47c00;font-weight:600;">수기 입력 | 총점 ${d.basicInfo.maxScore}점 = 선택형 ${d.basicInfo.choiceMax}점 + 서답형 ${d.basicInfo.essayMax}점</span>`;
}

// ── E/I 토글 ──
function toggleEI(ex) {
  const checked = el(ex, 'useEI').checked;
  el(ex, 'ei-cutoff-box').style.display = checked ? 'block' : 'none';
  el(ex, 'cutoff-grid-container').style.gridTemplateColumns = checked ? 'repeat(5,1fr)' : 'repeat(4,1fr)';
}

// ── 성적 입력 모드 전환 ──
function switchScoreMode(ex, mode, btn) {
  getD(ex).currentScoreMode = mode;
  el(ex, 'mode-' + 'neis').classList.remove('active');
  el(ex, 'mode-' + 'simple').classList.remove('active');
  el(ex, 'mode-' + mode).classList.add('active');
  const container = document.getElementById(ex + '-sub-input');
  container.querySelectorAll('.mode-tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

// ── 등급/성취수준 분포 색상(모의고사 가채점 분석과 동일 팔레트) ──
const MOCKEXAM_GRADE_COLORS=['','#ff4757','#ff6b35','#ffa502','#eccc68','#a8e063','#00d2d3','#54a0ff','#9b59b6','#8395a7'];
const ACHIEVE_DIST_COLOR={A:MOCKEXAM_GRADE_COLORS[1],B:MOCKEXAM_GRADE_COLORS[2],C:MOCKEXAM_GRADE_COLORS[3],D:MOCKEXAM_GRADE_COLORS[4],E:MOCKEXAM_GRADE_COLORS[5],I:MOCKEXAM_GRADE_COLORS[6]};

// ── 등급/성취수준 분포 hover 시 해당 학생 목록 미리보기(모의고사 가채점 분석과 동일 UX) ──
function buildGradeDistTipContent(ex, kind, value, label) {
  const d=getD(ex);
  const list=(d.students||[]).filter(s=>kind==='grade'?s.grade===value:s.achieve===value);
  list.sort((a,b)=>b.total-a.total);
  const color=kind==='grade'?MOCKEXAM_GRADE_COLORS[value]:ACHIEVE_DIST_COLOR[value];
  const chips=list.map(s=>`<span class="student-chip">
      <span style="color:#888;">${dispStudentId(s.classNum,s.bangNo)}</span>
      <strong>${dispStudentName(s.name).replace(/</g,'&lt;')}</strong>
      <strong style="color:${color}">${s.total.toFixed(1)}점</strong>
    </span>`).join('');
  return {title:`${label} (${list.length}명)`, body: chips || '<span style="color:#aaa;">해당 학생 없음</span>'};
}
function hoverGradeDist(elm, ex, kind, value, label) {
  const {title, body}=buildGradeDistTipContent(ex, kind, value, label);
  const tip=document.getElementById('gradeHoverTip');
  if(!tip) return;
  tip.innerHTML=`<div class="tip-title">${title}</div><div>${body}</div>`;
  tip.style.display='block';
  const r=elm.getBoundingClientRect();
  const tipW=340, margin=10;
  let left=r.right+margin;
  if(left+tipW>window.innerWidth) left=Math.max(margin, r.left-tipW-margin);
  tip.style.left=left+'px';
  tip.style.top=r.top+'px';
  requestAnimationFrame(()=>{
    const th=tip.getBoundingClientRect().height;
    if(r.top+th>window.innerHeight-margin) tip.style.top=Math.max(margin, window.innerHeight-th-margin)+'px';
  });
}
function hideGradeDistTip() {
  const tip=document.getElementById('gradeHoverTip');
  if(tip) tip.style.display='none';
}
document.addEventListener('click', e=>{
  if(!e.target.closest('.grade-bar-wrap.hoverable')) hideGradeDistTip();
});

// ── 대시보드 렌더링 ──
function renderDashboard(ex) {
  const d=getD(ex), stats=calcStats(d.students), n=d.students.length;
  const smallNotice=el(ex,'smallclass-notice');
  if(smallNotice) smallNotice.style.display=(n>0 && n<13)?'block':'none';
  const ab=parseFloat(el(ex,'cutAB').value);
  if(isNaN(ab)) return;
  el(ex,'info-bar').textContent=d.basicInfo.year!=='-'
    ?`${d.basicInfo.year}학년도 ${d.basicInfo.semester}학기 ${d.basicInfo.type}고사 | 과목: ${d.basicInfo.subject} | 담당: ${d.basicInfo.teacher} | 응시: ${n}명`
    :`응시 인원: ${n}명`;
  el(ex,'metric-cards').innerHTML=[
    ['응시 인원',n],['평균',stats.mean.toFixed(1)],['표준편차',stats.std.toFixed(1)],
    ['최고점',stats.max],['최저점',stats.min],['중앙값',stats.median],
    ['A성취수준',d.students.filter(s=>s.total>=ab).length],['1등급',d.students.filter(s=>s.grade===1).length]
  ].map(([l,v])=>`<div class="metric-card"><div class="metric-label">${l}</div><div class="metric-value">${v}</div></div>`).join('');
  const sys=parseInt(document.querySelector('input[name="gradeSystem"]:checked').value);
  let gradeBars='';
  for(let g=1;g<=sys;g++) {
    const cnt=d.students.filter(s=>s.grade===g).length,pct=n>0?cnt/n*100:0;
    const label=`${g}등급 등급분포`;
    gradeBars+=`<div class="grade-bar-wrap hoverable" ${onAttr('mouseenter','hoverGradeDist','@@this@@',ex,'grade',g,label)} ${onAttr('mouseleave','hideGradeDistTip')} ${onAttr('click','hoverGradeDist','@@this@@',ex,'grade',g,label)}><div class="grade-label">${g}등급</div><div class="grade-bar-bg"><div class="grade-bar-fill" style="width:${pct}%;background:${MOCKEXAM_GRADE_COLORS[g]}"></div></div><div class="grade-count">${cnt}명 (${pct.toFixed(1)}%)</div></div>`;
  }
  el(ex,'grade-bars').innerHTML=gradeBars;
  const acLevels=el(ex,'useEI').checked?['A','B','C','D','E','I']:['A','B','C','D','E'];
  el(ex,'achieve-bars').innerHTML=acLevels.map(lv=>{
    const cnt=d.students.filter(s=>s.achieve===lv).length,pct=n>0?cnt/n*100:0;
    const label=`${lv} 성취수준분포`;
    return`<div class="grade-bar-wrap hoverable" ${onAttr('mouseenter','hoverGradeDist','@@this@@',ex,'achieve',lv,label)} ${onAttr('mouseleave','hideGradeDistTip')} ${onAttr('click','hoverGradeDist','@@this@@',ex,'achieve',lv,label)}><div class="grade-label">${lv}</div><div class="grade-bar-bg"><div class="grade-bar-fill" style="width:${pct}%;background:${ACHIEVE_DIST_COLOR[lv]}"></div></div><div class="grade-count">${cnt}명 (${pct.toFixed(1)}%)</div></div>`;
  }).join('');
  renderRoomAnalysis(ex);
  const bins=[0,10,20,30,40,50,60,70,80,90,100];
  const counts=bins.slice(0,-1).map((v,i)=>d.students.filter(s=>s.total>=v&&s.total<bins[i+1]).length);
  if(d.charts.hist) d.charts.hist.destroy();
  d.charts.hist=new Chart(el(ex,'histChart'),{
    type:'bar',data:{labels:bins.slice(0,-1).map((v,i)=>`${v}~${bins[i+1]}`),datasets:[{label:'인원',data:counts,backgroundColor:'#3266ad',borderRadius:6,maxBarThickness:44}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{font:{size:11}}},y:{beginAtZero:true,ticks:{stepSize:1}}}}
  });
}

// ── 학생 목록 렌더링 ──
function renderStudentTable(list, ex) {
  const d=getD(ex), tbody=el(ex,'student-tbody');
  if(!list.length) { tbody.innerHTML='<tr><td colspan="10" style="text-align:center;color:#aaa;padding:40px;">검색 결과가 없습니다.</td></tr>'; el(ex,'student-count').textContent=''; return; }
  el(ex,'student-count').textContent=`${list.length}명`;
  const hasName=list.some(s=>s.hasName);
  tbody.innerHTML=list.map(s => {
    const nameCell=hasName?`<td><strong>${dispStudentName(s.name)}</strong></td>`:`<td style="color:#bbb;">-</td>`;
    const scoreDetail=s.hasName?`<td>${s.choice.toFixed(1)}</td><td>${s.essay.toFixed(1)}</td>`:`<td colspan="2" style="text-align:center;color:#888;">-</td>`;
    const specBtn=d.oxAnalysis?`<td><button class="btn" style="padding:3px 8px;font-size:11px;" ${onAttr('click','showStudentSpec',ex,Number(s.classNum),Number(s.bangNo))}>📋 분석</button></td>`:'<td></td>';
    return`<tr><td>${dispStudentId(s.classNum,s.bangNo)}</td>${nameCell}<td>${s.room?s.room+'반':'-'}</td>${scoreDetail}<td><strong>${s.total.toFixed(1)}</strong></td><td>${s.rank} / ${d.students.length}</td><td><span class="grade-badge g${s.grade}">${s.grade}등급</span></td><td>${s.z>=0?'+':''}${s.z.toFixed(2)}</td><td><span class="grade-badge a-${s.achieve}">${s.achieve}</span></td>${specBtn}</tr>`;
  }).join('');
}

function filterStudents(ex) {
  const d=getD(ex),q=el(ex,'search-input').value.toLowerCase();
  renderStudentTable(d.students.filter(s=>s.name.toLowerCase().includes(q)||`${s.classNum}/${s.bangNo}`.includes(q)||`${s.classNum}반`.includes(q)),ex);
}

function renderRoomAnalysis(ex) {
  const d=getD(ex),roomMap={};
  d.students.forEach(s=>{ const r=s.room||s.classNum||'미지정'; if(!roomMap[r]) roomMap[r]=[]; roomMap[r].push(s); });
  const rooms=Object.keys(roomMap).sort((a,b)=>+a-+b);
  if(rooms.length<=1) { el(ex,'room-analysis').style.display='none'; el(ex,'room-empty').style.display='block'; return; }
  el(ex,'room-analysis').style.display='block'; el(ex,'room-empty').style.display='none';
  const ab=parseFloat(el(ex,'cutAB').value)||78;
  el(ex,'room-tbody').innerHTML=rooms.map(room=>{
    const rs=roomMap[room],stats=calcStats(rs);
    return`<tr><td><strong>${room}반</strong></td><td>${rs.length}명</td><td>${stats.mean.toFixed(1)}점</td><td>${stats.std.toFixed(1)}</td><td>${stats.max}점</td><td>${stats.min}점</td><td>${rs.filter(s=>s.total>=ab).length}명</td><td>${rs.filter(s=>s.grade===1).length}명</td></tr>`;
  }).join('');
}

function sortStudents(ex, key, btn) {
  const d=getD(ex);
  document.querySelectorAll(`#${ex}-sub-students .sort-btn`).forEach(b=>b.classList.remove('active'));
  if(btn) btn.classList.add('active');
  if(d.sort.key===key) d.sort.dir*=-1; else{d.sort.key=key;d.sort.dir=1;}
  renderStudentTable([...d.students].sort((a,b)=>{
    if(key==='rank') return(a.rank-b.rank)*d.sort.dir;
    if(key==='score') return(b.total-a.total)*d.sort.dir;
    if(key==='name') return(a.name||'').localeCompare(b.name||'','ko')*d.sort.dir;
    if(key==='class') return((+a.classNum-+b.classNum)||(+a.bangNo-+b.bangNo))*d.sort.dir;
    return 0;
  }),ex);
}

// ── 분포 분석 렌더링 ──
function renderDistribution(ex) {
  const d=getD(ex),items=d.rateData?.questions?.length?d.rateData.questions:[];
  if(d.charts.correct) d.charts.correct.destroy();
  if(items.length) {
    el(ex,'correctRateSource').textContent='정답률 데이터 로드됨';
    d.charts.correct=new Chart(el(ex,'correctChart'),{
      type:'bar',data:{labels:items.map(x=>`${x.num}번`),datasets:[{label:'정답률(%)',data:items.map(x=>x.avg),backgroundColor:items.map(x=>x.avg>=70?'#1D9E75':x.avg>=40?'#BA7517':'#E24B4A'),borderRadius:6,maxBarThickness:36}]},
      options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:0,max:100,ticks:{callback:v=>v+'%'}},x:{grid:{display:false},ticks:{autoSkip:false}}}}
    });
  }
  const zBins=[-3.5,-3,-2.5,-2,-1.5,-1,-0.5,0,0.5,1,1.5,2,2.5,3,3.5];
  const zCounts=zBins.slice(0,-1).map((v,i)=>d.students.filter(s=>s.z>=v&&s.z<zBins[i+1]).length);
  if(d.charts.z) d.charts.z.destroy();
  d.charts.z=new Chart(el(ex,'zChart'),{
    type:'bar',data:{labels:zBins.slice(0,-1).map(v=>`${v}`),datasets:[{label:'인원',data:zCounts,backgroundColor:'#7F77DD',borderRadius:5,maxBarThickness:30}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{font:{size:10},maxRotation:45}},y:{beginAtZero:true,ticks:{stepSize:1}}}}
  });
  const n=d.students.length,sortedDesc=[...d.students].sort((a,b)=>b.total-a.total);
  const sys=parseInt(document.querySelector('input[name="gradeSystem"]:checked').value);
  const pct=sys===5?[0,0.10,0.34,0.66,0.90,1]:[0,0.04,0.11,0.23,0.40,0.60,0.77,0.89,0.96,1];
  let cutHtml='<table class="student-table"><thead><tr><th>등급</th><th>등급컷</th><th>인원</th><th>비율</th></tr></thead><tbody>';
  for(let g=1;g<=sys;g++){
    const ci=Math.min(Math.round(n*pct[g])-1,n-1);
    cutHtml+=`<tr><td><span class="grade-badge g${g}">${g}</span></td><td>${sortedDesc[Math.max(0,ci)]?.total??'-'}점</td><td>${d.students.filter(s=>s.grade===g).length}명</td><td>${Math.round(pct[g]*100)}%</td></tr>`;
  }
  el(ex,'cutoff-display').innerHTML=cutHtml+'</tbody></table>';
  const ab=parseFloat(el(ex,'cutAB').value);
  if(isNaN(ab)) {
    el(ex,'achieve-tbody').innerHTML='<tr><td colspan="4" style="color:#E24B4A;">분할점수를 입력해주세요.</td></tr>';
  } else {
    const bc=parseFloat(el(ex,'cutBC').value),cd=parseFloat(el(ex,'cutCD').value),de=parseFloat(el(ex,'cutDE').value);
    el(ex,'achieve-tbody').innerHTML=[
      {lv:'A',cnt:d.students.filter(s=>s.total>=ab).length},
      {lv:'B',cnt:d.students.filter(s=>s.total>=bc&&s.total<ab).length},
      {lv:'C',cnt:d.students.filter(s=>s.total>=cd&&s.total<bc).length},
      {lv:'D',cnt:d.students.filter(s=>s.total>=de&&s.total<cd).length},
      {lv:'E',cnt:d.students.filter(s=>s.total<de).length}
    ].map(a=>`<tr><td><span class="grade-badge a-${a.lv}">${a.lv}</span></td><td>${a.lv}등급</td><td>${a.cnt}명</td><td>${n>0?Math.round(a.cnt/n*100):0}%</td></tr>`).join('');
  }
  if(items.length) {
    el(ex,'difficulty-empty').style.display='none'; el(ex,'difficulty-analysis').style.display='block';
    const totalRate=items.reduce((s,q)=>s+q.avg,0)/items.length;
    el(ex,'difficulty-tbody').innerHTML=items.map(q=>{
      const diff=q.avg<=40?'어려움':q.avg<=70?'보통':'쉬움';
      const color=q.avg<=40?'#E24B4A':q.avg<=70?'#BA7517':'#1D9E75';
      const diag=q.avg>totalRate+10?'📈 상대적 용이':q.avg<totalRate-10?'📉 상대적 어려움':'➡️ 적정';
      return`<tr><td>${q.num}번</td><td style="color:${color};font-weight:600;">${q.avg.toFixed(1)}%</td><td style="color:${color};">${diff}</td><td>${diag}</td></tr>`;
    }).join('');
  }
}

// ── 학기말 종합 현황 업데이트 ──
function updateSynthChips() {
  const midOk=midData.students.length>0, perfOk=perfData.students.length>0, finOk=finData.students.length>0;
  const perfW=parseFloat(document.getElementById('synth-perfW').value)||0;
  document.getElementById('synth-chip-mid').className='chip'+(midOk?' ok':' err');
  document.getElementById('synth-chip-mid').textContent=`📘 중간고사 — ${midOk?midData.students.length+'명 로드됨':'미입력'}`;
  document.getElementById('synth-chip-perf').className='chip'+(perfOk?' ok':(perfW===0?'':' err'));
  document.getElementById('synth-chip-perf').textContent=`📊 수행평가 — ${perfOk?perfData.students.length+'명 로드됨':(perfW===0?'반영비율 0% (생략)':'미입력')}`;
  document.getElementById('synth-chip-fin').className='chip'+(finOk?' ok':' err');
  document.getElementById('synth-chip-fin').textContent=`📗 기말고사 — ${finOk?finData.students.length+'명 분석됨':'미분석'}`;
}

// ── 학기말 종합 산출 ──
// 상단 반영비율 바의 합계가 100%인지 실시간으로 확인해 경고를 띄운다.
function checkSynthWeightSum() {
  const warn = document.getElementById('synthWeightSumWarn');
  if (!warn) return;
  const sum = (parseFloat(document.getElementById('synth-midW')?.value)||0)
            + (parseFloat(document.getElementById('synth-perfW')?.value)||0)
            + (parseFloat(document.getElementById('synth-finW')?.value)||0);
  warn.style.display = Math.abs(sum-100) > 0.01 ? 'inline' : 'none';
  updateFinEstMidDistInfo();
}
document.addEventListener('DOMContentLoaded', checkSynthWeightSum);


function renderSynthesis(valid, sortedS, midW, perfW, finW, ns) {
  const n=valid.length;
  const midAvg=valid.reduce((s,x)=>s+(x.midScore||0),0)/n;
  const synthAvg=sortedS.reduce((s,x)=>s+x.synthTotal,0)/n;
  let cards=`<div class="synth-card mid-c"><div class="stitle" style="color:#0c447c;">📘 중간고사 (${Math.round(midW*100)}%)</div><div class="sval" style="color:#0c447c;">${midAvg.toFixed(1)}</div><div class="ssub">평균 점수</div></div>`;
  if(perfW>0) {
    const perfAvg=valid.filter(x=>x.perfScore!==null).reduce((s,x)=>s+(x.perfScore||0),0)/Math.max(1,valid.filter(x=>x.perfScore!==null).length);
    cards+=`<div class="synth-card perf-c"><div class="stitle" style="color:#1D9E75;">📊 수행평가 (${Math.round(perfW*100)}%)</div><div class="sval" style="color:#1D9E75;">${perfAvg.toFixed(1)}</div><div class="ssub">평균 점수</div></div>`;
  }
  if(finW>0) {
    // 기말고사가 없는 학기(반영비율 0%)는 기말고사 카드를 아예 보여주지 않는다
    const finAvg=valid.reduce((s,x)=>s+(x.finScore||0),0)/n;
    cards+=`<div class="synth-card fin-c"><div class="stitle" style="color:#27500A;">📗 기말고사 (${Math.round(finW*100)}%)</div><div class="sval" style="color:#27500A;">${finAvg.toFixed(1)}</div><div class="ssub">평균 점수</div></div>`;
  }
  cards+=`<div class="synth-card total-c"><div class="stitle" style="color:#3C3489;">🏆 학기말 성적</div><div class="sval" style="color:#3C3489;">${synthAvg.toFixed(1)}</div><div class="ssub">가중 평균 (${n}명)</div></div>`;
  document.getElementById('synth-compare-cards').innerHTML=cards;

  // 성취수준 분포 (synthesis)
  const achColors={A:'#3266ad',B:'#1D9E75',C:'#BA7517',D:'#D85A30',E:'#E24B4A'};
  document.getElementById('synth-achieve-bars').innerHTML=['A','B','C','D','E'].map(lv=>{
    const cnt=valid.filter(s=>s.synthAchieve===lv).length,pct=n>0?cnt/n*100:0;
    return`<div class="grade-bar-wrap"><div class="grade-label">${lv}</div><div class="grade-bar-bg"><div class="grade-bar-fill" style="width:${pct}%;background:${achColors[lv]}"></div></div><div class="grade-count">${cnt}명 (${pct.toFixed(1)}%)</div></div>`;
  }).join('');

  const bins=[0,10,20,30,40,50,60,70,80,90,100];
  const counts=bins.slice(0,-1).map((v,i)=>sortedS.filter(s=>s.synthTotal>=v&&s.synthTotal<bins[i+1]).length);
  if(synthCharts.hist) synthCharts.hist.destroy();
  synthCharts.hist=new Chart(document.getElementById('synth-histChart'),{
    type:'bar',data:{labels:bins.slice(0,-1).map((v,i)=>`${v}~${bins[i+1]}`),datasets:[{label:'인원',data:counts,backgroundColor:'#7F77DD',borderRadius:6,maxBarThickness:44}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{font:{size:11}}},y:{beginAtZero:true,ticks:{stepSize:1}}}}
  });
  renderSynthTable(synthStudents);
}

function renderSynthTable(list) {
  const tbody=document.getElementById('synth-tbody');
  if(!list||!list.length) { tbody.innerHTML='<tr><td colspan="11" style="text-align:center;color:#aaa;padding:24px;">데이터가 없습니다.</td></tr>'; return; }
  const ns=list.filter(s=>s.synthTotal!==null).length;
  tbody.innerHTML=list.map(s=>{
    const key=`${s.classNum}-${s.bangNo}`;
    const mc=s.midScore!==null?s.midScore.toFixed(1):`<span style="color:#bbb;">미매칭</span>`;
    const pc=s.perfScore!==null?s.perfScore.toFixed(1):`<span style="color:#bbb;">-</span>`;
    const fc=s.finScore!=null?s.finScore.toFixed(1):`<span style="color:#bbb;">-</span>`;
    const sc=s.synthTotal!==null?`<strong style="color:#7F77DD;">${s.synthTotal.toFixed(1)}</strong>`:`<span style="color:#bbb;">-</span>`;
    const rc=s.synthRank?`${s.synthRank} / ${ns}`:'-';
    const gc=s.synthGrade?`<span class="grade-badge g${s.synthGrade}">${s.synthGrade}등급`+'</span>':'-';
    const ac=s.synthAchieve&&s.synthAchieve!=='-'?`<span class="grade-badge a-${s.synthAchieve}">${s.synthAchieve}`+'</span>':`<span style="color:#bbb;">${s.synthAchieve||'-'}</span>`;
    const hasMid=!!(getD('mid').oxAnalysis&&(getD('mid').students||[]).some(x=>+x.classNum===+s.classNum&&+x.bangNo===+s.bangNo));
    const hasFin=!!(getD('fin').oxAnalysis&&(getD('fin').students||[]).some(x=>+x.classNum===+s.classNum&&+x.bangNo===+s.bangNo));
    const btnSpec=(hasMid||hasFin)?`<button ${onAttr('click','openSynthSpecModal',Number(s.classNum),Number(s.bangNo))} style="font-size:11px;padding:2px 7px;margin-right:4px;background:#e8f0fe;border:1px solid #b3c8f8;border-radius:4px;cursor:pointer;color:#1a56db;">📝세특</button>`:'';
    const btnPrint=`<button ${onAttr('click','printSynthStudentReport',Number(s.classNum),Number(s.bangNo))} style="font-size:11px;padding:2px 7px;background:#f3f3f3;border:1px solid #ccc;border-radius:4px;cursor:pointer;color:#444;">🖨️출력</button>`;
    const checkbox=`<input type="checkbox" class="synth-print-check" data-key="${key}" ${synthSelectedKeys.has(key)?'checked':''} ${onAttr('change','toggleSynthSelectKey',key,'@@this@@')}>`;
    return`<tr><td>${checkbox}</td><td>${dispStudentId(s.classNum,s.bangNo)}</td><td>${s.name?dispStudentName(s.name):'<span style="color:#bbb;">-</span>'}</td><td>${mc}</td><td>${pc}</td><td>${fc}</td><td>${sc}</td><td>${rc}</td><td>${gc}</td><td>${ac}</td><td style="white-space:nowrap;">${btnSpec}${btnPrint}</td></tr>`;
  }).join('');
}

// 체크박스 하나 토글 — 정렬·검색으로 표가 다시 그려져도 선택이 유지되도록 전역 Set에 저장
function toggleSynthSelectKey(key, el) {
  if (el.checked) synthSelectedKeys.add(key); else synthSelectedKeys.delete(key);
}
// 헤더의 "전체 선택" 체크박스 — 지금 화면에 보이는(검색/정렬 반영된) 행만 대상으로 한다
function toggleSynthSelectAll(el) {
  document.querySelectorAll('#synth-tbody .synth-print-check').forEach(cb => {
    cb.checked = el.checked;
    cb.dispatchEvent(new Event('change', {bubbles:true}));
  });
}

function filterSynthTable() {
  const q=document.getElementById('synth-search').value.toLowerCase();
  renderSynthTable(synthStudents.filter(s=>(s.name||'').toLowerCase().includes(q)||`${s.classNum}/${s.bangNo}`.includes(q)));
}

function sortSynthStudents(key,btn) {
  document.querySelectorAll('#main-tab-synth .sort-btn').forEach(b=>b.classList.remove('active'));
  if(btn) btn.classList.add('active');
  if(synthSort.key===key) synthSort.dir*=-1; else{synthSort.key=key;synthSort.dir=1;}
  const achOrder={A:1,B:2,C:3,D:4,E:5,'-':9};
  renderSynthTable([...synthStudents].sort((a,b)=>{
    if(key==='rank') return((a.synthRank||9999)-(b.synthRank||9999))*synthSort.dir;
    if(key==='class') return((+a.classNum-+b.classNum)||(+a.bangNo-+b.bangNo))*synthSort.dir;
    if(key==='achieve') return((achOrder[a.synthAchieve||'-']||9)-(achOrder[b.synthAchieve||'-']||9))*synthSort.dir;
    return 0;
  }));
}


// ── 학기말 종합 서브탭 전환 ──
function switchSynthTab(tab) {
  ['dashboard','students','distribution','achieve'].forEach(t=>{
    const btn=document.getElementById('synth-sub-btn-'+t);
    const panel=document.getElementById('synth-sub-'+t);
    if(btn) btn.classList.toggle('active', t===tab);
    if(panel) panel.classList.toggle('active', t===tab);
  });
}

// ── 학기말 분포분석 렌더링 ──
function renderSynthDistribution(valid, sortedS) {
  const n = valid.length;
  if(!n) return;

  // 등급별 인원
  const grades=[1,2,3,4,5,6,7,8,9];
  const gradeCounts=grades.map(g=>valid.filter(s=>s.synthGrade===g).length);
  if(synthCharts.grade) synthCharts.grade.destroy();
  const gradeCtx=document.getElementById('synth-gradeChart');
  if(gradeCtx) synthCharts.grade=new Chart(gradeCtx,{
    type:'bar',
    data:{labels:grades.map(g=>g+'등급'),datasets:[{label:'인원',data:gradeCounts,
      backgroundColor:['#1a56aa','#2779c4','#3a9fd8','#5fbcda','#82cfdc','#f0b429','#e8822f','#e05535','#d93025'].slice(0,grades.length),borderRadius:6,maxBarThickness:40}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},
      scales:{x:{grid:{display:false},ticks:{font:{size:11}}},y:{beginAtZero:true,ticks:{stepSize:1}}}}
  });

  // 반별 평균
  const classNums=[...new Set(valid.map(s=>+s.classNum))].sort((a,b)=>a-b);
  const classAvgs=classNums.map(c=>{
    const cls=valid.filter(s=>+s.classNum===c);
    return cls.length?cls.reduce((sum,s)=>sum+s.synthTotal,0)/cls.length:0;
  });
  if(synthCharts.cls) synthCharts.cls.destroy();
  const clsCtx=document.getElementById('synth-classChart');
  if(clsCtx) synthCharts.cls=new Chart(clsCtx,{
    type:'bar',
    data:{labels:classNums.map(c=>c+'반'),datasets:[{label:'평균',data:classAvgs.map(v=>+v.toFixed(1)),
      backgroundColor:'#7F77DD',borderRadius:6,maxBarThickness:44}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},
      scales:{x:{grid:{display:false},ticks:{font:{size:11}}},y:{beginAtZero:false,ticks:{font:{size:11}}}}}
  });

  // 5점 구간 분포
  const bins5=[];
  for(let i=0;i<=95;i+=5) bins5.push(i);
  const counts5=bins5.map(v=>sortedS.filter(s=>s.synthTotal>=v&&s.synthTotal<v+5).length);
  if(synthCharts.dist) synthCharts.dist.destroy();
  const distCtx=document.getElementById('synth-distChart');
  if(distCtx) synthCharts.dist=new Chart(distCtx,{
    type:'bar',
    data:{labels:bins5.map(v=>v+'~'+(v+5)),datasets:[{label:'인원',data:counts5,backgroundColor:'#7F77DD',borderRadius:4}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},
      scales:{x:{grid:{display:false},ticks:{font:{size:10},maxRotation:45}},y:{beginAtZero:true,ticks:{stepSize:1}}}}
  });

  // 등급별 상세 현황 테이블
  const gradeDetailEl=document.getElementById('synth-grade-detail');
  if(gradeDetailEl) {
    const gradeCuts=[];
    if(sortedS.length) {
      grades.forEach(g=>{
        const inGrade=sortedS.filter(s=>s.synthGrade===g);
        gradeCuts.push({
          g, cnt:inGrade.length,
          min:inGrade.length?Math.min(...inGrade.map(s=>s.synthTotal)):'-',
          max:inGrade.length?Math.max(...inGrade.map(s=>s.synthTotal)):'-',
          pct:n>0?(inGrade.length/n*100).toFixed(1):'0'
        });
      });
    }
    gradeDetailEl.innerHTML=`<div class="student-table-wrap"><table class="student-table">
      <thead><tr><th>등급</th><th>인원</th><th>비율</th><th>최저점</th><th>최고점</th></tr></thead>
      <tbody>${gradeCuts.map(r=>`<tr>
        <td style="text-align:center;"><span class="grade-badge g${r.g}">${r.g}등급</span></td>
        <td style="text-align:center;">${r.cnt}명</td>
        <td style="text-align:center;">${r.pct}%</td>
        <td style="text-align:center;">${r.min!=='-'?r.min.toFixed(1):'-'}</td>
        <td style="text-align:center;">${r.max!=='-'?r.max.toFixed(1):'-'}</td>
      </tr>`).join('')}</tbody>
    </table></div>`;
  }
}

// ── 학기말 성취기준분석 렌더링 ──
function renderSynthAchieveDetail(valid) {
  const n = valid.length;
  if(!n) return;
  const achColors={A:'#3266ad',B:'#1D9E75',C:'#BA7517',D:'#D85A30',E:'#E24B4A'};
  const levels=['A','B','C','D','E'];

  // 성취수준별 학생 목록
  const detailEl=document.getElementById('synth-achieve-detail');
  if(detailEl) {
    detailEl.innerHTML=levels.map(lv=>{
      const sts=valid.filter(s=>s.synthAchieve===lv).sort((a,b)=>(a.synthRank||9999)-(b.synthRank||9999));
      const pct=n>0?(sts.length/n*100).toFixed(1):'0';
      const color=achColors[lv];
      return `<div style="margin-bottom:16px;">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
          <span style="background:${color};color:#fff;font-weight:700;padding:3px 12px;border-radius:12px;font-size:13px;">${lv}</span>
          <span style="font-weight:600;color:${color};">${sts.length}명 (${pct}%)</span>
        </div>
        ${sts.length?`<div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${sts.map(s=>`<span style="background:#f5f5f5;border:1px solid #ddd;border-radius:6px;padding:3px 10px;font-size:12px;">
            ${JEONGGI_HIDE_ID_NAME?'••반 ••번':`${s.classNum}반 ${s.bangNo}번`} ${dispStudentName(s.name)} <span style="color:${color};font-weight:600;">${s.synthTotal!==null?s.synthTotal.toFixed(1):'-'}</span>
          </span>`).join('')}
        </div>`:'<span style="color:#bbb;font-size:12px;">해당 없음</span>'}
      </div>`;
    }).join('');
  }

  // 반별 성취수준 분포
  const classNums=[...new Set(valid.map(s=>+s.classNum))].sort((a,b)=>a-b);
  const clsAchEl=document.getElementById('synth-class-achieve');
  if(clsAchEl) {
    clsAchEl.innerHTML=`<div class="student-table-wrap"><table class="student-table">
      <thead><tr><th>반</th><th>인원</th>${levels.map(lv=>`<th style="color:${achColors[lv]};">${lv}</th>`).join('')}</tr></thead>
      <tbody>${classNums.map(c=>{
        const cls=valid.filter(s=>+s.classNum===c);
        const cn=cls.length;
        return `<tr>
          <td style="text-align:center;font-weight:600;">${c}반</td>
          <td style="text-align:center;">${cn}명</td>
          ${levels.map(lv=>{
            const cnt=cls.filter(s=>s.synthAchieve===lv).length;
            return `<td style="text-align:center;color:${achColors[lv]};font-weight:${cnt>0?'600':'400'};">${cnt>0?cnt+'명 ('+(cnt/cn*100).toFixed(0)+'%)':'−'}</td>`;
          }).join('')}
        </tr>`;
      }).join('')}</tbody>
    </table></div>`;
  }
}


// ── 성취기준 탭 렌더 ───────────────────────────────────────────────
function renderAchieve(ex) {
  const d = getD(ex);
  const notice  = el(ex,'achieve-upload-notice');
  const content = el(ex,'achieve-content');
  if(!d.oxAnalysis) {
    if(notice)  notice.style.display='';
    if(content) content.style.display='none';
    return;
  }
  if(notice)  notice.style.display='none';
  if(content) content.style.display='';

  const {qStat, stdMap, studentStats} = d.oxAnalysis;

  // ① 성취기준별 평균 정답률 바
  const stdArea = el(ex,'std-chart-area');
  if(stdArea) {
    const keys = Object.keys(stdMap);
    if(!keys.length) { stdArea.innerHTML='<p style="color:#aaa;font-size:13px;">성취기준 정보가 없습니다.</p>'; }
    else {
      const rows = keys.map(key => {
        const std = stdMap[key];
        const rates = std.qs.map(q=>q.obsRate).filter(r=>r!==null);
        const avg = rates.length ? rates.reduce((a,b)=>a+b,0)/rates.length : null;
        const col = avg===null?'#bbb':avg>=70?'#4caf50':avg>=40?'#ff9800':'#f44336';
        const w = avg!==null?Math.round(avg):0;
        return `<div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:2px;">
            <span style="color:#444;max-width:72%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${std.text||key}">
              <span style="color:${col};font-weight:600;">${std.code||key}</span>
              ${std.text?` — <span style="color:#888;">${std.text.slice(0,35)}${std.text.length>35?'…':''}</span>`:''}
            </span>
            <span style="font-weight:700;color:${col};">${avg!==null?avg.toFixed(1)+'%':'-'}</span>
          </div>
          <div style="background:#f0f0f0;border-radius:4px;height:12px;overflow:hidden;">
            <div style="width:${w}%;background:${col};height:100%;border-radius:4px;"></div>
          </div>
          <div style="font-size:10px;color:#aaa;margin-top:2px;">${std.qs.length}문항${std.area?' · '+std.area:''}</div>
        </div>`;
      }).join('');
      stdArea.innerHTML = `<div style="font-weight:600;color:#3266ad;font-size:14px;margin-bottom:12px;border-bottom:1px solid #e8edf5;padding-bottom:6px;">성취기준별 평균 정답률</div>${rows}`;
    }
  }

  // ② 체감난이도 vs 출제난이도 표
  const diffArea = el(ex,'diffcheck-area');
  if(diffArea) {
    const diffStyle = {
      '매우 어려움':'background:#ffeaea;color:#c0392b',
      '어려움':'background:#fff3e0;color:#e65100',
      '보통':'background:#f9f9f9;color:#555',
      '쉬움':'background:#e8f5e9;color:#2e7d32',
      '매우 쉬움':'background:#e3f2fd;color:#1565c0',
      '':'background:#f5f5f5;color:#aaa'
    };
    const rows = qStat.map(q=>{
      const adjS = diffStyle[q.adjDiff]||diffStyle[''];
      const differed = q.diff && q.adjDiff && q.diff!==q.adjDiff && q.obsRate!==null;
      return `<tr>
        <td style="text-align:center;font-weight:500;">${q.num}</td>
        <td style="font-size:11px;max-width:100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${q.area||'-'}</td>
        <td style="text-align:center;">${q.score||'-'}</td>
        <td style="text-align:center;font-size:12px;">${q.diff||'-'}</td>
        <td style="text-align:center;font-size:12px;${adjS}">${q.adjDiff||'-'}</td>
        <td style="text-align:center;">${q.obsRate!==null?q.obsRate.toFixed(1)+'%':'-'}</td>
        <td style="text-align:center;">${differed?'⚠️':''}</td>
      </tr>`;
    }).join('');
    diffArea.innerHTML = `<div style="font-weight:600;color:#3266ad;font-size:14px;margin-bottom:10px;border-bottom:1px solid #e8edf5;padding-bottom:6px;">문항별 난이도 분석</div>
      <div class="student-table-wrap"><table class="student-table" style="font-size:12px;">
        <thead><tr><th>문항</th><th>내용영역</th><th>배점</th><th>출제난이도</th><th>체감난이도</th><th>실제정답률</th><th>이슈</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <div style="font-size:10px;color:#888;margin-top:6px;">⚠️ 출제 난이도와 체감 난이도가 다른 문항 — 다음 출제 시 난이도 조정 검토 권장</div>`;
  }

  // ③ 학습유형 분포
  const typeArea = el(ex,'learningtype-area');
  if(typeArea && studentStats.length) {
    const types = ['우수·심화형','안정·성실형','영역편차형','도전·잠재형','발전가능형','기초보강필요형'];
    const typeColor = {'우수·심화형':'#4caf50','안정·성실형':'#2196f3','영역편차형':'#ff9800','도전·잠재형':'#9c27b0','발전가능형':'#00bcd4','기초보강필요형':'#f44336'};
    const typeDesc = {
      '우수·심화형':'전반적으로 높은 이해도, 심화 학습 적합',
      '안정·성실형':'모든 영역에서 고르고 안정적인 성과',
      '영역편차형':'특정 성취기준 강점/약점이 뚜렷함',
      '도전·잠재형':'고난도 도전 의지와 잠재력 확인',
      '발전가능형':'기본 습득 후 성장 가능성 있음',
      '기초보강필요형':'기초 개념 반복 학습 필요'
    };
    const cnt = {}; types.forEach(t=>cnt[t]=0);
    studentStats.forEach(s=>{ if(cnt[s.learningType]!==undefined) cnt[s.learningType]++; });
    const total = studentStats.length;
    const bars = types.map(t=>{
      const n = cnt[t]||0, pct = total ? n/total*100 : 0;
      return `<div style="display:flex;align-items:center;gap:8px;margin-bottom:7px;">
        <div style="width:85px;font-size:11px;color:${typeColor[t]};font-weight:600;flex-shrink:0;">${t}</div>
        <div style="flex:1;background:#f0f0f0;border-radius:4px;height:16px;overflow:hidden;">
          <div style="width:${pct.toFixed(1)}%;background:${typeColor[t]};height:100%;border-radius:4px;"></div>
        </div>
        <div style="width:70px;text-align:right;font-size:11px;color:#555;">${n}명 (${pct.toFixed(0)}%)</div>
        <div style="width:120px;font-size:10px;color:#999;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${typeDesc[t]}</div>
      </div>`;
    }).join('');
    typeArea.innerHTML = `<div style="font-weight:600;color:#3266ad;font-size:14px;margin-bottom:12px;border-bottom:1px solid #e8edf5;padding-bottom:6px;">학습유형 분포 (총 ${total}명)</div>
      ${bars}
      <div style="font-size:10px;color:#aaa;margin-top:6px;">학습유형은 정답률 패턴과 고난도 정복률을 기반으로 자동 분류됩니다. 학생 목록에서 개별 학생의 📋 분석 버튼을 클릭하면 성취기준별 강약점과 교사 관찰기록 초안을 확인할 수 있습니다.</div>`;
  }
}

// ── 학생 성취기준 분석 모달 ────────────────────────────────────────
function showStudentSpec(ex, ban, no) {
  const d = getD(ex);
  if(!d.oxAnalysis) { alert('정오표를 먼저 업로드하세요.'); return; }
  const {qStat, stdMap, studentStats} = d.oxAnalysis;
  const stu = studentStats.find(s=>s.ban===ban&&s.no===no);
  if(!stu) { alert('해당 학생('+ban+'반 '+no+'번)의 O/X 데이터를 찾을 수 없습니다.'); return; }

  const examStu = d.students?.find(s=>+s.classNum===ban&&+s.bangNo===no);
  const name = (stu.name||examStu?.name||'') || ban+'반 '+no+'번';
  const total = examStu ? examStu.total.toFixed(1) : stu.totalScore.toFixed(1);
  const achieve = examStu?.achieve || '';

  // 성취기준별 성과 표
  const keys = Object.keys(stdMap);
  const stdRows = keys.map(key => {
    const std = stdMap[key];
    const perf = stu.stdPerf[key] || {correct:0,total:0,rate:0};
    const qRates = std.qs.map(q=>q.obsRate).filter(r=>r!==null);
    const classAvg = qRates.length ? qRates.reduce((a,b)=>a+b,0)/qRates.length/100 : 0.5;
    const diff = perf.rate - classAvg;
    const icon = diff > 0.12 ? '🟢 강점' : diff < -0.12 ? '🔴 약점' : '🟡 보통';
    return `<tr>
      <td style="font-size:11px;font-weight:600;">${std.code||key}</td>
      <td style="font-size:11px;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${std.text}">${std.text||std.area||'-'}</td>
      <td style="text-align:center;">${perf.correct}/${perf.total}</td>
      <td style="text-align:center;font-weight:600;color:${diff>0.12?'#2e7d32':diff<-0.12?'#c0392b':'#555'}">${(perf.rate*100).toFixed(0)}%</td>
      <td style="text-align:center;color:#888;">${(classAvg*100).toFixed(0)}%</td>
      <td style="text-align:center;">${icon}</td>
    </tr>`;
  }).join('');

  const draft = buildSpecDraft(stu, stdMap, name, d.basicInfo?.type==='기말'?'기말고사':'중간고사');
  // 세 섹션 파싱
  const seSpecMatch = draft.match(/\[세특 초안\]\n([\s\S]*?)\n\n\[근거 데이터\]/);
  const evidenceMatch = draft.match(/\[근거 데이터\]\n([\s\S]*?)\n\n\[학생 환류\]/);
  const feedbackMatch = draft.match(/\[학생 환류\]\n([\s\S]*?)$/);
  const seSpecText = seSpecMatch ? seSpecMatch[1].trim() : draft;
  const evidenceText = evidenceMatch ? evidenceMatch[1].trim() : '';
  const feedbackText = feedbackMatch ? feedbackMatch[1].trim() : '';

  const boost = stu.weightedRate!==null&&stu.weightedRate!==undefined ? stu.weightedRate - stu.overallRate*100 : null;
  const boostStr = boost!==null ? (boost>=0?'+':'')+boost.toFixed(1) : '-';
  const boostColor = boost===null?'#888':boost>=0?'#2e7d32':'#c0392b';
  // 현재 학생 정보 저장 (인쇄용)
  document.getElementById('specModal').dataset.ex=ex;
  document.getElementById('specModal').dataset.ban=ban;
  document.getElementById('specModal').dataset.no=no;

  document.getElementById('specModal-title').textContent = name + ' — 학생 분석 보고서';
  document.getElementById('specModal-summary').innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:8px;">
      <div style="text-align:center;padding:8px;background:#f0f8ff;border-radius:6px;border:1px solid #d0e8f8;">
        <div style="font-size:10px;color:#888;margin-bottom:2px;">고난도 정답률</div>
        <div style="font-size:18px;font-weight:700;color:#3266ad;">${stu.hardRate!==null?stu.hardRate.toFixed(1):'−'}%</div>
      </div>
      <div style="text-align:center;padding:8px;background:#f7f0ff;border-radius:6px;border:1px solid #e0d0f8;">
        <div style="font-size:10px;color:#888;margin-bottom:2px;">난이도 가중%</div>
        <div style="font-size:18px;font-weight:700;color:#7F77DD;">${stu.weightedRate!==null?stu.weightedRate.toFixed(1):'−'}</div>
      </div>
      <div style="text-align:center;padding:8px;background:#f0fff4;border-radius:6px;border:1px solid #c8e6c9;">
        <div style="font-size:10px;color:#888;margin-bottom:2px;">일반 점수%</div>
        <div style="font-size:18px;font-weight:700;color:#2e7d32;">${(stu.overallRate*100).toFixed(1)}</div>
      </div>
      <div style="text-align:center;padding:8px;background:#fffbf0;border-radius:6px;border:1px solid #f0e0b0;">
        <div style="font-size:10px;color:#888;margin-bottom:2px;">상승폭</div>
        <div style="font-size:18px;font-weight:700;color:${boostColor};">${boostStr}</div>
      </div>
    </div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12px;padding:4px 2px;">
      <span>🎯 ${stu.learningType}</span>
      <span>🏆 총점 <strong>${total}점</strong></span>
      ${achieve?`<span>📋 <strong>${achieve}</strong></span>`:''}
      <span>💪 고난도 ${stu.hardGot}/${stu.hardTotal}문항</span>
      ${stu.hardRank?`<span>🥇 고난도 정복 순위 <strong>${stu.hardRank}/${studentStats.length}명</strong></span>`:''}
    </div>`;

  // 문항별 풀이 현황 탭 + 성취기준별 탭
  const itemRows = (stu.itemMarks||[]).map(m => {
    const label = m.isEssay ? `주${m.origNum}` : String(m.origNum);
    const result = m.unknown ? '-' : m.correct ? '<span style="color:#2e7d32;font-weight:600;">정답</span>' : '<span style="color:#c0392b;">오답</span>';
    const diffStyle = m.diff==='어려움'||m.diff==='매우 어려움'?'color:#c0392b;font-weight:600':m.diff==='쉬움'||m.diff==='매우 쉬움'?'color:#2e7d32':'color:#888';
    const rateStr = m.obsRate!==null ? m.obsRate.toFixed(1)+'%' : '-';
    return `<tr><td style="text-align:center;">${label}</td><td style="text-align:center;">${result}</td><td style="text-align:center;font-size:11px;${diffStyle}">${m.diff||'-'}</td><td style="font-size:11px;max-width:100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${m.area}">${m.area||'-'}</td><td style="font-size:10px;color:#666;">${m.stdCode||'-'}</td><td style="text-align:center;font-size:11px;">${rateStr}</td></tr>`;
  }).join('');

  document.getElementById('specModal-stdtable').innerHTML = `
    <div style="margin-bottom:6px;display:flex;gap:6px;">
      <button class="btn btn-primary" ${onAttr('click','toggleSpecStdView','@@this@@',0)} style="padding:4px 10px;font-size:11px;">문항별</button>
      <button class="btn" ${onAttr('click','toggleSpecStdView','@@this@@',1)} style="padding:4px 10px;font-size:11px;">성취기준별</button>
    </div>
    <div>
      <table class="student-table" style="font-size:12px;">
        <thead><tr><th>문항</th><th>결과</th><th>난이도</th><th>내용영역</th><th>성취기준</th><th>실제 정답률</th></tr></thead>
        <tbody>${itemRows}</tbody>
      </table>
    </div>
    <div style="display:none;">
      <table class="student-table" style="font-size:12px;">
        <thead><tr><th>기준코드</th><th>성취기준</th><th>정답</th><th>학생정답률</th><th>학급평균</th><th>진단</th></tr></thead>
        <tbody>${stdRows}</tbody>
      </table>
    </div>`;
  // 이전에 다듬거나 고쳐 쓴 내용이 있으면(AI 다듬기 포함) 새로 만든 초안 대신 그걸 보여준다 —
  // 예전엔 모달 열 때마다 항상 새로 생성해서 AI로 다듬은 내용이 그대로 사라졌었다(2026-09-28 수정).
  const specCacheKey = ex+'-'+ban+'-'+no;
  const cachedSpec = _specAiCache[specCacheKey];
  document.getElementById('specModal-draft').value = cachedSpec ?? seSpecText;
  const evEl = document.getElementById('specModal-evidence-content');
  if(evEl) evEl.innerHTML = evidenceText.replace(/\n/g,'<br>').replace(/■/g,'<strong>■</strong>');
  const fbEl = document.getElementById('specModal-feedback');
  if(fbEl) fbEl.value = feedbackText;
  const specStatusEl = document.getElementById('aiRefineSpecStatus');
  if(specStatusEl) specStatusEl.textContent = cachedSpec ? '📝 이전에 다듬거나 고친 내용을 불러왔습니다.' : '';
  switchSpecTab('sespec');
  updateSpecCharCount();
  document.getElementById('specModal').style.display = 'flex';
}


// ── 세특 모달 탭 전환 ──
function switchSpecTab(tab) {
  ['sespec','evidence','feedback'].forEach(t=>{
    const btn=document.getElementById('spec-tab-btn-'+t);
    const panel=document.getElementById('spec-panel-'+t);
    if(btn){
      btn.style.borderBottomColor=t===tab?'#3266ad':'transparent';
      btn.style.color=t===tab?'#3266ad':'#888';
    }
    if(panel) panel.style.display=t===tab?'':'none';
  });
}

// ── 세특 글자수 카운터 ──
function updateSpecCharCount() {
  const ta=document.getElementById('specModal-draft');
  const cnt=document.getElementById('specModal-charcount');
  if(!ta||!cnt) return;
  const n=ta.value.length;
  cnt.textContent=n+'자';
  cnt.style.color=n>500?'#c0392b':n>400?'#e67e22':'#3266ad';
  renderForbiddenWarning(ta.value, 'specModal-forbiddenWarn');
  // 직접 고치거나 AI로 다듬은 내용을 그때그때 캐시에 저장 — AI 다듬기(runAiSpecRefine)도
  // 끝나면 이 함수를 호출하므로(onDone) 수동 편집·AI 다듬기 결과 둘 다 여기서 잡힌다.
  const modal=document.getElementById('specModal');
  if(modal?.dataset.ex && modal.dataset.ban && modal.dataset.no) {
    _specAiCache[modal.dataset.ex+'-'+modal.dataset.ban+'-'+modal.dataset.no]=ta.value;
  }
}

// ── 세특 초안 복사 ──
function copySpecDraft() {
  const ta=document.getElementById('specModal-draft');
  if(!ta||!ta.value.trim()){ alert('복사할 내용이 없습니다.'); return; }
  navigator.clipboard.writeText(ta.value).then(()=>{
    const btn=event.currentTarget;
    const orig=btn.textContent;
    btn.textContent='✅ 복사됨';
    setTimeout(()=>btn.textContent=orig,1500);
  }).catch(()=>{
    ta.select(); document.execCommand('copy');
    alert('복사되었습니다.');
  });
}

// ── 학생 환류 복사 ──
function copyFeedbackDraft() {
  const ta=document.getElementById('specModal-feedback');
  if(!ta||!ta.value.trim()){ alert('복사할 내용이 없습니다.'); return; }
  navigator.clipboard.writeText(ta.value).then(()=>{
    const btn=event.currentTarget;
    const orig=btn.textContent;
    btn.textContent='✅ 복사됨';
    setTimeout(()=>btn.textContent=orig,1500);
  }).catch(()=>{
    ta.select(); document.execCommand('copy');
    alert('복사되었습니다.');
  });
}

// 성취기준 텍스트를 20자 내외로 줄일 때 단어(어절) 중간이 아니라 공백 기준으로 자른다
// (예: "등차수열과 등비수열의 합을 구할 수 있다" → 예전엔 "...구할 수 활"처럼 다음 단어
// 중간에서 잘렸음 — 2026-09-09 가상 데이터 테스트 중 발견·수정).
function truncWord(text, max) {
  const s = String(text || '');
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut).trim() + '…';
}

function buildSpecDraft(stu, stdMap, name, examName) {
  const keys = Object.keys(stdMap);
  // ── 강점/약점 성취기준 분류 ──
  const strongStds = [], weakStds = [], partialStds = [];
  keys.forEach(key => {
    const std = stdMap[key];
    const perf = stu.stdPerf[key] || {rate:0,correct:0,total:0};
    const qRates = std.qs.map(q=>q.obsRate).filter(r=>r!==null);
    const classAvg = qRates.length ? qRates.reduce((a,b)=>a+b,0)/qRates.length/100 : 0.5;
    const label = std.text ? truncWord(std.text.replace(/\(.*?\)/g,'').trim(), 20) : std.code||key;
    const code = std.code||key;
    // 문항이 1개뿐인 성취기준은 우연히 맞혔을(또는 실수로 틀렸을) 가능성을 배제할 수
    // 없어 강점/약점으로 단정하지 않고 "부분 이해"로만 참고한다.
    const enoughItems = perf.total >= 2;
    if(enoughItems && perf.rate >= 0.8 && perf.rate > classAvg+0.1)
      strongStds.push({label,code,perf,total:perf.total,classAvg});
    else if(enoughItems && perf.rate <= 0.4 && perf.rate < classAvg-0.05)
      weakStds.push({label,code,perf,total:perf.total,classAvg});
    else if(perf.rate > 0.4 && perf.rate < 0.7)
      partialStds.push({label,code,perf});
  });

  // ── 고난도 문항 분석 ──
  const hardItems = (stu.itemMarks||[]).filter(m=>m.diff==='어려움'||m.diff==='매우 어려움');
  const hardSolved = hardItems.filter(m=>m.correct);
  const hardByArea = {};
  hardSolved.forEach(m => {
    const k = m.area||m.stdCode||'기타';
    if(!hardByArea[k]) hardByArea[k]={area:k,code:m.stdCode,count:0,diff:m.diff};
    hardByArea[k].count++;
  });

  // ── 학습 유형 표현 (생기부 어미 형식) ──
  const typeExpMap = {
    '우수·심화형':'전반적으로 높은 수준의 이해력을 바탕으로 심화 문항에도 안정적으로 대응하는 역량을 보임.',
    '안정·성실형':'모든 성취기준에서 고르고 안정적인 학습 성취를 나타냄.',
    '영역편차형':'성취기준별 이해도에 차이가 있으며, 강점 영역의 학습 방식을 취약 영역에 적용하면 향상이 기대됨.',
    '도전·잠재형':'난이도 높은 문항에 적극적으로 도전하는 탐구 태도가 돋보이며 잠재적 역량이 확인됨.',
    '발전가능형':'기본 개념을 습득하고 있으며 꾸준한 학습을 통해 성취도가 향상될 것으로 기대됨.',
    '기초보강필요형':'핵심 개념에 대한 반복 학습을 통해 기초 역량을 강화하면 성취도 향상이 기대됨.'
  };
  const typeExpr = typeExpMap[stu.learningType] || '';

  // ══════════════════════════════════════════════════════
  //  ① 세특 초안 (생기부 기재요령 준수)
  //  - 500자 이내 / -함·-임·-었음 어미 / 점수·등급 금지
  //  - 성취기준 코드 명시 / 긍정적·발전적 서술
  // ══════════════════════════════════════════════════════
  let seSpec = '';

  // 강점 성취기준
  if(strongStds.length) {
    const main = strongStds[0];
    seSpec += `${main.label} 관련 개념을 정확히 이해하고 이를 문항에 적용하는 능력이 우수함`;
    if(strongStds.length > 1) {
      const rest = strongStds.slice(1).map(s=>s.label).join(', ');
      seSpec += `, ${rest} 영역에서도 학급 평균을 상회하는 높은 성취도를 보임`;
    }
    seSpec += '. ';
  }

  // 고난도 문항 정복
  if(hardSolved.length > 0 && hardItems.length > 0) {
    const areaNames = Object.values(hardByArea).map(h=>h.area).filter(Boolean).slice(0,2);
    if(areaNames.length) {
      seSpec += `${areaNames.join(', ')} 관련 고난도 문항에서도 논리적 사고력을 발휘하여 정확하게 풀어냄. `;
    } else {
      seSpec += `학급 평균 정답률이 낮은 고난도 문항에서도 분석적 사고력을 발휘하여 풀어냄. `;
    }
  }

  // 학습 유형
  if(typeExpr) seSpec += typeExpr + ' ';

  // 부분 이해 성취기준 (긍정적 표현)
  if(partialStds.length && seSpec.length < 300) {
    const ps = partialStds[0];
    seSpec += `${ps.label} 영역은 기본 개념을 갖추고 있으며 복합적 적용 학습을 통해 더 높은 성취가 기대됨. `;
  }

  // 약점 성취기준 (발전 가능성 표현으로)
  if(weakStds.length && seSpec.length < 380) {
    const ws = weakStds[0];
    seSpec += `${ws.label} 관련 개념의 추가 탐구를 통해 성취도 향상이 기대됨.`;
  }

  // 강점도 약점도 없을 경우
  if(!seSpec.trim()) {
    seSpec = `${examName} 전반에 걸쳐 성취기준별 이해와 적용 능력을 고르게 발휘함. `;
    if(typeExpr) seSpec += typeExpr;
  }

  // 500자 초과 시 자르기
  if(seSpec.length > 500) seSpec = seSpec.slice(0,497) + '...';

  // ══════════════════════════════════════════════════════
  //  ② 근거 데이터 (교사 내부 참고, 생기부 직접 기재 금지)
  // ══════════════════════════════════════════════════════
  const boost = stu.weightedRate!==null&&stu.weightedRate!==undefined ? stu.weightedRate-stu.overallRate*100 : null;
  const boostStr = boost!==null?(boost>=0?'+':'')+boost.toFixed(1):'−';
  const posRow = [
    `일반 정답률 ${(stu.overallRate*100).toFixed(1)}%`,
    stu.weightedRate!==null?`난이도 가중 ${stu.weightedRate.toFixed(1)}%(${boostStr}p)`:'',
    stu.hardRate!==null?`고난도 정답률 ${stu.hardRate.toFixed(1)}%`:'',
    stu.hardRank?(stu.hardRank+'/'+((stu.itemMarks||[]).length||'?')+'위 (고난도 기준)'):'',
  ].filter(Boolean).join(' · ');

  let evidence = '';
  if(strongStds.length) {
    evidence += `■ 강점 성취기준\n${strongStds.map(s=>`  ${s.code} [${s.label}] — 정답률 ${Math.round(s.perf.rate*100)}%(${s.perf.correct}/${s.perf.total}), 학급평균 ${Math.round(s.classAvg*100)}%`).join('\n')}\n\n`;
  }
  if(hardSolved.length) {
    evidence += `■ 고난도 정복\n${Object.values(hardByArea).map(h=>`  ${h.area||h.code} (${h.diff}) — ${h.count}문항 정답 / 전체 고난도 ${hardItems.length}문항`).join('\n')}\n\n`;
  }
  if(partialStds.length) {
    evidence += `■ 부분 이해 (기본→심화 연계 필요)\n${partialStds.map(s=>`  ${s.code} [${s.label}] — ${Math.round(s.perf.rate*100)}%(${s.perf.correct}/${s.perf.total})`).join('\n')}\n\n`;
  }
  if(weakStds.length) {
    evidence += `■ 보완 필요 성취기준\n${weakStds.map(s=>`  ${s.code} [${s.label}] — 정답률 ${Math.round(s.perf.rate*100)}%(${s.perf.correct}/${s.perf.total}), 학급평균 ${Math.round(s.classAvg*100)}%`).join('\n')}\n\n`;
  }
  if(posRow) evidence += `■ 전체 위치\n  ${posRow}\n`;

  // ══════════════════════════════════════════════════════
  //  ③ 학생 환류 문장
  // ══════════════════════════════════════════════════════
  let fb = '';
  if(strongStds.length) {
    strongStds.slice(0,2).forEach(s=>{
      fb += `✅ ${s.label} 영역은 잘 이해하고 있어요. 자신감을 가져도 좋습니다.\n`;
    });
  }
  weakStds.slice(0,3).forEach(s=>{
    fb += `📖 ${s.label} 영역 정답률이 ${Math.round(s.perf.rate*100)}%였어요. 교과서 기본 문제부터 단계적으로 복습해 보세요.\n`;
  });
  partialStds.slice(0,2).forEach(s=>{
    fb += `📝 ${s.label} 영역은 기본 개념은 갖추고 있어요. 복합 응용 문제 연습을 늘려보세요.\n`;
  });
  if(hardSolved.length === 0 && hardItems.length > 0) {
    fb += `💪 고난도 문항에 도전해 보세요. 꾸준히 연습하면 실력이 오릅니다.\n`;
  } else if(hardSolved.length > 0) {
    fb += `🌟 어려운 문항도 잘 풀어냈어요! 이 강점을 계속 살려나가세요.\n`;
  }
  if(!fb) fb = '전반적으로 고르게 잘 하고 있어요. 현재 학습 방법을 유지하면서 부족한 부분을 조금씩 채워나가세요.\n';

  return `[세특 초안]\n${seSpec.trim()}\n\n[근거 데이터]\n${evidence.trim()}\n\n[학생 환류]\n${fb.trim()}`;
}

// ── 현재 specModal의 학생 보고서 인쇄 ──
function printCurrentStudentReport() {
  const modal = document.getElementById('specModal');
  const ex=modal.dataset.ex, ban=parseInt(modal.dataset.ban), no=parseInt(modal.dataset.no);
  if(!ex||!ban||!no) { alert('학생 정보를 찾을 수 없습니다.'); return; }
  printStudentReport(ex, ban, no);
}

// ── PDF 스타일 학생 보고서 생성 및 인쇄 ──
function printStudentReport(ex, ban, no) {
  const d = getD(ex);
  if(!d.oxAnalysis) { alert('정오표를 먼저 업로드하세요.'); return; }
  const {qStat, stdMap, studentStats} = d.oxAnalysis;
  const stu = studentStats.find(s=>s.ban===ban&&s.no===no);
  if(!stu) { alert('O/X 데이터를 찾을 수 없습니다.'); return; }

  const examStu = d.students?.find(s=>+s.classNum===ban&&+s.bangNo===no);
  const name = stu.name||examStu?.name||ban+'반 '+no+'번';
  const total = examStu ? examStu.total.toFixed(1) : stu.totalScore.toFixed(1);
  const achieve = examStu?.achieve||'';
  const examName = (d.basicInfo?.year||'')+'학년도 '+(d.basicInfo?.semester||'')+'학기 '+(d.basicInfo?.type||'')+'고사';
  const subj = d.basicInfo?.subject||'';
  const boost = stu.weightedRate!==null ? stu.weightedRate-stu.overallRate*100 : null;
  const boostStr = boost!==null ? (boost>=0?'+':'')+boost.toFixed(1) : '−';

  // 문항별 행
  const itemRowsHtml = (stu.itemMarks||[]).map(m => {
    const label = m.isEssay ? `주${m.origNum}` : String(m.origNum||m.num);
    const result = m.unknown?'−':m.correct?'정답':'오답';
    const rColor = m.unknown?'#888':m.correct?'#2e7d32':'#c0392b';
    const diffC = m.diff==='어려움'||m.diff==='매우 어려움'?'#c0392b':m.diff==='쉬움'||m.diff==='매우 쉬움'?'#2e7d32':'#555';
    const rateStr = m.obsRate!==null?m.obsRate.toFixed(1)+'%':'−';
    return `<tr>
      <td style="text-align:center;">${label}</td>
      <td style="text-align:center;color:${rColor};font-weight:600;">${result}</td>
      <td style="text-align:center;color:${diffC};">${m.diff||'−'}</td>
      <td>${m.area||'−'}</td>
      <td style="color:#666;">${m.stdCode||'−'}</td>
      <td style="text-align:center;">${rateStr}</td>
    </tr>`;
  }).join('');

  // 성취기준 근거
  const keys = Object.keys(stdMap);
  const strongStds=[], weakStds=[];
  keys.forEach(key=>{
    const std=stdMap[key]; const perf=stu.stdPerf[key]||{rate:0,correct:0,total:0};
    const qRates=std.qs.map(q=>q.obsRate).filter(r=>r!==null);
    const avg=qRates.length?qRates.reduce((a,b)=>a+b,0)/qRates.length/100:0.5;
    const enoughItems = perf.total >= 2; // 1문항짜리는 우연/실수 가능성 배제 못해 강점·약점 판정 보류
    if(enoughItems&&perf.rate>=0.8&&perf.rate>avg+0.1) strongStds.push({code:std.code||key,label:std.text||key,perf});
    else if(enoughItems&&perf.rate<=0.4&&perf.rate<avg-0.05) weakStds.push({code:std.code||key,label:std.text||key,perf});
  });
  const hardItems=(stu.itemMarks||[]).filter(m=>m.diff==='어려움'||m.diff==='매우 어려움');
  const hardByStd={};
  hardItems.forEach(m=>{
    const k=m.stdCode||m.area||'기타';
    if(!hardByStd[k]) hardByStd[k]={label:m.area||m.stdCode,total:0,got:0,diff:m.diff};
    hardByStd[k].total++;
    if(m.correct) hardByStd[k].got++;
  });

  const draft = buildSpecDraft(stu, stdMap, name, d.basicInfo?.type==='기말'?'기말고사':'중간고사');
  const obsMatch=draft.match(/\[세특 초안\]\n([\s\S]*?)\n\n\[근거 데이터\]/);
  const fbMatch=draft.match(/\[학생 환류\]\n([\s\S]*?)$/);
  const obsText=obsMatch?obsMatch[1]:'';
  const fbText=fbMatch?fbMatch[1]:'';

  const strongRow=strongStds.map(s=>`${s.code} ${truncWord(s.label,20)} ${Math.round(s.perf.rate*100)}%(${s.perf.correct}/${s.perf.total})`).join(' / ')||'−';
  const hardRow=Object.values(hardByStd).map(h=>`${h.label} — ${h.diff} ${h.got}/${h.total}개 정답`).join(' / ')||'−';
  const weakRow=weakStds.map(s=>`${s.code} ${truncWord(s.label,20)} ${Math.round(s.perf.rate*100)}%(${s.perf.correct}/${s.perf.total})`).join(' / ')||'−';
  const posRow=`일반 ${(stu.overallRate*100).toFixed(1)}%${stu.hardRank?` · 순위 ${stu.hardRank}/${studentStats.length}명`:''} / 난이도 가중 ${stu.weightedRate!==null?stu.weightedRate.toFixed(1):'−'}% · 고난도 정답률 ${stu.hardRate!==null?stu.hardRate.toFixed(1):'−'}%`;

  const reportHtml = `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
  <title>학생 보고서 — ${name}</title>
  <style>
    @media print{.no-print{display:none}@page{margin:18mm}}
    *{box-sizing:border-box}body{font-family:'맑은 고딕',sans-serif;font-size:13px;color:#1a1a1a;padding:24px 32px;max-width:860px;margin:0 auto;}
    h1{font-size:22px;font-weight:700;margin:0 0 4px;}.meta{color:#888;font-size:12px;margin-bottom:20px;}
    h2{font-size:17px;font-weight:700;border-bottom:2px solid #3266ad;padding-bottom:6px;margin:20px 0 8px;}
    h3{font-size:14px;font-weight:700;margin:16px 0 8px;color:#3266ad;}
    .subinfo{color:#666;font-size:12px;margin-bottom:10px;}
    .metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px;}
    .metric-box{text-align:center;padding:12px;border:1px solid #e0e0e0;border-radius:8px;background:#fafafa;}
    .metric-label{font-size:11px;color:#888;margin-bottom:4px;}
    .metric-val{font-size:22px;font-weight:700;}
    table{width:100%;border-collapse:collapse;margin-bottom:12px;font-size:12px;}
    th{background:#f0f4f8;padding:6px 8px;text-align:left;border:1px solid #ddd;font-weight:600;}
    td{padding:5px 8px;border:1px solid #ddd;vertical-align:top;}
    .evidence td:first-child{width:90px;font-weight:600;background:#f7f8fa;white-space:nowrap;}
    .obs-box{background:#f7f8fa;border:1px solid #e0e4ea;border-radius:6px;padding:12px;line-height:1.8;white-space:pre-wrap;margin-bottom:12px;}
    .fb-box{background:#f0fff4;border:1px solid #b8e0c0;border-radius:6px;padding:12px;line-height:1.8;white-space:pre-wrap;}
  </style></head><body>
  <button class="no-print" ${onAttr('click','doPrint')} style="margin-bottom:16px;padding:8px 18px;background:#3266ad;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:13px;">🖨️ 인쇄</button>
  <h1>${subj} 학생 성취 분석 보고서</h1>
  <div class="meta">${examName} · 출력 ${new Date().toLocaleString('ko-KR')}</div>
  <h2>${name} (${ban}반 ${no}번${achieve?' · 성취수준 '+achieve:''})</h2>
  <div class="metrics">
    <div class="metric-box"><div class="metric-label">고난도 정답률</div><div class="metric-val" style="color:#3266ad;">${stu.hardRate!==null?stu.hardRate.toFixed(1):'−'}%</div></div>
    <div class="metric-box"><div class="metric-label">난이도 가중%</div><div class="metric-val" style="color:#7F77DD;">${stu.weightedRate!==null?stu.weightedRate.toFixed(1):'−'}</div></div>
    <div class="metric-box"><div class="metric-label">일반 점수%</div><div class="metric-val" style="color:#2e7d32;">${(stu.overallRate*100).toFixed(1)}</div></div>
    <div class="metric-box"><div class="metric-label">상승폭</div><div class="metric-val" style="color:${boost===null?'#888':boost>=0?'#2e7d32':'#c0392b'};">${boostStr}</div></div>
  </div>
  <h3>문항별 풀이 현황</h3>
  <table>
    <thead><tr><th>문항</th><th>결과</th><th>난이도</th><th>내용영역</th><th>성취기준</th><th>정답률</th></tr></thead>
    <tbody>${itemRowsHtml}</tbody>
  </table>
  <h3>세부능력특기사항 초안</h3>
  <div class="obs-box">${obsText||'−'}</div>
  <h3>근거 데이터</h3>
  <table>
    <tr><td style="width:90px;font-weight:600;background:#f7f8fa;">강점 성취기준</td><td>${strongRow}</td></tr>
    <tr><td style="font-weight:600;background:#f7f8fa;">고난도 문항</td><td>${hardRow}</td></tr>
    <tr><td style="font-weight:600;background:#f7f8fa;">취약 성취기준</td><td>${weakRow}</td></tr>
    <tr><td style="font-weight:600;background:#f7f8fa;">종합 성취도</td><td>${posRow}</td></tr>
  </table>
  <h3>학생 환류 문장</h3>
  <div class="fb-box">${fbText||'−'}</div>
  <div class="no-print" style="margin-top:24px;text-align:center;">
    <button ${onAttr('click','doPrint')} style="padding:8px 24px;background:#3266ad;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:14px;">인쇄 / PDF 저장</button>
  </div>
</body></html>`;

  const win = window.open('', '_blank');
  if(!win) { alert('팝업이 차단되었습니다. 팝업을 허용해주세요.'); return; }
  win.document.write(reportHtml);
  win.document.close();
}

function closeSpecModal() {
  const modal = document.getElementById('specModal');
  if(modal) modal.style.display='none';
}

// ══ 학기말 종합 세특 모달 ══
let _synthEvidence = { mid: '', fin: '' }; // AI 다듬기용 근거 데이터(중간/기말 각각), openSynthSpecModal에서 채움
let _synthAiCache = {}; // 학기말 종합 세특 캐시: {"반-번호": {combined}} — confirmSave()에서 저장 파일에 포함됨
let _specAiCache = {}; // 중간/기말고사 탭 개별 학생 세특(AI 다듬기 포함) 캐시: {"ex-반-번호": 문장} — showStudentSpec에서 읽고 updateSpecCharCount에서 씀. confirmSave()에서 저장 파일에 포함됨

function openSynthSpecModal(ban, no) {
  const stu = synthStudents.find(s=>+s.classNum===+ban&&+s.bangNo===+no);
  if(!stu) return;
  const name = stu.name || `${ban}/${no}`;
  const modal = document.getElementById('synthSpecModal');
  modal.dataset.ban = ban;
  modal.dataset.no = no;
  const cached = _synthAiCache[ban+'-'+no];

  document.getElementById('synthSpecModal-title').textContent = name + ' — 학기말 종합 세특 초안';
  document.getElementById('synthSpecModal-summary').innerHTML =
    `<span>📘 중간: <strong>${stu.midScore!=null?stu.midScore.toFixed(1):'−'}</strong></span>`+
    (stu.perfScore!=null?`<span>📊 수행: <strong>${stu.perfScore.toFixed(1)}</strong></span>`:'')+
    (stu.finScore!=null?`<span>📗 기말: <strong>${stu.finScore.toFixed(1)}</strong></span>`:'')+
    `<span>🏆 학기말: <strong style="color:#7F77DD;">${stu.synthTotal!=null?stu.synthTotal.toFixed(1):'−'}</strong></span>`+
    `<span>석차: <strong>${stu.synthRank||'−'}</strong></span>`+
    `<span>성취수준: <strong>${stu.synthAchieve||'−'}</strong></span>`;

  ['mid','fin'].forEach(ex=>{
    const d = getD(ex);
    const naEl = document.getElementById('synthSpec-'+ex+'-na');
    const ta = document.getElementById('synthSpec-'+ex+'-draft');
    const cntWrap = document.getElementById('synthSpec-'+ex+'-count').parentElement;
    _synthEvidence[ex] = '';
    if(!d.oxAnalysis || !d.students?.length) {
      naEl.style.display='block'; ta.style.display='none'; cntWrap.style.display='none'; return;
    }
    const exStu = d.students.find(x=>+x.classNum===+ban&&+x.bangNo===+no);
    if(!exStu) {
      naEl.style.display='block'; ta.style.display='none'; cntWrap.style.display='none'; return;
    }
    naEl.style.display='none'; ta.style.display='block'; cntWrap.style.display='flex';
    const stdMap = d.oxAnalysis.stdMap || {};
    const oxStu = (d.oxAnalysis.studentStats||[]).find(x=>x.ban===+ban&&x.no===+no) || exStu;
    const draft = buildSpecDraft(oxStu, stdMap, name, d.basicInfo?.type==='기말'?'기말고사':'중간고사');
    const seSpecMatch = draft.match(/\[세특 초안\]\n([\s\S]*?)\n\n\[근거 데이터\]/);
    const evidenceMatch = draft.match(/\[근거 데이터\]\n([\s\S]*?)\n\n\[학생 환류\]/);
    _synthEvidence[ex] = evidenceMatch ? evidenceMatch[1].trim() : '';
    const aiText = cached?.[ex];
    ta.value = aiText || (seSpecMatch ? seSpecMatch[1].trim() : draft);
    updateSynthSpecCount(ex);
    const statusEl = document.getElementById('aiRefineSynthStatus-'+ex);
    if (statusEl) statusEl.textContent = aiText ? '🤖 일괄 AI 다듬기 결과가 반영되어 있습니다. 필요시 다시 다듬거나 직접 수정하세요.' : '';
  });
  // 통합(종합) 세특 — 예전엔 모달 열 때마다 항상 비워졌지만, 이제 "선택 학생 세특 일괄
  // AI 다듬기"가 학생별 종합 세특까지 만들어 캐시에 저장하므로 있으면 그대로 채워준다.
  const combinedTa = document.getElementById('synthSpec-combined-draft');
  const combinedStatusEl = document.getElementById('aiRefineSynthStatus-combined');
  if (combinedTa) { combinedTa.value = cached?.combined || ''; updateSynthSpecCount('combined'); }
  if (combinedStatusEl) combinedStatusEl.textContent = cached?.combined ? '🤖 일괄 AI 다듬기 결과가 반영되어 있습니다. 필요시 다시 다듬거나 직접 수정하세요.' : '';
  modal.style.display='flex';
}

function closeSynthSpecModal() {
  document.getElementById('synthSpecModal').style.display='none';
}

function updateSynthSpecCount(ex) {
  const ta = document.getElementById('synthSpec-'+ex+'-draft');
  const cnt = document.getElementById('synthSpec-'+ex+'-count');
  const len = ta.value.length;
  cnt.textContent = len+'자';
  const baseColor = ex==='mid' ? '#3266ad' : ex==='fin' ? '#2e7d32' : '#6a4fb0';
  cnt.style.color = len>=500?'#e53935':len>=400?'#e65100':baseColor;
  renderForbiddenWarning(ta.value, 'synthSpec-'+ex+'-forbiddenWarn');
}

function copySynthSpec(ex) {
  const ta = document.getElementById('synthSpec-'+ex+'-draft');
  const label = ex==='mid'?'중간고사':ex==='fin'?'기말고사':'통합(중간+기말)';
  navigator.clipboard.writeText(ta.value).then(()=>{ alert(label+' 세특 초안이 복사되었습니다.'); })
    .catch(()=>{ ta.select(); document.execCommand('copy'); });
}

function printSynthSpecDraft(ex) {
  const modal = document.getElementById('synthSpecModal');
  printStudentReport(ex, +modal.dataset.ban, +modal.dataset.no);
}

function printSynthStudentReportFromModal() {
  const modal = document.getElementById('synthSpecModal');
  printSynthStudentReport(+modal.dataset.ban, +modal.dataset.no);
}

const SYNTH_REPORT_STYLE = `
  body{font-family:'맑은 고딕',sans-serif;font-size:13px;margin:30px 40px;color:#222;line-height:1.7;}
  h1{font-size:18px;color:#3C3489;border-bottom:2px solid #3C3489;padding-bottom:6px;margin-bottom:16px;}
  h2{font-size:14px;margin:20px 0 6px;padding:4px 10px;border-radius:4px;}
  h2.mid{background:#e6f1fb;color:#0c447c;}h2.fin{background:#e8f5e9;color:#1B5E20;}
  .summary{display:flex;gap:16px;background:#f7f8ff;border:1px solid #d0d8f0;border-radius:8px;padding:10px 16px;margin-bottom:18px;flex-wrap:wrap;}
  .summary span{white-space:nowrap;}.summary strong{font-size:15px;}
  .spec-box{background:#f9f9f9;border:1px solid #ddd;border-radius:6px;padding:12px;white-space:pre-wrap;font-size:13px;line-height:1.9;margin-bottom:6px;}
  .count-note{font-size:11px;color:#888;text-align:right;margin-bottom:14px;}
  .report-page{padding-bottom:20px;}
  .report-page + .report-page{margin-top:20px;border-top:2px dashed #ccc;padding-top:20px;page-break-before:always;}
  .no-print{margin-top:28px;text-align:center;}
  @media print{.no-print{display:none;}}
`;

// 학생 한 명의 보고서 내용(제목+요약+중간/기말 세특 초안)을 만든다 — 개별 출력(printSynthStudentReport)과
// 선택 학생 일괄 출력(printSynthAllReport)이 같은 조각을 재사용한다.
function buildSynthReportSection(stu) {
  const ban = stu.classNum, no = stu.bangNo;
  const name = stu.name || `${ban}/${no}`;

  function getDraft(ex) {
    const d = getD(ex);
    if(!d.oxAnalysis || !d.students?.length) return null;
    const exStu = d.students.find(x=>+x.classNum===+ban&&+x.bangNo===+no);
    if(!exStu) return null;
    const oxStu = (d.oxAnalysis.studentStats||[]).find(x=>x.ban===+ban&&x.no===+no) || exStu;
    const stdMap = d.oxAnalysis.stdMap || {};
    const draft = buildSpecDraft(oxStu, stdMap, name, d.basicInfo?.type==='기말'?'기말고사':'중간고사');
    const m = draft.match(/\[세특 초안\]\n([\s\S]*?)\n\n\[근거 데이터\]/);
    return m ? m[1].trim() : draft;
  }
  const midDraft = getDraft('mid');
  const finDraft = getDraft('fin');
  const midSubj = getD('mid').basicInfo?.subject||'';
  const finSubj = getD('fin').basicInfo?.subject||'';
  const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

  return `<div class="report-page">
<h1>${name} — 학기말 종합 보고서</h1>
<div class="summary">
  <span>📘 중간: <strong>${stu.midScore!=null?stu.midScore.toFixed(1):'−'}</strong></span>
  ${stu.perfScore!=null?`<span>📊 수행: <strong>${stu.perfScore.toFixed(1)}</strong></span>`:''}
  ${stu.finScore!=null?`<span>📗 기말: <strong>${stu.finScore.toFixed(1)}</strong></span>`:''}
  <span>🏆 학기말: <strong style="color:#3C3489;">${stu.synthTotal!=null?stu.synthTotal.toFixed(1):'−'}</strong></span>
  <span>석차: <strong>${stu.synthRank||'−'}</strong></span>
  <span>등급: <strong>${stu.synthGrade||'−'}</strong></span>
  <span>성취수준: <strong>${stu.synthAchieve||'−'}</strong></span>
</div>
${midDraft?`<h2 class="mid">📘 중간고사 세부능력특기사항 초안${midSubj?' ('+midSubj+')':''}</h2>
<div class="spec-box">${esc(midDraft)}</div>
<div class="count-note">${midDraft.length}자 / 500자 이내 권장</div>`:'<p style="color:#aaa;">중간고사 세특 데이터 없음</p>'}
${finDraft?`<h2 class="fin">📗 기말고사 세부능력특기사항 초안${finSubj?' ('+finSubj+')':''}</h2>
<div class="spec-box">${esc(finDraft)}</div>
<div class="count-note">${finDraft.length}자 / 500자 이내 권장</div>`:'<p style="color:#aaa;">기말고사 세특 데이터 없음</p>'}
</div>`;
}

function openSynthReportWindow(title, bodyHtml) {
  const reportHtml = `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<title>${title}</title>
<style>${SYNTH_REPORT_STYLE}</style>
</head><body>
${bodyHtml}
<div class="no-print">
  <button ${onAttr('click','doPrint')} style="padding:8px 24px;background:#3C3489;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:14px;">🖨️ 인쇄 / PDF 저장</button>
</div>
</body></html>`;
  const win = window.open('', '_blank');
  if(!win) { alert('팝업이 차단되었습니다. 팝업을 허용해주세요.'); return; }
  win.document.write(reportHtml);
  win.document.close();
}

function printSynthStudentReport(ban, no) {
  const stu = synthStudents.find(s=>+s.classNum===+ban&&+s.bangNo===+no);
  if(!stu) { alert('학생 데이터를 찾을 수 없습니다.'); return; }
  const name = stu.name || `${ban}/${no}`;
  openSynthReportWindow(`${name} — 학기말 종합 보고서`, buildSynthReportSection(stu));
}

// 학생목록 표에서 체크한 학생들의 보고서를 한 창(같은 인쇄 작업)에 모아서 출력한다.
// 예전에는 학생마다 팝업창이 따로 떠서(setTimeout으로 하나씩) 팝업 차단에도 걸리고
// 인쇄도 학생 수만큼 따로 해야 했다(2026-09-28 수정).
function printSynthAllReport() {
  if(!synthStudents.length) { alert('학기말 성적을 먼저 산출해주세요.'); return; }
  const checkedKeys = [...document.querySelectorAll('.synth-print-check:checked')].map(cb=>cb.dataset.key);
  if(!checkedKeys.length) { alert('출력할 학생을 선택해주세요. (학생 목록 표 왼쪽 체크박스)'); return; }
  const selected = synthStudents.filter(s=>checkedKeys.includes(`${s.classNum}-${s.bangNo}`) && s.synthTotal!==null);
  if(!selected.length) { alert('선택한 학생 중 학기말 성적이 산출된 학생이 없습니다.'); return; }
  const bodyHtml = selected.map(buildSynthReportSection).join('\n');
  openSynthReportWindow(`학기말 종합 보고서 — ${selected.length}명`, bodyHtml);
}

// ── 모달 이벤트 리스너 ──
document.addEventListener('DOMContentLoaded', ()=>{
  document.getElementById('specModal')?.addEventListener('click', function(e){ if(e.target===this) closeSpecModal(); });
  document.getElementById('synthSpecModal')?.addEventListener('click', function(e){ if(e.target===this) closeSynthSpecModal(); });
});

