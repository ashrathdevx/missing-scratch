(() => {
  const svg = document.getElementById('layout');
  const floor = document.getElementById('bench-floor');
  const objects = document.getElementById('bench-objects');
  const path = document.getElementById('bench-ray');
  const toggle = document.getElementById('bench-view');
  const orbit = document.getElementById('bench-orbit');
  const zoomIn = document.getElementById('bench-in');
  const zoomOut = document.getElementById('bench-out');
  const heading = document.getElementById('bench-heading');
  const tilt = document.getElementById('bench-tilt');
  const initial = {heading: 330, tilt: 42, zoom: 1, x: 0, y: 0};
  const view = {...initial};
  const clamp = (x,min,max) => Math.max(min, Math.min(max,x));
  const wrap = x => (x % 360 + 360) % 360;
  const radians = degrees => degrees * Math.PI / 180;
  let drag;
  let orbitMode = false;
  let lastTilt = initial.tilt;
  let refreshView;
  let orbitFrame;
  let assemblyElapsed = null;
  let autoFrame;
  const auto = document.getElementById('bench-auto');
  function stopAuto() {
    cancelAnimationFrame(autoFrame);
    auto.setAttribute('aria-pressed','false');
    auto.textContent = 'Auto-rotate';
  }

  auto.addEventListener('click',() => {
    if (auto.getAttribute('aria-pressed') === 'true') {
      stopAuto();
      return;
    }
    cancelAnimationFrame(orbitFrame);
    if (view.tilt === 0) view.tilt = initial.tilt;
    auto.setAttribute('aria-pressed','true');
    auto.textContent = 'Pause rotation';
    let previous = performance.now();
    function rotate(now) {
      view.heading = wrap(view.heading + Math.min(50,now-previous)*.019);
      previous = now;
      refreshView();
      autoFrame = requestAnimationFrame(rotate);
    }
    autoFrame = requestAnimationFrame(rotate);
  });
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function point([x,y], height = 0) {
    const angle = radians(view.heading);
    const pitch = radians(view.tilt);
    const dx = x - 340, dy = y - 205;
    const horizontal = dx*Math.cos(angle) - dy*Math.sin(angle);
    const depth = dx*Math.sin(angle) + dy*Math.cos(angle);
    const scale = .84 * view.zoom;
    return [380 + view.x + horizontal * scale,
      205 + view.y + (depth*Math.cos(pitch) - height*Math.sin(pitch))*scale];
  }

  function element(tag, attributes, parent) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    parent.append(node);
    return node;
  }

  function polygon(vertices, fill, parent, height = 0) {
    return element('polygon', {
      points: vertices.map(p => point(p, height).join(',')).join(' '), fill
    }, parent);
  }

  function texture(asset, a, b, d, parent, crop) {
    const [x,y] = a;
    const transform = `matrix(${b[0]-x} ${b[1]-y} ${d[0]-x} ${d[1]-y} ${x} ${y})`;
    if (crop) {
      const surface = element('svg',{width:1,height:1,viewBox:crop.area,transform,
        preserveAspectRatio:'none','pointer-events':'none'},parent);
      element('image',{href:'dock-'+asset+'.webp',width:crop.width,height:crop.height},surface);
      return;
    }
    element('image',{href:'dock-'+asset+'.webp',width:1,height:1,preserveAspectRatio:'none',
      transform,
      'pointer-events':'none'},parent);
  }

  function cameraModel(group, center, focus, selected) {
    const [x,y] = center;
    const dx = focus ? focus[0]-x : 0, dy = focus ? focus[1]-y : 1;
    const length = Math.hypot(dx,dy);
    const [forwardX,forwardY] = length ? [dx/length,dy/length] : [0,1];
    const world = (side,forward) => [x+side*forwardY+forward*forwardX, y-side*forwardX+forward*forwardY];
    const vertices = (width,back,front) => [world(-width,back),world(width,back),world(width,front),world(-width,front)];
    const face = (coords,fill) => element('polygon',{
      points:coords.map(([side,forward,z]) => point(world(side,forward),z).join(',')).join(' '),fill
    },group);
    function housing(width,back,front,bottom,top,colors) {
      const corners = [[-width,back],[width,back],[width,front],[-width,front]];
      const edges = corners.map((corner,i) => [corner,corners[(i+1)%4]]);
      edges.sort((a,b)=>a.reduce((sum,p)=>sum+point(world(...p))[1],0)-b.reduce((sum,p)=>sum+point(world(...p))[1],0));
      for (const [i,[a,b]] of edges.slice(-2).entries()) {
        face([[...a,bottom],[...b,bottom],[...b,top],[...a,top]], colors[i]);
      }
      const upper = polygon(vertices(width,back,front),colors[2],group,top);
      upper.setAttribute('stroke','#a9b9c5');
      upper.setAttribute('stroke-width',selected ? 2 : .7);
    }
    if (view.tilt === 0) {
      const outline = polygon(vertices(17,-42,5),'transparent',group);
      if (selected) {
        outline.setAttribute('stroke','#d9eeff');
        outline.setAttribute('stroke-width','1.5');
      }
      const [a,b,,d] = vertices(17,-42,5);
      texture('camera',point(a),point(b),point(d),group);
    } else {
      housing(17,-39,-10,10,39,['#263342','#435267','#617488']);
      const [a,b,,d] = vertices(16,-38,-11);
      texture('camera',point(a,39),point(b,39),point(d,39),group,
        {area:'64 70 255 307',width:379,height:537});
      for (const [depth,radius,fill] of [
        [-9,11,'#17232b'],[-7,11.5,'#49535d'],[-5,10.5,'#19242e'],
        [-2,10.5,'#3c4854'],[0,9,'#0a141e'],[.5,6.4,'#26465a'],[1,3.8,'#112539'],
      ]) {
        const ring = Array.from({length:18},(_,i)=>{
          const angle = i*Math.PI/9;
          return [Math.cos(angle)*radius,depth,22+Math.sin(angle)*radius];
        });
        face(ring,fill);
      }
      const [gx,gy] = point(world(-2,1),25);
      element('circle',{cx:gx,cy:gy,r:1.6,fill:'#a5ddf3','fill-opacity':.78},group);
    }
    const [cx,cy] = point(center,22);
    element('circle',{cx,cy,r:1.6,fill:'#d2f5ff',class:'camera-optical-point'},group);
    return point(world(0,-36),view.tilt ? 39 : 0);
  }

  function solid(parent, id, label, [x,y,u,v], height, palette, locked, kind = id, selected = false, cameraAim) {
    const group = element('g', {'data-bench-object': id, class: locked ? 'bench-object locked' : 'bench-object'}, parent);
    if (kind === 'camera') {
      const [tx,ty] = cameraModel(group,[(x+u)/2,(y+v)/2],cameraAim,selected);
      element('text',{x:tx,y:ty-8,'text-anchor':'middle',class:'bench-label'},group).textContent = label;
      return group;
    }
    const a = [x,y], b = [u,y], c = [u,v], d = [x,v];
    if (view.tilt > 0) {
      const cardboard = kind === 'carton' || kind === 'loaded-pallet';
      const edges = [[a,b],[b,c],[c,d],[d,a]];
      edges.sort(([p,q],[r,s]) => (point(p)[1] + point(q)[1]) - (point(r)[1] + point(s)[1]));
      for (const [i,[start,end]] of edges.slice(-2).entries()) {
        element('polygon', {
          points: [point(start),point(end),point(end,height),point(start,height)].map(p => p.join(',')).join(' '),
          fill:palette[i+1]
        },group);
        if (cardboard) {
          texture('carton',point(start,height),point(end,height),point(start,kind === 'loaded-pallet' ? 8 : 0),
            group,{area:'340 30 165 370',width:551,height:432});
          element('polygon',{
            points:[point(start),point(end),point(end,height),point(start,height)].map(p => p.join(',')).join(' '),
            fill:i ? '#39221144' : '#39221169','pointer-events':'none',
          },group);
        }
      }
    }
    const topFace = polygon([a,b,c,d],palette[0],group,height);
    topFace.setAttribute('stroke','#ffffff');
    topFace.setAttribute('stroke-opacity',selected ? '1' : '.26');
    if (selected) topFace.setAttribute('stroke-width','3');
    if (view.tilt && (kind === 'rack' || kind === 'loaded-pallet')) {
      const rack = kind === 'rack';
      const rails = rack ? [.14,.5,.87] : [.16,.83];
      for (const [start,end] of [[a,b],[b,c],[c,d],[d,a]]) {
        const facing = point(start)[1] + point(end)[1] >= point(a)[1] + point(c)[1];
        if (!facing) continue;
        for (const fraction of rails) {
          const [x1,y1] = point(start,height*fraction);
          const [x2,y2] = point(end,height*fraction);
          element('line',{x1,y1,x2,y2,stroke:rack ? '#8798a2' : '#59412b',
            'stroke-width':rack ? 2 : 2.6},group);
        }
        if (rack) {
          for (const corner of [start,end]) {
            const [x1,y1] = point(corner,0);
            const [x2,y2] = point(corner,height);
            element('line',{x1,y1,x2,y2,stroke:'#9caab1','stroke-width':2},group);
            for (const fraction of rails) {
              const [cx,cy] = point(corner,height*fraction);
              element('circle',{cx,cy,r:1.25,fill:'#d5a35c'},group);
            }
          }
        }
      }
      if (rack) {
        for (const offset of [.2,.8]) {
          const shelfX = x + (u-x)*offset;
          const [x1,y1] = point([shelfX,y+2],height);
          const [x2,y2] = point([shelfX,v-2],height);
          element('line',{x1,y1,x2,y2,stroke:'#aebabf','stroke-width':1.45},group);
        }
      }
    }
    if (kind === 'mirror' && view.tilt > 0) {
      element('polygon',{points:[point(a),point(b),point(b,height),point(a,height)]
        .map(p => p.join(',')).join(' '),fill:'url(#mirror-finish) #91b6bf','fill-opacity':'.8'},group);
    }
    if (kind === 'bracket') {
      for (const holeX of [x+10,u-10]) {
        const [cx,cy] = point([holeX,(y+v)/2],height);
        element('circle',{cx,cy,r:3.3,fill:'#253441',stroke:'#a3b0bd','stroke-width':1},group);
      }
      const [cx,cy] = point([(x+u)/2,(y+v)/2],height);
      element('circle',{cx,cy,r:5,fill:'#e6f581',stroke:'#1a2531','stroke-width':1.2},group);
    }
    if (kind === 'clamp') {
      polygon([[x+4,y+11],[u-4,y+11],[u-4,v-11],[x+4,v-11]],'#353f49',group,height);
      for (const fastener of [[x+9,(y+v)/2],[u-9,(y+v)/2]]) {
        const [cx,cy] = point(fastener,height);
        element('circle',{cx,cy,r:2.5,fill:'#d6dce2'},group);
      }
    }
    const assets = {carton:'carton',pallet:'carton','loaded-pallet':'carton',target:'target',block:'carton',mirror:'mirror'};
    if (assets[kind]) {
      if (kind === 'mirror' && view.tilt > 0) {
        texture('mirror',point(a,height),point(b,height),point(a,6),group);
      } else {
        const inset = kind === 'target' ? 2 : 0;
        texture(assets[kind],point([x+inset,y],height),point([u-inset,y],height),point([x+inset,v],height),group);
      }
    }
    const [tx,ty] = point([(x+u)/2,y], height);
    element('text',{x:tx,y:ty-9,'text-anchor':'middle','class':'bench-label'},group).textContent = label;
    return group;
  }

  function draw({source,target,mirror,plane,halfWidth=89,obstacles,ray,reflection,clear,awaiting,locked,scene,decor,customModels},
    {floor:floorLayer,objects:objectLayer,path:pathLayer} = {floor,objects,path}) {
    floorLayer.replaceChildren();
    objectLayer.replaceChildren();
    pathLayer.replaceChildren();
    const practice = floorLayer === floor && svg.closest('[data-practice-view]');
    const elapsed = practice ? assemblyElapsed : null;
    const phase = (start, duration) => elapsed === null ? 1 : clamp((elapsed - start) / duration, 0, 1);
    const easeOut = progress => 1 - (1 - progress) ** 3;
    const deck = [[20,55],[657,55],[657,354],[20,354]];
    const rail = [[8,43],[669,43],[669,366],[8,366]];
    const landing = easeOut(phase(0, 500));
    const board = element('g', {'data-scene-layer':'board', opacity:landing,
      transform:`translate(0 ${-20 * (1 - landing)})`},floorLayer);
    const shadow = polygon(rail,'#080e16',floorLayer,-11);
    shadow.setAttribute('opacity',landing);
    floorLayer.insertBefore(shadow,board);
    polygon(rail,'url(#bench-rail) #34404a',board);
    const rim = polygon(rail,'none',board);
    rim.setAttribute('stroke','#708598');
    rim.setAttribute('stroke-opacity','.55');
    const surfaces = {dock:'#334338',warehouse:'#293b4d',cell:'#403b46'};
    polygon(deck,surfaces[scene],board);
    texture('floor',point(deck[0]),point(deck[1]),point(deck[3]),board);
    for (const x of [45,145,245,345,445,545,645]) {
      for (const y of [49,360]) {
        const [cx,cy] = point([x,y]);
        element('circle',{cx,cy,r:2,fill:'#becad3','fill-opacity':.75},board);
      }
    }
    const outlineProgress = phase(380, 430);
    const deckOutline = polygon(deck,'none',board);
    for (const [key,value] of Object.entries({stroke:'#75bda8','stroke-opacity':outlineProgress*.62,
      'stroke-width':2,pathLength:1,'stroke-dasharray':1,'stroke-dashoffset':1-outlineProgress})) {
      deckOutline.setAttribute(key,value);
    }
    const grid = element('g', {'data-scene-layer':'grid'},board);
    function gridLine(a,b,start) {
      const progress = easeOut(phase(start, 240));
      if (!progress) return;
      const [x1,y1]=point(a), [x2,y2]=point(b);
      element('line',{x1,y1,x2:x1+(x2-x1)*progress,y2:y1+(y2-y1)*progress,
        stroke:'#c3f5e3','stroke-opacity':.12*progress},grid);
    }
    for (let x=25;x<=650;x+=25) gridLine([x,55],[x,354],470+(x-25)*.39);
    for (let y=55;y<=354;y+=25) gridLine([20,y],[657,y],500+(y-55)*.78);
    for (const [x,y,u,v] of decor) {
      polygon([[x,y],[u,y],[u,v],[x,v]], '#111e2a', board);
      for (let strip=x+5;strip<u-2;strip+=8) {
        polygon([[strip,y],[strip+2,y],[strip+2,v],[strip,v]], '#917c59', board);
      }
    }
    if (practice) {
      const marks = element('g', {'data-scene-layer':'orientation', opacity:phase(740, 250),
        'aria-hidden':'true','pointer-events':'none'},floorLayer);
      for (let x=45;x<=645;x+=50) {
        const [x1,y1]=point([x,55]), [x2,y2]=point([x,60]);
        element('line',{x1,y1,x2,y2,stroke:'#a7cec5','stroke-opacity':.64},marks);
      }
      for (let y=79;y<=329;y+=50) {
        const [x1,y1]=point([20,y]), [x2,y2]=point([25,y]);
        element('line',{x1,y1,x2,y2,stroke:'#a7cec5','stroke-opacity':.64},marks);
      }
      const [ox,oy] = point([340,205]);
      for (const [label,endpoint] of [['X',[357,205]],['Y',[340,222]]]) {
        const [x,y] = point(endpoint);
        const angle = Math.atan2(y-oy,x-ox);
        const x2 = 27+Math.cos(angle)*17, y2 = 378+Math.sin(angle)*17;
        element('line',{x1:27,y1:378,x2,y2,stroke:'#97c9bd','stroke-width':1.5},marks);
        element('text',{x:27+Math.cos(angle)*24,y:381+Math.sin(angle)*23,fill:'#daf5ec',
          class:'bench-axis-label','text-anchor':'middle'},marks).textContent = label;
      }
      element('circle',{cx:27,cy:378,r:2,fill:'#daf5ec'},marks);
    }
    const [cx,cy] = source ?? [], [tx,ty] = target ?? [];
    const fixture = obstacles?.some(({label}) => label === 'Fixture clamp');
    const models = customModels ?? [
      ['camera','Camera',[cx-22,cy-16,cx+22,cy+16],34,['#91c8fc','#3875a6','#245881']],
      fixture
        ? ['target','Marked spot',[tx-28,ty-16,tx+28,ty+16],22,['#98a6b0','#637482','#445563'],'bracket']
        : ['target','Target',[tx-19,ty-16,tx+19,ty+16],22,['#d9ed70','#596c32','#384826']],
      ...obstacles.map(({label,box,kind},i) => [i === 0 ? 'block' : 'block-' + i, label, box, i === 0 ? 48 : 58,
        label === 'Fixture clamp' ? ['#c58f59','#785637','#584637'] :
          i === 0 ? ['#dfaa72','#a67346','#784c32'] : ['#849197','#505f68','#3c4a53'],
        kind ?? (label === 'Fixture clamp' ? 'clamp' : i === 0 ? (label.startsWith('Pallet') ? 'loaded-pallet' : 'carton') : 'rack')]),
      ['mirror','Mirror',[mirror-halfWidth,plane,mirror+halfWidth,plane+12],54,['#c6ffff','#63aab8','#428596']]
    ];
    models.sort((a,b) => {
      const depth = ([,,[x,y,u,v]]) => point([(x+u)/2,(y+v)/2])[1];
      return depth(a) - depth(b);
    });
    const blockers = models.filter(([id]) => id !== 'mirror' && id !== 'camera' && id !== 'target');
    for (const model of models) {
      const [id,label,box,height,palette,kind,selected] = model;
      const blockerIndex = Number(id.split('-')[1] ?? 0);
      const starts = {mirror:900,camera:1170,target:2170};
      const start = starts[id] ?? 1440 + blockerIndex * 500 / Math.max(1, blockers.length - 1);
      const arrival = phase(start, 330);
      if (!arrival) continue;
      const settle = easeOut(arrival);
      const [x,y,u,v] = box;
      const contact = polygon([[x+2,y+4],[u+7,y+4],[u+7,v+6],[x+2,v+6]],'#0d151a66',floorLayer);
      contact.setAttribute('opacity',.3 + .7 * settle);
      const equipment = solid(objectLayer,id,label,box,height,palette,locked,kind,selected,
        customModels && !awaiting ? reflection : undefined);
      if (arrival < 1) {
        equipment.setAttribute('transform',`translate(0 ${-20 * (1 - settle)})`);
        equipment.setAttribute('opacity',Math.min(1, arrival * 2));
        equipment.querySelector('.bench-label')?.setAttribute('opacity',clamp((arrival-.65)*3,0,1));
      }
    }
    if (elapsed !== null || awaiting || !ray.length) return;
    const points = ray.map(p => point(p,22));
    const outline = points.map(p=>p.join(',')).join(' ');
    element('polyline',{points:outline,fill:'none',stroke:clear?'#65ff9c':'#ff4f5f','stroke-opacity':.18,
      'stroke-width':15,'stroke-linecap':'round','stroke-linejoin':'round'},pathLayer);
    element('polyline',{points:outline,fill:'none',stroke:clear?'#65ff9c':'#ff4f5f',
      class:'bench-laser-core','stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round'},pathLayer);
    element('polyline',{points:outline,fill:'none',stroke:'#ffffff',pathLength:100,
      class:'bench-laser-pulse',style:'animation-delay:-'+(performance.now()%1800)+'ms','stroke-width':2,'stroke-linecap':'round'},pathLayer);
    if (ray.length === 3) {
      const [cx,cy] = point(reflection,22);
      element('circle',{cx,cy,r:6,fill:'#f2fbff',stroke:'#1b5e57','stroke-width':2},pathLayer);
    }
    const [x,y] = points.at(-1);
    element('circle',{cx:x,cy:y,r:5,fill:clear?'#65ff9c':'#ff4f5f',stroke:'#0e1724','stroke-width':2},pathLayer);
  }

  function bind(update) {
    function refresh() {
      heading.value = Math.round(view.heading) % 360;
      tilt.value = Math.round(view.tilt);
      document.getElementById('bench-heading-value').value = heading.value + '°';
      document.getElementById('bench-tilt-value').value = tilt.value + '°';
      toggle.setAttribute('aria-pressed',String(view.tilt === 0));
      toggle.textContent = view.tilt === 0 ? '3D view' : '2D view';
      document.getElementById('bench-view-tag').textContent = view.tilt === 0 ? '2D · Top view' : '3D · Orbit view';
      zoomIn.disabled = view.zoom >= 2.4;
      zoomOut.disabled = view.zoom <= .65;
      update();
    }
    refreshView = refresh;
    function zoom(factor) {
      view.zoom = clamp(view.zoom * factor,.65,2.4);
      refresh();
    }
    const pointer = event => new DOMPoint(event.clientX,event.clientY)
      .matrixTransform(svg.getScreenCTM().inverse());
    svg.addEventListener('pointerdown',event => {
      if (!event.isPrimary || event.button !== 0) return;
      cancelAnimationFrame(orbitFrame);
      stopAuto();
      const group = event.target.closest('[data-bench-object]');
      const custom = !orbitMode && !event.shiftKey && group && window.setupBuilder.active && window.setupBuilder.beginDrag(group.dataset.benchObject);
      const mode = orbitMode || event.shiftKey ? 'orbit' : custom ? 'custom' : 'pan';
      drag = {id:event.pointerId, start:pointer(event), mode, custom, view:{...view}};
      svg.setPointerCapture(event.pointerId);
    });
    svg.addEventListener('pointermove',event => {
      if (!drag || drag.id !== event.pointerId) return;
      const p = pointer(event);
      const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
      if (drag.mode === 'custom') {
        const a = point([0,0]), b = point([1,0]), c = point([0,1]);
        const ux = b[0]-a[0], uy = b[1]-a[1], vx = c[0]-a[0], vy = c[1]-a[1];
        const det = ux*vy-uy*vx;
        window.setupBuilder.dragTo(drag.custom, (dx*vy-dy*vx)/det, (dy*ux-dx*uy)/det);
      } else if (drag.mode === 'orbit') {
        view.heading = wrap(drag.view.heading + dx*.55);
        view.tilt = clamp(drag.view.tilt - dy*.35,0,75);
      } else {
        view.x = clamp(drag.view.x + dx,-510,510);
        view.y = clamp(drag.view.y + dy,-300,300);
      }
      refresh();
    });
    for (const name of ['pointerup','pointercancel','lostpointercapture']) {
      svg.addEventListener(name,event => {
        if (drag?.id !== event.pointerId) return;
        if (drag.mode === 'custom') window.setupBuilder.endDrag(drag.custom);
        drag = null;
      });
    }
    heading.addEventListener('input',() => { stopAuto(); cancelAnimationFrame(orbitFrame); view.heading = heading.valueAsNumber; refresh(); });
    tilt.addEventListener('input',() => { stopAuto(); cancelAnimationFrame(orbitFrame); view.tilt = tilt.valueAsNumber; refresh(); });
    toggle.addEventListener('click',() => {
      stopAuto();
      cancelAnimationFrame(orbitFrame);
      if (view.tilt > 0) { lastTilt = view.tilt; view.tilt = 0; }
      else view.tilt = lastTilt;
      refresh();
    });
    orbit.addEventListener('click',() => {
      orbitMode = !orbitMode;
      orbit.setAttribute('aria-pressed',String(orbitMode));
      svg.classList.toggle('orbit-mode',orbitMode);
    });
    zoomIn.addEventListener('click',() => zoom(1.2));
    zoomOut.addEventListener('click',() => zoom(1/1.2));
    document.getElementById('bench-home').addEventListener('click',() => {
      stopAuto();
      cancelAnimationFrame(orbitFrame);
      Object.assign(view,initial,svg.closest('[data-practice-view]') ? {heading:0, tilt:0, zoom:1.16} : {});
      lastTilt = initial.tilt;
      orbitMode = false;
      orbit.setAttribute('aria-pressed','false');
      svg.classList.remove('orbit-mode');
      refresh();
    });
    svg.addEventListener('keydown',event => {
      const offsets = {ArrowUp:[0,-22],ArrowDown:[0,22],ArrowLeft:[-22,0],ArrowRight:[22,0]};
      if (event.key === '+' || event.key === '=' || event.key === '-') {
        event.preventDefault();
        zoom(event.key === '-' ? 1/1.2 : 1.2);
      } else if (Object.hasOwn(offsets,event.key)) {
        if (window.setupBuilder.active && window.setupBuilder.nudge(event.key,event.shiftKey)) {
          event.preventDefault();
          return;
        }
        event.preventDefault();
        const [x,y] = offsets[event.key];
        view.x = clamp(view.x+x,-510,510);
        view.y = clamp(view.y+y,-300,300);
        refresh();
      }
    });
    refresh();
  }

  function bindFullscreen(viewportId, buttonId, labelId = buttonId) {
    const viewport = document.getElementById(viewportId);
    const button = document.getElementById(buttonId);
    const label = document.getElementById(labelId);
    const open = () => document.fullscreenElement === viewport || viewport.classList.contains('bench-fallback-full');
    function refresh() {
      button.setAttribute('aria-pressed', String(open()));
      label.textContent = open() ? 'Exit full screen' : 'Full screen';
    }
    async function close() {
      viewport.classList.remove('bench-fallback-full');
      document.body.classList.remove('bench-fullscreen-scroll-lock');
      if (document.fullscreenElement === viewport) await document.exitFullscreen();
      refresh();
    }
    button.addEventListener('click', async () => {
      if (open()) { await close(); return; }
      try {
        if (!viewport.requestFullscreen) throw Error('Fullscreen unavailable');
        await viewport.requestFullscreen();
      } catch {
        if (!viewport.getClientRects().length) return;
        viewport.classList.add('bench-fallback-full');
        document.body.classList.add('bench-fullscreen-scroll-lock');
        viewport.scrollTop = 0;
      }
      refresh();
    });
    document.addEventListener('fullscreenchange', refresh);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && viewport.classList.contains('bench-fallback-full')) void close();
    });
    addEventListener('hashchange', () => { if (open()) void close(); });
  }

  bindFullscreen('sim-viewport', 'bench-fullscreen', 'fullscreen-label');
  addEventListener('hashchange', () => {
    stopAuto();
    cancelAnimationFrame(orbitFrame);
    assemblyElapsed = null;
  });

  function framePlan(playIntro = false, onReady = () => {}, onHandoff = () => {}) {
    stopAuto();
    cancelAnimationFrame(orbitFrame);
    assemblyElapsed = null;
    const zoom = svg.closest('[data-practice-view]') ? 1.16 : 1;
    Object.assign(view, initial, {heading:0, tilt:0, zoom});
    if (!playIntro || reducedMotion.matches) {
      refreshView();
      onReady();
      return;
    }
    const start = performance.now();
    let lastRender = -Infinity;
    let handingOff = false;
    function step(now) {
      const elapsed = Math.min(now - start, 3500);
      if (elapsed - lastRender >= 30 || elapsed === 3500) {
        const progress = clamp((elapsed - 2500) / 1000, 0, 1);
        const eased = progress * progress * (3 - 2 * progress);
        view.heading = wrap(-13 * (1 - eased));
        view.tilt = 28 * (1 - eased);
        assemblyElapsed = progress < 1 ? elapsed : null;
        refreshView();
        lastRender = elapsed;
      }
      if (!handingOff && elapsed >= 2510) {
        handingOff = true;
        onHandoff();
      }
      if (elapsed < 3500) orbitFrame = requestAnimationFrame(step);
      else onReady();
    }
    step(start);
  }

  function revealOrbit() {
    cancelAnimationFrame(orbitFrame);
    if (reducedMotion.matches || auto.getAttribute('aria-pressed') === 'true') return;
    if (view.tilt > 0) {
      auto.click();
      return;
    }
    const start = performance.now();
    const heading = view.heading;
    function step(now) {
      const progress = clamp((now - start) / 620, 0, 1);
      const eased = 1 - (1 - progress) ** 3;
      view.heading = wrap(heading - 24 * eased);
      view.tilt = initial.tilt * eased;
      refreshView();
      if (progress < 1) orbitFrame = requestAnimationFrame(step);
      else auto.click();
    }
    orbitFrame = requestAnimationFrame(step);
  }

  function practicePreview(trace, scene, difficulty) {
    if (difficulty === 'medium') return preview(trace, scene);

    const blueprint = difficulty === 'hard';
    const ink = blueprint ? '#e2edff' : '#f1f4f6';
    const paper = blueprint ? '#14253b' : '#2d3136';
    const rule = blueprint ? '#314963' : '#50575f';
    const accents = blueprint
      ? {camera:'#a9cbff', target:'#e7dbab', obstacle:'#adbfdb', mirror:'#8be1e9'}
      : {camera:'#9bc3ed', target:'#d2df9f', obstacle:'#d3b291', mirror:'#91ccd3'};
    const plan = document.createElementNS(svg.namespaceURI, 'svg');
    plan.setAttribute('viewBox','0 0 692 344');
    plan.setAttribute('aria-hidden','true');
    plan.setAttribute('focusable','false');
    plan.classList.add('practice-preview', blueprint ? 'repair-blueprint' : 'visibility-plan');
    element('rect',{width:692,height:344,fill:paper},plan);

    // Use the same scale on both axes so the preview preserves the optical layout.
    const x = value => 25 + value;
    const y = value => value - 8;
    const line = (x1,y1,x2,y2,stroke) => element('line',{x1,y1,x2,y2,stroke},plan);
    const label = (text,px,py,color = ink) => {
      element('text',{x:px,y:py,fill:color,'text-anchor':'middle',class:'practice-plan-label'},plan).textContent = text;
    };

    if (!blueprint) element('rect',{x:45,y:36,width:620,height:285,rx:8,fill:'#383e45'},plan);
    for (let n = 20; n <= 640; n += blueprint ? 20 : 40) line(x(n),36,x(n),321,rule);
    for (let n = 44; n <= 329; n += blueprint ? 20 : 40) line(45,y(n),665,y(n),rule);
    element('rect',{x:45,y:36,width:620,height:285,rx:8,fill:'none',stroke:rule,'stroke-width':2},plan);

    for (const {label:objectLabel,box:[left,top,right,bottom]} of trace.obstacles) {
      const attributes = {x:x(left),y:y(top),width:right-left,height:bottom-top,rx:blueprint ? 0 : 5,
        fill:accents.obstacle,'fill-opacity':blueprint ? .15 : .23,stroke:accents.obstacle,'stroke-width':2};
      element('rect',attributes,plan);
      if (blueprint) {
        line(x(left),y(top),x(right),y(bottom),accents.obstacle);
        line(x(left),y(bottom),x(right),y(top),accents.obstacle);
      }
      label(objectLabel,x((left+right)/2),y(bottom)+24);
    }

    const [cx,cy] = trace.source;
    element('rect',{x:x(cx)-21,y:y(cy)-15,width:42,height:29,rx:6,fill:accents.camera},plan);
    element('circle',{cx:x(cx),cy:y(cy),r:6,fill:paper},plan);
    label('Camera',x(cx),y(cy)-25);

    const [tx,ty] = trace.target;
    element('circle',{cx:x(tx),cy:y(ty),r:13,fill:'none',stroke:accents.target,'stroke-width':2},plan);
    element('circle',{cx:x(tx),cy:y(ty),r:4,fill:accents.target},plan);
    label('Target',x(tx),y(ty)-23);

    const left = x(trace.mirror-trace.halfWidth);
    const right = x(trace.mirror+trace.halfWidth);
    const plane = y(trace.plane);
    const mirror = line(left,plane,right,plane,accents.mirror);
    mirror.setAttribute('stroke-width','6');
    if (blueprint) {
      // Mark the limits of the reflecting face to make the finite span clear.
      line(left,plane-11,left,plane+11,accents.mirror);
      line(right,plane-11,right,plane+11,accents.mirror);
    }
    label('Mirror',(left+right)/2,plane-15);
    return plan;
  }

  function previewSurface(trace, scene, ray = []) {
    const image = document.createElementNS(svg.namespaceURI, 'svg');
    image.setAttribute('viewBox','34 26 692 344');
    image.setAttribute('aria-hidden','true');
    image.setAttribute('focusable','false');
    image.classList.add('practice-preview');
    const layers = {
      floor:element('g',{},image),
      objects:element('g',{},image),
      path:element('g',{},image),
    };

    function render(position) {
      const previous = {...view};
      try {
        Object.assign(view,initial,position);
        draw({...trace,ray,awaiting:ray.length === 0,locked:true,scene,decor:[]},layers);
      } finally {
        Object.assign(view,previous);
      }
    }
    return {image,render};
  }

  function preview(trace, scene, ray = []) {
    const surface = previewSurface(trace,scene,ray);
    surface.render(ray.length
      ? {heading:0,tilt:0,zoom:1.08}
      : {heading:344,tilt:45,zoom:1.04});
    return surface.image;
  }

  window.opticsBench = {draw, bind, framePlan, revealOrbit, preview, practicePreview, previewSurface};
})();
