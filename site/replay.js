(() => {
  const canvas = document.getElementById('motion-canvas');
  const ctx = canvas.getContext('2d');
  const scrub = document.getElementById('motion-scrub');
  const play = document.getElementById('motion-play');
  const reset = document.getElementById('motion-reset');
  const outcome = document.getElementById('motion-outcome');
  const note = document.getElementById('motion-note');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const width = 800;
  const height = 340;
  const hold = 2700;
  const travel = 2200;
  const cycle = 2 * (hold + travel);
  const sweep = 1200;
  let endpoints;
  let progress = 0;
  let elapsed = 0;
  let frame = null;
  let previousTime = null;
  let lastDraw = null;
  let visible = false;
  let playing = !reduced.matches;
  let currentStatus;

  const textures = Object.fromEntries(['floor', 'camera', 'target', 'mirror', 'carton'].map(name => {
    const image = new Image();
    image.addEventListener('load', () => { if (endpoints) render(); });
    image.src = 'dock-' + name + '.webp';
    return [name, image];
  }));

  // Clip the ray against the same plan-view footprints used to draw the cartons.
  function entry(a, b, box) {
    let enter = 0;
    let exit = 1;
    for (let axis = 0; axis < 2; axis++) {
      const delta = b[axis] - a[axis];
      if (!delta) {
        if (a[axis] < box[axis] || a[axis] > box[axis + 2]) return Infinity;
        continue;
      }
      const first = (box[axis] - a[axis]) / delta;
      const last = (box[axis + 2] - a[axis]) / delta;
      enter = Math.max(enter, Math.min(first, last));
      exit = Math.min(exit, Math.max(first, last));
    }
    return enter <= exit ? enter : Infinity;
  }

  const mix = (a, b, t) => a + (b - a) * t;
  const between = (a, b, t) => a.map((value, axis) => mix(value, b[axis], t));
  const point = ([x, y]) => [50 + x * 7, 273 - y * 6.6];
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = t => t * t * (3 - 2 * t);

  function trace(legs, boxes) {
    const segments = [];
    for (const [from, to] of legs) {
      let firstHit = Infinity;
      let blocker;
      for (const [name, box] of boxes) {
        const distance = entry(from, to, box);
        if (distance < firstHit) {
          firstHit = distance;
          blocker = name;
        }
      }
      segments.push([point(from), point(blocker ? between(from, to, firstHit) : to)]);
      if (blocker) return { segments, blocker };
    }
    return { segments };
  }

  function sprite(name, x, y, w, h, fallback) {
    const image = textures[name];
    ctx.save();
    ctx.shadowColor = '#000b';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 4;
    if (image.naturalWidth) {
      ctx.drawImage(image, x, y, w, h);
    } else {
      ctx.fillStyle = fallback;
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }

  function floor() {
    ctx.fillStyle = '#151b1e';
    ctx.fillRect(0, 0, width, height);
    const image = textures.floor;
    if (image.naturalWidth) ctx.drawImage(image, 0, 0, width, height);
    const shade = ctx.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, '#080e19aa');
    shade.addColorStop(.55, '#0c13284d');
    shade.addColorStop(1, '#080e19a6');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
  }

  function label(text, x, y) {
    const font = canvas.clientWidth < 500 ? 27 : 16;
    ctx.font = '650 ' + font + 'px system-ui';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 18;
    x = Math.max(w / 2 + 8, Math.min(width - w / 2 - 8, x));
    ctx.fillStyle = '#121c26ee';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - font * .7, w, font * 1.4, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(text, x, y);
  }

  function hotspot([x, y], color) {
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.shadowColor = color;
    ctx.shadowBlur = 13;
    ctx.beginPath();
    ctx.arc(x, y, 3.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function beam(segments, blocked) {
    const color = blocked ? '#ff334f' : '#49ff9b';
    const lengths = segments.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
    const total = lengths.reduce((sum, length) => sum + length, 0);
    const head = clamp((elapsed % (sweep + 700)) / sweep) * total;
    let offset = 0;
    ctx.save();
    ctx.lineCap = 'round';
    segments.forEach(([a, b], index) => {
      const length = lengths[index];
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.strokeStyle = color + '40';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (length > 0 && head >= offset && head <= offset + length) {
        const tail = clamp((head - offset - 36) / length);
        const tip = between(a, b, clamp((head - offset) / length));
        ctx.beginPath();
        ctx.moveTo(...between(a, b, tail));
        ctx.lineTo(...tip);
        ctx.strokeStyle = '#fff';
        ctx.shadowColor = color;
        ctx.shadowBlur = 15;
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.shadowBlur = 0;
        hotspot(tip, color);
      }
      offset += length;
    });
    ctx.restore();
    hotspot(segments.at(-1)[1], color);
  }

  function render() {
    const [first, last] = endpoints;
    const scene = first.scene;
    const boxes = Object.entries(scene.blocks).map(([name, box]) => [
      name, between(box, last.scene.blocks[name], progress)
    ]);
    const bounce = [first.bounce, 0];
    const result = trace([[scene.camera, bounce], [bounce, scene.target]], boxes);
    const [cameraX, cameraY] = point(scene.camera);
    const [targetX, targetY] = point(scene.target);
    const [mirrorX, mirrorY] = point([scene.mirror[0], 0]);
    const mirrorWidth = (scene.mirror[1] - scene.mirror[0]) * 7;
    const [bounceX, bounceY] = point(bounce);

    floor();
    sprite('mirror', mirrorX, mirrorY - 9, mirrorWidth, 22, '#90c7d1');
    sprite('target', targetX - 21, targetY - 21, 42, 42, '#d4f46c');
    ctx.save();
    ctx.translate(cameraX, cameraY);
    ctx.rotate(Math.atan2(bounceY - cameraY, bounceX - cameraX) - Math.PI / 2);
    sprite('camera', -24, -67, 48, 68, '#6a8ba5');
    ctx.restore();

    const cartonLabels = [];
    for (const [name, box] of boxes) {
      const [x, y] = point([box[0], box[3]]);
      const w = (box[2] - box[0]) * 7;
      const h = (box[3] - box[1]) * 6.6;
      sprite('carton', x, y, w, h, '#ba8d62');
      cartonLabels.push(['Carton ' + name, x + w / 2, name === 'A' ? y - 23 : y + h + 23]);
    }
    beam(result.segments, Boolean(result.blocker));
    for (const args of cartonLabels) label(...args);
    label('Camera', cameraX - 22, cameraY + 32);
    label('Target', targetX, targetY - 41);
    label('Mirror', bounceX, mirrorY + 33);

    const status = result.blocker ? 'Target blocked' : 'Target visible';
    if (currentStatus !== status) {
      currentStatus = status;
      outcome.textContent = status;
      outcome.dataset.coverage = result.blocker ? 'blocked' : 'visible';
      note.textContent = result.blocker
        ? 'Carton ' + result.blocker + ' interrupts the sightline. The camera misses the target.'
        : 'Carton A clears the sightline. The camera can see the target through the mirror.';
    }
    const value = String(Math.round(progress * 1000));
    if (scrub.value !== value) scrub.value = value;
  }

  function resize() {
    if (!canvas.clientWidth) return;
    const density = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * density);
    canvas.height = Math.round(canvas.width * height / width);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    if (endpoints) render();
  }

  function sync() {
    const ready = endpoints && visible && !document.hidden && playing && !reduced.matches;
    if (ready && frame === null) frame = requestAnimationFrame(step);
    if (!ready && frame !== null) {
      cancelAnimationFrame(frame);
      frame = previousTime = lastDraw = null;
    }
    play.hidden = reduced.matches;
    play.textContent = playing ? 'Pause animation' : 'Resume animation';
  }

  function step(time) {
    if (previousTime !== null) elapsed += Math.min(60, time - previousTime);
    previousTime = time;
    if (lastDraw === null || time - lastDraw >= 30) {
      const position = elapsed % cycle;
      progress = position < hold + travel
        ? ease(clamp((position - hold) / travel))
        : 1 - ease(clamp((position - 2 * hold - travel) / travel));
      render();
      lastDraw = time;
    }
    frame = requestAnimationFrame(step);
  }

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);

  fetch('replay.json').then(response => {
    if (!response.ok) throw Error('Replay unavailable');
    return response.json();
  }).then(data => {
    endpoints = data;
    for (const control of [scrub, play, reset]) control.disabled = false;
    resize();
    sync();
  }).catch(() => {
    outcome.textContent = 'Replay unavailable';
    note.textContent = 'Open the scored pair to inspect both layouts.';
  });

  play.addEventListener('click', () => {
    playing = !playing;
    sync();
  });
  reset.addEventListener('click', () => {
    playing = false;
    elapsed = progress = 0;
    sync();
    render();
  });
  scrub.addEventListener('input', () => {
    playing = false;
    progress = scrub.valueAsNumber / 1000;
    // Resume smoothly from the manually selected position on the forward leg.
    elapsed = hold + travel * (.5 - Math.sin(Math.asin(1 - 2 * progress) / 3));
    sync();
    render();
  });
})();
