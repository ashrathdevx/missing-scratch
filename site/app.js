const by = id => document.getElementById(id);
const state = {cases: []};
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
let mission = null;
let activeCasePath = null;
let showRepair = true;
const humanAnswers = new Map();

let trialPrediction = null;

function setTrial(active) {
  trialActive = active;
  trialPrediction = null;
  by('trial-actions').hidden = !active;
  by('trial-submit').hidden = !active;
  by('trial-submit').disabled = true;
  by('mission-context').hidden = !active;
  const brief = by('mission-brief');
  brief.hidden = !active || !mission?.brief;
  brief.textContent = active ? mission.brief ?? '' : '';
  by('trial-result').hidden = true;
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
  function show(adjustedPosition) {
    const layout = adjustedPosition ? {...scenario.layout, ...repair} : scenario.layout;
    const trace = traceBench(layout, scenario.blocks, scenario.obstacle);
    const plan = window.opticsBench.preview(trace, scenario.theme, benchRay(trace));
    plan.classList.add('fixture-plan-graphic');
    by('fixture-plan').replaceChildren(plan);
    original.setAttribute('aria-pressed', String(!adjustedPosition));
    adjusted.setAttribute('aria-pressed', String(adjustedPosition));
    by('fixture-visibility').textContent = trace.clear ? 'Inspection spot visible' : 'Inspection spot hidden';
    by('fixture-explanation').textContent = trace.clear
      ? 'With the mirror closer, the reflected ray passes the clamp and reaches the marked spot.'
      : 'The ray reaches the mirror, but the clamp stops it before it reaches the marked spot.';
  }
  original.addEventListener('click', () => show(false));
  adjusted.addEventListener('click', () => show(true));
  show(false);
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
  const {source, target, mirror, plane, reflection, inside, obstacles, first, second, clear} =
    traceBench({...layout, ...repair}, (activeMission?.blocks ?? []).filter(item => item.label !== repair?.remove),
      activeMission?.obstacle ?? 'Obstacle');
  const firstHit = first?.entry ?? null;
  const awaiting = trialActive && trialPrediction === null;
  const ray = benchRay({source,target,reflection,inside,first,second});
  window.opticsBench.draw({source, target, mirror, plane, obstacles, ray, reflection,
    clear, awaiting, locked:trialActive, scene:activeMission?.theme ?? 'dock', decor:[]});
  by('bench-step').textContent = awaiting ? 'Step 1 of 2 · Predict' : trialActive ? 'Step 2 of 2 · Reveal' : 'Explore the setup';
  const status = awaiting ? activeMission.question :
    firstHit !== null ? 'Coverage obstructed' : !inside ? 'Mirror misses the sightline' :
    !clear ? 'Coverage obstructed' : 'Target covered';
  if (by('coverage').textContent !== status) by('coverage').textContent = status;
  by('coverage').dataset.outcome = awaiting ? 'predict' : clear ? 'clear' : 'blocked';
  by('coverage-detail').textContent = awaiting ? 'Choose an answer, then select Check answer to reveal the ray.' :
    firstHit !== null ? first.label + ' stops the ray before it reaches the mirror.' :
    !inside ? 'The candidate reflection falls outside the mirror. The trace stops at the mirror plane.' :
    !clear ? second.label + ' stops the reflected ray before it reaches the target.' :
    'The reflection point falls on the mirror and both path segments are clear.';
  if (trialPrediction !== null) {
    const expected = referenceAnswer(activeMission, layout);
    const result = by('trial-result');
    result.textContent = (trialPrediction === expected ? 'Correct. ' : 'Your prediction: ' + trialPrediction + '. ') +
      'Verified answer: ' + expected + '.';
    by('trial-submit').hidden = true;
    result.dataset.grade = trialPrediction === expected ? 'correct' : 'wrong';
    for (const button of by('trial-actions').children) {
      const choice = button.dataset.trialAnswer;
      button.disabled = true;
      button.dataset.grade = choice === expected ? 'correct' : choice === trialPrediction ? 'wrong' : '';
    }
    result.hidden = false;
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
    by('trial-submit'), by('trial-result'), by('practice-repair'), by('practice-notes')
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
  by('coverage').focus({preventScroll:true});
});

function openSimulation(fragment = location.hash.slice(1), inLab = false, animateEntrance = true) {
  const [page, site] = fragment.split('/');
  const workspace = by('sim-workspace');
  cancelCaseEntrance();
  workspace.removeAttribute('data-practice-view');
  workspace.removeAttribute('data-pilot-enter');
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
  by('practice-notes').open = Boolean(humanAnswers.get(activeCasePath));
  by('mission-context').textContent = mission.site;
  by('mission-difficulty').textContent = mission.difficulty;
  const answers = by('trial-actions');
  answers.replaceChildren();
  for (const choice of mission.choices ?? mission.actions.map(action => action.label)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = choice;
    button.dataset.trialAnswer = choice;
    button.setAttribute('aria-pressed','false');
    button.addEventListener('click', () => {
      for (const option of answers.children) option.setAttribute('aria-pressed', String(option === button));
      by('trial-submit').disabled = false;
    });
    answers.append(button);
  }
  const savedChoice = humanAnswers.get(activeCasePath);
  if (savedChoice) {
    trialPrediction = savedChoice;
    for (const option of answers.children) {
      option.setAttribute('aria-pressed', String(option.dataset.trialAnswer === savedChoice));
    }
  }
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
      if (playIntro) workspace.setAttribute('data-pilot-enter', '');
      setCaseOpening(false);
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
  window.opticsBench.framePlan();
});

by('trial-submit').addEventListener('click', () => {
  trialPrediction = by('trial-actions').querySelector('[aria-pressed="true"]')?.dataset.trialAnswer;
  if (!trialPrediction) return;
  if (activeCasePath) humanAnswers.set(activeCasePath, trialPrediction);
  by('practice-notes').open = true;
  simulate();
  window.opticsBench.revealOrbit();
  by('coverage').focus({preventScroll:true});
});

by('practice-repair').addEventListener('click', () => {
  showRepair = !showRepair;
  simulate();
});

function pilotPrediction(row, scene) {
  const letter = row.predicted.trim().toUpperCase();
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
  if (brand === 'openai' || brand === 'gemini') {
    const mark = document.createElement('img');
    mark.src = 'logo-' + brand + '.svg';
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

function renderPilotSummary(pilot, target, practice = false) {
  target.replaceChildren();
  target.hidden = true;
  if (!pilot?.models?.length) return;
  const heading = document.createElement('h3');
  heading.textContent = 'Model pilot scores';
  target.append(heading);
  if (practice) {
    const scope = document.createElement('p');
    scope.className = 'pilot-summary-scope';
    scope.textContent = 'Frozen benchmark results. No scores for this practice case.';
    target.append(scope);
  }
  for (const group of pilotScoreGroups(pilot)) {
    if (!group.models.length) continue;
    const subtitle = document.createElement('h4');
    subtitle.textContent = group.title + (group.title === 'Matched API pilot' ? ' · ' + group.scenes.length + ' scenes' : '');
    target.append(subtitle);
    for (const model of group.models) {
      const line = document.createElement('p');
      const name = modelIdentity(model);
      if (model.runner && model.runner !== 'API') name.append(' · ' + model.runner);
      const totals = document.createElement('span');
      totals.textContent = ['vision','question-only'].map((mode,index) =>
        (index ? 'Text only ' : 'Image ') + pilotModeScore(model,group.scenes,mode).scenes).join(' · ');
      line.append(name, totals);
      target.append(line);
    }
  }
  target.hidden = false;
}

function renderPracticePilot(pilot) {
  const target = by('practice-pilot-scores');
  target.replaceChildren();
  target.setAttribute('aria-busy','false');
  if (!pilot?.models?.length) {
    const message = document.createElement('p');
    message.className = 'detail';
    message.textContent = 'Recorded scores are unavailable. You can still answer this case.';
    target.append(message);
    return;
  }
  for (const group of pilotScoreGroups(pilot)) {
    if (!group.models.length) continue;
    const table = document.createElement('table');
    const caption = table.createCaption();
    caption.textContent = group.title === 'Matched API pilot'
      ? group.title + ' · ' + group.detail : group.title + ' · Coverage varies';
    const headers = table.createTHead().insertRow();
    for (const title of ['Model','With image','Question only']) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = title;
      headers.append(cell);
    }
    const body = table.createTBody();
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
      for (const mode of ['vision','question-only']) {
        row.insertCell().textContent = pilotModeScore(model,group.scenes,mode).scenes;
      }
    }
    target.append(table);
  }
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

function renderScorecard(pilot, scene, choice, practice, card = by('lab-models')) {
  card.replaceChildren();
  const title = document.createElement('h3');
  title.textContent = 'Case scorecard';
  card.append(title);

  function addRow(parent, label, answer, grade) {
    const row = document.createElement('div');
    row.className = 'lab-score-row';
    const name = document.createElement('span');
    name.textContent = label;
    const response = document.createElement('span');
    response.textContent = answer;
    const status = document.createElement('strong');
    status.className = 'lab-score-outcome';
    if (grade !== undefined) {
      status.dataset.grade = grade ? 'correct' : 'wrong';
      status.textContent = grade ? '1/1 Correct' : '0/1 Incorrect';
    }
    row.append(name,response,status);
    parent.append(row);
  }

  addRow(card,'Verified answer',scene.answer);
  addRow(card,'Your answer',choice,choice === scene.answer);
  const pairedScene = !practice && state.cases.find(item => item.pair === scene.pair && item.id !== scene.id);
  const models = pilot?.models ?? [];
  for (const model of models) {
    const rows = practice ? [] : model.rows.filter(row => row.case === scene.id);
    if (!rows.length) continue;
    const group = document.createElement('section');
    group.className = 'case-model';
    const heading = document.createElement('h4');
    heading.className = 'lab-score-name';
    heading.append(modelIdentity(model));
    if (model.runner && model.runner !== 'API') heading.append(' · ' + model.runner);
    group.append(heading);
    for (const row of rows) {
      const answer = pilotPrediction(row,scene);
      const label = row.mode === 'vision' ? 'With image' : 'Question only';
      addRow(group,label,answer,answer === scene.answer);
      const counterpart = pairedScene && model.rows.find(item => item.case === pairedScene.id && item.mode === row.mode);
      if (counterpart) {
        const correct = answer === scene.answer && pilotPrediction(counterpart,pairedScene) === pairedScene.answer;
        const pairScore = document.createElement('p');
        pairScore.className = 'case-pair-score';
        pairScore.textContent = label + ' pair score · ' + (correct ? '1/1' : '0/1');
        group.append(pairScore);
      }
    }
    card.append(group);
  }
  if (card.children.length === 3) {
    const note = document.createElement('p');
    note.className = 'detail';
    note.textContent = 'No recorded model answers for this case.';
    card.append(note);
  }
  if (practice || !pilot) return;

  const totals = document.createElement('div');
  totals.className = 'lab-pilot-totals';
  const heading = document.createElement('h3');
  heading.textContent = 'Recorded pilot totals';
  totals.append(heading);
  for (const model of models) {
    const line = document.createElement('p');
    const measures = [];
    for (const [mode,label] of [['vision','Vision'],['question-only','Question only']]) {
      const scored = model.rows.filter(row => row.mode === mode).flatMap(row => {
        const item = state.cases.find(c => c.id === row.case);
        return item ? [{pair:item.pair, correct:pilotPrediction(row,item) === item.answer}] : [];
      });
      const pairs = new Map();
      for (const item of scored) {
        if (!pairs.has(item.pair)) pairs.set(item.pair,[]);
        pairs.get(item.pair).push(item.correct);
      }
      const complete = [...pairs.values()].filter(members => members.length === 2);
      measures.push(label + ' ' + scored.filter(item => item.correct).length + '/' + scored.length +
        ' · pairs ' + complete.filter(members => members.every(Boolean)).length + '/' + complete.length);
    }
    line.textContent = pilotModelName(model) +
      ' — ' + measures.join(' | ');
    totals.append(line);
  }
  card.append(totals);
  const members = state.cases.filter(item => item.pair === scene.pair);
  const comparison = document.createElement('details');
  comparison.className = 'lab-pair-evidence';
  const summary = document.createElement('summary');
  summary.textContent = 'Inspect both diagrams and model answers';
  comparison.append(summary);
  for (const member of members) {
    const figure = document.createElement('figure');
    const image = document.createElement('img');
    image.src = member.image;
    image.alt = 'Exact benchmark diagram ' + member.id;
    const caption = document.createElement('figcaption');
    const answers = models.flatMap(model => {
      const row = model.rows.find(r => r.case === member.id && r.mode === 'vision');
      return row ? [pilotModelName(model) + ': ' + pilotPrediction(row,member)] : [];
    });
    caption.textContent = member.id + ' · Verified: ' + member.answer + (answers.length ? ' · ' + answers.join(' · ') : '');
    figure.append(image,caption);
    comparison.append(figure);
  }
  card.append(comparison);
}

function buildLab(pilot) {
  const covered = new Set(pilot?.models.flatMap(model => model.rows.map(row => row.case)) ?? []);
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
    const moveFocus = questionNav.contains(document.activeElement);
    const fragment = location.hash.slice(1);
    const [page, site, id] = fragment.split('/');
    if (page !== 'lab') return;
    const casePath = fragment.slice('lab/'.length);
    const scenario = Object.hasOwn(practiceCases, casePath) ? practiceCases[casePath] : null;
    const practice = Boolean(scenario);
    const benchmarkId = site === 'benchmark' ? id : null;
    if (site && !practice && !benchmarkId) {
      location.replace('#simulator');
      return;
    }
    let scene = state.cases.find(item => item.id === (benchmarkId ?? by('lab-picker').value));
    if (benchmarkId && !scene) { location.replace('#lab'); return; }
    const preview = by('lab-preview');
    by('lab-layout').dataset.difficulty = (scenario?.difficulty ?? scene?.difficulty ?? '').toLowerCase();
    preview.hidden = !practice;
    by('lab-image').hidden = practice;
    by('lab-picker').hidden = practice || Boolean(benchmarkId);
    by('lab-picker-label').hidden = practice || Boolean(benchmarkId);
    by('lab-back').hidden = !practice && !benchmarkId;
    by('lab-back').textContent = practice ? 'Return to case' : 'All Lab scenes';
    by('lab-benchmark-link').hidden = !practice;
    by('lab-intro').textContent = practice ?
      'Check your answer against the simulated sightline.' :
      'Answer the question, then compare your result with the recorded model answers.';
    by('lab-scope').textContent = practice ? 'Practice case. No model results have been recorded for this scene.' :
      covered.size ? 'Recorded pilot covers ' + covered.size + ' scenes. The full benchmark run is incomplete.' : 'No verified pilot results are available.';
    if (practice) {
      scene = {id:casePath, question:scenario.question, options:scenario.choices ?? scenario.actions.map(action => action.label),
        answer:referenceAnswer(scenario,scenario.layout)};
      openSimulation('simulator/' + casePath,true);
      preview.append(by('sim-viewport'));
      by('lab-back').href = '#simulator/' + casePath;
      by('lab-case').textContent = scenario.site;
    } else if (scene) {
      if (benchmarkId) by('lab-back').href = '#lab';
      by('lab-image').src = scene.image;
      by('lab-case').textContent = scene.id + ' · Frozen benchmark v4';
    }
    setQuestionNavigation(scene, practice);
    renderPilotSummary(pilot, by('lab-pilot-scores'), practice);
    if (!scene) return;
    by('lab-question').textContent = scene.question;
    if (moveFocus) by('lab-question').focus({preventScroll:true});
    by('lab-verdict').hidden = true;
    by('lab-models').hidden = true;
    const options = by('lab-choices');
    options.replaceChildren();
    for (const choice of scene.options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = choice;
      button.addEventListener('click', () => {
        if (practice) {
          humanAnswers.set(casePath, choice);
          trialPrediction = choice;
          simulate();
        }
        const verdict = by('lab-verdict');
        verdict.dataset.grade = choice === scene.answer ? 'correct' : 'wrong';
        verdict.textContent = (choice === scene.answer ? 'Correct. ' : 'Your answer: ' + choice + '. ') +
          'Verified answer: ' + scene.answer + '.';
        verdict.hidden = false;
        for (const option of options.children) {
          option.disabled = true;
          option.dataset.grade = option.textContent === scene.answer ? 'correct' : option === button ? 'wrong' : '';
        }
        renderScorecard(pilot,scene,choice,practice);
        by('lab-models').hidden = false;
      });
      options.append(button);
    }
    const saved = practice ? humanAnswers.get(casePath) : undefined;
    if (saved) [...options.children].find(button => button.textContent === saved)?.click();
  }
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

function buildJudgePair(replay, pilot) {
  const status = by('judge-pair-status');
  const pair = ['0000-0', '0000-1'].map(id => state.cases.find(scene => scene.id === id));
  const model = pilot?.models.find(item => item.name === 'Gemini 3 Flash Preview');
  const log = pair.map(scene => model?.rows.find(row => row.case === scene?.id && row.mode === 'vision'));
  if (pair.some(scene => !scene) || !Array.isArray(replay) ||
      pair.some((scene,index) => replay[index]?.id !== scene.id ||
        replay[index].visible !== (scene.answer === 'Visible')) || log.some(row => !row)) {
    status.textContent = 'The opening pair evidence could not be verified.';
    return;
  }
  const svgNS = 'http://www.w3.org/2000/svg';
  const cards = pair.map((scene,index) => {
    const card = document.createElement('article');
    const title = document.createElement('h3');
    title.textContent = 'Scene ' + (index ? 'B' : 'A') + ' · ' + scene.id;
    const diagram = document.createElement('div');
    diagram.className = 'diagram judge-diagram';
    const image = document.createElement('img');
    image.src = scene.image;
    image.alt = 'Frozen top-down camera, mirror and obstacle diagram for ' + scene.id;
    image.width = 680;
    image.height = 248;
    const ray = document.createElementNS(svgNS,'svg');
    ray.setAttribute('hidden','');
    ray.setAttribute('aria-hidden','true');
    ray.setAttribute('viewBox','0 0 680 248');
    const line = document.createElementNS(svgNS,'polyline');
    const {camera, target, blocks} = replay[index].scene;
    const bounce = scene.trace.bounce;
    const path = [camera];
    for (const [from,to] of [[camera,bounce],[bounce,target]]) {
      const entries = Object.values(blocks).map(box => segmentEntry(from,to,box)).filter(value => value !== null);
      const stop = entries.length ? Math.min(...entries) : 1;
      path.push(from.map((value,k) => value+(to[k]-value)*stop));
      if (entries.length) break;
    }
    line.setAttribute('points',path.map(([x,y]) => [40+6*x,212-6*y].join(',')).join(' '));
    line.setAttribute('fill','none');
    line.setAttribute('stroke',scene.trace.visible ? '#6ff3cc' : '#ff9294');
    line.setAttribute('stroke-width','4');
    line.setAttribute('stroke-linecap','round');
    ray.append(line);
    diagram.append(image,ray);
    const choices = document.createElement('div');
    choices.className = 'choices judge-choices';
    choices.setAttribute('role','group');
    choices.setAttribute('aria-label',title.textContent);
    const result = document.createElement('p');
    result.className = 'judge-result';
    result.hidden = true;
    const view = {card,choices,ray,result,selected:null};
    for (const option of scene.options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option;
      button.setAttribute('aria-pressed','false');
      button.addEventListener('click', () => {
        view.selected = option;
        for (const other of choices.children) other.setAttribute('aria-pressed',String(other === button));
        by('judge-check').disabled = cards.some(item => item.selected === null);
        by('judge-reset').disabled = false;
      });
      choices.append(button);
    }
    card.append(title,diagram,choices,result);
    return view;
  });
  by('judge-scenes').replaceChildren(...cards.map(view => view.card));
  status.textContent = 'Select one answer for each scene.';
  by('judge-check').addEventListener('click', () => {
    if (cards.some(view => view.selected === null)) return;
    const correct = cards.filter((view,index) => view.selected === pair[index].answer).length;
    cards.forEach((view,index) => {
      view.ray.removeAttribute('hidden');
      view.result.hidden = false;
      view.result.textContent = 'Verified: ' + pair[index].answer + ' · Gemini with image: ' + pilotPrediction(log[index],pair[index]) +
        ' · Recorded option ' + log[index].predicted;
      for (const button of view.choices.children) button.disabled = true;
    });
    by('judge-pair-finding').hidden = false;
    by('judge-check').disabled = true;
    status.textContent = correct + '/2 scenes correct · ' + Number(correct === 2) + '/1 strict pairs correct.';
    by('judge-reset').focus();
  });
  by('judge-reset').addEventListener('click', () => {
    for (const view of cards) {
      view.selected = null;
      view.ray.setAttribute('hidden','');
      view.result.hidden = true;
      for (const button of view.choices.children) {
        button.disabled = false;
        button.setAttribute('aria-pressed','false');
      }
    }
    by('judge-pair-finding').hidden = true;
    by('judge-check').disabled = true;
    by('judge-reset').disabled = true;
    status.textContent = 'Select one answer for each scene.';
    cards[0].choices.firstElementChild.focus();
  });
}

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
  void Promise.all([digest, fetch('lab-pilot.json?v=matched-pilot-v1').then(response => response.json())])
    .then(([hash, pilot]) => {
      const recordedPilot = hash && hash === pilot.dataset ? pilot : null;
      buildLab(recordedPilot);
      renderPracticePilot(recordedPilot);
      renderBenchmarkPilot(recordedPilot);
      void fetch('replay.json').then(response => response.json()).then(replay => buildJudgePair(replay, recordedPilot))
        .catch(() => { by('judge-pair-status').textContent = 'The opening pair evidence is unavailable.'; });
      const coverage = new Set(recordedPilot?.models.flatMap(model => model.rows.map(row => row.case)) ?? []);
      by('benchmark-pilot-count').textContent = coverage.size
        ? coverage.size + ' scenes with recorded pilot answers' : 'No verified pilot results are available.';
    })
    .catch(() => {
      by('benchmark-pilot-count').textContent = 'No verified pilot results are available.';
      buildLab(null);
      by('judge-pair-status').textContent = 'The opening pair evidence is unavailable.';
      renderPracticePilot(null);
    });
}).catch(() => {
  by('lab-question').textContent = 'The synthetic dataset could not be loaded.';
  by('judge-pair-status').textContent = 'The frozen diagrams are unavailable.';
  renderPracticePilot(null);
});

for (const button of document.querySelectorAll('[data-scroll]')) {
  button.addEventListener('click', () => by(button.dataset.scroll).scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  }));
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
function modelRow(name, brand, values) {
  const row = by('model-rows').insertRow();
  const title = document.createElement('th');
  title.scope = 'row';
  const logo = document.createElement('img');
  logo.alt = '';
  logo.className = 'model-logo';
  logo.src = 'logo-' + brand + '.svg';
  title.append(logo, document.createTextNode(name));
  row.append(title);
  for (const value of values) row.insertCell().textContent = value;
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
async function loadReports(digest) {
  try {
    const response = await fetch('model-reports.json');
    if (!response.ok) throw new Error('Report file unavailable');
    const report = await response.json();
    if (report.reports.length) {
      const hex = await digest;
      if (!hex || hex !== report.dataset) throw new Error('Reports belong to another dataset');
    }
    const completeModes = report.reports.reduce((total, run) => total + Object.keys(run.modes).length, 0);
    const completeMatrix = completeModes === 6 && report.reports.length === 3 &&
      report.reports.every(run => run.modes.vision && run.modes['question-only']);
    const status = completeMatrix ? 'Three models completed both modes.' : completeModes ?
      completeModes + ' of 6 runs published. The full comparison is pending.' : 'No complete benchmark runs yet.';
    by('report-status').textContent = status;
    by('score-table').hidden = !report.reports.length;
    by('full-report-download').hidden = !report.reports.length;
    for (const run of report.reports) {
      const vision = run.modes.vision?.scores;
      const baseline = run.modes['question-only']?.scores;
      modelRow(run.model, brandFor(run), [scoreText(vision?.overall), scoreText(baseline?.overall),
        scoreText(vision?.both_pair_members), scoreText(baseline?.both_pair_members)]);
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = run.model + ' · ' + run.provider + ' · Score breakdown and examples';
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
  } finally {
    by('report-loading').hidden = true;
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
    if (received >= target) return;
    const row = by('matrix-progress');
    row.textContent = 'Checkpoint snapshot · ' + received + '/' + target +
      ' replies recorded as of ' + progress.recorded_at.slice(0, 10) + '. These counts track progress.';
    const items = [];
    for (const provider of new Set(progress.runs.map(run => run.provider))) {
      const runs = progress.runs.filter(run => run.provider === provider);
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
