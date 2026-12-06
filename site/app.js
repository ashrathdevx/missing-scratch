const by = id => document.getElementById(id);
const state = {cases: [], practicePilot:undefined};
const pages = [...document.querySelectorAll('[data-page]')];
let currentPage;

function route() {
  const [slug, section, id] = location.hash.slice(1).split('/');
  if (slug === 'simulator' && section === 'benchmark') {
    location.replace(/^\d{4}-[01]$/.test(id) ? '#lab/benchmark/' + id : '#benchmark');
    return;
  }
  const page = pages.find(item => item.dataset.page === slug) || pages[0];
  for (const item of pages) item.hidden = item !== page;
  for (const link of document.querySelectorAll('.product-nav a')) {
    if (link.hash === '#' + slug) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (currentPage && currentPage !== page) window.scrollTo(0, 0);
  currentPage = page;
  if (slug === 'evidence' && section === 'replies') {
    requestAnimationFrame(() => {
      if (location.hash === '#evidence/replies') scrollToSection(by('evidence-replies'));
    });
  }
}

// Clip a segment against the obstacle rectangle in the planner coordinate space.
function segmentEntry([x, y], [u, v], [left, top, right, bottom]) {
  let enter = 0;
  let exit = 1;
  for (const [start, delta, min, max] of [[x, u - x, left, right], [y, v - y, top, bottom]]) {
    if (delta === 0) {
      if (start < min || start > max) return null;
      continue;
    }
    const a = (min - start) / delta;
    const b = (max - start) / delta;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
  }
  return enter <= exit ? enter : null;
}

const defaults = { camera: 135, mirror: 335, block: 225, target: 555 };
let trialActive = false;
const failureOptions = ['At an obstacle before the mirror', 'Past the mirror edge', 'At an obstacle after reflection'];
const practiceCases = {
  'dock/easy/1': {
    title:'Verify a dispatch marker', difficulty:'Easy', site:'Loading dock', theme:'dock',
    brief:'Before releasing a shipment, check whether the dock camera can verify its dispatch marker.',
    layout:defaults, obstacle:'Pallet A', blocks:[],
    question:'Can the dock camera see the dispatch marker in the mirror?', choices:['Visible','Hidden'],
  },
  'cell/fixture-clearance': {
    title:'Check a fixture changeover', difficulty:'Easy', site:'Assembly station', theme:'cell',
    brief:'A tote has been moved to its parking bay after a fixture change. Check whether the camera can resume verifying part placement.',
    layout:{...defaults, block:92}, obstacle:'Parts tote', blocks:[],
    question:'Is the part marker visible in the mirror?', choices:['Visible','Hidden'],
  },
  'warehouse/staging-clearance': {
    title:'Check an inventory label', difficulty:'Easy', site:'Inventory aisle', theme:'warehouse',
    brief:'A pallet was staged near the shelf during replenishment. Verify whether the camera can still read the shelf’s position marker.',
    layout:{...defaults, block:452}, obstacle:'Pallet A', blocks:[],
    question:'Is the shelf marker visible in the mirror?', choices:['Visible','Hidden'],
  },
  'warehouse/medium/2': {
    title:'Diagnose a warehouse blockage', difficulty:'Medium', site:'Warehouse aisle', theme:'warehouse',
    brief:'A fixed camera lost its view after an aisle restock. Locate the first obstacle to inspect before moving equipment.',
    layout:{camera:153, mirror:353, block:110, target:573}, obstacle:'Pallet A',
    blocks:[{label:'Rack B', box:[433,174,483,218]}, {label:'Rack C', box:[105,241,159,272]}],
    question:'Starting at the camera, which obstacle stops the warehouse sightline first?',
    choices:['Pallet A','Rack B','Rack C'],
  },
  'dock/mirror-alignment': {
    title:'Check a replacement mirror', difficulty:'Medium', site:'Loading dock', theme:'dock',
    brief:'A replacement mirror was mounted on an existing rail. The camera and marker cannot be moved.',
    layout:{...defaults, block:92, mirror:225}, obstacle:'Pallet A', blocks:[],
    question:'After a mirror replacement, why can’t the camera see the dispatch marker?',
    choices:failureOptions, diagnose:true,
  },
  'dock/first-of-two': {
    title:'Prioritize a dock clearance', difficulty:'Medium', site:'Dispatch lane', theme:'dock',
    brief:'Temporary equipment is staged around the dispatch lane. Trace from the camera to decide what to check first.',
    layout:defaults, obstacle:'Pallet A',
    blocks:[{label:'Rack B', box:[435,174,485,218]}, {label:'Rack C', box:[74,241,125,272]}],
    question:'Which obstacle is the first one the ray meets?', choices:['Pallet A','Rack B','Rack C'],
  },
  'cell/return-path': {
    title:'Diagnose a new parts rack', difficulty:'Medium', site:'Packaging cell', theme:'cell',
    brief:'A new rack was installed behind the line. Identify which part of the reflected route the team should check.',
    layout:{...defaults, block:92}, obstacle:'Carton A',
    blocks:[{label:'Rack B', box:[435,174,485,218]}],
    question:'Where does the optical path fail?', choices:failureOptions, diagnose:true,
  },
  'cell/hard/1': {
    title:'Recover the bracket inspection spot', difficulty:'Hard', site:'Auto-parts inspection', theme:'cell',
    brief:'A fixture change has interrupted a fixed camera’s mirror view of the bracket. Keep the camera, bracket, and clamp fixed while choosing a mirror adjustment.',
    layout:{...defaults, block:470}, obstacle:'Fixture clamp', blocks:[],
    question:'Which mirror adjustment restores the view of the marked spot?',
    actions:[{label:'Slide the mirror sideways', mirror:400},
      {label:'Move the mirror farther away', plane:343},
      {label:'Move the mirror closer', plane:230}],
  },
  'dock/maintenance-recovery': {
    title:'Recover coverage after maintenance', difficulty:'Hard', site:'Dispatch station', theme:'dock',
    brief:'The dispatch camera lost its view after maintenance. The camera and marker are fixed, but the team can move the pallet and adjust the mirror rail.',
    layout:{...defaults, mirror:225}, obstacle:'Pallet A', blocks:[],
    question:'Which intervention restores the complete sightline?',
    actions:[{label:'Move pallet A to staging', block:92}, {label:'Recenter the mirror', mirror:335},
      {label:'Move pallet A and recenter the mirror', block:92, mirror:335}],
  },
  'warehouse/two-segment-repair': {
    title:'Clear a two-part obstruction', difficulty:'Hard', site:'Warehouse audit lane', theme:'warehouse',
    brief:'A fixed audit camera needs to verify a shelf marker. Inspect both legs of the reflection before deciding which equipment to relocate.',
    layout:defaults, obstacle:'Pallet A',
    blocks:[{label:'Rack B', box:[435,174,485,218]}],
    question:'Which clearance plan restores the reflected view?',
    actions:[{label:'Move pallet A to staging', block:92}, {label:'Relocate rack B', remove:'Rack B'},
      {label:'Move pallet A and relocate rack B', block:92, remove:'Rack B'}],
  },
};
const practiceOrder = Object.keys(practiceCases);
const practiceSeconds = [20, 20, 25, 35, 30, 35, 40, 45, 55, 60];
const timedOut = 'Time ran out';
let stopQuestionTimer = () => {};

function startQuestionTimer(id, seconds, expire) {
  stopQuestionTimer();
  const clock = by(id);
  const count = clock.querySelector('span');
  const bar = clock.querySelector('progress');
  const deadline = performance.now() + seconds * 1000;
  bar.max = seconds;
  clock.hidden = false;
  function update() {
    const remaining = Math.max(0, (deadline - performance.now()) / 1000);
    count.textContent = expire ? Math.ceil(remaining) + ' s left' : 'Suggested pace · ' + Math.ceil(remaining) + ' s';
    bar.value = remaining;
    clock.toggleAttribute('data-low', remaining <= 10);
    if (remaining === 0) {
      stopQuestionTimer();
      expire?.();
    }
  }
  const interval = setInterval(update, 100);
  stopQuestionTimer = () => {
    clearInterval(interval);
    clock.hidden = true;
  };
  update();
}

function startPracticeTimer() {
  if (trialPrediction !== null || !activeCasePath) return;
  startQuestionTimer('practice-clock', practiceSeconds[practiceOrder.indexOf(activeCasePath)]);
}

let mission = null;
let activeCasePath = null;
let showRepair = true;
const humanAnswers = new Map();

let trialPrediction = null;

function setTrial(active) {
  by('practice-reset').hidden = true;
  trialActive = active;
  trialPrediction = null;
  by('trial-actions').hidden = !active;
  by('mission-context').hidden = !active;
  const brief = by('mission-brief');
  brief.hidden = !active || !mission?.brief;
  brief.textContent = active ? mission.brief ?? '' : '';
  by('practice-exact-input').replaceChildren();
  by('trial-result').hidden = true;
  by('trial-result').replaceChildren();
  by('practice-tally').hidden = true;
  by('practice-round-link').hidden = true;
  by('practice-repair').hidden = true;
  showRepair = true;
  for (const button of by('trial-actions').children) {
    button.disabled = false;
    button.removeAttribute('data-grade');
    button.setAttribute('aria-pressed', 'false');
  }
}
function traceBench(layout, blocks, obstacleName) {
  const {camera, mirror, block, target:targetX, plane = 314} = layout;
  const obstacles = [{label:obstacleName, box:[block,174,block+52,216]}, ...blocks];
  return traceOptics([camera,95],[targetX,119],mirror,plane,89,obstacles);
}

function traceOptics(source, target, mirror, plane, halfWidth, obstacles) {
  const distance = plane - source[1];
  const reflection = [source[0] + (target[0]-source[0])*distance/(2*plane-source[1]-target[1]),plane];
  const inside = Math.abs(reflection[0] - mirror) <= halfWidth;
  function closest(a, b) {
    let first = null;
    for (const {label, box} of obstacles) {
      const entry = segmentEntry(a, b, box);
      if (entry !== null && (!first || entry < first.entry)) first = {label, entry};
    }
    return first;
  }
  const first = closest(source, reflection);
  const second = inside ? closest(reflection, target) : null;
  return {source, target, mirror, plane, halfWidth, reflection, inside, obstacles, first, second,
    clear:inside && !first && !second};
}

function validRepairs(scenario, layout) {
  return scenario.actions?.filter(action =>
    traceBench({...layout, ...action}, scenario.blocks.filter(item => item.label !== action.remove),
      scenario.obstacle).clear);
}

function referenceAnswer(scenario, layout) {
  if (scenario.actions) return validRepairs(scenario, layout)?.[0]?.label;
  const trace = traceBench(layout, scenario.blocks, scenario.obstacle);
  if (scenario.diagnose) {
    const [before, edge, after] = scenario.choices;
    return trace.first ? before : !trace.inside ? edge : trace.second ? after : undefined;
  }
  return scenario.choices.includes('Visible') ? (trace.clear ? 'Visible' : 'Hidden') : (trace.first ?? trace.second)?.label;
}

function benchRay({source,target,reflection,inside,first,second}) {
  const hitPoint = (from, to, entry) => from.map((coordinate, axis) => coordinate + (to[axis] - coordinate) * entry);
  if (first) return [source, hitPoint(source,reflection,first.entry)];
  if (!inside) return [source, reflection];
  return [source, reflection, second ? hitPoint(reflection,target,second.entry) : target];
}

function bindFixtureStory() {
  const scenario = practiceCases['cell/hard/1'];
  const [repair] = validRepairs(scenario, scenario.layout);
  const original = by('fixture-original');
  const adjusted = by('fixture-adjusted');
  adjusted.disabled = !repair;
  const planContainer = by('fixture-plan');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let displayed;
  function show(adjustedPosition) {
    const changed = displayed !== undefined && displayed !== adjustedPosition;
    displayed = adjustedPosition;
    const layout = adjustedPosition ? {...scenario.layout, ...repair} : scenario.layout;
    const trace = traceBench(layout, scenario.blocks, scenario.obstacle);
    const plan = window.opticsBench.preview(trace, scenario.theme, benchRay(trace));
    plan.classList.add('fixture-plan-graphic');
    planContainer.replaceChildren(plan);
    if (changed && !reducedMotion.matches) {
      plan.animate([{opacity:.35}, {opacity:1}], {duration:420, easing:'ease-out'});
      (adjustedPosition ? adjusted : original).animate(
        [{boxShadow:'0 0 0 3px #6cd8c5'}, {boxShadow:'0 0 0 0 transparent'}],
        {duration:650, easing:'ease-out'}
      );
    }
    original.setAttribute('aria-pressed', String(!adjustedPosition));
    adjusted.setAttribute('aria-pressed', String(adjustedPosition));
    by('fixture-visibility').textContent = trace.clear ? 'Inspection spot visible' : 'Inspection spot hidden';
    by('fixture-explanation').textContent = trace.clear
      ? 'Moving the mirror closer lets light from the marked spot reach the camera via the mirror. The camera, bracket, and clamp stay fixed.'
      : 'The candidate reflection point is on the mirror, but the clamp blocks the path between the marked spot and the mirror.';
  }
  let switchTimer;
  let inView = !('IntersectionObserver' in window);
  let pending = false;
  function armSwitch() {
    clearTimeout(switchTimer);
    if (!pending || !inView) return;
    switchTimer = setTimeout(() => {
      pending = false;
      show(true);
    }, 10000);
  }
  function choose(adjustedPosition) {
    pending = false;
    clearTimeout(switchTimer);
    show(adjustedPosition);
  }
  function scheduleOverviewDemo() {
    pending = Boolean(repair) && ['', '#overview'].includes(location.hash);
    if (pending) show(false);
    armSwitch();
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .35;
      armSwitch();
    }, {threshold:.35});
    observer.observe(planContainer);
  }
  original.addEventListener('click', () => choose(false));
  adjusted.addEventListener('click', () => choose(true));
  window.addEventListener('hashchange', scheduleOverviewDemo);
  scheduleOverviewDemo();
}

function simulate() {
  if (window.setupBuilder.active) { window.setupBuilder.render(); return; }
  const activeMission = trialActive ? mission : null;
  const layout = activeMission?.layout ?? defaults;
  const planned = activeMission ? validRepairs(activeMission, layout) : null;
  const verifiedRepair = trialPrediction === null ? null : planned?.[0];
  const repair = showRepair ? verifiedRepair : null;
  const repairControl = by('practice-repair');
  repairControl.hidden = !verifiedRepair;
  repairControl.textContent = showRepair ? 'Show original setup' : 'Show verified repair';
  const trace = traceBench({...layout, ...repair}, (activeMission?.blocks ?? []).filter(item => item.label !== repair?.remove),
      activeMission?.obstacle ?? 'Obstacle');
  const {source, target, mirror, plane, reflection, inside, obstacles, first, second, clear} = trace;
  const firstHit = first?.entry ?? null;
  const awaiting = trialActive && trialPrediction === null;
  const ray = benchRay({source,target,reflection,inside,first,second});
  window.opticsBench.draw({source, target, mirror, plane, obstacles, ray, reflection,
    clear, awaiting, locked:trialActive, scene:activeMission?.theme ?? 'dock', decor:[]});
  by('bench-step').textContent = awaiting ? 'Step 1 of 2 · Predict' : trialActive ? 'Step 2 of 2 · Reveal' : 'Explore the setup';
  const status = trialActive ? activeMission.question :
    firstHit !== null ? 'Coverage obstructed' : !inside ? 'Mirror misses the sightline' :
    !clear ? 'Coverage obstructed' : 'Target covered';
  if (by('coverage').textContent !== status) by('coverage').textContent = status;
  by('coverage').dataset.outcome = awaiting ? 'predict' : clear ? 'clear' : 'blocked';
  by('coverage-detail').textContent = awaiting ? 'Select an answer to reveal the sightline.' : describeTrace(trace);
  if (trialPrediction !== null) {
    const expected = referenceAnswer(activeMission, layout);
    const result = by('trial-result');
    by('trial-actions').hidden = true;
    by('practice-reset').hidden = trialPrediction === timedOut;
    if (result.hidden) {
      const {scene, pilot} = practiceComparison(activeCasePath, activeMission);
      renderComparison(result, {scene, pilot, choice:trialPrediction, proof:practiceSteps(activeMission),
        explain:answer => practiceReplyProof(activeMission, answer, expected)});
      result.hidden = false;
      const answers = [...humanAnswers].map(([path, answer]) => answer === referenceAnswer(practiceCases[path], practiceCases[path].layout));
      const tally = by('practice-tally');
      tally.textContent = 'Practice tally · ' + answers.filter(Boolean).length + '/' + answers.length + ' correct';
      tally.hidden = false;
      by('practice-round-link').hidden = false;
    }
  }
}

document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault();
  by('main-content').focus();
});
window.addEventListener('hashchange', route);
route();
const practiceInspector = by('sim-workspace').querySelector('.bench-inspector');
const skipCaseIntro = by('skip-case-intro');
let panelEntrance = [];
let openingVersion = 0;

function setCaseOpening(opening) {
  const workspace = by('sim-workspace');
  workspace.toggleAttribute('data-opening', opening);
  workspace.setAttribute('aria-busy', String(opening));
  if (!opening) workspace.removeAttribute('data-handoff');
  by('layout').toggleAttribute('inert', opening);
  practiceInspector.inert = opening;
  skipCaseIntro.hidden = !opening;
}

function cancelCaseEntrance() {
  openingVersion += 1;
  panelEntrance.forEach(animation => animation.cancel());
  panelEntrance = [];
  setCaseOpening(false);
}

function revealPracticePanel() {
  by('sim-workspace').dataset.handoff = 'panel';
  const sections = [
    by('mission-context').parentElement, by('coverage'), ...by('trial-actions').children,
    by('trial-result'), by('practice-repair'), by('practice-notes')
  ].filter(element => !element.hidden);
  panelEntrance = sections.map((element, index) => element.animate(
    [{opacity:0, transform:'translateY(-7px)'}, {opacity:1, transform:'translateY(0)'}],
    {delay:index * 135, duration:260, easing:'ease-out', fill:'backwards'}
  ));
  return Promise.allSettled(panelEntrance.map(animation => animation.finished));
}

skipCaseIntro.addEventListener('click', () => {
  cancelCaseEntrance();
  window.opticsBench.framePlan();
  startPracticeTimer();
  by('coverage').focus({preventScroll:true});
});

function openSimulation(fragment = location.hash.slice(1), inLab = false, animateEntrance = true) {
  const [page, site] = fragment.split('/');
  const workspace = by('sim-workspace');
  stopQuestionTimer();
  cancelCaseEntrance();
  workspace.removeAttribute('data-practice-view');
  if (!inLab && by('sim-viewport').parentElement !== by('sim-workspace')) {
    by('sim-workspace').prepend(by('sim-viewport'));
  }
  if (page !== 'simulator' || site === 'benchmark') {
    window.setupBuilder.activate(false);
    return;
  }
  const casePath = fragment.slice('simulator/'.length);
  const scenario = Object.hasOwn(practiceCases, casePath) ? practiceCases[casePath] : null;
  const isCase = Boolean(scenario);
  const isSandbox = site === 'sandbox';
  const showPractice = isCase && !inLab;
  const playIntro = showPractice && animateEntrance && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  workspace.toggleAttribute('data-practice-view', showPractice);
  setCaseOpening(playIntro);
  window.setupBuilder.activate(isSandbox);
  activeCasePath = isCase ? casePath : null;
  const galleryLink = by('sim-gallery-link');
  if (isSandbox) galleryLink.removeAttribute('aria-current');
  else galleryLink.setAttribute('aria-current', isCase ? 'location' : 'page');
  const labLink = by('case-lab-link');
  labLink.hidden = !isCase;
  if (isCase) labLink.href = '#lab/' + activeCasePath;
  by('sim-gallery').hidden = isCase || isSandbox;
  by('sim-workspace').hidden = !isCase && !isSandbox;
  if (!isCase && !isSandbox) {
    if (site) location.replace('#simulator');
    return;
  }
  const tier = scenario?.difficulty.toLowerCase() ?? '';
  by('sim-workspace').dataset.difficulty = tier;
  by('sim-viewport').dataset.difficulty = tier;
  by('bench-site-name').textContent = scenario?.title ?? 'Explore the setup';
  const difficulty = by('bench-difficulty');
  difficulty.hidden = !scenario;
  difficulty.textContent = scenario?.difficulty ?? '';
  mission = scenario;
  setTrial(isCase);
  by('sim-workspace').classList.toggle('builder-workspace',isSandbox);
  by('sim-workspace').querySelector('.bench-inspector').hidden = isSandbox;
  by('bench-help').textContent = isSandbox ?
    'Drag equipment to move it. Focus the scene and use arrow keys to nudge the selection. Hold Shift for larger steps.' :
    'Drag to pan. Turn on Orbit drag to rotate. Use + and − to zoom.';
  by('practice-question-nav').hidden = !showPractice;
  if (showPractice) {
    const nextPath = practiceOrder[practiceOrder.indexOf(casePath) + 1];
    const nextLink = by('practice-next');
    nextLink.href = nextPath ? '#simulator/' + nextPath : '#simulator';
    nextLink.textContent = nextPath ? 'Next question →' : 'All practice cases';
  }
  by('builder-reset').hidden = !isSandbox;
  if (!isCase) {
    window.opticsBench.framePlan();
    return;
  }
  by('practice-notes').open = false;
  by('mission-context').textContent = mission.site;
  by('mission-difficulty').textContent = mission.difficulty;
  const {scene, pilot} = practiceComparison(casePath, mission);
  if (pilot) by('practice-exact-input').append(exactBenchmarkInput(scene, {practice:true}));
  const answers = by('trial-actions');
  renderAnswerOptions(answers, mission.choices ?? mission.actions.map(action => action.label), choice => {
    if (trialPrediction !== null) return;
    stopQuestionTimer();
    trialPrediction = choice;
    humanAnswers.set(casePath, choice);
    simulate();
    by('trial-result').focus({preventScroll:true});
  });
  if (showPractice) window.scrollTo(0, 0);
  const version = openingVersion;
  let panelReady = Promise.resolve();
  window.opticsBench.framePlan(playIntro, () => {
    if (!showPractice) return;
    if (playIntro) workspace.dataset.handoff = 'ready';
    panelReady.then(() => {
      if (version !== openingVersion || location.hash !== '#' + fragment) return;
      const moveFocus = document.activeElement === document.body ||
        document.activeElement === skipCaseIntro || document.activeElement === by('practice-next');
      panelEntrance = [];
      setCaseOpening(false);
      startPracticeTimer();
      if (moveFocus) by('coverage').focus({preventScroll:true});
    });
  }, () => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) panelReady = revealPracticePanel();
  });
}

by('practice-reset').addEventListener('click', () => {
  if (!activeCasePath) return;
  humanAnswers.delete(activeCasePath);
  by('practice-notes').open = false;
  setTrial(true);
  const {scene, pilot} = practiceComparison(activeCasePath, mission);
  if (pilot) by('practice-exact-input').append(exactBenchmarkInput(scene, {practice:true}));
  window.opticsBench.framePlan();
  startPracticeTimer();
});

by('practice-repair').addEventListener('click', () => {
  showRepair = !showRepair;
  simulate();
});

function pilotPrediction(row, scene) {
  const letter = (row.predicted ?? '').trim().toUpperCase();
  return (/^[A-Z]$/.test(letter) ? scene.options[letter.charCodeAt(0)-65] : null) ?? 'Invalid response';
}

function pilotModelName(model) {
  if (model.name === 'gpt-6-luna') return 'GPT-6 Luna';
  if (model.name === 'Codex CLI') return 'OpenAI model (CLI pilot)';
  return model.name;
}

function modelIdentity(model) {
  const label = document.createElement('span');
  label.className = 'pilot-model-identity';
  const brand = model.provider;
  if (['openai', 'gemini', 'anthropic'].includes(brand)) {
    const mark = document.createElement('img');
    mark.src = 'logo-' + (brand === 'anthropic' ? 'claude' : brand) + '.svg';
    mark.alt = '';
    mark.width = mark.height = 16;
    mark.className = 'pilot-provider-mark lab-brand-' + brand;
    label.append(mark);
  }
  const name = brand === 'groq' ? 'Groq · ' + model.name
    : brand === 'openai' ? 'OpenAI · ' + pilotModelName(model) : pilotModelName(model);
  if (brand === 'groq') label.classList.add('pilot-model-groq');
  label.append(name);
  return label;
}

function pilotModeScore(model, scenes, mode) {
  const answers = new Map(model.rows.filter(row => row.mode === mode).map(row => [row.case,row]));
  const pairs = new Map();
  let correct = 0;
  let total = 0;
  for (const scene of scenes) {
    const row = answers.get(scene.id);
    if (!row) continue;
    const hit = pilotPrediction(row, scene) === scene.answer;
    correct += Number(hit);
    total += 1;
    if (!pairs.has(scene.pair)) pairs.set(scene.pair,[]);
    pairs.get(scene.pair).push(hit);
  }
  const complete = [...pairs.values()].filter(pair => pair.length === 2);
  return {scenes:correct + '/' + total, pairs:complete.filter(pair => pair.every(Boolean)).length + '/' + complete.length};
}

function pilotScoreGroups(pilot) {
  const matched = new Set(pilot.comparison?.cases ?? []);
  return [
    {title:'Matched API pilot', detail:matched.size + ' frozen visibility scenes',
      models:pilot.models.filter(model => model.runner === 'API'),
      scenes:state.cases.filter(scene => matched.has(scene.id))},
    {title:'Earlier pilots', detail:'Coverage varies by model.',
      models:pilot.models.filter(model => model.runner !== 'API'), scenes:state.cases}
  ];
}

function renderBenchmarkPilot(pilot) {
  const body = by('benchmark-pilot-rows');
  body.replaceChildren();
  if (!pilot?.models?.length) return;
  for (const group of pilotScoreGroups(pilot)) {
    if (!group.models.length) continue;
    const divider = body.insertRow();
    const label = document.createElement('th');
    label.colSpan = 5;
    label.className = 'pilot-table-group';
    label.textContent = group.title + ' · ' + group.detail;
    divider.append(label);
    for (const model of group.models) {
      const row = body.insertRow();
      const name = document.createElement('th');
      name.scope = 'row';
      name.append(modelIdentity(model));
      if (model.runner && model.runner !== 'API') {
        const runner = document.createElement('small');
        runner.textContent = model.runner;
        name.append(runner);
      }
      row.append(name);
      const image = pilotModeScore(model,group.scenes,'vision');
      const text = pilotModeScore(model,group.scenes,'question-only');
      for (const result of [image.scenes,text.scenes,image.pairs,text.pairs]) {
        row.insertCell().textContent = result === '0/0' ? '—' : result;
      }
    }
  }
  by('benchmark-pilot-table').hidden = false;
}

function renderAnswerOptions(group, options, onSelect) {
  group.replaceChildren();
  group.onkeydown = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || !/^[1-9]$/.test(event.key)) return;
    const button = group.children[Number(event.key) - 1];
    if (!button || button.disabled) return;
    event.preventDefault();
    button.focus({preventScroll:true});
    button.click();
  };
  for (const [index, choice] of options.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.trialAnswer = choice;
    button.setAttribute('aria-pressed', 'false');
    const number = document.createElement('kbd');
    number.textContent = index + 1;
    number.setAttribute('aria-hidden', 'true');
    button.append(number, document.createTextNode(choice));
    button.addEventListener('click', () => {
      for (const other of group.children) other.setAttribute('aria-pressed', String(other === button));
      onSelect(choice);
    });
    group.append(button);
  }
}

function describeTrace({first, second, inside}) {
  if (first) return first.label + ' stops the ray before it reaches the mirror.';
  if (!inside) return 'The reflection point falls outside the mirror’s reflective span.';
  if (second) return second.label + ' stops the reflected ray before it reaches the target.';
  return 'The ray lands on the mirror and reaches the target without hitting an obstacle.';
}

function practiceProof(scenario) {
  const original = traceBench(scenario.layout, scenario.blocks, scenario.obstacle);
  if (!scenario.actions) return describeTrace(original);
  const [repair] = validRepairs(scenario, scenario.layout);
  return describeTrace(original) + (repair
    ? ' Verified adjustment: ' + repair.label + '. The reflected sightline clears both segments.'
    : '');
}

function practiceSteps(scenario) {
  const trace = traceBench(scenario.layout, scenario.blocks, scenario.obstacle);
  const steps = [
    'The candidate reflection lands at x = ' + trace.reflection[0].toFixed(1) +
      ' in plan units, ' + (trace.inside ? 'inside' : 'outside') + ' the mirror span.',
    describeTrace(trace),
  ];
  if (scenario.actions) {
    const [repair] = validRepairs(scenario, scenario.layout);
    if (repair) steps.push(repair.label + ' puts the reflection on the mirror and clears both segments.');
  }
  return steps;
}

function practiceReplyProof(scenario, answer, expected) {
  if (!scenario.actions) return practiceProof(scenario);
  if (answer === expected) return 'This change puts the bounce on the mirror and clears both segments.';
  const action = scenario.actions.find(item => item.label === answer);
  if (!action) return practiceProof(scenario);
  return describeTrace(traceBench({...scenario.layout, ...action},
    scenario.blocks.filter(item => item.label !== action.remove), scenario.obstacle));
}

function practiceComparison(path, scenario) {
  const record = state.practicePilot?.cases.find(item => item.id === path &&
    item.signature === JSON.stringify(scenario));
  const scene = {id:path, question:scenario.question, options:scenario.choices ?? scenario.actions.map(action => action.label),
    answer:referenceAnswer(scenario, scenario.layout), image:record?.image};
  const pilot = record ? {scope:'Practice pilot', models:state.practicePilot.models.map(model => ({
    ...model, rows:model.rows.filter(row => row.case === path && row.image_sha256 === record.image_sha256)
  }))} : state.practicePilot === undefined ? undefined : null;
  return {scene, pilot};
}

function exactBenchmarkInput(scene, options = {}) {
  const details = document.createElement('details');
  details.className = 'exact-benchmark-input';
  const title = document.createElement('summary');
  title.textContent = 'What the models saw';
  const question = document.createElement('p');
  question.textContent = scene.question;
  const choices = document.createElement('ol');
  choices.type = 'A';
  for (const option of scene.options) {
    const item = document.createElement('li');
    item.textContent = option;
    choices.append(item);
  }
  const source = document.createElement('a');
  source.className = 'text-link';
  source.href = scene.image;
  source.textContent = 'Open unchanged source diagram';
  const note = document.createElement('p');
  note.textContent = options.pair ? 'Models received one scene per question. The displayed diagram is the original PNG before reveal.' :
    options.practice ? 'Models received the same question and choices with a capture of the Simulator’s 2D view before reveal.' :
      'With image uses the original PNG. Question only uses the same question and ordered choices.';
  const instruction = document.createElement('p');
  instruction.textContent = 'Reply with only the option letter.';
  details.append(title, question, choices, instruction, note, source);
  return details;
}

function frozenProof(scene) {
  if (scene.id === '0000-0') return 'Carton A interrupts the ray on the camera-to-mirror segment.';
  if (scene.id === '0000-1') return 'Carton A has moved out of the path. The camera, mirror and target stay fixed, and the reflected ray reaches the target.';
  if (scene.type === 'blocker') return 'The geometry identifies obstacle ' + scene.answer + ' as the first contact along the path from the camera.';
  if (scene.type === 'repair') return 'The verified move, “' + scene.answer + '”, clears the reflected sightline.';
  if (scene.trace.visible) return 'The ray lands on the mirror and both path segments are clear.';
  return scene.trace.blockers.length ? 'The geometry finds an obstruction on the reflected path.' :
    'The reflection point falls outside the mirror’s reflective span.';
}

function recordedSceneReplies(scene, pilot) {
  return (pilot?.models ?? []).flatMap(model => model.rows
    .filter(row => row.case === scene.id && ['vision', 'question-only'].includes(row.mode))
    .map(row => ({model, row})));
}

function clearSceneReadout(readout) {
  readout.hidden = true;
  readout.replaceChildren();
}

function renderSceneReadout(readout, scene, pilot) {
  const result = document.createElement('div');
  result.className = 'scene-readout-result';
  const label = document.createElement('span');
  label.textContent = 'Verified answer';
  const answer = document.createElement('strong');
  answer.textContent = scene.answer ?? 'Unavailable';
  result.append(label, answer);
  readout.replaceChildren(result);

  const imageReplies = recordedSceneReplies(scene, pilot).filter(({row}) => row.mode === 'vision');
  {
    const replies = document.createElement('ul');
    replies.setAttribute('aria-label', 'Recorded model replies with image');
    const requestedModels = [
      ['GPT-6 Luna', model => model.name === 'gpt-6-luna'],
      ['Gemini', model => model.provider === 'gemini'],
      ['Groq', model => model.provider === 'groq'],
    ];
    const ordered = readout.classList.contains('judge-scene-readout') ? imageReplies :
      requestedModels.flatMap(([, matches]) => imageReplies.filter(({model}) => matches(model)))
        .concat(imageReplies.filter(({model}) => !requestedModels.some(([, matches]) => matches(model))));
    for (const {model, row} of ordered) {
      const value = pilotPrediction(row, scene);
      const item = document.createElement('li');
      item.dataset.grade = value === 'Invalid response' ? 'invalid' : value === scene.answer ? 'correct' : 'wrong';
      item.textContent = (model.provider === 'groq' ? 'Groq · ' : '') + pilotModelName(model) +
        (model.runner && model.runner !== 'API' ? ' · ' + model.runner : '') + ' · ' +
        (value === 'Invalid response' && !(row.predicted ?? '').trim() && !row.recordedChoice ? 'Blank reply' : value);
      replies.append(item);
    }
    readout.append(replies);

  }
  readout.hidden = false;
}

const practiceModelOrder = ['claude-haiku-5-5', 'gpt-6-luna', 'gemini-3.1-flash-lite', 'qwen/qwen3.8-27b'];

function explicitFinalPracticeChoice(reply, options) {
  const letter = reply.trim().match(/\r?\n\s*([A-Z])$/)?.[1];
  const choice = letter && options[letter.charCodeAt(0) - 65];
  return choice ? {letter, choice} : null;
}

function renderHaikuPracticeSummary() {
  const results = practiceOrder.map(path => {
    const scenario = practiceCases[path];
    const {scene, pilot} = practiceComparison(path, scenario);
    const entry = recordedSceneReplies(scene, pilot).find(({model, row}) =>
      model.model === 'claude-haiku-5-5' && row.mode === 'vision');
    if (!entry || scene.answer == null) return null;
    const strictAnswer = pilotPrediction(entry.row, scene);
    const invalid = strictAnswer === 'Invalid response';
    const final = invalid ? explicitFinalPracticeChoice(entry.row.predicted ?? '', scene.options) : null;
    return {path, title:scenario.title, invalid, strictCorrect:strictAnswer === scene.answer,
      finalCorrect:final ? final.choice === scene.answer : strictAnswer === scene.answer};
  });
  if (results.some(result => !result)) return;
  const strict = results.filter(result => result.strictCorrect).length;
  const final = results.filter(result => result.finalCorrect).length;
  const invalid = results.filter(result => result.invalid);

  for (const panel of document.querySelectorAll('[data-haiku-practice]')) {
    panel.querySelector('summary').textContent = 'Claude Haiku 5.5 · Simulator practice · ' +
      strict + '/' + results.length + ' strict';
    panel.querySelector('[data-haiku-practice-score]').textContent =
      (results.length - invalid.length) + '/' + results.length + ' replies followed the required format. ' +
      'Counting explicit final choices in longer replies, ' + final + '/' + results.length +
      ' matched the verified answer. The strict score remains ' + strict + '/' + results.length +
      '. These ten image-based practice cases are outside frozen V4.';
    const items = invalid.map(result => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.className = 'text-link';
      link.href = '#lab/' + result.path;
      link.textContent = result.title;
      item.append(link);
      return item;
    });
    panel.querySelector('ul').replaceChildren(...items);
    panel.hidden = false;
  }
}

function renderComparison(card, {scene, choice, proof, pilot, explain}) {
  card.replaceChildren();
  const heading = document.createElement('h3');
  const practice = pilot?.scope === 'Practice pilot';
  const rows = recordedSceneReplies(scene, pilot);
  if (practice) {
    rows.sort((a,b) => modelPosition(a.model) - modelPosition(b.model));
  }
  card.classList.toggle('practice-comparison', practice);
  heading.textContent = rows.length ? 'You vs. the models' : 'Your result';
  const verdicts = document.createElement('div');
  verdicts.className = 'comparison-verdicts';
  card.append(heading, verdicts);
  function modelPosition(model) {
    const index = practiceModelOrder.indexOf(model.model);
    return index === -1 ? practiceModelOrder.length : index;
  }

  function addResult(parent, kind, label, answer, note, verdict, originalReply = '') {
    const row = document.createElement('div');
    row.className = 'comparison-row';
    row.dataset.kind = kind;
    const name = document.createElement('span');
    name.className = 'comparison-label';
    name.append(label);
    const value = document.createElement('strong');
    value.className = 'comparison-answer';
    value.textContent = answer;
    row.append(name, value);
    if (verdict) {
      const status = document.createElement('strong');
      status.className = 'comparison-status';
      status.textContent = verdict;
      status.dataset.grade = verdict === 'Correct' ? 'correct' : verdict === 'Incorrect' ? 'wrong' : 'invalid';
      row.append(status);
    }
    if (note) {
      const copy = document.createElement('p');
      copy.textContent = note;
      row.append(copy);
    }
    if (originalReply) {
      const details = document.createElement('details');
      details.className = 'comparison-original-reply';
      const summary = document.createElement('summary');
      summary.textContent = 'Read the original reply';
      const copy = document.createElement('p');
      copy.textContent = originalReply;
      details.append(summary, copy);
      row.append(details);
    }
    parent.append(row);
  }
  addResult(verdicts, 'verified', practice ? 'Verified answer' : 'Verified', scene.answer ?? 'Unavailable', 'Computed from the scene geometry');
  addResult(verdicts, 'human', practice ? 'Your answer' : 'You', choice, '', scene.answer == null ? 'Unscored' :
    choice === timedOut ? 'Timed out' : choice === scene.answer ? 'Correct' : 'Incorrect');
  const explanation = proof ? document.createElement('div') : null;
  if (explanation) {
    explanation.className = 'comparison-proof';
    const label = document.createElement('strong');
    label.textContent = 'Why this is the answer';
    const steps = document.createElement('ol');
    for (const step of Array.isArray(proof) ? proof : [proof]) {
      const item = document.createElement('li');
      item.textContent = step;
      steps.append(item);
    }
    explanation.append(label, steps);
    if (!practice || !rows.length) card.append(explanation);
  }
  if (!rows.length) {
    const note = document.createElement('p');
    note.className = 'comparison-empty';
    note.textContent = pilot === undefined ? 'Loading recorded replies…' : 'No recorded model answer for this case.';
    card.append(note);
    return;
  }
  for (const [mode, label] of [['vision', 'With image'], ['question-only', 'Question only']]) {
    const entries = rows.filter(({row}) => row.mode === mode);
    if (!entries.length) continue;
    const group = document.createElement(mode === 'vision' ? 'section' : 'details');
    group.className = 'comparison-models';
    const title = document.createElement(mode === 'vision' ? 'h4' : 'summary');
    title.textContent = practice ? 'Recorded practice answers' : label + ' · ' + (pilot?.scope ?? 'Recorded pilot');
    group.append(title);
    for (const {model, row} of entries) {
      const answer = pilotPrediction(row, scene);
      const invalid = answer === 'Invalid response';
      const correct = answer === scene.answer;
      const name = modelIdentity(model);
      if (model.runner && model.runner !== 'API') name.append(' · ' + model.runner);
      const raw = (row.predicted ?? '').trim();
      // Practice-only diagnostic. The frozen parser still grades the unchanged reply.
      const finalChoice = practice && invalid && model.model === 'claude-haiku-5-5'
        ? explicitFinalPracticeChoice(raw, scene.options) : null;
      const formatNote = raw ? 'The reply did not contain a single valid option letter.' : 'No valid option was recorded.';
      if (!invalid) name.append(' · Option ' + raw);
      addResult(group, 'model', name, invalid ? (raw || row.recordedChoice ? 'No valid option' : 'Blank reply') : answer,
        invalid ? (finalChoice
          ? 'Final choice in the reply: ' + finalChoice.letter + ' · ' + finalChoice.choice + ' (' +
            (finalChoice.choice === scene.answer ? 'matches the verified answer' : 'differs from the verified answer') +
            '). The extra text earns 0 under strict scoring.'
          : formatNote) :
          pilot?.scope === 'Frozen V4' ? '' :
            (correct ? 'Why this answer matches. ' : 'Why this answer misses. ') + (explain?.(answer) ?? (Array.isArray(proof) ? proof.join(' ') : proof)),
        invalid ? (practice ? '0/1 · Format' : 'No point') : correct ? 'Correct' : 'Incorrect', invalid ? row.predicted : '');
    }
    card.append(group);
  }
  if (practice && explanation) card.append(explanation);
}

function frozenSightline(scene, layout) {
  const {camera, mirror, target, blocks} = layout;
  const bounce = scene.trace.bounce;
  const path = [camera];
  let stopped = false;
  let reflected = false;
  let proof = 'The ray lands on the mirror and reaches the target without hitting an obstacle.';
  for (const [index, [from, to]] of [[camera, bounce], [bounce, target]].entries()) {
    const contacts = Object.entries(blocks).flatMap(([label, box]) => {
      const entry = segmentEntry(from, to, box);
      return entry === null ? [] : [{label, entry}];
    }).sort((a,b) => a.entry - b.entry);
    const first = contacts[0];
    const end = first?.entry ?? 1;
    path.push(from.map((value,k) => value + (to[k] - value) * end));
    if (first) {
      stopped = true;
      proof = 'Carton ' + first.label + (index ? ' stops the reflected ray before the target.' :
        ' stops the ray before it reaches the mirror.');
      break;
    }
    if (!index && (bounce[0] < mirror[0] || bounce[0] > mirror[1])) {
      stopped = true;
      proof = 'The reflection point falls outside the mirror’s reflective span.';
      break;
    }
    if (index === 0) reflected = true;
  }
  const ns = 'http://www.w3.org/2000/svg';
  const ray = document.createElementNS(ns, 'svg');
  ray.setAttribute('aria-hidden', 'true');
  ray.setAttribute('viewBox', '0 0 680 248');
  const line = document.createElementNS(ns, 'polyline');
  line.setAttribute('points', path.map(([x,y]) => [40 + 6*x, 212 - 6*y].join(',')).join(' '));
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', scene.trace.visible ? '#6ff3cc' : '#ff9294');
  line.setAttribute('stroke-width', '4');
  line.setAttribute('stroke-linecap', 'round');
  ray.append(line);
  if (reflected) addMarker(bounce, '#c2f4ef', 5);
  if (stopped) addMarker(path.at(-1), '#ff9294', 7);
  else addMarker(target, '#6ff3cc', 7);

  function addMarker([x, y], color, radius) {
    const marker = document.createElementNS(ns, 'circle');
    marker.setAttribute('cx', 40 + 6*x);
    marker.setAttribute('cy', 212 - 6*y);
    marker.setAttribute('r', radius);
    marker.setAttribute('fill', color);
    marker.setAttribute('stroke', '#101c29');
    marker.setAttribute('stroke-width', '2');
    ray.append(marker);
  }
  const onMirror = bounce[0] >= mirror[0] && bounce[0] <= mirror[1];
  const steps = [
    'The candidate reflection lands at x = ' + Number(bounce[0]).toFixed(1) +
      ' in plan units, ' + (onMirror ? 'inside' : 'outside') + ' the mirror span.',
    proof,
  ];
  return {ray, proof, steps};
}

function makeInspectionRound(pilot) {
  const ids = pilot?.comparison?.cases ?? [];
  const scenes = ids.map(id => state.cases.find(scene => scene.id === id));
  const models = pilot?.models.filter(model => model.runner === 'API' &&
    ids.every(id => model.rows.filter(row => row.case === id && row.mode === 'vision').length === 1)) ?? [];
  if (!ids.length || new Set(ids).size !== ids.length || scenes.some(scene => !scene) || !models.length) return null;
  const key = 'missing-scratch:round:' + [pilot.dataset, ...ids, ...models.map(model => model.name)].join('/');
  const answers = new Map();
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? '{}');
    for (const scene of scenes) {
      if (saved[scene.id] !== timedOut && !scene.options.includes(saved[scene.id])) break;
      answers.set(scene.id, saved[scene.id]);
    }
  } catch { /* Continue in memory if storage is unavailable. */ }
  function save() {
    try { sessionStorage.setItem(key, JSON.stringify(Object.fromEntries(answers))); } catch { /* In-memory session. */ }
  }
  return {scenes, models, answers, save};
}

function renderRoundTally(round, container) {
  const completed = round.scenes.filter(scene => round.answers.has(scene.id));
  const pairs = new Map();
  for (const scene of completed) {
    if (!pairs.has(scene.pair)) pairs.set(scene.pair, []);
    pairs.get(scene.pair).push(scene);
  }
  const completePairs = [...pairs.values()].filter(scenes => scenes.length === 2);
  const entries = [
    ['You', scene => round.answers.get(scene.id)],
    ...round.models.map(model => [pilotModelName(model), scene => pilotPrediction(
      model.rows.find(row => row.case === scene.id && row.mode === 'vision'), scene)])
  ];
  const heading = document.createElement('h3');
  heading.textContent = completed.length === round.scenes.length ? 'Final round tally' : 'Round tally';
  const scores = document.createElement('dl');
  for (const [name, reply] of entries) {
    const correct = scene => reply(scene) === scene.answer;
    const row = document.createElement('div');
    const label = document.createElement('dt');
    label.textContent = name;
    const result = document.createElement('dd');
    result.textContent = completed.filter(correct).length + '/' + completed.length + ' scenes' +
      (completePairs.length ? ' · ' + completePairs.filter(pair => pair.every(correct)).length + '/' +
        completePairs.length + ' pairs' : '');
    row.append(label, result);
    scores.append(row);
  }
  const rule = document.createElement('p');
  rule.className = 'detail';
  rule.textContent = 'With-image replies from the same scenes. A pair scores only when both answers are correct.';
  container.replaceChildren(heading, scores, rule);
}

function buildLab(pilot, geometry = {}, evaluated = null) {
  const round = makeInspectionRound(pilot);
  const frozenRecords = evaluated ?? pilot;
  const roundHref = scene => '#lab/round/' + scene.id;
  const roundTally = by('round-tally');
  const roundNext = by('round-next');
  const roundControls = by('round-controls');
  const covered = new Set(frozenRecords?.models.flatMap(model => model.rows.map(row => row.case)) ?? []);
  if (covered.size) {
    const picker = by('lab-picker');
    picker.replaceChildren();
    for (const item of state.cases.filter(item => covered.has(item.id))) {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = item.id + ' · Scene ' + (item.id.endsWith('-0') ? 'A' : 'B');
      picker.append(option);
    }
  }
  const picker = by('lab-picker');
  const questionNav = by('lab-question-nav');
  function setQuestionNavigation(scene, practice) {
    const listed = [...picker.options].map(option => option.value);
    const ids = scene && !practice && !listed.includes(scene.id)
      ? state.cases.filter(item => item.pair === scene.pair).map(item => item.id)
      : listed;
    const index = !practice && scene ? ids.indexOf(scene.id) : -1;
    questionNav.hidden = index < 0 || ids.length < 2;
    if (questionNav.hidden) return;
    by('lab-question-position').textContent = 'Question ' + (index + 1) + ' of ' + ids.length;
    for (const [link, id] of [[by('lab-previous'), ids[index - 1]], [by('lab-next'), ids[index + 1]]]) {
      link.hidden = !id;
      if (id) link.href = '#lab/benchmark/' + id;
    }
  }
  function renderLab() {
    const moveFocus = questionNav.contains(document.activeElement) || roundControls.contains(document.activeElement);
    const fragment = location.hash.slice(1);
    const [page, site, id] = fragment.split('/');
    if (page !== 'lab') return;
    const casePath = fragment.slice('lab/'.length);
    const scenario = Object.hasOwn(practiceCases, casePath) ? practiceCases[casePath] : null;
    const practice = Boolean(scenario);
    const inRound = site === 'round';
    if (inRound && !round) { location.replace('#lab'); return; }
    const upcoming = inRound ? round.scenes.find(scene => !round.answers.has(scene.id)) : null;
    const roundScene = inRound ? round.scenes.find(scene => scene.id === id &&
      (round.answers.has(scene.id) || scene === upcoming)) ?? upcoming ?? round.scenes.at(-1) : null;
    if (inRound && id && id !== roundScene.id) history.replaceState(null, '', roundHref(roundScene));
    const benchmarkId = inRound ? roundScene.id : site === 'benchmark' ? id : null;
    if (site && !practice && !benchmarkId) {
      location.replace('#simulator');
      return;
    }
    let scene = state.cases.find(item => item.id === (benchmarkId ?? by('lab-picker').value));
    if (benchmarkId && !scene) { location.replace('#lab'); return; }
    const preview = by('lab-preview');
    by('lab-layout').dataset.difficulty = (scenario?.difficulty ?? scene?.difficulty ?? '').toLowerCase();
    preview.hidden = !practice;
    by('lab-stage').hidden = practice;
    by('lab-layout').toggleAttribute('data-round', inRound);
    by('lab-heading').textContent = inRound ? 'Inspection round' : 'Model comparison lab';
    by('lab-round-entry').hidden = inRound || !round;
    by('round-position').hidden = !inRound;
    roundTally.hidden = true;
    roundTally.replaceChildren();
    roundNext.hidden = true;
    roundControls.hidden = !inRound;
    clearSceneReadout(by('lab-scene-readout'));
    const optics = by('lab-sightline');
    optics.hidden = true;
    optics.replaceChildren();
    if (inRound) by('round-position').textContent = 'Scene ' + (round.scenes.indexOf(roundScene) + 1) + ' of ' + round.scenes.length;
    by('lab-picker').hidden = practice || Boolean(benchmarkId);
    by('lab-picker-label').hidden = practice || Boolean(benchmarkId);
    by('lab-back').hidden = inRound || (!practice && !benchmarkId);
    by('lab-back').textContent = practice ? 'Return to case' : 'All Lab scenes';
    by('lab-benchmark-link').hidden = !practice;
    by('lab-intro').textContent = inRound ? 'Inspect the original diagram. Pick an answer to see the proof and the recorded model replies.' : practice ?
      'Check your answer against the simulated sightline.' :
      'Answer the question, then compare your result with the recorded model answers.';
    const practiceCase = practice ? practiceComparison(casePath, scenario) : null;
    by('lab-scope').textContent = inRound ? 'Six frozen V4 pilot scenes. The recorded comparison uses the image for each scene.' : practice ? 'Simulator practice pilot. These replies are separate from the frozen benchmark.' :
      evaluated ? 'Recorded image and question-only replies cover ' + covered.size + ' frozen cases.' :
      covered.size ? 'Earlier pilot replies cover ' + covered.size + ' frozen cases.' : 'No verified pilot results are available.';
    if (practice) {
      scene = practiceCase.scene;
      openSimulation('simulator/' + casePath,true);
      preview.append(by('sim-viewport'));
      by('lab-back').href = '#simulator/' + casePath;
      by('lab-case').textContent = scenario.site;
    } else if (scene) {
      if (benchmarkId) by('lab-back').href = '#lab';
      const image = by('lab-image');
      if (scene.type === 'visibility') {
        image.width = 680;
        image.height = 248;
      } else {
        image.removeAttribute('width');
        image.removeAttribute('height');
      }
      image.src = scene.image;
      by('lab-case').textContent = scene.id + ' · Frozen benchmark v4';
    }
    if (inRound) questionNav.hidden = true;
    else setQuestionNavigation(scene, practice);
    if (!scene) return;
    by('lab-question').textContent = scene.question;
    if (moveFocus) by('lab-question').focus({preventScroll:true});
    const result = by('lab-models');
    const controls = by('lab-choices');
    const reset = by('lab-reset');
    const exact = by('lab-exact-input');
    exact.replaceChildren();
    if (practiceCase?.pilot) exact.append(exactBenchmarkInput(scene, {practice:true}));
    else if (!practice && covered.has(scene.id)) exact.append(exactBenchmarkInput(scene));
    result.hidden = true;
    result.replaceChildren();
    controls.hidden = false;
    reset.hidden = true;
    renderAnswerOptions(controls, scene.options, choice => {
      if (result.hidden) reveal(choice, true);
    });

    function reveal(choice, focusResult) {
      stopQuestionTimer();
      if (inRound && !round.answers.has(scene.id)) {
        round.answers.set(scene.id, choice);
        round.save();
      }
      if (practice) {
        humanAnswers.set(casePath, choice);
        trialPrediction = choice;
        simulate();
      }
      const sightline = !practice && geometry[scene.id] ? frozenSightline(scene, geometry[scene.id]) : null;
      if (sightline) {
        optics.replaceChildren(sightline.ray);
        optics.hidden = false;
      }
      const records = practice ? practiceCase.pilot : inRound ? {models:round.models} : frozenRecords;
      if (!practice) renderSceneReadout(by('lab-scene-readout'), scene, records);
      renderComparison(result, {scene, choice, pilot:records,
        proof:practice ? practiceSteps(scenario) : sightline?.steps ?? frozenProof(scene),
        explain:practice ? answer => practiceReplyProof(scenario, answer, scene.answer) : undefined});
      controls.hidden = true;
      result.hidden = false;
      reset.hidden = inRound;
      if (inRound) {
        renderRoundTally(round, roundTally);
        roundTally.hidden = false;
        const next = round.scenes.find(item => !round.answers.has(item.id));
        if (next) {
          roundNext.href = roundHref(next);
          roundNext.hidden = false;
        }
      }
      if (focusResult) result.focus({preventScroll:true});
    }
    reset.onclick = () => {
      if (practice) humanAnswers.delete(casePath);
      renderLab();
      by('lab-question').focus();
    };
    const saved = inRound ? round.answers.get(scene.id) : practice ? humanAnswers.get(casePath) : undefined;
    if (saved !== undefined) reveal(saved, false);
    else if (inRound) {
      const route = location.hash;
      const firstChoice = controls.firstElementChild;
      for (const button of controls.children) button.disabled = true;
      by('lab-image').decode().catch(() => {}).then(() => {
        if (location.hash !== route || !result.hidden || !controls.contains(firstChoice)) return;
        for (const button of controls.children) button.disabled = false;
        startQuestionTimer('lab-clock', 25, () => {
          if (location.hash === route && result.hidden) reveal(timedOut, true);
        });
      });
    }
  }
  by('round-reset').onclick = () => {
    if (!round) return;
    round.answers.clear();
    round.save();
    if (location.hash !== '#lab/round') location.hash = '#lab/round';
    else renderLab();
  };
  window.addEventListener('hashchange', renderLab);
  by('lab-picker').addEventListener('change', renderLab);
  renderLab();
}

function addCardPreview(link, title, loadPreview) {
  const card = document.createElement('div');
  card.className = 'preview-card';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'card-preview-toggle';
  const viewer = document.createElement('div');
  viewer.className = 'card-preview-viewer';
  viewer.hidden = true;
  const stage = document.createElement('div');
  stage.className = 'card-preview-stage';
  stage.tabIndex = 0;
  stage.setAttribute('role','group');
  stage.setAttribute('aria-label','Interactive 3D scene with camera, target, mirror, and obstacles. Answers stay hidden. Use the arrow keys to rotate.');
  const tools = document.createElement('div');
  tools.className = 'card-preview-tools';
  const status = document.createElement('span');
  status.className = 'card-preview-status';
  status.setAttribute('role','status');
  const position = {heading:344,tilt:49,zoom:.82};
  let surface;
  let drag;
  let frame;
  let orbitFrame;
  let previousOrbitTime = 0;
  let lastOrbitRender = 0;
  let orbitStartHeading = 0;
  let orbitDegrees = 0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const orbit = document.createElement('button');
  orbit.type = 'button';
  orbit.className = 'card-preview-orbit';
  orbit.setAttribute('aria-pressed','false');
  orbit.textContent = 'Resume orbit';
  const normalView = {heading:344,tilt:49};
  function stopOrbit() {
    cancelAnimationFrame(orbitFrame);
    orbitFrame = 0;
    orbit.setAttribute('aria-pressed','false');
    orbit.textContent = 'Resume orbit';
  }
  function startOrbit() {
    if (viewer.hidden || document.hidden || orbitFrame) return;
    orbit.setAttribute('aria-pressed','true');
    orbit.textContent = 'Normal view';
    previousOrbitTime = 0;
    lastOrbitRender = 0;
    orbitStartHeading = position.heading;
    orbitDegrees = 0;
    function tick(now) {
      if (viewer.hidden || document.hidden || !surface) { stopOrbit(); return; }
      if (!previousOrbitTime) previousOrbitTime = now;
      if (now-lastOrbitRender >= 50) {
        orbitDegrees += Math.min(100,now-previousOrbitTime) * .036;
        const elevation = 49 + 15*Math.sin(orbitDegrees*Math.PI/180);
        rotate(orbitStartHeading+orbitDegrees,elevation);
        previousOrbitTime = now;
        lastOrbitRender = now;
      }
      orbitFrame = requestAnimationFrame(tick);
    }
    orbitFrame = requestAnimationFrame(tick);
  }
  const setOpen = open => {
    viewer.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Close 3D' : '3D preview';
    toggle.setAttribute('aria-label', toggle.textContent + ' · ' + title);
    if (!open) stopOrbit();
  };
  function fitZoom(heading,tilt) {
    const yaw = heading*Math.PI/180;
    const pitch = tilt*Math.PI/180;
    const projectedWidth = Math.abs(Math.cos(yaw))*692+Math.abs(Math.sin(yaw))*344;
    const projectedHeight = Math.cos(pitch)*(Math.abs(Math.sin(yaw))*692+Math.abs(Math.cos(yaw))*344)+Math.sin(pitch)*84;
    return Math.min(1.08,620/(.84*projectedWidth),340/(.84*projectedHeight));
  }
  function rotate(heading, tilt = position.tilt) {
    position.heading = (heading % 360 + 360) % 360;
    position.tilt = Math.min(68, Math.max(30, tilt));
    position.zoom = fitZoom(position.heading,position.tilt);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => surface.render(position));
  }
  for (const [label,symbol,angle] of [['Rotate left','↶',-25],['Rotate right','↷',25]]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = symbol;
    button.setAttribute('aria-label',label);
    button.addEventListener('click', () => { stopOrbit(); rotate(position.heading+angle); });
    tools.append(button);
  }
  orbit.addEventListener('click', () => {
    if (orbitFrame) {
      stopOrbit();
      rotate(normalView.heading,normalView.tilt);
    } else startOrbit();
  });
  const hint = document.createElement('span');
  hint.className = 'card-preview-hint';
  hint.textContent = '360° orbit · answers hidden';
  hint.setAttribute('aria-label','Full orbit preview. Answers stay hidden.');
  const legend = document.createElement('span');
  legend.className = 'card-preview-legend';
  legend.textContent = 'Camera · target · mirror · obstacles';
  legend.setAttribute('aria-hidden','true');
  tools.prepend(orbit);
  viewer.append(stage,hint,legend,tools);
  setOpen(false);
  toggle.addEventListener('click', async event => {
    if (!viewer.hidden) {
      setOpen(false);
      return;
    }
    if (!surface) {
      toggle.disabled = true;
      toggle.textContent = 'Loading 3D…';
      try {
        const {trace,scene} = await loadPreview();
        surface = window.opticsBench.previewSurface(trace,scene);
        surface.image.setAttribute('viewBox','0 0 760 410');
        position.zoom = fitZoom(position.heading,position.tilt);
        surface.render(position);
        stage.append(surface.image);
        status.textContent = '';
      } catch {
        status.textContent = '3D preview unavailable. You can still open the case.';
        toggle.textContent = '3D preview';
        return;
      } finally {
        toggle.disabled = false;
      }
    }
    setOpen(true);
    if (!reducedMotion.matches) startOrbit();
    if (event.detail === 0) stage.focus({preventScroll:true});
  });
  viewer.closePreview = () => setOpen(false);
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, ...position};
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    stopOrbit();
    rotate(drag.heading+(event.clientX-drag.x)*.55, drag.tilt-(event.clientY-drag.y)*.35);
  });
  stage.addEventListener('lostpointercapture', () => { drag = null; });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      setOpen(false);
      toggle.focus();
      return;
    }
    const turn = {ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,8],ArrowDown:[0,-8]}[event.key];
    if (!turn) return;
    event.preventDefault();
    stopOrbit();
    rotate(position.heading+turn[0],position.tilt+turn[1]);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopOrbit(); });
  card.append(link,toggle,viewer,status);
  return card;
}

function buildSimulationGallery() {
  for (const [path, scenario] of Object.entries(practiceCases)) {
    const link = document.createElement('a');
    link.className = 'sim-post practice-case';
    link.href = '#simulator/' + path;
    const trace = traceBench(scenario.layout, scenario.blocks, scenario.obstacle);
    const difficulty = scenario.difficulty.toLowerCase();
    link.dataset.difficulty = difficulty;
    link.append(window.opticsBench.practicePreview(trace, scenario.theme, difficulty));
    const caption = document.createElement('div');
    const tag = document.createElement('span');
    tag.className = 'practice-card-meta';
    const badge = document.createElement('span');
    badge.className = 'difficulty-tag';
    badge.textContent = scenario.difficulty;
    tag.append(badge, document.createTextNode(scenario.site));
    const title = document.createElement('strong');
    title.textContent = scenario.title;
    const question = document.createElement('p');
    question.textContent = scenario.question;
    caption.append(tag, title, question);
    link.append(caption);
    const grid = document.querySelector(`[data-practice-level="${scenario.difficulty}"] .practice-grid`);
    const landingLink = link.cloneNode(true);
    const loadPreview = () => ({trace,scene:scenario.theme});
    grid.insertBefore(addCardPreview(link,scenario.title,loadPreview), grid.querySelector('#sightline-guide'));
    by('landing-sim-posts').append(addCardPreview(landingLink,scenario.title,loadPreview));
  }
}
window.setupBuilder.bind(traceOptics);
window.opticsBench.bind(simulate);
buildSimulationGallery();
bindFixtureStory();
openSimulation(undefined, false, false);
window.addEventListener('hashchange', event => {
  const previous = new URL(event.oldURL).hash;
  const wasPractice = previous.startsWith('#simulator/') &&
    Object.hasOwn(practiceCases, previous.slice('#simulator/'.length));
  openSimulation(undefined, false, !wasPractice);
});
simulate();

const judgeRetry = by('judge-retry');
judgeRetry.addEventListener('click', () => location.reload());

function showJudgeLoadError(message) {
  by('judge-pair-status').textContent = message;
  judgeRetry.hidden = false;
}

function buildJudgePair(replay, pilot, finding, pairBreakdown = '', sharedPair = false) {
  const status = by('judge-pair-status');
  const reset = by('judge-reset');
  const summary = by('judge-pair-finding');
  const pair = replay.map(item => state.cases.find(scene => scene.id === item.id));
  if (pair.length !== 2 || pair.some((scene,index) => !scene ||
      replay[index].visible !== (scene.answer === 'Visible'))) {
    showJudgeLoadError('The pair evidence could not be verified.');
    return;
  }
  judgeRetry.hidden = true;
  summary.hidden = true;
  summary.replaceChildren();
  by('judge-pair-title').textContent = sharedPair ? 'Can you catch the blind spot?' : finding ? 'Full-run visibility challenge' : 'Opening pilot challenge';
  const cards = pair.map((scene,index) => {
    const card = document.createElement('article');
    const title = document.createElement('h3');
    const name = 'Scene ' + (index ? 'B' : 'A');
    title.textContent = name;
    const response = document.createElement('section');
    const prompt = document.createElement('h3');
    prompt.textContent = name + ' prediction';
    response.append(prompt);
    const diagram = document.createElement('div');
    diagram.className = 'diagram judge-diagram';
    const image = document.createElement('img');
    image.src = scene.image;
    image.alt = name + ': top-down diagram of the camera, mirror, target and obstacles';
    image.width = 680;
    image.height = 248;
    const {ray, proof} = frozenSightline(scene, replay[index].scene);
    ray.setAttribute('hidden', '');
    diagram.append(image, ray);
    const choices = document.createElement('div');
    choices.className = 'choices judge-choices';
    choices.hidden = true;
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', 'Answer for ' + title.textContent);
    const result = document.createElement('section');
    result.className = 'answer-comparison judge-result';
    result.hidden = true;
    result.tabIndex = -1;
    const proofFigure = document.createElement('figure');
    proofFigure.className = 'judge-proof-figure';
    const readout = document.createElement('figcaption');
    readout.className = 'scene-readout judge-scene-readout';
    readout.hidden = true;
    const view = {card, response, choices, image, ray, proof, readout, result, selected:null};
    renderAnswerOptions(choices, scene.options, option => {
      view.selected = option;
      updatePredictionStatus();
      if (cards.every(item => item.selected !== null)) revealPair(view);
    });
    proofFigure.append(diagram, readout);
    card.append(title, proofFigure);
    if (pilot?.models.some(model => model.rows.some(row => row.case === scene.id))) {
      response.append(exactBenchmarkInput(scene, {pair:true}));
    }
    response.append(choices, result);
    return view;
  });

  function updatePredictionStatus() {
    const pending = cards.flatMap((view, index) => view.selected === null ? ['Scene ' + (index ? 'B' : 'A')] : []);
    reset.disabled = pending.length === cards.length;
    status.textContent = pending.length ? 'Answer needed for ' + pending.join(' and ') + '.' : 'Both results revealed.';
  }

  by('judge-scenes').replaceChildren(...cards.map(view => view.card));
  by('judge-response-rail').replaceChildren(...cards.map(view => view.response));
  reset.disabled = true;
  status.textContent = 'Loading the frozen diagrams…';
  void Promise.all(cards.map(view => view.image.decode())).then(() => {
    if (!cards[0].card.isConnected) return;
    for (const view of cards) view.choices.hidden = false;
    updatePredictionStatus();
  }).catch(() => {
    if (cards[0].card.isConnected) showJudgeLoadError('The frozen images could not load.');
  });
  function revealPair(focusView) {
    const correct = cards.filter((view,index) => view.selected === pair[index].answer).length;
    cards.forEach((view,index) => {
      view.ray.removeAttribute('hidden');
      renderSceneReadout(view.readout, pair[index], pilot);
      view.choices.hidden = true;
      renderComparison(view.result, {scene:pair[index], choice:view.selected, proof:view.proof, pilot});
      view.result.hidden = false;
    });
    const title = document.createElement('h3');
    title.textContent = 'Visibility pair results';
    const verdict = document.createElement('p');
    const score = correct + '/2 scenes correct · ' + Number(correct === 2) + '/1 strict pairs correct.';
    verdict.textContent = 'You · ' + score;
    const change = document.createElement('p');
    change.textContent = 'Only carton A moved. The camera, mirror, target and carton B stayed fixed. A pair earns a point when both scenes are correct.';
    summary.replaceChildren(title, verdict, change);
    const list = document.createElement('ul');
    for (const model of pilot?.models ?? []) {
      const imageReplies = pair.map(scene => model.rows.find(row => row.case === scene.id && row.mode === 'vision'));
      if (imageReplies.some(row => !row)) continue;
      const count = pair.filter((scene,index) => pilotPrediction(imageReplies[index], scene) === scene.answer).length;
      const item = document.createElement('li');
      item.textContent = pilotModelName(model) + ' · With image · ' + count + '/2 scenes · ' +
        Number(count === 2) + '/1 strict pairs';
      list.append(item);
    }
    if (list.childElementCount) summary.append(list);
    if (sharedPair) {
      const paragraph = document.createElement('p');
      paragraph.textContent = 'All four direct API models called Scene A visible. Carton A blocks the camera’s view, so accepting that answer could leave the marked spot unchecked.';
      summary.append(paragraph);
    } else if (finding) {
      const paragraph = document.createElement('p');
      paragraph.textContent = 'Gemini 3.1 Flash-Lite answered Visible on both scenes. In the full with-image run, ' +
        finding.false_visible + '/' + finding.blocked + ' blocked targets were marked visible, and the model repeated ' +
        'the same answer on ' + finding.repeated + '/' + finding.pairs +
        ' visibility pairs. ' + pairBreakdown + ' An inspector relying on a false Visible reply could skip the hidden spot.';
      const rows = document.createElement('a');
      rows.className = 'text-link';
      rows.href = pairBreakdown ? 'v4-inspection-audit.json' : 'model-reports.json';
      rows.textContent = pairBreakdown ? 'Inspect all visibility pair outcomes' : 'Inspect recorded choices';
      summary.append(paragraph, rows);
    } else if (pilot?.models.some(model => model.name === 'Gemini 3 Flash Preview' &&
        pair.every(scene => model.rows.some(row => row.case === scene.id && row.mode === 'vision' &&
          pilotPrediction(row, scene) === 'Blocked')))) {
      const finding = document.createElement('p');
      finding.textContent = 'In this one-pair pilot, Gemini 3 Flash Preview missed the clear scene. An inspector relying on that reply could repeat a check the camera could already perform.';
      summary.append(finding);
    }
    const links = document.createElement('div');
    links.className = 'actions';
    const benchmark = document.createElement('a');
    benchmark.className = 'text-link';
    benchmark.href = '#benchmark';
    benchmark.textContent = 'Compare benchmark results';
    const evidence = document.createElement('button');
    evidence.type = 'button';
    evidence.textContent = 'See validation and pending checks';
    evidence.onclick = () => scrollToSection(by('evidence-validation'));
    links.append(benchmark, evidence);
    summary.append(links);
    summary.hidden = false;
    status.textContent = score;
    focusView.result.focus({preventScroll:true});
  }
  reset.onclick = () => {
    for (const view of cards) {
      view.selected = null;
      view.ray.setAttribute('hidden', '');
      clearSceneReadout(view.readout);
      view.result.hidden = true;
      view.result.replaceChildren();
      view.choices.hidden = false;
      for (const button of view.choices.children) button.setAttribute('aria-pressed', 'false');
    }
    summary.hidden = true;
    summary.replaceChildren();
    updatePredictionStatus();
    cards[0].choices.firstElementChild.focus();
  };
}

function renderMatchedPrefix(digest, report) {
  if (!digest || report?.dataset !== digest) return;
  const scope = report.random_choice.overall;
  by('matched-prefix-scope').textContent = scope.scenes + ' of ' + report.total_dataset_scenes +
    ' frozen scenes form ' + scope.pairs + ' whole pairs shared by ' + report.reports.length +
    ' models in both input modes. ' +
    (scope.scenes === report.total_dataset_scenes ? 'This comparison covers all of frozen V4.' :
      'This checkpoint comparison follows dataset order and describes the scenes available so far.');
  const rows = by('matched-prefix-rows');
  const transitions = by('matched-prefix-transitions');
  const percentage = value => (value * 100).toFixed(1);
  for (const {model, modes, transitions: changes, matched_comparison: comparison} of orderedEvaluations(report.reports)) {
    const name = evaluationModelName({model});
    for (const [mode, {scores, visibility}] of Object.entries(modes)) {
      const row = document.createElement('tr');
      const label = document.createElement('th');
      label.scope = 'row';
      label.textContent = name + ' · ' + (mode === 'vision' ? 'With image' : 'Question only');
      row.append(label);
      const valid = scores.overall.total - scores.overall.invalid;
      const hasVisibilityChoices = scores.visibility.invalid < scores.visibility.total;
      for (const value of [scoreText(scores.overall), scoreText(scores.both_pair_members),
        valid + '/' + scores.overall.total,
        hasVisibilityChoices ? visibility.false_visible + '/' + visibility.blocked : 'N/A',
        hasVisibilityChoices ? visibility.repeated + '/' + visibility.pairs : 'N/A']) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      rows.append(row);
    }
    const item = document.createElement('li');
    const interval = comparison.scenes;
    item.textContent = name + ' was correct only with the image on ' + (changes.vision_only_correct ?? 0) +
      ' scenes and correct only without it on ' + (changes.question_only_correct ?? 0) +
      '. The image changed accuracy by ' + percentage(interval.difference) +
      ' percentage points (95% interval ' + percentage(interval.low) + ' to ' + percentage(interval.high) +
      ', across ' + comparison.groups + ' layout groups).';
    transitions.append(item);
  }
  by('matched-prefix-baseline').textContent = 'Uniform guessing on this cohort would average ' +
    percentage(scope.scene_accuracy) + '% on individual scenes and ' + percentage(scope.strict_pair_accuracy) +
    '% on whole pairs. Whole-pair credit requires two correct answers. The last two columns cover visibility only and show N/A when a run returned zero valid visibility choices.';
  by('matched-prefix').hidden = false;
}

async function loadEvidencePair(digest, pilot) {
  const read = name => fetch(name).then(response => response.ok ? response.json() : null).catch(() => null);
  const [replay, pixels, report, repeats, matched, difficulty, inspection, luna, claude, evaluated] = await Promise.all([
    read('replay.json'), read('pixel-audit.json'), read('v4-evidence.json'), read('v4-stability.json'),
    read('v4-matched-prefix.json'), read('difficulty-holdout-v4.json'), read('v4-inspection-audit.json'), frozenLuna(digest), claudeReady, frozenEvaluation(digest)
  ]);
  if (matched?.reports.length) renderMatchedPrefix(digest, matched);
  if (digest && difficulty?.dataset === digest) {
    const status = by('difficulty-holdout-status');
    status.textContent = 'The candidate difficulty rule was checked on ' + difficulty.held_out_scenes.length +
      ' scenes from held-out layout groups using recorded Gemini results. The candidate left some tiers empty, ' +
      'and accuracy did not decrease across every task. V4 tiers remain unchanged.';
    status.hidden = false;
    by('difficulty-holdout-link').hidden = false;
  }
  const imageRun = report?.runs.find(run => run.model === 'gemini-3.1-flash-lite' && run.mode === 'vision');
  let pairBreakdown = '';
  if (digest && inspection?.dataset_sha256 === digest) {
    const visibility = inspection.visibility;
    if (visibility.model === imageRun?.model && visibility.mode === 'vision') {
      const counts = visibility.counts;
      pairBreakdown = 'Both answers were correct on ' + counts.both_correct + '/' + visibility.pairs.length +
        ' pairs and reversed on ' + counts.reversed + '. It answered Blocked twice on ' + counts.both_blocked +
        ' pairs and Visible twice on ' + counts.both_visible + '.';
    }
    const faults = inspection.fault_audit;
    by('fault-audit-summary').textContent = 'The verifier accepted ' + faults.clean_accepted + '/' + faults.cases.length +
      ' clean controls. It recovered the expected conflicting answer on ' + faults.outcomes.expected_mismatch +
      '/' + faults.cases.length + ' planted errors across wrong keys, swapped obstacle letters and swapped repair views.';
    by('fault-audit').hidden = false;
  }
  const imageReplies = report?.showcase ?? [];
  const showcaseValid = digest && report?.dataset === digest && pixels?.dataset === digest && imageRun &&
    imageReplies.length === 2 && imageReplies.every(row => pixels.showcase[row.case] &&
      state.cases.some(scene => scene.id === row.case && scene.answer === row.answer && scene.image_sha256 === row.image_sha256));
  if (digest && pixels?.dataset === digest) {
    by('pixel-proof-score').textContent = pixels.decoded_and_matched + '/' + pixels.cases;
    by('pixel-proof-text').textContent = 'The decoded diagrams matched the frozen answers. Moving boundaries by ±3 pixels flagged ' +
      (pixels.sensitive.length === 1 ? 'one sensitive case (' + pixels.sensitive[0] + ').' :
        pixels.sensitive.length + ' sensitive cases' + (pixels.sensitive.length ? ' (' + pixels.sensitive.join(', ') + ').' : '.'));
    by('pixel-proof').hidden = false;
    if (repeats?.dataset === digest) {
      const modes = repeats.reports.reduce((sum, record) => sum + record.trials.length, 0);
      const settled = repeats.reports.some(record => record.trials.length >= repeats.plan.trials);
      by('v4-stability-status').textContent = 'V4 stability snapshot: ' + repeats.unique_scenes +
        ' scenes across ' + repeats.plan.strata.length + ' pairs. ' + modes + ' complete trial modes recorded. ' +
        (settled ? 'See the repeat-run report for agreement and correctness changes.' : 'The three-trial comparison is pending.');
      const entries = repeats.reports.filter(record => record.trials.length > 1).map(record => {
        const item = document.createElement('li');
        const blocked = record.blocked_visibility;
        item.textContent = record.model + ' · ' + (record.mode === 'vision' ? 'With image' : 'Question only') +
          ' · ' + record.trials.length + ' completed trials. Same valid choice on ' + record.agreement + '/' +
          repeats.unique_scenes + ' scenes. Correctness changed on ' + record.correctness_flips + '/' +
          repeats.unique_scenes + '. ' + (blocked ? blocked.always_false_visible + '/' + blocked.cases +
          ' blocked visibility scenes were marked visible in every completed trial.' : '');
        return item;
      });
      const results = by('v4-stability-results');
      results.replaceChildren(...entries);
      results.hidden = !entries.length;
      const repeat = repeats.reports.find(record => record.model === 'gemini-3.1-flash-lite' &&
        record.mode === 'vision' && record.trials.length === repeats.plan.trials);
      const blocked = repeat?.blocked_visibility;
      if (blocked?.cases) {
        by('benchmark-repeat-count').textContent = blocked.always_false_visible + '/' + blocked.cases;
        by('benchmark-repeat-context').textContent = 'Blocked scenes called visible in every image trial. ' +
          repeat.trials.length + ' trials on ' + repeats.unique_scenes + ' unique diagrams.';
        by('benchmark-repeat').hidden = false;
      }
    }
  }
  if (showcaseValid) {
    const blocked = state.cases.filter(scene => scene.type === 'visibility' && scene.answer === 'Blocked');
    const api = evaluated?.models.filter(model => model.runner === 'API') ?? [];
    const decisions = api.map(model => {
      const rows = new Map(model.rows.filter(row => row.mode === 'vision').map(row => [row.case, row]));
      const choices = blocked.map(scene => rows.has(scene.id) ? pilotPrediction(rows.get(scene.id), scene) : 'Invalid response');
      return {model, choices, falseVisible:choices.filter(choice => choice === 'Visible').length,
        valid:choices.filter(choice => choice === 'Visible' || choice === 'Blocked').length};
    });
    const shared = api.length === 4 ? blocked.filter((_, index) =>
      decisions.every(run => run.choices[index] === 'Visible')) : [];
    by('benchmark-risk-count').textContent = shared.length + '/' + blocked.length;
    by('benchmark-risk-scope').textContent = 'Blocked scenes marked visible by every direct API model in its primary image run.';
    by('benchmark-risk-models').replaceChildren(...decisions.map(({model, falseVisible, valid}) => {
      const item = document.createElement('li');
      item.textContent = pilotModelName(model) + ' · ' + falseVisible + '/' + blocked.length +
        ' false visible · ' + valid + '/' + blocked.length + ' valid choices';
      return item;
    }));
    by('shared-failure-links').replaceChildren(...shared.map(scene => {
      const link = document.createElement('a');
      link.className = 'text-link';
      link.href = '#lab/benchmark/' + scene.id;
      link.textContent = scene.id;
      return link;
    }));
    by('benchmark-risk').hidden = false;
    const pct = value => (100 * value).toFixed(1) + '%';
    by('v4-baselines').replaceChildren(...Object.entries(report.random_choice).map(([task, entry]) => {
      const item = document.createElement('li');
      item.textContent = (task === 'blocker' ? 'First obstruction' : task[0].toUpperCase() + task.slice(1)) +
        ' · ' + pct(entry.scene_accuracy) + ' across ' + entry.scenes + ' scenes · ' +
        pct(entry.strict_pair_accuracy) + ' across ' + entry.pairs + ' strict pairs';
      return item;
    }));
  }
  let selection;
  function routePair() {
    if (!location.hash.startsWith('#evidence')) return;
    const fragment = location.hash;
    const shared = ['0090-0', '0090-1'].map(id => state.cases.find(scene => scene.id === id));
    const hasShared = evaluated && pixels?.dataset === digest &&
      shared.every(scene => scene && pixels.showcase[scene.id]);
    const route = fragment === '#evidence/opening' || !showcaseValid ? 'opening' :
      fragment === '#evidence/original' || !hasShared ? 'original' : 'shared';
    if (selection === route) return;
    selection = route;
    const current = {opening:'#evidence/opening', original:'#evidence/original', shared:'#evidence'}[route];
    for (const link of by('judge-pair').querySelectorAll('nav[aria-label="Evidence examples"] a')) {
      if (link.hash === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    if (route === 'opening') {
      buildJudgePair(replay ?? [], pilot);
      return;
    }
    if (route === 'shared') {
      buildJudgePair(shared.map(scene => ({id:scene.id, visible:scene.answer === 'Visible',
        scene:pixels.showcase[scene.id]})), evaluated, null, '', true);
      return;
    }
    const fullRuns = matched?.dataset === digest ? matched.reports : [];
    const models = fullRuns.flatMap(run => {
      const replies = run.modes.vision.showcase;
      if (!replies || imageReplies.some(row => typeof replies[row.case] !== 'string')) return [];
      return [{name:evaluationModelName(run).replace(/^Groq · /, ''), provider:run.provider, runner:'API', rows:imageReplies.map(row =>
        ({case:row.case, mode:'vision', predicted:replies[row.case]}))}];
    });
    if (!models.some(model => model.name === 'Gemini 3.1 Flash-Lite')) {
      models.unshift({name:'Gemini 3.1 Flash-Lite', provider:'gemini', rows:imageReplies.map(row =>
        ({case:row.case, mode:'vision', predicted:row.reply}))});
    }
    if (claude?.dataset === digest) {
      const [image, text] = claude.runs;
      const ids = new Set(imageReplies.map(row => row.case));
      models.push({name:evaluationModelName(image), provider:'anthropic', runner:'API',
        rows:[image, text].flatMap(run => run.replies.filter(row => ids.has(row.id))
          .map(row => ({case:row.id, mode:run.mode, predicted:row.response})))});
    }
    if (luna) models.push(luna);
    buildJudgePair(imageReplies.map(row => ({id:row.case, visible:row.answer === 'Visible',
      scene:pixels.showcase[row.case]})), {models, scope:"Frozen V4"}, imageRun.visibility, pairBreakdown);
  }
  window.addEventListener('hashchange', routePair);
  routePair();
}

async function loadReplyArchive(file) {
  try {
    const response = await fetch(file);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
const codexImageReady = loadReplyArchive('v4-codex-image-replies.json');
const questionOnlyReady = loadReplyArchive('v4-question-only-replies.json');
const claudeReady = loadReplyArchive('v4-claude-replies.json');
const apiReportsReady = loadReplyArchive('model-reports.json');

async function frozenLuna(digest) {
  const [image, text] = await Promise.all([codexImageReady, questionOnlyReady]);
  const runs = [image, text].flatMap(archive => digest && archive?.dataset === digest
    ? archive.runs.filter(run => run.provider === 'codex-cli') : []);
  if (!runs.length) return null;
  return {name:'gpt-6-luna', model:'gpt-6-luna', provider:'openai', runner:'Codex CLI', rows:runs.flatMap(run =>
    run.replies.map(row => ({case:row.id, mode:run.mode, predicted:row.response})))};
}

async function frozenEvaluation(digest) {
  const [api, questionOnly, claude, luna] = await Promise.all([
    apiReportsReady, questionOnlyReady, claudeReady, frozenLuna(digest),
  ]);
  if (!digest || api?.dataset !== digest) return null;
  const models = api.reports.map(run => ({
    name:evaluationModelName(run).replace(/^Groq · /, ''), model:run.model, provider:run.provider, runner:'API',
    rows:Object.entries(run.modes).flatMap(([mode, report]) => {
      const original = questionOnly?.dataset === digest && questionOnly.runs.find(
        candidate => candidate.model === run.model && candidate.mode === mode);
      if (original) return original.replies.map(row => ({case:row.id, mode, predicted:row.response}));
      return state.cases.map(scene => {
        const choice = report.choices[scene.id];
        return {case:scene.id, mode, recordedChoice:true,
          predicted:choice == null ? '' : String.fromCharCode(65 + scene.options.indexOf(choice))};
      });
    }),
  }));
  if (claude?.dataset === digest) {
    const [image, text] = claude.runs;
    models.push({name:evaluationModelName(image), model:image.model, provider:image.provider, runner:'API',
      rows:[image, text].flatMap(run => run.replies.map(row =>
        ({case:row.id, mode:run.mode, predicted:row.response})))});
  }
  if (luna) models.push(luna);
  return {scope:'Frozen V4', models:orderedEvaluations(models)};
}

const practicePilotReady = fetch('practice-pilot.json')
  .then(response => response.ok ? response.json() : null)
  .catch(() => null)
  .then(pilot => {
    state.practicePilot = pilot;
    if (pilot) renderHaikuPracticeSummary();
    if (activeCasePath && currentPage?.dataset.page === 'simulator') {
      const {scene, pilot:matched} = practiceComparison(activeCasePath, mission);
      if (matched) by('practice-exact-input').replaceChildren(exactBenchmarkInput(scene, {practice:true}));
      if (trialPrediction !== null) {
        by('trial-result').hidden = true;
        simulate();
      }
    }
  });

fetch('cases.json').then(response => {
  if (!response.ok) throw new Error('Dataset unavailable');
  return response.text();
}).then(raw => {
  const { cases } = JSON.parse(raw);
  state.cases = cases;
  by('scene-count').textContent = cases.length;
  by('evidence-count').textContent = cases.length;
  const digest = manifestDigest(raw);
  void loadAudit(digest);
  void loadReproduction(digest, cases.length);
  by('pair-count').textContent = new Set(cases.map(item => item.pair)).size;
  by('landing-scenes').textContent = by('scene-count').textContent;
  by('landing-pairs').textContent = by('pair-count').textContent;
  void loadReports(digest);
  void loadMatrixProgress(digest);
  void Promise.all([
    digest,
    fetch('lab-pilot.json?v=matched-pilot-v1').then(response => response.json()).catch(() => null),
    fetch('inspection-round.json').then(response => response.json()).catch(() => null),
    practicePilotReady
  ])
    .then(async ([hash, pilot, roundGeometry]) => {
      const recordedPilot = hash && hash === pilot?.dataset ? pilot : null;
      buildLab(recordedPilot, hash && hash === roundGeometry?.dataset ? roundGeometry.scenes : {}, await frozenEvaluation(hash));
      renderBenchmarkPilot(recordedPilot);
      void loadEvidencePair(hash, recordedPilot)
        .catch(() => showJudgeLoadError('The pair evidence is unavailable.'));
      const coverage = new Set(recordedPilot?.models.flatMap(model => model.rows.map(row => row.case)) ?? []);
      by('benchmark-pilot-count').textContent = coverage.size
        ? coverage.size + ' scenes with recorded pilot answers' : 'No verified pilot results are available.';
    })
    .catch(() => {
      by('benchmark-pilot-count').textContent = 'No verified pilot results are available.';
      buildLab(null);
      showJudgeLoadError('The opening pair evidence is unavailable.');
    });
}).catch(() => {
  by('lab-question').textContent = 'The synthetic dataset could not be loaded.';
  showJudgeLoadError('The frozen diagrams are unavailable.');
});

function scrollToSection(target) {
  if (target.hasAttribute('tabindex')) target.focus({preventScroll:true});
  target.scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  });
}
for (const button of document.querySelectorAll('[data-scroll]')) {
  button.addEventListener('click', () => scrollToSection(by(button.dataset.scroll)));
}
if ('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('seen');
      reveal.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -6% 0px' });
  for (const section of document.querySelectorAll('.reveal')) {
    section.classList.add('reveal-ready');
    reveal.observe(section);
  }
}
const logos = { gemini: 'gemini', openai: 'openai', openrouter: 'openrouter', anthropic: 'claude', groq: 'groq' };
function brandFor(run) {
  const id = run.model.toLowerCase();
  if (id.includes('claude')) return 'claude';
  if (id.includes('qwen')) return 'qwen';
  if (id.includes('gemini')) return 'gemini';
  if (id.startsWith('openai/')) return 'openai';
  return logos[run.provider];
}
function scoreText(score) {
  return Number.isFinite(score?.accuracy) ? (score.accuracy * 100).toFixed(1) + '% · ' + score.correct + '/' + score.total : '—';
}
function evaluationModelName(run) {
  return ({
    'gemini-3.1-flash-lite': 'Gemini 3.1 Flash-Lite',
    'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite',
    'qwen/qwen3.8-27b': 'Groq · Qwen 3.8 27B',
    'gpt-6-luna': 'GPT-6 Luna',
    'claude-haiku-5-5': 'Claude Haiku 5.5',
  })[run.model] ?? run.model;
}

const evaluationOrder = ['claude-haiku-5-5', 'gpt-6-luna', 'gemini-3.5-flash-lite',
  'qwen/qwen3.8-27b', 'gemini-3.1-flash-lite'];

function orderedEvaluations(runs) {
  const position = run => {
    const index = evaluationOrder.indexOf(run.model);
    return index < 0 ? evaluationOrder.length : index;
  };
  return [...runs].sort((a,b) => position(a) - position(b));
}

function renderEvaluationSummary(apiRuns, codex, codexImage) {
  const table = document.createElement('table');
  const caption = table.createCaption();
  caption.textContent = 'Each completed run covers 200 scenes and 100 pairs.';
  const header = table.createTHead().insertRow();
  for (const label of ['Model', 'With image', 'Question only']) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    header.append(cell);
  }
  const group = table.createTBody();
  const runs = [...apiRuns];
  if (codex) runs.push({...codex, modes:{vision:codexImage, 'question-only':codex}});
  for (const run of orderedEvaluations(runs)) {
    const cli = run.provider === 'codex-cli';
    addRow(group, run, cli ? 'Codex CLI' : 'Direct API', cli ? 'openai' : brandFor(run),
      run.modes.vision?.scores, run.modes['question-only']?.scores);
  }
  for (const panel of document.querySelectorAll('[data-evaluation-summary]')) {
    panel.replaceChildren(table.cloneNode(true));
  }

  function addRow(group, run, runner, brand, image, text) {
    const row = group.insertRow();
    row.classList.toggle('evaluation-cli', run.provider === 'codex-cli');
    const title = document.createElement('th');
    title.scope = 'row';
    const name = document.createElement('span');
    name.className = 'evaluation-model';
    if (brand) {
      const logo = document.createElement('img');
      logo.alt = '';
      logo.className = 'model-logo';
      logo.src = 'logo-' + brand + '.svg';
      name.append(logo);
    }
    name.append(evaluationModelName(run));
    const metadata = document.createElement('small');
    metadata.textContent = runner;
    title.append(name, metadata);
    row.append(title);
    for (const scores of [image, text]) {
      const cell = row.insertCell();
      if (!scores) {
        cell.textContent = 'No run';
        continue;
      }
      const scene = document.createElement('strong');
      scene.textContent = scores.overall.correct + '/' + scores.overall.total + ' scenes';
      const pair = document.createElement('span');
      pair.textContent = scores.both_pair_members.correct + '/' + scores.both_pair_members.total + ' pairs';
      cell.append(scene, pair);
    }
  }
}

function appendPairEvidence(details, pairs) {
  if (!pairs?.answer_flips) return;
  const summary = document.createElement('p');
  summary.className = 'detail';
  summary.textContent = 'On ' + pairs.answer_flips + ' pairs where the reference answer changed, ' +
    pairs.exactly_one_correct + ' had exactly one correct response and ' +
    pairs.repeated_answer + ' received the same valid response twice.';
  details.append(summary);
  if (!pairs.example) return;
  const evidence = document.createElement('div');
  evidence.className = 'report-pair';
  const title = document.createElement('h3');
  title.textContent = pairs.example.failure + ' · ' + 'Matched pair ' + pairs.example.pair;
  const consequence = document.createElement('p');
  consequence.className = 'detail';
  consequence.textContent = pairs.example.consequence;
  evidence.append(title, consequence);
  const scenes = document.createElement('div');
  scenes.className = 'report-pair-scenes';
  for (const member of pairs.example.cases) {
    const scene = state.cases.find(item => item.id === member.case);
    if (!scene) continue;
    const figure = document.createElement('figure');
    const link = document.createElement('a');
    link.href = scene.image;
    const image = document.createElement('img');
    image.loading = 'lazy';
    image.alt = 'Open the full benchmark diagram for ' + scene.id;
    image.src = scene.image;
    link.append(image);
    const caption = document.createElement('figcaption');
    caption.textContent = scene.id + ' · Model: ' + member.predicted + ' · Expected: ' + member.expected;
    if (typeof member.reply === 'string') {
      const raw = document.createElement('p');
      raw.className = 'detail';
      raw.textContent = 'Recorded reply ' + JSON.stringify(member.reply);
      figure.append(link, caption, raw);
    } else {
      figure.append(link, caption);
    }
    scenes.append(figure);
  }
  evidence.append(scenes);
  details.append(evidence);
}
async function manifestDigest(raw) {
  if (!globalThis.crypto?.subtle) return null;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}
function renderFailureGallery(cases, report) {
  const host = by('failure-gallery-items');
  const run = report.reports.find(item => item.model === 'gemini-3.1-flash-lite');
  const choices = run?.modes.vision?.choices;
  if (!choices) {
    host.replaceChildren(Object.assign(document.createElement('p'), {
      className:'detail', textContent:'No complete Gemini 3.1 vision run is available.'
    }));
    return;
  }
  const labels = {visibility:'Visibility', blocker:'First obstruction', repair:'Repair'};
  const cards = [];
  for (const task of Object.keys(labels)) {
    const scene = cases.find(item => item.type === task && choices[item.id] !== item.answer);
    if (!scene) continue;
    const article = document.createElement('article');
    article.className = 'failure-case';
    const heading = document.createElement('h3');
    heading.textContent = labels[task] + ' · ' + scene.id;
    const figure = document.createElement('figure');
    const link = document.createElement('a');
    link.href = scene.image;
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', 'Open original model input for ' + scene.id);
    const image = document.createElement('img');
    image.src = scene.image;
    image.alt = 'Original model-input diagram for ' + scene.id;
    image.loading = 'lazy';
    image.width = 680;
    image.height = 248;
    link.append(image);
    const caption = document.createElement('figcaption');
    caption.textContent = scene.id + ' · ' + scene.difficulty + ' · frozen V4 input';
    figure.append(link, caption);
    const question = document.createElement('p');
    question.className = 'detail';
    question.textContent = scene.question;
    const result = document.createElement('dl');
    result.className = 'failure-case-result';
    for (const [label, value] of [['Geometry reference', scene.answer],
      ['Recorded model choice', choices[scene.id] ?? 'No valid choice']]) {
      const term = document.createElement('dt');
      term.textContent = label;
      const description = document.createElement('dd');
      description.textContent = value;
      result.append(term, description);
    }
    article.append(heading, figure, question, result);
    cards.push(article);
  }
  host.replaceChildren(...cards);
}

function renderBenchmarkFeature(report) {
  const gemini = report.reports.find(run => run.model === 'gemini-3.1-flash-lite');
  if (!gemini?.modes.vision || !gemini.modes['question-only']) return;
  const series = by('benchmark-feature-series');
  for (const [metric, key] of [['Scenes correct', 'overall'], ['Strict pairs correct', 'both_pair_members']]) {
    const group = document.createElement('div');
    const heading = document.createElement('h4');
    heading.textContent = metric;
    group.append(heading);
    for (const [name, mode] of [['With image', 'vision'], ['Question only', 'question-only']]) {
      const score = gemini.modes[mode].scores[key];
      const row = document.createElement('div');
      row.className = 'benchmark-series-row';
      row.dataset.mode = mode;
      const label = document.createElement('span');
      label.textContent = name;
      const bar = document.createElement('meter');
      bar.max = score.total;
      bar.value = score.correct;
      bar.setAttribute('aria-hidden', 'true');
      const value = document.createElement('strong');
      value.textContent = score.correct + '/' + score.total;
      row.append(label, bar, value);
      group.append(row);
    }
    series.append(group);
  }
  by('benchmark-feature-chart').hidden = false;
}

function renderReplyAudit(audit) {
  const table = document.createElement('table');
  const caption = table.createCaption();
  caption.textContent = 'Original scoring and diagnostic reply categories';
  const header = table.createTHead().insertRow();
  for (const title of ['Model and mode', 'Strict scenes', 'Strict pairs', 'Valid choices',
    'Correct among valid', 'Wrong valid', 'Visual context requests', 'Other invalid', 'Blank']) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = title;
    header.append(cell);
  }
  const body = table.createTBody();
  let seenHaikuImage = false;
  for (const run of orderedEvaluations(audit.runs)) {
    const format = (n, d) => d ? n + '/' + d + ' · ' + (100*n/d).toFixed(1) + '%' : 'N/A';
    const {scenes, pairs, categories} = run;
    const valid = scenes.total - scenes.invalid;
    const row = body.insertRow();
    const title = document.createElement('th');
    title.scope = 'row';
    const image = run.mode === 'vision';
    const repeat = run.provider === 'anthropic' && image && seenHaikuImage;
    title.textContent = evaluationModelName(run) + ' · ' +
      (repeat ? 'Image repeat' : image ? 'With image' : 'Question only');
    if (run.provider === 'anthropic' && image) seenHaikuImage = true;
    row.append(title);
    for (const value of [format(scenes.correct, scenes.total), format(pairs.correct, pairs.total),
      format(valid, scenes.total), format(scenes.correct, valid), categories.wrong_valid ?? 0,
      categories.visual_context_request ?? 0, categories.invalid_format ?? 0, categories.blank ?? 0]) {
      row.insertCell().textContent = value;
    }
  }
  const transport = audit.recorded_transport_events.map(event => evaluationModelName(event) + ' · ' +
    (event.mode === 'vision' ? 'With image' : 'Question only') + ' · ' + event.count +
    (event.kind === 'retry' ? ' logged retries' : ' logged stops')).join('. ');
  const haiku = audit.runs.find(run => run.model === 'claude-haiku-5-5' && run.mode === 'question-only');
  for (const panel of document.querySelectorAll('[data-reply-audit]')) {
    panel.querySelector('[data-haiku-requests]').textContent = 'Haiku asked for visual context in ' +
      haiku.visual_context_requests.length + '/' + haiku.scenes.total +
      ' question-only replies. Accuracy among valid choices is N/A because this run had zero valid choices.';
    panel.querySelector('[data-reply-audit-rows]').replaceChildren(table.cloneNode(true));
    panel.querySelector('[data-transport-events]').textContent = transport
      ? 'Recorded transport events · ' + transport + '. These events are outside the scored replies.' : '';
    panel.hidden = false;
  }
}

async function loadReports(digest) {
  try {
    const [report, replies, codexImages, claude, replyAudit, hex] = await Promise.all([
      apiReportsReady,
      questionOnlyReady,
      codexImageReady,
      claudeReady,
      loadReplyArchive('v4-reply-audit.json'),
      digest,
    ]);
    if (report.reports.length) {
      if (!hex || hex !== report.dataset) throw new Error('Reports belong to another dataset');
    }
    renderFailureGallery(state.cases, report);
    renderBenchmarkFeature(report);
    if (hex && replyAudit?.dataset === hex) renderReplyAudit(replyAudit);
    const completeModes = report.reports.reduce((total, run) => total + Object.keys(run.modes).length, 0);
    const completeMatrix = completeModes === 6 && report.reports.length === 3 &&
      report.reports.every(run => run.modes.vision && run.modes['question-only']);
    const status = completeMatrix ? '1,200 verified replies in the direct API matrix.' : completeModes ?
      completeModes + ' of 6 runs published. The full comparison is pending.' : 'No complete benchmark runs yet.';
    const extension = hex && claude?.dataset === hex ? claude : null;
    by('report-status').textContent = extension
      ? '1,800 direct API replies across the matched runs and Haiku image repeat.' : status;
    const textRuns = hex && replies?.dataset === hex ? replies.runs : [];
    const imageRuns = hex && codexImages?.dataset === hex ? codexImages.runs : [];
    const apiRuns = [...report.reports];
    if (extension) {
      const [image, text, repeat] = extension.runs;
      apiRuns.push({provider:image.provider, model:image.model,
        modes:{vision:image, 'question-only':text}, matched_comparison:extension.matched_comparison});
      textRuns.splice(textRuns.findIndex(run => run.provider === 'codex-cli'), 0, text);
      imageRuns.unshift({...image, trial:1}, {...repeat, trial:2});
      const risk = extension.image_visibility;
      by('claude-repeat-result').textContent = 'In Haiku’s first image run, ' + risk.false_visible + '/' + risk.blocked +
        ' blocked targets were marked visible. Image repeat · ' + scoreText(repeat.scores.overall) +
        ' scenes correct and ' + scoreText(repeat.scores.both_pair_members) +
        ' pairs fully correct. Same valid answer in both image trials on ' + extension.image_valid_agreement + '/200 scenes.';
      by('claude-format-result').textContent = 'Replies without a single valid option letter · ' +
        image.scores.overall.invalid + '/200 with images, ' + text.scores.overall.invalid +
        '/200 question only, and ' + repeat.scores.overall.invalid + '/200 in the image repeat. ' +
        'These earn zero under the frozen scoring rule.';
      const evidenceScope = by('evidence-api-count');
      evidenceScope.textContent = 'The direct API evaluation covers 1,600 matched replies plus a 200-reply Haiku image repeat.';
      for (const node of document.querySelectorAll('[data-claude-report]')) node.hidden = false;
    }
    renderEvaluationSummary(apiRuns, textRuns.find(run => run.provider === 'codex-cli'),
      imageRuns.find(run => run.provider === 'codex-cli'));
    if (textRuns.length) {
      const forInspector = (mode, originals) => report.reports.flatMap(run => {
        const original = originals.find(record => record.model === run.model);
        const result = run.modes[mode];
        return original ? [original] : result ? [{...run, choices:result.choices}] : [];
      }).concat(originals.filter(run => run.provider === 'anthropic' || run.provider === 'codex-cli'));
      buildReplyInspector(forInspector('question-only', textRuns), forInspector('vision', imageRuns));
    }
    for (const run of orderedEvaluations(apiRuns)) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = evaluationModelName(run) + ' · Scores and examples';
      details.append(summary);
      if (run.matched_comparison) {
        const comparison = run.matched_comparison;
        const paragraph = document.createElement('p');
        paragraph.className = 'detail';
        const pp = value => (value * 100).toFixed(1) + ' pp';
        const interval = score => pp(score.difference) + ' (95% interval ' + pp(score.low) + ' to ' + pp(score.high) + ')';
        paragraph.textContent = 'Image minus question only across ' + comparison.groups + ' layout groups. Scenes: ' +
          interval(comparison.scenes) + '. Strict pairs: ' + interval(comparison.strict_pairs) + '.';
        details.append(paragraph);
      }
      for (const mode of ['vision','question-only']) {
        const scores = run.modes[mode]?.scores;
        if (!scores) continue;
        const p = document.createElement('p');
        p.className = 'detail';
        const scoreLine = (scene, pair) => 'Scenes ' + scoreText(scene) + ' · strict pairs ' +
          scoreText(pair) + ' · invalid replies ' + (scene?.invalid ?? '—');
        p.textContent = (mode === 'vision' ? 'With image' : 'Question only') + ' · ' +
          scoreLine(scores.overall, scores.both_pair_members);
        details.append(p);
        const difficulty = document.createElement('ul');
        difficulty.className = 'detail report-difficulty';
        for (const task of ['visibility', 'blocker', 'repair']) {
          const item = document.createElement('li');
          const name = task === 'blocker' ? 'First obstruction' : task[0].toUpperCase() + task.slice(1);
          item.textContent = name + ' · ' + scoreLine(scores[task], scores['pairs/' + task]);
          const levels = document.createElement('ul');
          for (const level of ['easy', 'medium', 'hard']) {
            const row = document.createElement('li');
            const key = task + '/' + level;
            row.textContent = level[0].toUpperCase() + level.slice(1) + ' · ' +
              scoreLine(scores[key], scores['pairs/' + key]);
            levels.append(row);
          }
          item.append(levels);
          difficulty.append(item);
        }
        details.append(difficulty);
        if (mode === 'vision') appendPairEvidence(details, run.modes[mode].pairs);
        for (const finding of run.modes[mode].failures ?? []) {
          const item = document.createElement('p');
          item.className = 'detail';
          const examples = finding.examples.map(example =>
            example.case + ' (' + (example.predicted ?? 'invalid choice') + ' → expected ' + example.expected + ')').join(', ');
          item.textContent = finding.label + ': ' + finding.count + '. ' + finding.consequence + ' Cases: ' + examples;
          details.append(item);
        }
      }
      by('report-details').append(details);
    }
  } catch {
    by('report-status').textContent = 'No reports could be verified for this dataset.';
  }
}

function buildReplyInspector(textRuns, imageRuns) {
  const picker = by('reply-case');
  const mode = by('reply-mode');
  const preview = by('reply-preview');
  picker.replaceChildren(...state.cases.map(scene => {
    const task = {visibility:'Visibility', blocker:'First obstruction', repair:'Repair'}[scene.type];
    return new Option(scene.id + ' · ' + task, scene.id);
  }));
  picker.value = '0001-0';
  picker.onchange = render;
  mode.onchange = render;
  mode.options[1].disabled = !imageRuns.length;
  by('reply-inspector').hidden = false;
  render();

  function render() {
    const index = picker.selectedIndex;
    const scene = state.cases[index];
    const question = document.createElement('h3');
    question.textContent = scene.question;
    const options = document.createElement('ol');
    options.type = 'A';
    for (const option of scene.options) {
      const item = document.createElement('li');
      item.textContent = option;
      options.append(item);
    }
    const answer = document.createElement('p');
    answer.textContent = 'Verified answer: ' + scene.answer;
    const responses = document.createElement('div');
    responses.className = 'reply-cards';
    const withImage = mode.value === 'vision';
    for (const run of orderedEvaluations(withImage ? imageRuns : textRuns)) {
      const card = document.createElement('article');
      const label = document.createElement('h4');
      label.textContent = evaluationModelName(run) + (run.trial ? ' · Trial ' + run.trial : '');
      const status = document.createElement('p');
      status.className = 'detail';
      const choice = run.choices[scene.id];
      status.textContent = (run.provider === 'codex-cli' ? 'Codex CLI' : 'Direct API') + ' · ' +
        (choice === null ? 'No valid option' : choice === scene.answer ? 'Correct' : 'Incorrect');
      const reply = document.createElement('blockquote');
      reply.textContent = run.replies ? run.replies[index].response || 'The reply was empty.' :
        'Recorded choice · ' + (choice ?? 'No valid option');
      card.append(label, status, reply);
      responses.append(card);
    }
    preview.replaceChildren(question, options, answer);
    if (withImage) {
      const figure = document.createElement('figure');
      const image = document.createElement('img');
      image.src = scene.image;
      image.alt = 'Original frozen diagram for case ' + scene.id;
      const caption = document.createElement('figcaption');
      caption.textContent = 'Exact diagram supplied in the image condition';
      figure.append(image, caption);
      preview.append(figure);
    }
    preview.append(responses);
  }
}

async function loadMatrixProgress(digest) {
  try {
    const response = await fetch('model-progress.json');
    if (!response.ok) return;
    const progress = await response.json();
    const hex = await digest;
    if (!hex || progress.dataset !== hex) return;
    const received = progress.runs.reduce((sum, run) => sum + run.received, 0);
    const target = progress.runs.reduce((sum, run) => sum + run.target, 0);
    const row = by('matrix-progress');
    row.textContent = 'Checkpoint snapshot · ' + received + '/' + target +
      ' replies recorded as of ' + progress.recorded_at.slice(0, 10) + '. These counts track progress.';
    const items = [];
    const models = new Map();
    for (const run of progress.runs) {
      const key = run.provider + '/' + run.model;
      if (!models.has(key)) models.set(key, []);
      models.get(key).push(run);
    }
    for (const runs of models.values()) {
      const item = document.createElement('li');
      item.textContent = runs[0].model + ' · ' + runs.map(run =>
        (run.mode === 'vision' ? 'With image' : 'Question only') + ' ' + run.received + '/' + run.target
      ).join(' · ');
      items.push(item);
    }
    by('matrix-counts').replaceChildren(...items);
    by('matrix-breakdown').hidden = false;
    row.hidden = false;
  } catch {
    // The score table is sourced independently of the progress snapshot.
  }
}

async function loadReproduction(digest, imageCount) {
  try {
    const response = await fetch('reproduction.json');
    if (!response.ok) return;
    const record = await response.json();
    const hex = await digest;
    if (!hex || hex !== record.manifest_sha256 || record.images_byte_identical !== imageCount) return;
    by('reproduction-images').textContent = record.images_byte_identical;
    by('reproduction-proof').hidden = false;
  } catch {
    by('reproduction-proof').hidden = true;
  }
}

async function loadAudit(digest) {
  const display = by('shortcut-audit');
  try {
    const response = await fetch('validity-audit.json');
    if (!response.ok) throw new Error('Audit unavailable');
    const audit = await response.json();
    const hex = await digest;
    if (!hex || audit.dataset !== hex) throw new Error('Audit belongs to another dataset');
    display.textContent = 'Across ' + audit.total + ' visibility cases, the best horizontal interval, vertical interval, and exact coordinate lookup each got ' +
      [audit.horizontal_interval_correct, audit.vertical_interval_correct, audit.coordinate_lookup_correct].join(', ') + ' answers right, respectively.' +
      (audit.held_out ? ' With whole layout groups held out, the same three methods scored ' +
        [audit.held_out.horizontal, audit.held_out.vertical, audit.held_out.coordinate_lookup].join(', ') +
        ' out of ' + audit.held_out.total + ' across ' + audit.held_out.groups + ' groups.' : '');
    for (const [name, result] of Object.entries(audit.other_tasks ?? {})) {
      const row = document.createElement('p');
      row.textContent = (name === 'blocker' ? 'Obstruction' : 'Repair') + ': ' +
        Object.entries(result.correct).map(([rule,correct]) =>
          rule.replaceAll('_',' ') + ' ' + correct + '/' + result.total).join(' · ') +
        ' on held-out pairs.';
      by('shortcut-audit').after(row);
    }
  } catch {
    display.textContent = 'No shortcut diagnostic could be verified for this dataset.';
  }
}

const siteHeader = document.querySelector('.header');
function updateHeaderOnScroll() {
  siteHeader.classList.toggle('header-scrolled', window.scrollY > 24);
}
window.addEventListener('scroll', updateHeaderOnScroll, {passive: true});
window.addEventListener('pageshow', updateHeaderOnScroll);
updateHeaderOnScroll();
