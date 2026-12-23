// Enchaînement des écrans : menu → photos → contrôle → solution → guide vocal,
// ou, en mode « apprendre » : menu → photos → contrôle → aperçu → guide → fin.
import { SOLVED, applyMove, applyMoves, isRotation, parseMove, parseMoves, randomScramble } from './cube.js';
import { VIEW_A, VIEW_B_HYPOTHESES } from './geometry.js';
import { CORNER_FACELETS, EDGE_FACELETS } from './validate.js';
import { analyze } from './analysis.js';
import { phaseBoundary } from './phases.js';
import { drawTemplate, drawAnalysis, renderSyntheticPhoto, captureVideoFrame, sampleCanvas } from './vision.js';
import { drawStickers } from './stickers.js';
import { speak, stopSpeaking, speechAvailable } from './speech.js';
import { describeMove, holdingText, mathExplanationHtml } from './explain.js';
import { solveFirstLayer } from './first-layer.js';
import { ETAPES, caseText, holdingLearnText, pieceName, roleText } from './first-layer-text.js';
import { drawCube3D, animateMove, prefersReducedMotion } from './render3d.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['ecran-menu', 'ecran-photo', 'ecran-analyse', 'ecran-solution', 'ecran-apercu', 'ecran-guide', 'ecran-fin-apprendre'];
const AUTO_DELAY_MS = 2500;
const SOLVE_TIMEOUT_MS = 20000;
const LOOP_PAUSE_MS = 1000; // pause sur l'état après le mouvement, avant de rejouer l'animation

const app = {
  mode: 'resoudre', // 'resoudre' (Kociemba) ou 'apprendre' (face blanche et couronne)
  photoIndex: 0,
  photos: [],
  simulation: null,
  analysis: null,
  solution: null,
  learn: null,
  guide: 'solution', // 'solution' ou 'apprendre'
  frames: [], // écrans du guide en cours (solution ou apprentissage)
  step: 0,
  run: 0,
  speechToken: 0,
  autoTimer: null,
  animCancel: null, // arrêt de l'animation en cours du guide
  animTimer: null, // pause entre deux animations du guide
  stream: null,
};

function show(id) {
  if (id !== 'ecran-guide') stopGuide();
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
  'Place un sommet du cube au centre du gabarit : une face en haut, deux faces en bas à gauche et à droite. Les traits du gabarit doivent suivre les rangées de facettes. Éclairage uniforme, sans reflet.',
  'Retourne le cube, tête en bas, pour montrer le sommet opposé : les trois faces encore jamais photographiées. Place ce sommet au centre du gabarit.',
];

async function startCamera() {
  if (app.stream) return;
  const status = $('camera-statut');
  $('btn-photo').disabled = true;
  if (!navigator.mediaDevices?.getUserMedia) {
    status.textContent = 'Caméra non disponible dans ce contexte (page servie en HTTPS ou sur localhost requise). Utilise la simulation.';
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
    status.textContent = `Caméra indisponible (${err.name}). Utilise la simulation.`;
  }
}

function stopCamera() {
  app.stream?.getTracks().forEach((t) => t.stop());
  app.stream = null;
  $('video').srcObject = null;
}

function openPhotoScreen(index, { camera = true } = {}) {
  app.run++;
  stopGuide();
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
  $('btn-methode').hidden = true;
  app.solution = null;
  app.learn = null;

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

  if (app.mode === 'apprendre') {
    const white = Object.keys(res.faceName).find((letter) => res.faceName[letter] === 'blanc');
    if (!white) {
      addItem('analyse-erreurs', 'Aucune face blanche n’a été reconnue : la méthode d’apprentissage part du blanc.');
      return;
    }
    try {
      app.learn = solveFirstLayer(res.state, white);
    } catch (err) {
      addItem('analyse-erreurs', `Échec du calcul de la méthode : ${err.message}`);
      return;
    }
    $('btn-methode').hidden = false;
    return;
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
$('btn-methode').addEventListener('click', openApercu);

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
  $('prise-en-main').innerHTML = `Tiens le cube avec le centre ${swatch('U')} ${faceName.U} en haut et le centre ${swatch('F')} ${faceName.F} face à toi (la face en bas à gauche sur la photo 1). Garde cette orientation jusqu'à la fin.`;
  drawCube3D($('solution-vue').getContext('2d'), app.solution.states[0], VIEW_A, { colors: app.analysis.faceRgb });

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
  app.frames = solutionFrames();
  openGuide('solution');
});

// ---------- Guide (solution Kociemba ou apprentissage) ----------

// Un écran du guide : { big, text, detail, spoken, progress, header, situation, shown, move, highlight, piece }.
// shown : état avant le mouvement move (null : pas de mouvement) ; piece : couleurs de la pièce suivie.
function solutionFrames() {
  const { moves, states, boundary } = app.solution;
  const n = moves.length;
  const frames = [];
  const prise = holdingText(app.analysis.faceName);
  frames.push({ big: 'Prise en main', text: prise, spoken: `${prise} La solution compte ${n} mouvements.`, progress: 'Préparation', shown: states[0] });
  moves.forEach((m, i) => {
    const s = i + 1;
    const d = describeMove(m);
    let intro = '';
    if (s === 1 && boundary > 0) intro = 'Phase 1. ';
    if (s === boundary + 1) intro = 'Phase 2 : seulement le haut, le bas, et des demi-tours. ';
    frames.push({
      big: m,
      text: d.long,
      spoken: `${intro}Mouvement ${s}. ${d.short}.`,
      progress: `Mouvement ${s} sur ${n} · phase ${s <= boundary ? 1 : 2}`,
      shown: states[i],
      move: m,
      highlight: parseMove(m).face,
    });
  });
  frames.push({ big: 'Terminé', text: 'Le cube est résolu.', spoken: 'Bravo, le cube est résolu.', progress: `${n} mouvements effectués`, shown: states[n] });
  return frames;
}

// Liste aplatie { step, move, indexInStep } : un mouvement par élément, ou move = null pour une étape déjà en place.
function learnSequence({ steps }) {
  return steps.flatMap((step) =>
    step.moves.length === 0
      ? [{ step, move: null, indexInStep: 0 }]
      : step.moves.map((move, indexInStep) => ({ step, move, indexInStep })),
  );
}

function stepHeader(step, faceName) {
  const titre = ETAPES[step.etape].titre;
  return step.piece ? `${titre} — ${pieceName(step.piece, faceName)}` : titre;
}

// Contexte de la phrase du i-ième mouvement d'une étape (voir roleText).
function roleContext(step, i, faceName) {
  const role = step.roles[i];
  // Rang dans la suite des formules R U R′ U′ : leurs mouvements se suivent en fin d'étape.
  const k = i - step.roles.indexOf(role);
  const name = step.piece ? pieceName(step.piece, faceName) : null;
  return {
    etape: step.etape,
    cas: step.cas,
    pieceName: name ? (step.piece.length === 3 ? `le ${name}` : `l’${name}`) : undefined,
    colorName: step.etape === 'croix' ? faceName[step.piece[1]] : undefined,
    indexInFormula: k % 4,
    repetition: Math.floor(k / 4) + 1,
    last: i === step.roles.lastIndexOf('inserer'),
  };
}

function learnFrames() {
  const { faceName } = app.analysis;
  const { steps, start } = app.learn;
  let state = start;
  const prise = holdingLearnText(faceName[start[22]]);
  const priseFrame = { big: 'Prise en main', text: prise, spoken: prise, progress: 'Préparation', shown: start, move: null, highlight: null, piece: null };
  const stepFrames = learnSequence(app.learn).map(({ step, move, indexInStep }) => {
    const key = (s) => s.piece?.join('') ?? '';
    const pieces = [...new Set(steps.filter((s) => s.etape === step.etape).map(key))];
    const header = stepHeader(step, faceName);
    const piece = `${pieces.indexOf(key(step)) + 1} sur ${pieces.length}`;
    // La situation décrit le cube affiché : au premier mouvement qui suit la rotation d'amenée.
    const situationAt = Math.max(0, step.roles.findIndex((r) => r !== 'amener'));
    const situation = indexInStep === situationAt ? caseText(step.cas, { turnTop: step.roles.includes('aligner') || step.roles.includes('placer') }) : null;
    const spokenIntro = `${indexInStep === 0 ? `${header}. ` : ''}${situation ? `Situation : ${situation.cas} ` : ''}`;
    const frame = { header, situation, shown: state, move, highlight: null, piece: step.piece };
    if (move === null) {
      return { ...frame, big: '✓', text: 'Déjà en place : rien à faire ici.', progress: piece, spoken: `${spokenIntro}Rien à faire ici.` };
    }
    const phrase = roleText(step.roles[indexInStep], roleContext(step, indexInStep, faceName));
    state = applyMove(state, move);
    return {
      ...frame,
      big: move,
      text: phrase,
      detail: describeMove(move).long,
      progress: `${piece} · mouvement ${indexInStep + 1} sur ${step.moves.length}`,
      spoken: `${spokenIntro}${phrase}`,
      highlight: isRotation(move) ? null : parseMove(move).face,
    };
  });
  return [priseFrame, ...stepFrames];
}

function openGuide(kind) {
  app.guide = kind;
  app.step = 0;
  $('btn-quitter-guide').textContent = $('btn-quitter-guide').dataset[kind === 'solution' ? 'retourSolution' : 'retourApercu'];
  show('ecran-guide');
  renderStep();
}

function renderStep() {
  clearTimeout(app.autoTimer);
  const f = app.frames[app.step];
  const last = app.frames.length - 1;

  $('guide-etape').hidden = !f.header;
  $('guide-etape').textContent = f.header ?? '';
  $('guide-cas').hidden = !f.situation;
  $('guide-cas').replaceChildren();
  if (f.situation) {
    const titre = document.createElement('p');
    const b = document.createElement('strong');
    b.textContent = 'Situation';
    titre.appendChild(b);
    const cas = document.createElement('p');
    cas.textContent = f.situation.cas;
    const pourquoi = document.createElement('p');
    pourquoi.className = 'pourquoi';
    pourquoi.textContent = f.situation.pourquoi;
    $('guide-cas').append(titre, cas, pourquoi);
  }
  $('guide-mouvement').textContent = f.big;
  $('guide-mouvement').classList.toggle('libelle', f.big.length > 3);
  $('guide-description').textContent = f.text;
  $('guide-detail').hidden = !f.detail;
  $('guide-detail').textContent = f.detail ?? '';
  $('guide-progression').textContent = f.progress;
  $('legende-piece').hidden = !f.piece;
  playFrame(f);
  $('btn-prec').disabled = app.step === 0;
  // Apprentissage : le dernier écran mène à l'écran de fin ; solution : fin de liste.
  $('btn-suiv').disabled = app.guide === 'solution' && app.step === last;
  $('btn-suiv').textContent = app.guide === 'apprendre' && app.step === last ? 'Terminer ▶' : 'Suivant ▶';

  const token = ++app.speechToken;
  speak(f.spoken, () => {
    if (token === app.speechToken) scheduleAuto();
  });
  if (!speechAvailable) scheduleAuto();
}

// Facettes de la pièce de couleurs piece dans state (aucune si piece est null).
function pieceStickers(state, piece) {
  if (!piece) return [];
  const slots = piece.length === 3 ? CORNER_FACELETS : EDGE_FACELETS;
  return slots.find((facelets) => facelets.every((k) => piece.includes(state[k]))) ?? [];
}

const VIEWS = [
  ['a', VIEW_A],
  ['b', VIEW_B_HYPOTHESES[0].M],
];
const viewsOf = (prefix) => VIEWS.map(([suffix, M]) => ({ ctx: $(`${prefix}-${suffix}`).getContext('2d'), M }));
const paint = (views, state, opts) => views.forEach(({ ctx, M }) => drawCube3D(ctx, state, M, opts));

// Dessine l'écran du guide et rejoue son mouvement en boucle : animation depuis l'état avant,
// pause sur l'état après, puis retour à l'état avant. Mouvement réduit : image fixe de l'état avant.
function playFrame(f) {
  stopAnimation();
  const views = viewsOf('guide');
  const opts = (state) => ({ colors: app.analysis.faceRgb, highlightFace: f.highlight ?? null, highlightStickers: pieceStickers(state, f.piece) });
  paint(views, f.shown, opts(f.shown));
  if (!f.move || prefersReducedMotion()) return;
  const after = applyMove(f.shown, f.move);
  const cycle = () => {
    app.animCancel = animateMove(views, f.shown, f.move, opts(f.shown), () => {
      app.animCancel = null;
      paint(views, after, opts(after)); // pièce suivie entourée à sa nouvelle place
      app.animTimer = setTimeout(cycle, LOOP_PAUSE_MS);
    });
  };
  cycle();
}

function stopAnimation() {
  app.animCancel?.();
  app.animCancel = null;
  clearTimeout(app.animTimer);
  app.animTimer = null;
}

function scheduleAuto() {
  clearTimeout(app.autoTimer);
  if (!$('chk-auto').checked || $('ecran-guide').hidden) return;
  if (app.step >= app.frames.length - 1) return;
  app.autoTimer = setTimeout(() => go(1), AUTO_DELAY_MS);
}

function go(delta) {
  const next = app.step + delta;
  if (next < 0) return;
  if (next >= app.frames.length) {
    if (app.guide === 'apprendre') openFinApprendre();
    return;
  }
  app.step = next;
  renderStep();
}

// Arrête voix, animation et enchaînement automatique du guide.
function stopGuide() {
  clearTimeout(app.autoTimer);
  stopAnimation();
  app.speechToken++;
  stopSpeaking();
}

$('btn-prec').addEventListener('click', () => go(-1));
$('btn-suiv').addEventListener('click', () => go(1));
$('btn-repeter').addEventListener('click', renderStep);
$('chk-auto').addEventListener('change', scheduleAuto);
$('btn-quitter-guide').addEventListener('click', () => show(app.guide === 'solution' ? 'ecran-solution' : 'ecran-apercu'));
document.addEventListener('keydown', (e) => {
  if ($('ecran-guide').hidden) return;
  if (e.key === 'ArrowRight' || e.key === ' ') {
    e.preventDefault();
    go(1);
  } else if (e.key === 'ArrowLeft') {
    go(-1);
  }
});

// ---------- Apprentissage : aperçu et fin ----------

const faceMoveCount = (moves) => moves.filter((m) => !isRotation(m)).length;

function drawViews(prefix, state) {
  paint(viewsOf(prefix), state, { colors: app.analysis.faceRgb });
}

function openApercu() {
  const { steps, start, cornersDisplaced } = app.learn;
  const { faceName } = app.analysis;
  const total = faceMoveCount(steps.flatMap((s) => s.moves));
  $('apercu-prise').textContent = `${holdingLearnText(faceName[start[22]])} Le cube ci-dessous est montré dans cette prise.`;
  drawViews('apercu', start);

  const list = $('apercu-etapes');
  list.replaceChildren();
  $('apercu-deplaces').textContent = '';
  if (total === 0) {
    $('apercu-resume').textContent = 'La face blanche est déjà faite.';
  } else {
    $('apercu-resume').textContent = `La méthode comporte trois étapes, pour ${total} mouvements de faces au total.`;
    for (const etape of ['marguerite', 'croix', 'coins']) {
      const n = faceMoveCount(steps.filter((s) => s.etape === etape).flatMap((s) => s.moves));
      const li = document.createElement('li');
      const b = document.createElement('strong');
      b.textContent = ETAPES[etape].titre;
      li.append(b, ` : ${ETAPES[etape].objectif} (${n} mouvement${n > 1 ? 's' : ''} de faces)`);
      list.appendChild(li);
    }
    if (cornersDisplaced > 0) {
      $('apercu-deplaces').textContent = `${cornersDisplaced} coin${cornersDisplaced > 1 ? 's' : ''} déjà en place ser${cornersDisplaced > 1 ? 'ont' : 'a'} déplacé${cornersDisplaced > 1 ? 's' : ''} par la croix, puis remis à l'étape des coins.`;
    }
  }
  $('btn-apercu-commencer').hidden = total === 0;
  show('ecran-apercu');
}

$('btn-apercu-reprendre').addEventListener('click', () => openPhotoScreen(0));
$('btn-apercu-commencer').addEventListener('click', () => {
  app.frames = learnFrames();
  openGuide('apprendre');
});

function openFinApprendre() {
  drawViews('fin', app.learn.end);
  show('ecran-fin-apprendre');
}

// ---------- Menu ----------

function openMenu() {
  stopCamera();
  stopGuide();
  show('ecran-menu');
}

$('btn-menu-resoudre').addEventListener('click', () => {
  app.mode = 'resoudre';
  openPhotoScreen(0);
});
$('btn-menu-apprendre').addEventListener('click', () => {
  app.mode = 'apprendre';
  openPhotoScreen(0);
});
document.querySelectorAll('.btn-menu').forEach((b) => b.addEventListener('click', openMenu));

// ---------- Démarrage ----------

// ?simulation (ou ?simulation=coin-vrille, meme-sommet, aretes-echangees) lance directement une simulation.
// ?apprendre lance une simulation en mode apprentissage de la face blanche.

const params = new URLSearchParams(location.search);
if (params.has('apprendre')) {
  app.mode = 'apprendre';
  openPhotoScreen(0, { camera: false });
  simulate();
} else if (params.has('simulation')) {
  openPhotoScreen(0, { camera: false });
  simulate(params.get('simulation') || null);
} else {
  openMenu();
}

// Décor du tableau, en dernier : une erreur ici (fichiers de versions différentes
// dans le cache du navigateur, par exemple) ne doit pas empêcher l'affichage.
try {
  drawStickers();
} catch (err) {
  console.warn('Décor du tableau non dessiné :', err);
}
