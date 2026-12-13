// Only the switch copy reads and writes this preference. Never change siteLanguage.
const $ = id => document.getElementById(id);
const games = ['cherry', 'meditation', 'lamp'];
const targets = {story: [5, 3, 5], normal: [10, 5, 5], samurai: [20, 10, 10]};
const storageKey = 'samurai-switch-v1';
const defaults = () => ({
  mode: 'story', access: 'single', activity: 'full', chargeMode: 'tap',
  primary: 'Space', secondary: 'Enter', holdMs: 2000, scanMs: 2500, delayMs: 250,
  helpMs: 0, guide: true, spoken: false, muted: false, music: true, timing: false, large: false,
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  cherry: 5, meditation: 3, lamp: 5
});
const settings = defaults();
let lang = 'en';
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
  const language = saved.lang || localStorage.getItem('siteLanguage') || navigator.language;
  lang = language.startsWith('fr') ? 'fr' : language.startsWith('ja') ? 'ja' : 'en';
  for (const key of Object.keys(settings)) {
    if (typeof saved[key] === typeof settings[key]) settings[key] = saved[key];
  }
} catch { /* Private browsing or unavailable storage */ }
const t = key => labels[lang][key] ?? labels.en[key];
const keyName = name => name === 'Space' ? t('space') : name === 'Enter' ? t('enter') : name.replace(/^(Key|Digit)/, '');
const scanMode = () => ['scan', 'step'].includes(settings.access);
const dialog = () => [...document.querySelectorAll('dialog[open]')].at(-1);
const isPlaying = () => !$('player').hidden;

let audioContext;
function unlockSound() {
  if (settings.muted || !settings.guide) return;
  try {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  } catch { /* The visual prompt is always available. */ }
}
function cue(high = true) {
  if (!settings.guide || settings.muted || audioContext?.state !== 'running') return;
  const ctx = audioContext;
  const tone = ctx.createOscillator();
  const volume = ctx.createGain();
  tone.frequency.value = high ? 660 : 490;
  const now = ctx.currentTime;
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(0.09, now + .02);
  volume.gain.exponentialRampToValueAtTime(.0001, now + .28);
  tone.connect(volume).connect(ctx.destination);
  tone.start();
  tone.stop(now + .3);
}

// Spoken prompts are optional. Keep the recorded story and switch access
// available even on devices with no speech service.
let utterance;
function silencePrompt() {
  if (!utterance) return;
  utterance = null;
  try { window.speechSynthesis.cancel(); } catch { /* The speech service may have disconnected. */ }
}
function speak(text) {
  if (!settings.spoken || settings.muted || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  silencePrompt();
  try {
    const request = new SpeechSynthesisUtterance(text);
    request.lang = {en:'en-US', fr:'fr-CA', ja:'ja-JP'}[lang];
    request.onend = request.onerror = () => { if (utterance === request) utterance = null; };
    utterance = request;
    window.speechSynthesis.speak(request);
  } catch {
    utterance = null;
  }
}

const choices = {
  access: ['single', 'dual', 'scan', 'step', 'auto'],
  activity: ['full', ...games],
  holdMs: [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000],
  scanMs: [1000, 1500, 2000, 2500, 3000, 4000, 5000, 8000, 10000],
  delayMs: [0, 100, 250, 500, 750, 1000, 1500, 2000],
  helpMs: [0, 5000, 10000, 15000, 30000, 60000],
  chargeMode: ['tap', 'repeat', 'hold', 'release']
};
for (const g of games) choices[g] = [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 30];
// Ignore obsolete values if this browser has a saved profile from an older build.
for (const [key, list] of Object.entries(choices)) {
  if (!list.includes(settings[key])) settings[key] = defaults()[key];
}
if (!Object.hasOwn(targets, settings.mode)) settings.mode = 'story';

function choiceLabel(key, value) {
  if (key.endsWith('Ms')) return value ? (value / 1000).toLocaleString(lang) + ' ' + t('seconds') : t('off');
  return games.includes(key) ? String(value) : t(value);
}

function buildSettings() {
  function field(group, key, type = 'choice') {
    const wrap = document.createElement('label');
    const label = document.createElement('span');
    label.id = key + 'Label';
    label.dataset.t = key;
    wrap.append(label);
    const input = document.createElement(type === 'check' ? 'input' : type === 'key' ? 'button' : 'select');
    input.id = key;
    input.setAttribute('aria-labelledby', type === 'key' ? label.id + ' ' + key : label.id);
    if (type === 'choice') {
      for (const value of choices[key]) input.add(new Option(choiceLabel(key, value), value));
    } else if (type === 'key') {
      input.onclick = () => {
        $('keyDialog').dataset.binding = key;
        $('bindingError').textContent = '';
        showDialog('keyDialog');
      };
    } else {
      input.type = 'checkbox';
      wrap.className = 'toggle';
    }
    input.onchange = () => {
      settings[key] = type === 'check' ? input.checked : choices[key][input.selectedIndex];
      if (settings.muted || !settings.spoken) silencePrompt();
      refresh();
      if (key === 'access' || key === 'scanMs') resetScan();
    };
    wrap.append(input);
    $(group).append(wrap);
  }
  for (const key of ['access', 'activity']) field('basic', key);
  for (const key of ['primary', 'secondary']) field('inputOptions', key, 'key');
  for (const key of ['scanMs', 'delayMs', 'helpMs']) field('inputOptions', key);
  for (const game of games) field('goals', game);
  field('gameOptions', 'chargeMode');
  field('gameOptions', 'holdMs');
  field('gameOptions', 'timing', 'check');
  for (const key of ['guide', 'spoken', 'music', 'muted', 'large', 'reducedMotion']) field('displayOptions', key, 'check');
}

// Use the same three preview paintings and blossom layer as the eye-gaze menu.
const previews = {story: 'boulediffuse', normal: 'luneattaqueboulechi', samurai: 'cerisier'};
const nextLanguage = {en:'fr', fr:'ja', ja:'en'};
function renderBlossoms() {
  const blooms = document.createDocumentFragment();
  for (let i = 0; i < 44; i++) {
    const bloom = new Image();
    bloom.src = '../../images/samurai/cherryblossom.png';
    bloom.alt = '';
    bloom.style.left = `${Math.random() * 90}%`;
    bloom.style.top = `${Math.random() * 95}%`;
    bloom.style.width = `${52 + Math.random() * 120}px`;
    bloom.style.opacity = .2 + Math.random() * .4;
    bloom.style.transform = `rotate(${Math.random() * 360}deg) scale(${.4 + Math.random() * .8})`;
    blooms.appendChild(bloom);
  }
  $('menuBlossoms').replaceChildren(blooms);
}

function refresh() {
  document.documentElement.lang = lang;
  document.title = t('title') + ' · ' + t('series');
  document.body.classList.toggle('large', settings.large);
  document.body.classList.toggle('still', settings.reducedMotion);
  document.querySelectorAll('[data-t]').forEach(el => el.textContent = t(el.dataset.t));
  document.querySelectorAll('[data-label]').forEach(el => {
    el.title = t(el.dataset.label);
    el.setAttribute('aria-label', el.title);
  });
  $('language').textContent = {en:'EN', fr:'FR', ja:'日本語'}[nextLanguage[lang]];
  $('language').setAttribute('aria-label', t('lang') + ' · ' + $('language').textContent);
  $('credits').textContent = aboutText[lang];
  document.querySelectorAll('.modes button').forEach(el => el.setAttribute('aria-pressed', el.dataset.mode === settings.mode));
  const {access, mode, chargeMode, activity} = settings;
  const automatic = access === 'auto';
  $('menuPreviewImage').src = '../../images/samuraikata/' + previews[mode] + '.jpg';
  $('menuPreviewTitle').textContent = t(mode);
  $('accessSummary').textContent = t(access);
  $('startJourneyButton').querySelector('span').textContent = activity === 'full' ? t('start') : t(activity);
  $('modeDescription').textContent = t((automatic ? 'auto' : mode) + 'Hint');
  const hint = {single: settings.primary === 'Space' ? 'oneHint' : 'switchHint', dual:'twoHint'};
  $('methodDescription').textContent = t(hint[access] || access + 'Hint');
  const cap = keyName(settings.primary);
  $('startHint').textContent = scanMode() ? t('select') + ' · ' + cap + (access === 'step' ? '   /   ' + t('cycle') + ' · ' + keyName(settings.secondary) : '') :
    (lang === 'ja' ? cap + ' を押す' : t('keyHint') + ' ' + cap) + '  ·  ' + t('anywhere');
  for (const input of $('settings').querySelectorAll('label > :is(select,input,button)')) {
    const key = input.id;
    if (input.tagName === 'BUTTON') input.textContent = keyName(settings[key]);
    else if (input.tagName === 'INPUT') input.checked = settings[key];
    else {
      for (const option of input.options) option.textContent = choiceLabel(key, choices[key][option.index]);
      input.value = settings[key];
    }
  }
  const visible = {
    spoken: !!window.speechSynthesis && !!window.SpeechSynthesisUtterance,
    primary: !automatic, secondary: ['dual','step'].includes(access),
    scanMs: access === 'scan', delayMs: !automatic, helpMs: !automatic,
    timing: mode === 'samurai' && !automatic,
    chargeMode: !automatic && access !== 'dual',
    holdMs: !automatic && access !== 'dual' && ['hold','release'].includes(chargeMode)
  };
  for (const [id, show] of Object.entries(visible)) $(id).parentElement.hidden = !show;
  try { localStorage.setItem(storageKey, JSON.stringify({...settings, lang})); } catch {}
}

function showDialog(id) {
  $(id).showModal();
  $(id).scrollTop = 0;
  resetScan();
}

// Scan only deliberate choices. The primary action always works immediately
// on a story page. Menus and dialogs can also be navigated with switches.
let scanned, scanTimer, keyboardNav = false;
function scanTargets() {
  const root = dialog() || $('landing');
  if (!scanMode() || (isPlaying() && !dialog()) || root === $('keyDialog')) return [];
  return [...root.querySelectorAll('button, input, select')].filter(el => !el.disabled && el.getClientRects().length);
}
function moveScan(first = false) {
  const items = scanTargets();
  const index = items.indexOf(scanned);
  scanned?.classList.remove('scanned');
  scanned = first && !dialog() ? $('startJourneyButton') : items[(index + 1) % items.length];
  if (!scanned || !items.length) return;
  scanned.classList.add('scanned');
  scanned.focus({preventScroll:true});
  scanned.scrollIntoView({block:'nearest'});
  if (!first) cue(false);
  const option = scanned.selectedOptions?.[0];
  const title = scanned.getAttribute('aria-label') || scanned.textContent;
  speak(scanned.labels?.length
    ? $(scanned.id + 'Label').textContent + ' ' + (option?.text || (scanned.type === 'button' ? title : ''))
    : title);
}
function resetScan() {
  clearInterval(scanTimer);
  scanned?.classList.remove('scanned');
  scanned = null;
  if (!scanTargets().length) return;
  moveScan(true);
  if (settings.access === 'scan') scanTimer = setInterval(moveScan, settings.scanMs);
}
function selectChoice(el) {
  if (!el) return;
  if (el.tagName !== 'SELECT') {
    el.click();
    return;
  }
  $('choiceTitle').textContent = t(el.id);
  $('choiceButtons').replaceChildren();
  for (const option of el.options) {
    const b = document.createElement('button');
    b.textContent = option.textContent;
    b.setAttribute('aria-pressed', option.selected);
    b.onclick = () => {
      el.selectedIndex = option.index;
      el.dispatchEvent(new Event('change'));
      $('choices').close();
    };
    $('choiceButtons').append(b);
  }
  showDialog('choices');
}

buildSettings();
renderBlossoms();
refresh();
document.querySelectorAll('.modes button').forEach(button => {
  button.onclick = () => {
    const mode = button.dataset.mode;
    if (mode === settings.mode) return;
    settings.mode = mode;
    games.forEach((game,i) => settings[game] = targets[mode][i]);
    refresh();
  };
});
$('language').onclick = () => {
  lang = nextLanguage[lang];
  refresh();
};
$('reset').onclick = () => { Object.assign(settings, defaults()); refresh(); resetScan(); };
$('openSettings').onclick = () => showDialog('settings');
$('done').onclick = () => $('settings').close();
$('about').onclick = () => showDialog('aboutDialog');
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d => d.addEventListener('close', resetScan));
resetScan();
