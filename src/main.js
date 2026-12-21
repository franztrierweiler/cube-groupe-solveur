// Enchaînement des écrans : menu → photos → contrôle → solution → guide vocal.
import { SOLVED, applyMove, applyMoves, parseMove, parseMoves, randomScramble } from './cube.js';
import { VIEW_A, VIEW_B_HYPOTHESES } from './geometry.js';
import { CORNER_FACELETS, EDGE_FACELETS } from './validate.js';
import { analyze } from './analysis.js';
import { phaseBoundary } from './phases.js';
import { drawCube, drawTemplate, drawAnalysis, renderSyntheticPhoto, captureVideoFrame, sampleCanvas } from './vision.js';
import { speak, stopSpeaking, speechAvailable } from './speech.js';
import { describeMove, holdingText, mathExplanationHtml } from './explain.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['ecran-menu', 'ecran-apprendre', 'ecran-photo', 'ecran-analyse', 'ecran-solution', 'ecran-guide'];
const AUTO_DELAY_MS = 2500;
const SOLVE_TIMEOUT_MS = 20000;

const app = {
  photoIndex: 0,
  photos: [],
  simulation: null,
  analysis: null,
  solution: null,
  step: 0,
  run: 0,
  speechToken: 0,
  autoTimer: null,
  stream: null,
};

function show(id) {
  SCREENS.forEach((s) => ($(s).hidden = s !== id));
  window.scrollTo(0, 0);
}

// ---------- Solveur (Web Worker initialisé dès l'ouverture) ----------

const solver = (() => {
  const worker = new Worker(new URL('./solver-worker.js', import.meta.url));
  let pending = null;
  let isReady = false;
  let initMs = null;
  let resolveReady;
  let rejectReady;
  const ready = new Promise((res, rej) => {
    resolveReady = res;
    rejectReady = rej;
  });
  worker.onmessage = ({ data }) => {
    if (data.type === 'ready') {
      isReady = true;
      initMs = data.ms;
      resolveReady(data.ms);
    } else if (data.type === 'init-error') {
      rejectReady(new Error(data.message));
    } else if (data.type === 'solution') {
      pending?.resolve(data);
    } else if (data.type === 'error') {
      pending?.reject(new Error(data.message));
    }
  };
  worker.onerror = (e) => {
    const err = new Error(e.message || 'erreur du solveur');
    rejectReady(err);
    pending?.reject(err);
  };
  return {
    ready,
    get isReady() {
      return isReady;
    },
    get initMs() {
      return initMs;
    },
    solve(facelets) {
      return new Promise((resolve, reject) => {
        pending = { resolve, reject };
        worker.postMessage({ type: 'solve', facelets });
        setTimeout(() => reject(new Error('délai de calcul dépassé')), SOLVE_TIMEOUT_MS);
      });
    },
  };
})();

// ---------- Caméra et photos ----------

const INSTRUCTIONS = [
  'Placez un sommet du cube au centre du gabarit : une face en haut, deux faces en bas à gauche et à droite. Les traits du gabarit doivent suivre les rangées de facettes. Éclairage uniforme, sans reflet.',
  'Retournez le cube, tête en bas, pour montrer le sommet opposé : les trois faces encore jamais photographiées. Placez ce sommet au centre du gabarit.',
];

async function startCamera() {
  if (app.stream) return;
  const status = $('camera-statut');
  $('btn-photo').disabled = true;
  if (!navigator.mediaDevices?.getUserMedia) {
    status.textContent = 'Caméra non disponible dans ce contexte (page servie en HTTPS ou sur localhost requise). Utilisez la simulation.';
    return;
  }
  status.textContent = 'Ouverture de la caméra…';
  try {
    app.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } },
      audio: false,
    });
    if ($('ecran-photo').hidden) {
      stopCamera(); // l'utilisateur a quitté l'écran pendant l'ouverture
      return;
    }
    const video = $('video');
    video.srcObject = app.stream;
    await video.play();
    status.textContent = '';
    $('btn-photo').disabled = false;
  } catch (err) {
    app.stream = null;
    status.textContent = `Caméra indisponible (${err.name}). Utilisez la simulation.`;
  }
}

function stopCamera() {
  app.stream?.getTracks().forEach((t) => t.stop());
  app.stream = null;
  $('video').srcObject = null;
}

function openPhotoScreen(index, { camera = true } = {}) {
  app.run++;
  stopSpeaking();
  app.photoIndex = index;
  if (index === 0) {
    app.photos = [];
    app.simulation = null;
  }
  $('photo-titre').textContent = index === 0 ? 'Photo 1 sur 2 : premier sommet' : 'Photo 2 sur 2 : sommet opposé';
  $('photo-consigne').textContent = INSTRUCTIONS[index];
  $('simulation').hidden = index !== 0;
  drawTemplate($('gabarit'));
  show('ecran-photo');
  if (camera) startCamera();
}

$('btn-photo').addEventListener('click', () => {
  const video = $('video');
  if (!video.videoWidth) return;
  app.photos.push(captureVideoFrame(video));
  if (app.photoIndex === 0) {
    openPhotoScreen(1);
  } else {
    stopCamera();
    runAnalysis(app.photos);
  }
});

// ---------- Simulation ----------

function twistCorner(state, i) {
  const a = [...state];
  const [x, y, z] = CORNER_FACELETS[i];
  [a[x], a[y], a[z]] = [state[z], state[x], state[y]];
  return a.join('');
}

function swapEdges(state, i, j) {
  const a = [...state];
  EDGE_FACELETS[i].forEach((k, n) => {
    a[k] = state[EDGE_FACELETS[j][n]];
    a[EDGE_FACELETS[j][n]] = state[k];
  });
  return a.join('');
}

function simulate(kind = null) {
  const scramble = randomScramble(25);
  const truth = applyMoves(SOLVED, scramble);
  const hypothesis = Math.floor(Math.random() * 3);
  let pictured = truth;
  if (kind === 'coin-vrille') pictured = twistCorner(truth, 1);
  if (kind === 'aretes-echangees') pictured = swapEdges(truth, 0, 1);
  const photoA = renderSyntheticPhoto(pictured, VIEW_A);
  const photoB = renderSyntheticPhoto(pictured, kind === 'meme-sommet' ? VIEW_A : VIEW_B_HYPOTHESES[hypothesis].M);
  app.simulation = { kind, scramble, truth: kind ? null : truth, hypothesis };
  stopCamera();
  runAnalysis([photoA, photoB]);
}

$('btn-simuler').addEventListener('click', () => simulate());
$('btn-simuler-erreur').addEventListener('click', () => simulate($('sel-erreur').value));

// ---------- Analyse et calcul ----------

function addItem(listId, text, cls = '') {
  const li = document.createElement('li');
  li.textContent = text;
  if (cls) li.className = cls;
  $(listId).appendChild(li);
}

async function runAnalysis(photos) {
  const run = ++app.run;
  show('ecran-analyse');
  $('controles').innerHTML = '';
  $('analyse-erreurs').innerHTML = '';
  $('calcul-statut').textContent = '';
  $('btn-solution').hidden = true;
  app.solution = null;

  if (app.simulation) {
    const kind = $('sel-erreur').querySelector(`option[value="${app.simulation.kind}"]`)?.textContent;
    addItem('controles', `Simulation${kind ? ` d'erreur : ${kind.toLowerCase()}` : ''}. Mélange appliqué : ${app.simulation.scramble.join(' ')}`, 'info');
  }

  const t0 = performance.now();
  const samples = photos.map(sampleCanvas);
  const res = analyze(samples[0], samples[1]);
  const analysisMs = Math.round(performance.now() - t0);
  app.analysis = res;

  const slotColors = res.labels ? res.labels.map((c) => res.classRgb[c]) : res.sampleRgb;
  const repaired = res.repaired ?? [];
  drawAnalysis($('analyse-a'), photos[0], slotColors.slice(0, 27), repaired.filter((i) => i < 27));
  drawAnalysis($('analyse-b'), photos[1], slotColors.slice(27), repaired.filter((i) => i >= 27).map((i) => i - 27));

  res.checks.forEach((c) => addItem('controles', c.text, c.ok ? '' : 'ko'));
  addItem('controles', `Analyse des photos : ${analysisMs} ms`, 'info');
  if (!res.ok) {
    res.errors.forEach((e) => addItem('analyse-erreurs', e));
    return;
  }
  if (app.simulation?.truth) {
    const same = res.state === app.simulation.truth;
    addItem('controles', same ? 'État reconstruit identique à l’état simulé' : 'État reconstruit différent de l’état simulé', same ? '' : 'ko');
  }

  $('calcul-statut').textContent = solver.isReady
    ? 'Calcul de la solution…'
    : 'Initialisation du solveur Kociemba (calcul des tables, quelques secondes)…';
  try {
    await solver.ready;
    if (run !== app.run) return;
    $('calcul-statut').textContent = 'Calcul de la solution…';
    const result = await solver.solve(res.state);
    if (run !== app.run) return;
    const moves = parseMoves(result.moves || '');
    const states = [res.state];
    moves.forEach((m) => states.push(applyMove(states[states.length - 1], m)));
    const verified = states[states.length - 1] === SOLVED;
    app.solution = { moves, states, boundary: phaseBoundary(res.state, moves), ms: result.ms, verified };
    addItem(
      'controles',
      verified
        ? 'Solution vérifiée : appliquée à l’état reconstruit, elle donne un cube résolu'
        : 'La solution ne résout pas l’état reconstruit',
      verified ? '' : 'ko',
    );
    $('calcul-statut').textContent = `Solution trouvée en ${result.ms} ms : ${moves.length} mouvements.`;
    $('btn-solution').hidden = !verified;
  } catch (err) {
    if (run === app.run) $('calcul-statut').textContent = `Échec du calcul : ${err.message}`;
  }
}

$('btn-reprendre').addEventListener('click', () => openPhotoScreen(0));
$('btn-solution').addEventListener('click', openSolution);

// ---------- Solution ----------

function swatch(face) {
  const [r, g, b] = app.analysis.faceRgb[face];
  return `<span class="pastille" style="background: rgb(${r}, ${g}, ${b})"></span>`;
}

function openSolution() {
  const { moves, boundary, ms } = app.solution;
  const { faceName } = app.analysis;
  const n = moves.length;
  $('solution-resume').textContent =
    n === 0
      ? 'Le cube est déjà résolu.'
      : `${n} mouvements : ${boundary} en phase 1, ${n - boundary} en phase 2. Calcul : ${ms} ms (initialisation du solveur : ${solver.initMs} ms, faite en arrière-plan).`;
  $('prise-en-main').innerHTML = `Tenez le cube avec le centre ${swatch('U')} ${faceName.U} en haut et le centre ${swatch('F')} ${faceName.F} face à vous (la face en bas à gauche sur la photo 1). Gardez cette orientation jusqu'à la fin.`;
  const ctx = $('solution-vue').getContext('2d');
  ctx.clearRect(0, 0, 200, 200);
  drawCube(ctx, app.solution.states[0], VIEW_A, { colors: app.analysis.faceRgb });

  const list = $('liste-mouvements');
  list.innerHTML = '';
  moves.forEach((m, i) => {
    const li = document.createElement('li');
    li.textContent = m;
    li.className = i < boundary ? 'phase1' : 'phase2';
    li.title = describeMove(m).long;
    list.appendChild(li);
  });
  $('explication').innerHTML = mathExplanationHtml({ total: n, phase1: boundary, phase2: n - boundary });
  $('btn-guide').disabled = n === 0;
  show('ecran-solution');
}

$('btn-recommencer').addEventListener('click', () => openPhotoScreen(0));
$('btn-guide').addEventListener('click', () => {
  app.step = 0;
  show('ecran-guide');
  renderStep();
});

// ---------- Guide vocal ----------

function renderStep() {
  clearTimeout(app.autoTimer);
  const { moves, states, boundary } = app.solution;
  const n = moves.length;
  const s = app.step;
  const colors = app.analysis.faceRgb;
  let big;
  let text;
  let spoken;
  let progress;
  let shown;
  let highlight = null;

  if (s === 0) {
    big = 'Prise en main';
    text = holdingText(app.analysis.faceName);
    spoken = `${text} La solution compte ${n} mouvements.`;
    progress = 'Préparation';
    shown = states[0];
  } else if (s <= n) {
    const m = moves[s - 1];
    const d = describeMove(m);
    const phase = s <= boundary ? 1 : 2;
    big = m;
    text = d.long;
    shown = states[s - 1];
    highlight = parseMove(m).face;
    progress = `Mouvement ${s} sur ${n} · phase ${phase}`;
    let intro = '';
    if (s === 1 && boundary > 0) intro = 'Phase 1. ';
    if (s === boundary + 1) intro = 'Phase 2 : seulement le haut, le bas, et des demi-tours. ';
    spoken = `${intro}Mouvement ${s}. ${d.short}.`;
  } else {
    big = 'Terminé';
    text = 'Le cube est résolu.';
    spoken = 'Bravo, le cube est résolu.';
    progress = `${n} mouvements effectués`;
    shown = states[n];
  }

  $('guide-mouvement').textContent = big;
  $('guide-description').textContent = text;
  $('guide-progression').textContent = progress;
  for (const [id, M] of [
    ['guide-a', VIEW_A],
    ['guide-b', VIEW_B_HYPOTHESES[0].M],
  ]) {
    const ctx = $(id).getContext('2d');
    ctx.clearRect(0, 0, 300, 300);
    drawCube(ctx, shown, M, { colors, highlightFace: highlight });
  }
  $('btn-prec').disabled = s === 0;
  $('btn-suiv').disabled = s > n;

  const token = ++app.speechToken;
  speak(spoken, () => {
    if (token === app.speechToken) scheduleAuto();
  });
  if (!speechAvailable) scheduleAuto();
}

function scheduleAuto() {
  clearTimeout(app.autoTimer);
  if (!$('chk-auto').checked || $('ecran-guide').hidden) return;
  if (app.step > app.solution.moves.length) return;
  app.autoTimer = setTimeout(() => go(1), AUTO_DELAY_MS);
}

function go(delta) {
  const next = app.step + delta;
  if (next < 0 || next > app.solution.moves.length + 1) return;
  app.step = next;
  renderStep();
}

$('btn-prec').addEventListener('click', () => go(-1));
$('btn-suiv').addEventListener('click', () => go(1));
$('btn-repeter').addEventListener('click', renderStep);
$('chk-auto').addEventListener('change', scheduleAuto);
$('btn-quitter-guide').addEventListener('click', () => {
  clearTimeout(app.autoTimer);
  app.speechToken++;
  stopSpeaking();
  show('ecran-solution');
});
document.addEventListener('keydown', (e) => {
  if ($('ecran-guide').hidden) return;
  if (e.key === 'ArrowRight' || e.key === ' ') {
    e.preventDefault();
    go(1);
  } else if (e.key === 'ArrowLeft') {
    go(-1);
  }
});

// ---------- Menu ----------

function openMenu() {
  stopCamera();
  show('ecran-menu');
}

$('btn-menu-resoudre').addEventListener('click', () => openPhotoScreen(0));
$('btn-menu-apprendre').addEventListener('click', () => show('ecran-apprendre'));
document.querySelectorAll('.btn-menu').forEach((b) => b.addEventListener('click', openMenu));

// ---------- Démarrage ----------
// ?simulation (ou ?simulation=coin-vrille, meme-sommet, aretes-echangees) lance directement une simulation.

const params = new URLSearchParams(location.search);
if (params.has('simulation')) {
  openPhotoScreen(0, { camera: false });
  simulate(params.get('simulation') || null);
} else {
  openMenu();
}
