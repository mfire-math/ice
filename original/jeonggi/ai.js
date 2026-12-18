// ══════════════════════════════════════════
//  정기고사 성적분석 프로그램 4.0 — ai.js (AI 연동)
// ══════════════════════════════════════════

// ══════════════════════════════════════════
//  AI 설정 (mock-exam/app.js와 동일한 패턴 — 본인 API 키를 이 브라우저에만 저장,
//  서버로 전송하지 않음. 저장 키 이름만 앱별로 분리)
// ══════════════════════════════════════════
const AI_API_KEY_STORAGE = 'jeonggi_api_config';
const GEMINI_DEFAULT_MODEL = 'gemini-3.1-flash-lite';
const API_PROVIDER_DEFAULTS = {
  gemini: { model: GEMINI_DEFAULT_MODEL, needsBaseUrl: false },
  openai: { model: 'gpt-4o-mini', needsBaseUrl: false },
  anthropic: { model: 'claude-sonnet-4-5', needsBaseUrl: false },
  openrouter: { model: 'openai/gpt-4o-mini', needsBaseUrl: false },
  compatible: { model: '', needsBaseUrl: true }
};
const AI_PROVIDER_KEY_HELP = {
  gemini: { label: 'Google AI Studio에서 Gemini 키 발급받기', url: 'https://aistudio.google.com/apikey', note: 'Google 계정으로 로그인 후 "Create API key" 클릭 — 무료 사용량이 있어 처음 시작하기 가장 쉽습니다.' },
  openai: { label: 'OpenAI에서 GPT 키 발급받기', url: 'https://platform.openai.com/api-keys', note: 'OpenAI 계정 필요, 결제수단 등록 후 사용 가능(무료 크레딧이 없을 수 있음).' },
  anthropic: { label: 'Anthropic에서 Claude 키 발급받기', url: 'https://console.anthropic.com/settings/keys', note: 'Anthropic 계정과 결제수단 등록이 필요합니다.' },
  openrouter: { label: 'OpenRouter에서 키 발급받기', url: 'https://openrouter.ai/keys', note: '여러 회사의 모델을 한 키로 쓸 수 있고, 일부 무료 모델도 있습니다.' },
  compatible: { label: '', url: '', note: '사용 중인 서비스(자체 서버 등)의 API 키 발급 방법을 확인하세요.' },
};
function renderApiKeyHelp(provider) {
  const h = AI_PROVIDER_KEY_HELP[provider] || AI_PROVIDER_KEY_HELP.gemini;
  const linkHtml = h.url ? `<a href="${h.url}" target="_blank" rel="noopener" style="color:#3266ad;font-weight:600">🔑 ${h.label} →</a><br>` : '';
  return `${linkHtml}<span style="color:#888">${h.note}</span>`;
}
function getApiConfig() {
  try {
    const raw = localStorage.getItem(AI_API_KEY_STORAGE);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function saveApiConfig(config) {
  localStorage.setItem(AI_API_KEY_STORAGE, JSON.stringify(config));
}
function describeApiError(error) {
  if (error?.code === 'no-api-key') return 'API 설정에서 API Key를 먼저 등록해 주세요.';
  if (error?.code === 401) return 'API Key가 올바르지 않습니다.';
  if (error?.code === 429) return '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.';
  if (error?.code === 'network') return '네트워크 오류가 발생했습니다(CORS 제한일 수 있습니다).';
  if (typeof error?.code === 'number') return `API 호출 실패 (${error.code})`;
  return error?.message || '알 수 없는 오류가 발생했습니다.';
}
function sendChatRequest(config, userMessage, maxTokens, signal) {
  const { provider, baseUrl, model, apiKey } = config;
  if (provider === 'anthropic') {
    return fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({ model: model || API_PROVIDER_DEFAULTS.anthropic.model, max_tokens: maxTokens, messages: [{ role: 'user', content: userMessage }] }),
      signal
    });
  }
  if (provider === 'gemini') {
    return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model || GEMINI_DEFAULT_MODEL}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: userMessage }] }], generationConfig: { maxOutputTokens: maxTokens } }),
      signal
    });
  }
  const endpoint = provider === 'compatible' ? `${baseUrl.replace(/\/$/, '')}/chat/completions`
    : provider === 'openrouter' ? 'https://openrouter.ai/api/v1/chat/completions'
    : 'https://api.openai.com/v1/chat/completions';
  return fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
    body: JSON.stringify({ model: model || API_PROVIDER_DEFAULTS.openai.model, max_tokens: maxTokens, messages: [{ role: 'user', content: userMessage }] }),
    signal
  });
}
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const MAX_RETRIES = 3;
const REQUEST_TIMEOUT_MS = 45000;
async function fetchWithRetry(makeRequest) {
  let attempt = 0;
  for (;;) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let res;
    try {
      res = await makeRequest(controller.signal);
    } catch (error) {
      clearTimeout(timeoutId);
      if (attempt >= MAX_RETRIES) throw error;
      await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** attempt));
      attempt += 1;
      continue;
    }
    clearTimeout(timeoutId);
    if (res.ok || !RETRYABLE_STATUS.has(res.status) || attempt >= MAX_RETRIES) return res;
    const retryAfterSec = Number(res.headers.get('retry-after'));
    const backoffMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0 ? retryAfterSec * 1000 : 1000 * 2 ** attempt;
    attempt += 1;
    await new Promise(resolve => setTimeout(resolve, backoffMs));
  }
}
function extractResponseText(provider, data) {
  if (provider === 'anthropic') return data?.content?.[0]?.text ?? '';
  if (provider === 'gemini') return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  return data?.choices?.[0]?.message?.content ?? '';
}
async function callLLM(userMessage, maxTokens = 500) {
  const config = getApiConfig();
  if (!config?.apiKey) {
    const err = new Error('API 키가 설정되지 않았습니다.');
    err.code = 'no-api-key';
    throw err;
  }
  let res;
  try {
    res = await fetchWithRetry(signal => sendChatRequest(config, userMessage, maxTokens, signal));
  } catch (error) {
    const err = new Error('네트워크 오류로 요청에 실패했습니다.');
    err.code = 'network';
    throw err;
  }
  if (!res.ok) {
    const err = new Error(`LLM 호출 실패 (${res.status})`);
    err.code = res.status;
    throw err;
  }
  const data = await res.json();
  return extractResponseText(config.provider, data);
}

// ── API 설정 모달 ──
function currentApiFormConfig() {
  return {
    provider: document.getElementById('apiProviderSelect').value,
    baseUrl: document.getElementById('apiBaseUrlField').value.trim(),
    model: document.getElementById('apiModel').value.trim(),
    apiKey: document.getElementById('apiKeyInput').value.trim(),
    styleExample: document.getElementById('apiStyleExample')?.value.trim() || ''
  };
}
function openApiSettingsModal() {
  const config = getApiConfig() || {};
  const providerSel = document.getElementById('apiProviderSelect');
  const baseUrlField = document.getElementById('apiBaseUrlField');
  const modelInput = document.getElementById('apiModel');
  const keyInput = document.getElementById('apiKeyInput');
  const statusEl = document.getElementById('apiSettingsStatus');
  providerSel.value = config.provider || 'gemini';
  baseUrlField.hidden = providerSel.value !== 'compatible';
  baseUrlField.value = config.baseUrl || '';
  modelInput.value = config.model || '';
  modelInput.placeholder = API_PROVIDER_DEFAULTS[providerSel.value]?.model || '모델명';
  keyInput.value = config.apiKey || '';
  keyInput.type = 'password';
  const styleEl = document.getElementById('apiStyleExample');
  if (styleEl) styleEl.value = config.styleExample || '';
  statusEl.textContent = config.apiKey ? '저장된 키가 있습니다.' : '아직 API 키가 없습니다.';
  const helpBox = document.getElementById('apiKeyHelpBox');
  if (helpBox) helpBox.innerHTML = renderApiKeyHelp(providerSel.value);
  document.getElementById('apiSettingsModal').style.display = 'flex';
}
function closeApiSettingsModal() {
  document.getElementById('apiSettingsModal').style.display = 'none';
}
document.addEventListener('DOMContentLoaded', () => {
  const providerSel = document.getElementById('apiProviderSelect');
  const modelInput = document.getElementById('apiModel');
  const baseUrlField = document.getElementById('apiBaseUrlField');
  const keyInput = document.getElementById('apiKeyInput');
  const statusEl = document.getElementById('apiSettingsStatus');
  if (!providerSel) return; // 모달 마크업 없는 페이지 대비
  providerSel.addEventListener('change', () => {
    baseUrlField.hidden = providerSel.value !== 'compatible';
    modelInput.placeholder = API_PROVIDER_DEFAULTS[providerSel.value]?.model || '모델명';
    const helpBox = document.getElementById('apiKeyHelpBox');
    if (helpBox) helpBox.innerHTML = renderApiKeyHelp(providerSel.value);
  });
  document.getElementById('toggleApiKeyBtn').addEventListener('click', () => {
    keyInput.type = keyInput.type === 'password' ? 'text' : 'password';
  });
  document.getElementById('saveApiConfigBtn').addEventListener('click', () => {
    const config = currentApiFormConfig();
    if (!config.apiKey) { statusEl.textContent = 'API Key를 입력해 주세요.'; return; }
    saveApiConfig(config);
    statusEl.textContent = '저장되었습니다.';
  });
  document.getElementById('testApiConnectionBtn').addEventListener('click', async () => {
    const config = currentApiFormConfig();
    if (!config.apiKey) { statusEl.textContent = 'API Key를 입력해 주세요.'; return; }
    statusEl.textContent = '연결 테스트 중...';
    try {
      const res = await sendChatRequest(config, 'ping', 8);
      if (res.ok) statusEl.textContent = '연결 성공.';
      else if (res.status === 401) statusEl.textContent = 'API Key가 올바르지 않습니다 (401).';
      else if (res.status === 429) statusEl.textContent = '요청이 너무 많습니다 (429). 잠시 후 다시 시도해 주세요.';
      else statusEl.textContent = `연결 실패 (${res.status}).`;
    } catch (error) {
      statusEl.textContent = '네트워크 오류로 연결에 실패했습니다(CORS 제한일 수 있습니다).';
    }
  });
});

// ══════════════════════════════════════════
//  AI 세특 초안 다듬기 — buildSpecDraft()가 이미 만든 [근거 데이터] 텍스트를
//  그대로 프롬프트에 활용(계산 로직 중복 없음). 이름/학번 등 개인정보는 프롬프트에
//  포함하지 않는다. 규칙 기반 초안(buildSpecDraft)은 그대로 남기고, AI 결과는
//  같은 텍스트영역에 덮어써서 교사가 다시 수정할 수 있게 한다.
//  개인 세특 모달(specModal)과 학기말 종합 세특 모달(synthSpecModal, 중간/기말 각각)이
//  이 같은 로직을 공유하므로 공통 함수로 뺐다.
// ══════════════════════════════════════════
// 교사가 "⚙ AI 설정"에 저장해둔 세특 문체 예시가 있으면, 모든 세특 AI 다듬기
// 프롬프트(개인/학기말 종합/통합)에 공통으로 참고 문체로 포함시킨다.
function styleExampleBlock() {
  const example = getApiConfig()?.styleExample?.trim();
  if (!example) return '';
  return `

[참고할 문체 예시 — 아래 예시와 비슷한 문장 스타일(어미, 호흡, 표현 방식)로 작성하되, 예시의 구체적 과목·내용을 그대로 베끼지 말고 위 데이터 내용에 맞게 새로 작성하세요]
${example}`;
}

function buildSpecAiPrompt(evidenceText) {
  return `당신은 고등학교 교사가 학교생활기록부(생기부) 교과 세부능력 및 특기사항(세특)을 작성하는 것을 돕는 보조입니다.
아래는 한 학생의 성취기준별 성과를 집계한 데이터입니다(이름·학번 등 개인정보 없음).

${evidenceText}

이 데이터를 바탕으로 생기부 세특 문장을 작성해주세요. 반드시 지켜야 할 규칙:
1. 500자 이내
2. "-함", "-임", "-었음" 같은 개조식 어미 사용(예: "~을 보임", "~함을 확인함")
3. 점수·등급·석차·백분율 등 정량적 수치는 문장에 직접 언급하지 말고, 성취 수준을 서술적으로 표현
4. 부정적 표현 대신 발전 가능성 중심의 긍정적·건설적 표현 사용
5. 성취기준과 관련된 구체적 내용(개념·영역)을 자연스럽게 녹여서 서술
6. 문장이 기계적으로 나열되지 않도록 자연스럽게 연결
결과는 세특 문장만 출력하고, 다른 설명이나 따옴표는 붙이지 마세요.${styleExampleBlock()}`;
}

async function runAiSpecRefine({ evidenceText, btnId, statusId, targetTextareaId, onDone, promptBuilder }) {
  if (!getApiConfig()?.apiKey) {
    alert('먼저 "⚙ AI 설정"에서 API 키를 등록해주세요.');
    openApiSettingsModal();
    return;
  }
  if (!evidenceText) { alert('근거 데이터가 없습니다. 정오표를 먼저 업로드하세요.'); return; }

  const btn = document.getElementById(btnId);
  const statusEl = document.getElementById(statusId);
  if (btn) btn.disabled = true;
  if (statusEl) statusEl.textContent = 'AI가 작성 중...';

  try {
    const text = await callLLM((promptBuilder || buildSpecAiPrompt)(evidenceText), 700);
    const draftEl = document.getElementById(targetTextareaId);
    if (draftEl && text) {
      draftEl.value = text.trim();
      if (onDone) onDone();
    }
    if (statusEl) statusEl.textContent = '✅ AI 초안으로 교체되었습니다. 내용을 확인 후 사용하세요.';
  } catch (e) {
    if (statusEl) statusEl.textContent = '❌ ' + describeApiError(e);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function aiRefineSpecDraft() {
  const evEl = document.getElementById('specModal-evidence-content');
  const evidenceText = evEl ? evEl.innerText.trim() : '';
  await runAiSpecRefine({
    evidenceText,
    btnId: 'aiRefineSpecBtn',
    statusId: 'aiRefineSpecStatus',
    targetTextareaId: 'specModal-draft',
    onDone: updateSpecCharCount,
  });
}

async function aiRefineSynthSpec(ex) {
  await runAiSpecRefine({
    evidenceText: _synthEvidence[ex] || '',
    btnId: 'aiRefineSynthBtn-' + ex,
    statusId: 'aiRefineSynthStatus-' + ex,
    targetTextareaId: 'synthSpec-' + ex + '-draft',
    onDone: () => updateSynthSpecCount(ex),
  });
}

// 중간고사+기말고사 근거 데이터를 합쳐 하나의 학기말 종합 세특 문장으로 다듬는다.
function buildSpecAiPromptCombined(evidenceText) {
  return `당신은 고등학교 교사가 학교생활기록부(생기부) 교과 세부능력 및 특기사항(세특)을 작성하는 것을 돕는 보조입니다.
아래는 한 학생의 중간고사·기말고사 두 시점의 성취기준별 성과를 집계한 데이터입니다(이름·학번 등 개인정보 없음).

${evidenceText}

이 데이터를 바탕으로, 중간고사와 기말고사 내용을 아우르는 학기말 종합 세특 문장 하나를 작성해주세요. 반드시 지켜야 할 규칙:
1. 500자 이내
2. "-함", "-임", "-었음" 같은 개조식 어미 사용(예: "~을 보임", "~함을 확인함")
3. 점수·등급·석차·백분율 등 정량적 수치는 문장에 직접 언급하지 말고, 성취 수준을 서술적으로 표현
4. 부정적 표현 대신 발전 가능성 중심의 긍정적·건설적 표현 사용
5. 중간·기말 두 시점의 내용을 단순 나열하지 말고, 학기 전체에 걸친 학습 흐름(강점의 지속, 약점의 개선, 새로 확장된 영역 등)이 드러나도록 하나의 문단으로 자연스럽게 통합
6. 성취기준과 관련된 구체적 내용(개념·영역)을 자연스럽게 녹여서 서술
결과는 세특 문장만 출력하고, 다른 설명이나 따옴표는 붙이지 마세요.${styleExampleBlock()}`;
}

// 학기말 종합 명단 전체를 대상으로 중간/기말 세특 초안을 순차적으로 AI 다듬기 처리해
// _synthAiCache에 저장한다. 이후 각 학생의 "📝세특" 모달을 열면 결과가 자동 반영된다.
// 학급 전체(수십 명)를 순차 호출하다 보니 시간이 걸릴 수 있어, 취소 버튼(다음 학생 반복
// 전에 플래그 확인)과 진행률(막대+숫자)을 함께 둔다.
let _batchAiRefineCancelFlag = false;

function cancelBatchAiRefine() {
  _batchAiRefineCancelFlag = true;
  const statusEl = document.getElementById('batchAiRefineStatus');
  if (statusEl) statusEl.textContent = '⏹ 취소 요청됨 — 현재 학생 처리 후 중단합니다...';
}

// 학생 한 명의 중간/기말 근거 데이터를 "[중간고사 근거 데이터]\n...\n\n[기말고사 근거 데이터]\n..."
// 형태로 합친다. aiRefineSynthSpecCombined()(모달에서 수동으로 누르는 "중간+기말 합쳐서 AI
// 다듬기")가 _synthEvidence를 합치는 방식과 동일한 포맷 — batchAiRefineSynthSpec도 같은
// 프롬프트(buildSpecAiPromptCombined)를 쓰므로 형태를 맞춰야 한다.
function buildCombinedEvidenceText(s) {
  const parts = [];
  for (const [ex, label] of [['mid','중간고사'],['fin','기말고사']]) {
    const d = getD(ex);
    if (!d.oxAnalysis || !d.students?.length) continue;
    const exStu = d.students.find(x=>+x.classNum===+s.classNum&&+x.bangNo===+s.bangNo);
    if (!exStu) continue;
    const stdMap = d.oxAnalysis.stdMap || {};
    const oxStu = (d.oxAnalysis.studentStats||[]).find(x=>x.ban===+s.classNum&&x.no===+s.bangNo) || exStu;
    const draft = buildSpecDraft(oxStu, stdMap, s.name||'', ex==='fin'?'기말고사':'중간고사');
    const m = draft.match(/\[근거 데이터\]\n([\s\S]*?)\n\n\[학생 환류\]/);
    const evidenceText = m ? m[1].trim() : '';
    if (evidenceText) parts.push(`[${label} 근거 데이터]\n${evidenceText}`);
  }
  return parts.join('\n\n');
}

async function batchAiRefineSynthSpec() {
  if (!getApiConfig()?.apiKey) { alert('먼저 "⚙ AI 설정"에서 API 키를 등록해주세요.'); openApiSettingsModal(); return; }
  if (!synthStudents.length) { alert('학기말 성적을 먼저 산출해주세요.'); return; }
  // 학생목록 표의 체크박스로 고른 학생만 대상으로 한다(전체를 한 번에 돌리면 학급 전체
  // 인원만큼 API를 순차 호출해 시간·비용이 크므로, 몇 명만 골라 빠르게 시범해볼 수 있게).
  const checkedKeys = [...document.querySelectorAll('.synth-print-check:checked')].map(cb=>cb.dataset.key);
  if (!checkedKeys.length) { alert('AI로 세특을 다듬을 학생을 선택해주세요. (학생목록 표 왼쪽 체크박스)'); return; }
  const targets = synthStudents.filter(s=>checkedKeys.includes(`${s.classNum}-${s.bangNo}`) && s.synthTotal!==null);
  if (!targets.length) { alert('선택한 학생 중 학기말 성적이 산출된 학생이 없습니다.'); return; }
  if (!confirm(`선택한 ${targets.length}명에 대해 중간·기말을 합친 학기말 종합 세특 초안을 AI로 일괄 다듬습니다.\nAI API가 학생 수만큼 순차 호출되며 다소 시간이 걸리고 비용이 발생할 수 있습니다.\n진행하시겠습니까?`)) return;

  const btn = document.getElementById('batchAiRefineBtn');
  const cancelBtn = document.getElementById('batchAiCancelBtn');
  const statusEl = document.getElementById('batchAiRefineStatus');
  const progressWrap = document.getElementById('batchAiRefineProgressWrap');
  const progressBar = document.getElementById('batchAiRefineProgressBar');
  if (btn) btn.disabled = true;
  if (cancelBtn) cancelBtn.style.display = '';
  if (progressWrap) progressWrap.style.display = 'block';
  _batchAiRefineCancelFlag = false;

  let done = 0, failed = 0, cancelled = false;
  for (const s of targets) {
    if (_batchAiRefineCancelFlag) { cancelled = true; break; }
    const current = done+failed+1;
    if (statusEl) statusEl.textContent = `AI 일괄 다듬기 진행 중... (${current}/${targets.length}명)`;
    if (progressBar) progressBar.style.width = Math.round((current-1)/targets.length*100) + '%';
    const key = s.classNum+'-'+s.bangNo;
    const evidenceText = buildCombinedEvidenceText(s);
    if (evidenceText) {
      try {
        const text = await callLLM(buildSpecAiPromptCombined(evidenceText), 700);
        if (text) _synthAiCache[key] = { ..._synthAiCache[key], combined: text.trim() };
      } catch(e) { failed++; }
    }
    done++;
  }
  if (btn) btn.disabled = false;
  if (cancelBtn) cancelBtn.style.display = 'none';
  if (progressWrap) progressWrap.style.display = 'none';
  if (progressBar) progressBar.style.width = '0%';
  if (statusEl) {
    statusEl.textContent = cancelled
      ? `⏹ 취소됨: ${done}/${targets.length}명 처리 후 중단${failed?`, 일부 호출 실패 ${failed}건`:''}. 학생별 "📝세특" 버튼을 눌러 확인·수정하세요.`
      : `✅ 완료: ${done}명 처리${failed?`, 일부 호출 실패 ${failed}건`:''}. 학생별 "📝세특" 버튼을 눌러 확인·수정하세요.`;
  }
}

async function aiRefineSynthSpecCombined() {
  const parts = [];
  if (_synthEvidence.mid) parts.push('[중간고사 근거 데이터]\n' + _synthEvidence.mid);
  if (_synthEvidence.fin) parts.push('[기말고사 근거 데이터]\n' + _synthEvidence.fin);
  await runAiSpecRefine({
    evidenceText: parts.join('\n\n'),
    promptBuilder: buildSpecAiPromptCombined,
    btnId: 'aiRefineSynthCombinedBtn',
    statusId: 'aiRefineSynthStatus-combined',
    targetTextareaId: 'synthSpec-combined-draft',
    onDone: () => updateSynthSpecCount('combined'),
  });
  // 학생별로 수동으로 눌렀을 때도 일괄 다듬기와 같은 캐시에 저장 — CSV 내보내기에 반영되도록
  const modal = document.getElementById('synthSpecModal');
  const ta = document.getElementById('synthSpec-combined-draft');
  if (modal?.dataset.ban && modal?.dataset.no && ta?.value) {
    const key = modal.dataset.ban + '-' + modal.dataset.no;
    _synthAiCache[key] = { ..._synthAiCache[key], combined: ta.value };
  }
}

// ══════════════════════════════════════════
//  대시보드 "AI 총평" — 교수학습방법 타당성 점검 및 향후 보완 대책 중심의 총평.
//  숫자(평균/분포/성취기준별 정답률 등)는 전부 결정론적으로 이미 계산된 값을 그대로
//  프롬프트에 넣고, AI는 그 근거를 바탕으로 서술만 한다(숫자를 새로 만들지 않도록 명시).
// ══════════════════════════════════════════

// 성취기준별 평균 정답률(낮은 순) — analyzeOX가 만든 d.oxAnalysis.stdMap을 그대로 재사용.
// renderAchieve의 계산 방식과 동일(성취기준 안의 문항별 obsRate 평균).
function buildStdRateSummary(d) {
  if (!d.oxAnalysis?.stdMap) return '';
  const rows = Object.entries(d.oxAnalysis.stdMap).map(([key, std]) => {
    const rates = std.qs.map(q => q.obsRate).filter(r => r !== null);
    const avg = rates.length ? rates.reduce((a,b)=>a+b,0)/rates.length : null;
    return { code: std.code || key, text: (std.text || std.area || '').slice(0,40), avg };
  }).filter(r => r.avg !== null).sort((a,b) => a.avg - b.avg);
  if (!rows.length) return '';
  return rows.map(r => `  [${r.code}] ${r.text} — 평균정답률 ${r.avg.toFixed(1)}%`).join('\n');
}

async function generateExamOverallReview(ex) {
  const d = getD(ex);
  if (!d.students?.length) { alert('먼저 분석을 실행해주세요.'); return; }
  if (!getApiConfig()?.apiKey) { alert('먼저 "🤖 AI 설정"에서 API 키를 등록해주세요.'); openApiSettingsModal(); return; }

  const btn = document.getElementById(ex + '-aiReviewBtn');
  const resultEl = document.getElementById(ex + '-aiReviewResult');
  if (btn) btn.disabled = true;
  if (resultEl) resultEl.innerHTML = `<div style="font-size:12px;color:#7a5c00;">🤖 AI가 총평을 작성하는 중...</div>`;

  const n = d.students.length;
  const stats = calcStats(d.students);
  const label = ex === 'mid' ? '중간고사' : '기말고사';
  const subject = (d.basicInfo?.subject && d.basicInfo.subject !== '미지정') ? d.basicInfo.subject : '';

  const gradeCnt = {};
  d.students.forEach(s => { gradeCnt[s.grade] = (gradeCnt[s.grade]||0) + 1; });
  const gradeLine = Object.keys(gradeCnt).sort((a,b)=>a-b).map(g => `${g}등급 ${gradeCnt[g]}명(${(gradeCnt[g]/n*100).toFixed(1)}%)`).join(', ');

  const achCnt = {};
  d.students.forEach(s => { if (s.achieve) achCnt[s.achieve] = (achCnt[s.achieve]||0) + 1; });
  const achieveLine = ['A','B','C','D','E','I'].filter(k => achCnt[k]).map(k => `${k} ${achCnt[k]}명(${(achCnt[k]/n*100).toFixed(1)}%)`).join(', ');

  const stdLines = buildStdRateSummary(d);

  const prompt = `당신은 고등학교 교사가 ${label} 결과를 바탕으로 자신의 교수학습방법을 되돌아보고 향후 보완 계획을 세우는 것을 돕는 보조입니다.
아래는 이미 계산된 통계 데이터입니다. 이 숫자를 그대로 인용하고, 절대 다른 숫자를 새로 만들어내지 마세요.

[시험 정보] ${subject ? subject + ' · ' : ''}${label} · 응시 ${n}명
[점수 분포] 평균 ${stats.mean.toFixed(1)}점 · 표준편차 ${stats.std.toFixed(1)} · 최고 ${stats.max}점 · 최저 ${stats.min}점
[등급 분포] ${gradeLine}
[성취수준 분포] ${achieveLine}
${stdLines ? `[성취기준별 평균 정답률(낮은 순)]\n${stdLines}` : '[성취기준별 정답률] 데이터 없음(문항정보표·정오표 미업로드 — 점수 분포만으로 조심스럽게 서술)'}

위 데이터를 근거로 "교수학습방법 타당성 점검 및 향후 보완 대책"을 중심으로 총평을 작성해주세요. 다음 구조로 6~8문장 작성하세요:
1) 이번 시험 결과가 보여주는 학생들의 전반적 학업성취 특징
2) 성취기준별 정답률 데이터가 있다면 정답률이 특히 낮았던 성취기준을 짚어 그 영역의 교수학습방법이 타당했는지 점검(데이터가 없으면 이 항목은 점수 분포·등급 분포만으로 조심스럽게 언급)
3) 다음 시험·학기를 위한 구체적인 보완 대책 제안(예: 특정 영역 반복학습, 형성평가 추가, 수업 방식 조정 등)
문장은 자연스러운 교사 보고서체(평서문)로 쓰고, 과도한 단정 대신 "~로 보인다", "~할 필요가 있다" 같은 신중한 표현을 사용하세요. 다른 설명이나 따옴표는 붙이지 말고 총평 본문만 출력하세요.`;

  try {
    const text = await callLLM(prompt, 700);
    if (resultEl) resultEl.innerHTML = `<div style="padding:12px 14px;background:#f7f8ff;border:1px solid #d0d8f0;border-radius:8px;font-size:13px;line-height:1.8;white-space:pre-wrap;">🤖 <strong>AI 총평 — 교수학습방법 타당성 및 보완 대책</strong><br><br>${escapeHtml((text||'').trim())}</div>`;
  } catch (e) {
    if (resultEl) resultEl.innerHTML = `<div style="font-size:12px;color:#c0392b;">AI 총평 생성 실패: ${describeApiError(e)}</div>`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function generateSynthOverallReview() {
  const valid = synthStudents.filter(s => s.synthTotal !== null);
  if (!valid.length) { alert('먼저 학기말 성적을 산출해주세요.'); return; }
  if (!getApiConfig()?.apiKey) { alert('먼저 "🤖 AI 설정"에서 API 키를 등록해주세요.'); openApiSettingsModal(); return; }

  const btn = document.getElementById('synthAiReviewBtn');
  const resultEl = document.getElementById('synthAiReviewResult');
  if (btn) btn.disabled = true;
  if (resultEl) resultEl.innerHTML = `<div style="font-size:12px;color:#7a5c00;">🤖 AI가 총평을 작성하는 중...</div>`;

  const n = valid.length;
  const midW = parseFloat(document.getElementById('synth-midW').value)/100 || 0;
  const perfW = parseFloat(document.getElementById('synth-perfW').value)/100 || 0;
  const finW = parseFloat(document.getElementById('synth-finW').value)/100 || 0;
  const hasFin = finW > 0;
  const midAvg = valid.reduce((s,x)=>s+(x.midScore||0),0)/n;
  const finAvg = hasFin ? valid.reduce((s,x)=>s+(x.finScore||0),0)/n : null;
  const synthAvg = valid.reduce((s,x)=>s+x.synthTotal,0)/n;
  const trend = hasFin ? Math.round((finAvg - midAvg)*10)/10 : null;

  const achCnt = {};
  valid.forEach(s => { if (s.synthAchieve) achCnt[s.synthAchieve] = (achCnt[s.synthAchieve]||0) + 1; });
  const achieveLine = ['A','B','C','D','E','I'].filter(k => achCnt[k]).map(k => `${k} ${achCnt[k]}명(${(achCnt[k]/n*100).toFixed(1)}%)`).join(', ');

  const midStdLines = buildStdRateSummary(midData);
  const finStdLines = hasFin ? buildStdRateSummary(finData) : '';

  // 기말고사 반영비율이 0%인 학기(기말고사 없음, 중간고사 또는 중간+수행평가만으로 산출)는
  // 점수 변화 추이를 물을 수 없으므로 점수 라인과 지시문 1)·2)를 그에 맞게 바꾼다.
  const scoreLine = hasFin
    ? `중간고사 ${midAvg.toFixed(1)}점 → 기말고사 ${finAvg.toFixed(1)}점 (변화 ${trend>=0?'+':''}${trend}점) · 학기말 종합 평균 ${synthAvg.toFixed(1)}점`
    : `중간고사 ${midAvg.toFixed(1)}점 · 학기말 종합 평균 ${synthAvg.toFixed(1)}점 (이번 학기는 기말고사 없이 산출됨)`;

  const prompt = `당신은 고등학교 교사가 한 학기 전체 교수학습방법을 되돌아보고 다음 학기 보완 계획을 세우는 것을 돕는 보조입니다.
아래는 이미 계산된 통계 데이터입니다. 이 숫자를 그대로 인용하고, 절대 다른 숫자를 새로 만들어내지 마세요.

[반영비율] 중간 ${Math.round(midW*100)}% · 수행 ${Math.round(perfW*100)}% · 기말 ${Math.round(finW*100)}% · 대상 ${n}명
[평균 점수] ${scoreLine}
[학기말 종합 성취수준 분포] ${achieveLine}
${midStdLines ? `[중간고사 성취기준별 평균 정답률(낮은 순)]\n${midStdLines}` : ''}
${finStdLines ? `[기말고사 성취기준별 평균 정답률(낮은 순)]\n${finStdLines}` : ''}

위 데이터를 근거로 "한 학기 교수학습방법 타당성 점검 및 향후 보완 대책"을 중심으로 학기말 종합 총평을 작성해주세요. 다음 구조로 6~8문장 작성하세요:
1) ${hasFin ? '중간고사 대비 기말고사 점수 변화가 시사하는 학기 중 교수학습의 효과' : '중간고사(및 수행평가) 결과가 시사하는 이번 학기 교수학습의 효과'}
2) ${hasFin ? '중간·기말 성취기준별 정답률 데이터가 있다면 지속적으로 낮았거나 새로 낮아진 성취기준을 짚어 교수학습방법의 타당성 점검(데이터가 없으면 점수 변화·성취수준 분포만으로 조심스럽게 언급)' : '중간고사 성취기준별 정답률 데이터가 있다면 특히 낮은 성취기준을 짚어 교수학습방법의 타당성 점검(데이터가 없으면 점수·성취수준 분포만으로 조심스럽게 언급)'}
3) 다음 학기를 위한 구체적인 보완 대책 제안
문장은 자연스러운 교사 보고서체(평서문)로 쓰고, 과도한 단정 대신 "~로 보인다", "~할 필요가 있다" 같은 신중한 표현을 사용하세요. 다른 설명이나 따옴표는 붙이지 말고 총평 본문만 출력하세요.`;

  try {
    const text = await callLLM(prompt, 700);
    if (resultEl) resultEl.innerHTML = `<div style="padding:12px 14px;background:#f7f8ff;border:1px solid #d0d8f0;border-radius:8px;font-size:13px;line-height:1.8;white-space:pre-wrap;">🤖 <strong>AI 총평 — 한 학기 교수학습방법 타당성 및 보완 대책</strong><br><br>${escapeHtml((text||'').trim())}</div>`;
  } catch (e) {
    if (resultEl) resultEl.innerHTML = `<div style="font-size:12px;color:#c0392b;">AI 총평 생성 실패: ${describeApiError(e)}</div>`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

