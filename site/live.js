(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const area = el('live-cases'), generate = el('live-generate');
  const status = el('live-status');
  const resultPanel = el('live-pair-result');
  const revealButton = el('live-reveal');
  const loader = el('live-loader');
  const pairControl = el('live-pair');
  const diagrams = new WeakMap();
  let cases = [], busy = false;

  function sceneProgress(title, detail) {
    el('live-loader-title').textContent = title;
    el('live-loader-detail').textContent = detail;
    status.textContent = title + '. ' + detail;
  }

  async function loadDiagram(scene) {
    const image = new Image();
    image.src = scene.image_url;
    await image.decode();
    diagrams.set(scene, image);
  }

  function syncGenerateLabel() {
    generate.textContent = pairControl.checked ? 'Generate pair' : 'Generate scene';
  }
  pairControl.addEventListener('change', syncGenerateLabel);
  syncGenerateLabel();
  let tabletop = false;
  const node = (tag, text) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const answerLabel = value => ({VISIBLE: 'Visible', NOT_VISIBLE: 'Not visible'})[value] ?? value;
  async function api(path, body) {
    const res = await fetch(path, {method: body === undefined ? 'GET' : 'POST', credentials:'same-origin',
      headers: body === undefined ? {} : {'Content-Type':'application/json'},
      body: body === undefined ? undefined : JSON.stringify(body), cache:'no-store'});
    if (!res.ok) {
      const problem = await res.json().catch(() => ({}));
      throw new Error(typeof problem.detail === 'string' ? problem.detail : 'Request failed (' + res.status + ').');
    }
    return res.json();
  }
  function button(label, action) {
    const b = node('button',label);
    b.type = 'button'; b.disabled = busy;
    b.addEventListener('click', () => run(action));
    return b;
  }
  const methods = {
    virtual_image: 'Virtual target reflection',
    stationary_path: 'Stationary optical path'
  };
  const reasons = {
    clear: 'The reflection reaches the target.',
    outside_finite_mirror: 'The reflection point falls beyond the edge of the mirror.',
    outside_camera_fov: 'The reflection falls outside the camera’s field of view.',
    camera_on_nonreflective_side: 'The camera is behind the mirror’s reflective face.',
    target_on_nonreflective_side: 'The target is behind the mirror’s reflective face.',
    no_mirror_intersection: 'The sightline has no reflection point.'
  };
  const sightline = check => check.reason === 'blocked'
    ? 'Obstacle ' + check.blocker_id + ' blocks the path.'
    : reasons[check.reason] ?? 'No clear reflected path.';

  function proof(result) {
    const details = node('details');
    details.className = 'live-proof';
    details.append(node('summary', 'Geometry checks'));
    const describe = (label, trial) => {
      const checks = trial.solver_checks;
      if (!checks?.length) return;
      const list = node('ul');
      for (const check of checks) list.append(node('li',
        methods[check.solver] + ' · ' + (check.visible ? 'Clear' : 'No clear path')));
      details.append(node('h4', label), list, node('p', sightline(checks[0])));
    };
    describe('Original setup', result.evidence);
    const verifiedChange = result.evidence.alternatives?.[result.ground_truth];
    if (verifiedChange) describe('Verified change · ' + result.ground_truth, verifiedChange);
    details.append(node('p', 'Case ID ' + result.task_id));
    return details;
  }

  function cameraCheck(record) {
    const section = node('section');
    section.className = 'live-proof';
    if (record?.state !== 'recorded') {
      section.append(node('h3', record?.state === 'integrity_error'
        ? 'Camera check unavailable' : 'Camera check pending'));
      if (record?.state !== 'integrity_error') section.append(node('p', 'Awaiting an approved camera frame for this exact setup.'));
      return section;
    }
    section.append(node('h3', record.matches ? 'Camera check · Match' : 'Camera check · Mismatch'));
    const text = visible => visible ? 'Visible' : 'Not visible';
    section.append(node('p', 'Geometry predicted ' + text(record.predicted_visible) +
      '. Camera frame recorded as ' + text(record.observed_visible) + '.'));
    const frame = node('img');
    frame.className = 'live-diagram';
    frame.src = record.image_url;
    frame.alt = 'Approved physical camera frame for this scene';
    section.append(frame);
    return section;
  }

  function compareScenes([first, second]) {
    const a = first.result.evidence.scene;
    const b = second.result.evidence.scene;
    if (!a || !b) return 'The stored setup comparison is unavailable.';
    const same = key => JSON.stringify(a[key]) === JSON.stringify(b[key]);
    const fixed = ['camera', 'camera_heading', 'camera_fov', 'target', 'blockers'];
    if (fixed.every(same) && !same('mirror')) {
      const mirror = ([[x1, y1], [x2, y2]]) => ({
        center: [(x1 + x2) / 2, (y1 + y2) / 2],
        width: Math.hypot(x2 - x1, y2 - y1),
        angle: Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI
      });
      const firstMirror = mirror(a.mirror);
      const secondMirror = mirror(b.mirror);
      const rotated = firstMirror.center.every((value, index) => Math.abs(value - secondMirror.center[index]) < 1e-6) &&
        Math.abs(firstMirror.width - secondMirror.width) < 1e-6;
      const change = rotated
        ? 'Mirror angle changed from ' + firstMirror.angle.toFixed(1) + '° to ' + secondMirror.angle.toFixed(1) + '°.'
        : 'The mirror placement changed.';
      return change + ' Camera, target and obstacles stayed fixed.';
    }
    const changed = [...fixed, 'mirror', 'reflective_normal'].filter(key => !same(key));
    if (changed.length === 1 && changed[0] === 'camera_heading') {
      const degrees = radians => (radians * 180 / Math.PI).toFixed(1) + '°';
      return 'Camera aim changed from ' + degrees(a.camera_heading) + ' to ' + degrees(b.camera_heading) +
        '. Camera position, mirror, target and obstacles stayed fixed.';
    }
    return changed.length ? 'Changed setup fields: ' + changed.map(key => key.replaceAll('_', ' ')).join(', ') + '.'
      : 'The stored base layouts are identical.';
  }

  function draw() {
    generate.disabled = el('live-tabletop').disabled = busy;
    area.replaceChildren();
    const locked = cases.length > 0 && cases.every(c => c.prediction);
    const revealed = cases.length > 0 && cases.every(c => c.result);
    revealButton.hidden = !locked || revealed;
    revealButton.disabled = busy;
    revealButton.textContent = cases.length === 2 ? 'Reveal both scenes' : 'Reveal answer';
    resultPanel.hidden = cases.length !== 2 || !revealed;
    if (!resultPanel.hidden) {
      const correct = cases.filter(c => c.result.correct).length;
      resultPanel.replaceChildren(node('h2', correct === 2 ? 'Pair correct · 2 of 2' : 'Pair incorrect · ' + correct + ' of 2'),
        node('p', compareScenes(cases)));
    }
    for (const [i, c] of cases.entries()) {
      const box = node('article');
      const sceneName = 'Scene ' + (i === 0 ? 'A' : 'B');
      box.className = 'panel live-case' + (c.result ? ' is-revealed' : '');
      const topLine = node('div');
      topLine.className = 'live-case-topline';
      topLine.append(node('span', sceneName));
      const state = node('span', c.result ? 'Verified result' : c.prediction ? 'Prediction locked' : 'Answer hidden');
      state.className = 'live-case-state' + (c.result ? (c.result.correct ? ' is-correct' : ' is-incorrect') : '');
      topLine.append(state);
      const heading = node('h2', c.question);
      const img = c.result?.evidence.reveal_image_url ? node('img') : diagrams.get(c);
      if (c.result?.evidence.reveal_image_url) img.src = c.result.evidence.reveal_image_url;
      img.alt = c.result ? 'Verified synthetic plan view for ' + sceneName : 'Synthetic plan view for ' + sceneName + '; answer hidden';
      img.className = 'live-diagram';
      const figure = node('figure');
      figure.className = 'live-diagram-figure';
      figure.append(img, node('figcaption', c.result
        ? 'Verified plan view · ray shown only after predictions were locked.'
        : 'Synthetic plan view · the sightline stays hidden until reveal.'));
      box.append(topLine, heading, figure);
      const choices = node('div');
      choices.className = 'tool-row';
      if (!c.prediction) {
        for (const option of c.options) choices.append(button(answerLabel(option), async () => {
          await api('/api/tasks/' + c.task_id + '/predict', {prediction: option});
          c.prediction = option;
          status.textContent = cases.every(item => item.prediction)
            ? 'Predictions locked. Reveal the verified sightline.'
            : 'Prediction locked. Answer the other scene.';
        }));
      } else {
        box.append(node('p', 'Your prediction: ' + answerLabel(c.prediction)));
        if (c.result) {
          const verdict = node('strong', (c.result.correct ? 'Correct. ' : 'Incorrect. ') +
            'Verified answer: ' + answerLabel(c.result.ground_truth));
          verdict.className = c.result.correct ? 'status done' : 'status live-incorrect';
          box.append(verdict, proof(c.result));
          if (tabletop) box.append(cameraCheck(c.result.evidence.tabletop));
        }
      }
      box.append(choices);
      area.append(box);
    }
  }

  async function run(action) {
    if (busy) return;
    busy = true;
    draw();
    try { await action(); }
    catch (error) { status.textContent = error.message; }
    finally { busy = false; draw(); }
  }

  function generateScenes(kind, paired, useTabletop = false) {
    return run(async () => {
      loader.hidden = false;
      area.hidden = true;
      area.setAttribute('aria-busy', 'true');
      resultPanel.hidden = true;
      revealButton.hidden = true;
      status.classList.add('live-status-compact');
      sceneProgress(useTabletop ? 'Opening the tabletop pair' : paired ? 'Generating a matched pair' : 'Generating an inspection scene',
        useTabletop ? 'Retrieving the saved reference setups.' : 'The geometry engine is preparing a verified layout.');
      const path = useTabletop ? 'tabletop-pair' : paired ? 'generate-pair' : 'generate';
      try {
        const data = await api('/api/tasks/' + path, useTabletop ? {} : {kind});
        const nextCases = paired ? data.tasks : [data];
        sceneProgress(paired ? 'Loading both diagrams' : 'Loading the diagram', 'Getting the plan views ready for your predictions.');
        try {
          await Promise.all(nextCases.map(loadDiagram));
        } catch {
          throw new Error('The diagrams could not load. Try generating again.');
        }
        if (useTabletop) {
          for (const item of nextCases) item.prediction = data.predictions[item.task_id];
        }
        cases = nextCases;
        tabletop = useTabletop;
        const instruction = cases.every(item => item.prediction)
          ? 'Predictions locked. Reveal the verified sightline.'
          : paired ? 'Lock both predictions to reveal the answers.' : 'Choose a prediction to lock it.';
        status.textContent = (tabletop ? 'Tabletop reference pair. ' : '') + instruction;
      } finally {
        loader.hidden = true;
        area.hidden = false;
        area.setAttribute('aria-busy', 'false');
        status.classList.remove('live-status-compact');
      }
    });
  }

  function loadInitialPair() {
    if (location.hash.slice(1).split('/')[0] === 'live' && !cases.length && !busy) {
      return generateScenes('visibility', true);
    }
  }

  revealButton.addEventListener('click', () => run(async () => {
    status.textContent = 'Loading the verified sightline…';
    const results = await Promise.all(cases.map(item => api('/api/tasks/' + item.task_id + '/reveal')));
    cases.forEach((item, index) => { item.result = results[index]; });
    status.textContent = results.length === 2 ? 'Both answers revealed.' : 'Answer revealed.';
  }));
  generate.addEventListener('click', () => generateScenes(el('live-kind').value, el('live-pair').checked));
  el('live-tabletop').addEventListener('click', () => generateScenes('visibility', true, true));
  window.addEventListener('hashchange', loadInitialPair);
  loadInitialPair();
  el('live-reports').addEventListener('toggle',async ()=>{
    if (!el('live-reports').open) return;
    const out=el('live-summary');
    try {
      const [report,validation]=await Promise.all([api('/api/benchmark/results'),api('/api/v1/validation/status')]);
      out.replaceChildren(node('p',report.runs.length+' completed V3 runs · '+validation.blind_review.sealed_sheets+' sealed reviewer sheets · '+validation.physical.agreeing_complete_cases+' agreeing camera cases.'));
      for (const r of report.runs) out.append(node('p',r.model+' · '+r.source+' · '+r.mode+' · '+r.correct+'/'+r.assigned+' tasks · '+r.strict_pairs_correct+'/'+r.pairs+' pairs'));
    } catch(e) {out.textContent=e.message;}
  });
})();
