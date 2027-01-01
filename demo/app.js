import KUUID from '../index.js';
import presets from '../spec/presets.json' with { type: 'json' };

const $ = id => document.getElementById(id);
const form = $('settings');
const dialog = document.querySelector('dialog');
const icons = {
  copy: 'M9 8h11v13H9z M15 5V3H4v13h2',
  code: 'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  refresh: 'M20 5v6h-6M4 19v-6h6M20 11a8 8 0 0 0-15-3M4 13a8 8 0 0 0 15 3',
  reset: 'M4 4v6h6M4 10a8 8 0 1 1 1 7',
  spark: 'M10 3Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 3ZM19 2v6m-3-3h6',
  settings: 'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h4m4 0h10M6 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M14 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
};
function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
}
document.querySelectorAll('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));

const descriptions = {
  standard: '받침을 절반 이하로 제한한 기본 설정입니다.',
  readable: '복잡한 조합을 줄이고 받침을 35%까지 씁니다.',
  simple: '받침과 쌍자음, ㅑ·ㅕ·ㅛ·ㅠ를 제외합니다.',
  dense: '받침 7종과 연속 받침을 허용합니다.',
};
const switches = {
  allowDoubleConsonants: '쌍자음 허용',
  allowYVowels: 'ㅑ · ㅕ · ㅛ · ㅠ 허용',
  allowFinals: '받침 허용',
  allowConsecutiveFinals: '연속 받침 허용',
  avoidLiaison: '연음 방지',
  avoidAssimilation: '자음 동화 방지',
  avoidComplexSyllables: '복잡한 모음 조합 제한',
  restrictFinalCombinations: '복잡한 받침 조합 제한',
};
const fields = ['initials', 'vowels', 'finals'];
Object.entries(switches).forEach(([id, label], i) => {
  const item = document.createElement('label');
  item.className = 'switch';
  item.textContent = label;
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = id;
  item.append(input);
  $(i < 3 ? 'basic' : 'advanced').append(item);
});

let comparison = false;
let list = [];
let pending;
let toastTimer;
function preset() {
  return form.elements.preset.value;
}
function applyPreset() {
  const base = { ...presets.standard, ...presets[preset()] };
  for (const key of Object.keys(switches)) $(key).checked = base[key];
  for (const key of fields) $(key).value = base[key];
  $('ratio').value = base.maxFinalRatio * 100;
  $('excludeSyllables').value = '';
  $('description').textContent = descriptions[preset()];
}

function readOptions() {
  if (!$('length').validity.valid || !$('groupSize').validity.valid) {
    throw new Error('길이와 그룹 크기는 1~256 사이의 정수로 입력하세요.');
  }
  const layout = { length: $('length').valueAsNumber, separator: $('separator').value };
  if ($('groupSize').value) layout.groupSize = $('groupSize').valueAsNumber;
  const options = { preset: preset(), ...layout };
  const defaults = { ...presets.standard, ...presets[preset()] };
  const overrides = {
    maxFinalRatio: $('ratio').valueAsNumber / 100,
    excludeSyllables: [...$('excludeSyllables').value.normalize('NFC').replace(/[,\s]/gu, '')],
  };
  for (const key of Object.keys(switches)) overrides[key] = $(key).checked;
  for (const key of fields) overrides[key] = $(key).value.replace(/[,\s]/gu, '');
  for (const [key, value] of Object.entries(overrides)) {
    if (JSON.stringify(value) !== JSON.stringify(defaults[key])) options[key] = value;
  }
  if (overrides.avoidComplexSyllables) options.restrictFinalCombinations = overrides.restrictFinalCombinations;
  return { options, layout };
}

async function copy(text, button) {
  const original = button.innerHTML;
  try {
    await navigator.clipboard.writeText(text);
    if (dialog.open) {
      button.textContent = '복사 완료';
      setTimeout(() => { button.innerHTML = original; }, 1300);
      return;
    }
    $('toast').textContent = '클립보드에 복사했습니다.';
  } catch {
    if (dialog.open) {
      button.textContent = '직접 선택해 복사하세요';
      return;
    }
    $('toast').textContent = '복사 권한을 확인하세요.';
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 1800);
}
function metric(id, value, unit) {
  const small = document.createElement('small');
  small.textContent = unit;
  $(id).replaceChildren(String(value), small);
}
function fillRows() {
  $('rows').replaceChildren();
  list.forEach(({ label, code }, i) => {
    const li = document.createElement('li');
    const tag = document.createElement(comparison ? 'strong' : 'span');
    tag.textContent = label;
    const value = document.createElement('b');
    value.textContent = code;
    const button = document.createElement('button');
    button.setAttribute('aria-label', (i + 1) + '번째 ID 복사');
    button.innerHTML = icon('copy');
    button.onclick = () => copy(code, button);
    li.append(tag, value, button);
    $('rows').append(li);
  });
}
function render() {
  clearTimeout(pending);
  const noFinal = !$('allowFinals').checked;
  for (const id of ['ratio','allowConsecutiveFinals','finals','restrictFinalCombinations']) $(id).disabled = noFinal;
  $('percent').textContent = (noFinal ? 0 : $('ratio').value) + '%';
  $('samples').setAttribute('aria-pressed', !comparison);
  $('compare').setAttribute('aria-pressed', comparison);
  $('note').hidden = !comparison;
  try {
    const { options, layout } = readOptions();
    const gen = KUUID.create(options);
    const info = gen.info();
    const current = gen.generate();
    $('current').textContent = current;
    $('current').classList.toggle('long', current.length > 16);
    $('error').hidden = true;
    metric('syllables', info.syllableCount.toLocaleString('ko-KR'), '개');
    metric('bits', info.entropyBits.toFixed(2), 'bit');
    metric('minimum', info.recommendedLengthForUUID ?? '—', info.recommendedLengthForUUID ? '자' : '');
    $('snippet').textContent = "import KUUID from './index.js';\n\nconst gen = KUUID.create(" +
      JSON.stringify(options, null, 2) + ");\n\nconst id = gen.generate();\nconst key = gen.normalize(id);";
    list = comparison ? Object.keys(presets).map(label => ({
      label, code: KUUID.generate({ preset: label, ...layout }),
    })) : Array.from({ length: 5 }, (_, i) => ({
      label: String(i + 1).padStart(2, '0'), code: i ? gen.generate() : current,
    }));
  } catch (e) {
    $('current').textContent = '';
    $('error').textContent = e.message;
    $('error').hidden = false;
    list = [];
    for (const id of ['syllables','bits','minimum']) $(id).textContent = '—';
  }
  for (const id of ['copy','copyAll','showCode']) $(id).disabled = !list.length;
  fillRows();
}
form.onsubmit = e => { e.preventDefault(); render(); };
form.oninput = e => {
  if (e.target.name === 'preset') applyPreset();
  if (e.target.id === 'ratio') $('percent').textContent = e.target.value + '%';
  if (e.target.type === 'checkbox' || e.target.type === 'radio') return render();
  clearTimeout(pending);
  pending = setTimeout(render, 140);
};
$('minus').onclick = () => { $('length').stepDown(); render(); };
$('plus').onclick = () => { $('length').stepUp(); render(); };
$('resetSettings').onclick = () => { form.reset(); applyPreset(); comparison = false; render(); };
$('again').onclick = render;
$('samples').onclick = () => { comparison = false; render(); };
$('compare').onclick = () => { comparison = true; render(); };
$('copy').onclick = () => copy($('current').textContent, $('copy'));
$('copyAll').onclick = () => copy(list.map(x => x.code).join('\n'), $('copyAll'));
$('showCode').onclick = () => dialog.showModal();
$('close').onclick = () => dialog.close();
$('copyCode').onclick = () => copy($('snippet').textContent, $('copyCode'));
applyPreset();
render();
