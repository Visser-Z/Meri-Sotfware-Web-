// The vertical AI model: your systems at the bottom, the planning side at the top, and the AI layer in between.
// Renders into <div data-layer-model>. Visitors pick a department to see what it does, and link it to build
// their layer (the site prices per department). Wires are drawn between the real boxes, so the layout can
// reflow freely at any width. Packets stop when the model is off screen or the visitor prefers less motion.
(() => {
  const root = document.querySelector('[data-layer-model]');
  if (!root) return;

  const SYSTEMS = [
    { id: 'mail', name: 'Email & WhatsApp', sub: 'Orders, queries, PDFs' },
    { id: 'acc', name: 'Accounting', sub: 'Sage, Xero, Pastel' },
    { id: 'erp', name: 'ERP & stock', sub: 'Business Central, Odoo' },
    { id: 'files', name: 'Excel & files', sub: 'Sheets, scans, job cards' },
    { id: 'fleet', name: 'Fleet & weighbridge', sub: 'Trackers and tickets' },
    { id: 'bank', name: 'Bank & portals', sub: 'Statements, market reports' },
  ];
  const PLANS = [
    { id: 'brief', name: 'Morning brief', sub: 'Ready by 07:00' },
    { id: 'plan', name: 'Weekly plan', sub: 'Capacity and priorities' },
    { id: 'cash', name: 'Cash & forecast', sub: 'What comes in and goes out' },
    { id: 'ok', name: 'Your approvals', sub: 'Nothing goes out without a yes' },
  ];
  const DEPTS = [
    {
      id: 'ops', name: 'Operations', from: ['mail', 'erp', 'files'], to: ['brief', 'plan', 'ok'],
      summary: 'Knows every job from order to done, and spots what is slipping before your customer does.',
      reads: 'Job cards, orders, delivery notes and stock levels.',
      does: 'Tracks every job, matches deliveries to orders and flags what is late or short.',
      tells: 'What is on, what is late and what is at risk this week.',
      ok: 'Changes to the schedule and anything sent to a customer.',
      events: ['Job 2193 closed, delivery note matched', 'Order 88 short by 2 pallets, flagged'],
    },
    {
      id: 'log', name: 'Logistics', from: ['fleet', 'files', 'mail'], to: ['plan', 'cash', 'ok'],
      summary: 'Reconciles every load across the docket, the weighbridge ticket and the fleet record.',
      reads: 'Trip sheets, weighbridge tickets and tracker data.',
      does: 'Matches tonnage across all three, flags the gaps and makes sure every load gets invoiced.',
      tells: 'Cost per load, truck use and loads not yet billed.',
      ok: 'Credit notes and anything that changes a customer invoice.',
      events: ['Load 4471: docket and ticket agree at 34.2 t', 'Truck 12 idle for 2 days, flagged'],
    },
    {
      id: 'fin', name: 'Finance', from: ['acc', 'bank', 'mail'], to: ['brief', 'cash', 'ok'],
      summary: 'Captures, matches and chases, so the books are right before your day starts.',
      reads: 'Invoices, bank statements and your accounting system.',
      does: 'Captures invoices, matches every payment and chases what is late, in your name.',
      tells: 'Cash position, who owes what, and margin per customer.',
      ok: 'Reminders to customers and anything posted to the books.',
      events: ['12 payments matched to their invoices', '3 overdue reminders drafted for your OK'],
    },
    {
      id: 'sales', name: 'Sales', from: ['mail', 'acc', 'files'], to: ['plan', 'cash', 'ok'],
      summary: 'Turns enquiries into quotes with your own prices and rules, then follows up.',
      reads: 'Enquiries on email and WhatsApp, your price lists and past quotes.',
      does: 'Drafts quotes, logs every enquiry and follows up after 2, 7 and 14 days.',
      tells: 'Pipeline, win rate and the work to expect next month.',
      ok: 'Every quote before it goes to a customer.',
      events: ['Quote 311 drafted from your rate card', '4 quotes followed up, 1 accepted'],
    },
    {
      id: 'proc', name: 'Procurement', from: ['erp', 'acc', 'mail'], to: ['plan', 'cash', 'ok'],
      summary: 'Checks what you are charged against what arrived and what you agreed.',
      reads: 'Supplier invoices, stock levels and price lists.',
      does: 'Matches supplier invoices to deliveries and agreed rates, and flags what to reorder.',
      tells: 'Stock cover, supplier price creep and what to order next.',
      ok: 'Purchase orders and disputes with suppliers.',
      events: ['Supplier invoice 7731 is 6% over the agreed rate', 'Diesel cover down to 4 days, order drafted'],
    },
    {
      id: 'comp', name: 'Compliance', from: ['files', 'mail'], to: ['brief', 'plan', 'ok'],
      summary: 'Builds the files and packs that eat a day per job, and watches every expiry date.',
      reads: 'Job details, certificates, licences and inspection records.',
      does: 'Builds safety files and compliance packs from the job details, and tracks expiry dates.',
      tells: 'What expires this month and how ready you are for an audit.',
      ok: 'Every file is signed off by a person.',
      events: ['Safety file for job 518 ready to sign', '2 driver permits expire this month'],
    },
  ];

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const linked = new Set(['ops', 'fin']);
  let selected = 'ops';
  let touched = false; // the auto tour stops for good once the visitor picks something

  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const node = (item, className) => {
    const box = make('div', `vx__node ${className}`);
    box.dataset.id = item.id;
    box.append(make('b', '', item.name), make('span', '', item.sub));
    return box;
  };

  // Build the stage
  root.textContent = '';
  root.classList.add('vx');
  const stage = make('div', 'vx__stage');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'vx__wires');
  svg.setAttribute('aria-hidden', 'true');
  const wireGroup = document.createElementNS(svg.namespaceURI, 'g');
  const packetGroup = document.createElementNS(svg.namespaceURI, 'g');
  packetGroup.setAttribute('class', 'vx__packets');
  svg.append(wireGroup, packetGroup);

  const planRow = make('div', 'vx__row vx__row--plan');
  planRow.append(make('p', 'vx__tag', 'Planning side · owner and management'));
  const planNodes = make('div', 'vx__nodes');
  PLANS.forEach((plan) => planNodes.append(node(plan, 'vx__node--plan')));
  planRow.append(planNodes);

  const layer = make('div', 'vx__layer');
  const core = make('div', 'vx__core');
  const coreText = make('div', 'vx__coretext');
  coreText.append(make('b', '', 'Your vertical AI'), make('span', '', 'Trained on your prices, rules, customers and history'));
  const ticker = make('p', 'vx__ticker');
  ticker.setAttribute('aria-hidden', 'true');
  core.append(make('span', 'vx__pulse'), coreText, ticker);
  const deptGrid = make('div', 'vx__depts');
  deptGrid.setAttribute('role', 'group');
  deptGrid.setAttribute('aria-label', 'Departments');
  const deptButtons = {};
  DEPTS.forEach((dept, i) => {
    const button = make('button', 'vx__dept');
    button.type = 'button';
    button.dataset.id = dept.id;
    button.append(make('span', 'vx__code', `0${i + 1}`), make('b', '', dept.name), make('span', 'vx__state'));
    button.addEventListener('click', () => { touched = true; select(dept.id); });
    deptButtons[dept.id] = button;
    deptGrid.append(button);
  });
  layer.append(make('p', 'vx__tag vx__tag--layer', 'The AI layer · one department at a time'), core, deptGrid);

  const sysRow = make('div', 'vx__row vx__row--sys');
  const sysNodes = make('div', 'vx__nodes');
  SYSTEMS.forEach((sys) => sysNodes.append(node(sys, 'vx__node--sys')));
  sysRow.append(sysNodes, make('p', 'vx__tag', 'Operations side · the systems you already use'));

  stage.append(svg, planRow, layer, sysRow);

  const detail = make('aside', 'vx__detail');
  detail.setAttribute('aria-live', 'polite');
  root.append(stage, detail);

  // One wire per link: systems feed a department, a department reports to the planning side
  const find = (selector, id) => stage.querySelector(`${selector}[data-id="${id}"]`);
  const wires = [];
  DEPTS.forEach((dept) => {
    dept.from.forEach((id) => wires.push({ dept: dept.id, kind: 'in', a: find('.vx__node--sys', id), b: deptButtons[dept.id] }));
    dept.to.forEach((id) => wires.push({ dept: dept.id, kind: 'out', a: deptButtons[dept.id], b: find('.vx__node--plan', id) }));
  });
  wires.forEach((wire, i) => {
    wire.path = document.createElementNS(svg.namespaceURI, 'path');
    wire.path.setAttribute('class', 'vx__wire');
    wireGroup.append(wire.path);
    // Data travels up; on the planning wires a second packet brings the plan back down
    wire.packets = [0, 1].map((n) => {
      const dot = document.createElementNS(svg.namespaceURI, 'circle');
      dot.setAttribute('r', wire.kind === 'out' && n === 1 ? '2.4' : '3');
      dot.setAttribute('class', wire.kind === 'out' && n === 1 ? 'vx__dot vx__dot--down' : 'vx__dot');
      packetGroup.append(dot);
      return dot;
    });
    wire.offset = (i * 0.137) % 1;
    wire.cycle = wire.kind === 'in' ? 2400 : 3000;
  });

  // Spread wires that share a box, so they don't land on one point
  const ports = new Map();
  wires.forEach((wire) => {
    [[wire.a, 'top'], [wire.b, 'bottom']].forEach(([box, side]) => {
      const key = box.dataset.id + side;
      if (!ports.has(key)) ports.set(key, []);
      ports.get(key).push(wire);
    });
  });
  const spread = (box, side, wire) => {
    const list = ports.get(box.dataset.id + side);
    return (list.indexOf(wire) - (list.length - 1) / 2) * Math.min(9, box.offsetWidth / (list.length + 2));
  };

  const layout = () => {
    const frame = stage.getBoundingClientRect();
    const { top: layerTop, bottom: layerBottom } = layer.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${frame.width} ${frame.height}`);
    wires.forEach((wire) => {
      const a = wire.a.getBoundingClientRect();
      const b = wire.b.getBoundingClientRect();
      const x1 = a.left + a.width / 2 - frame.left + spread(wire.a, 'top', wire);
      // Wires stop at the layer's edges, so they never cross the core or a second row of departments
      const y1 = (wire.kind === 'out' ? layerTop : a.top) - frame.top;
      const x2 = b.left + b.width / 2 - frame.left + spread(wire.b, 'bottom', wire);
      const y2 = (wire.kind === 'in' ? layerBottom : b.bottom) - frame.top;
      const mid = (y1 + y2) / 2;
      wire.path.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)} C${x1.toFixed(1)} ${mid.toFixed(1)} ${x2.toFixed(1)} ${mid.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      wire.length = wire.path.getTotalLength();
    });
  };

  const renderDetail = () => {
    const dept = DEPTS.find((d) => d.id === selected);
    const index = DEPTS.indexOf(dept) + 1;
    const isLinked = linked.has(dept.id);
    detail.textContent = '';
    detail.append(make('p', 'vx__kicker', `Department 0${index} · ${isLinked ? 'Linked' : 'Not linked yet'}`));
    detail.append(make('h3', '', dept.name));
    detail.append(make('p', 'vx__summary', dept.summary));
    const list = make('dl', 'vx__facts');
    [['Reads from your systems', dept.reads], ['What it does', dept.does], ['What planning gets', dept.tells], ['Waits for your OK', dept.ok]]
      .forEach(([term, text]) => list.append(make('dt', '', term), make('dd', '', text)));
    detail.append(list);
    const toggle = make('button', `btn ${isLinked ? 'vx__unlink' : 'btn--teal'}`, isLinked ? `Unlink ${dept.name}` : `Link ${dept.name} to your layer`);
    toggle.type = 'button';
    toggle.addEventListener('click', () => {
      touched = true;
      if (linked.has(dept.id)) linked.delete(dept.id); else linked.add(dept.id);
      update();
      detail.querySelector('button').focus();
    });
    detail.append(toggle);
    const count = linked.size;
    detail.append(make('p', 'vx__count', count
      ? `Your layer: ${count} of ${DEPTS.length} departments linked. Priced per department.`
      : 'No departments linked yet. Each one is priced on its own.'));
  };

  const update = () => {
    DEPTS.forEach((dept) => {
      const button = deptButtons[dept.id];
      button.classList.toggle('is-linked', linked.has(dept.id));
      button.setAttribute('aria-pressed', String(dept.id === selected));
      button.querySelector('.vx__state').textContent = linked.has(dept.id) ? 'Linked' : 'Not linked';
    });
    const focus = DEPTS.find((d) => d.id === selected);
    stage.querySelectorAll('.vx__node').forEach((box) => {
      box.classList.toggle('is-hot', focus.from.includes(box.dataset.id) || focus.to.includes(box.dataset.id));
    });
    wires.forEach((wire) => {
      wire.live = linked.has(wire.dept);
      wire.focus = wire.dept === selected;
      wire.path.classList.toggle('is-live', wire.live);
      wire.path.classList.toggle('is-focus', wire.focus);
      if (!wire.live && !wire.focus) wire.packets.forEach((dot) => dot.setAttribute('opacity', '0'));
    });
    layer.classList.toggle('is-empty', linked.size === 0);
    renderDetail();
    if (still) placeStill();
  };

  const select = (id) => { selected = id; update(); };

  // Reduced motion: one packet resting part way along each live wire, nothing moving
  const placeStill = () => {
    wires.forEach((wire) => {
      wire.packets.forEach((dot, n) => {
        if (n === 1 || !(wire.live || wire.focus)) { dot.setAttribute('opacity', '0'); return; }
        const point = wire.path.getPointAtLength(wire.length * 0.55);
        dot.setAttribute('cx', point.x); dot.setAttribute('cy', point.y); dot.setAttribute('opacity', '1');
      });
    });
  };

  const frame = (time) => {
    wires.forEach((wire) => {
      if (!(wire.live || wire.focus) || !wire.length) return;
      wire.packets.forEach((dot, n) => {
        let p = (time / wire.cycle + wire.offset + n * 0.5) % 1;
        if (wire.kind === 'out' && n === 1) p = 1 - p;
        const point = wire.path.getPointAtLength(wire.length * p);
        dot.setAttribute('cx', point.x.toFixed(1));
        dot.setAttribute('cy', point.y.toFixed(1));
        // Fade in and out at the ends so packets seem to come out of and go into the boxes
        dot.setAttribute('opacity', Math.min(1, p * 6, (1 - p) * 6).toFixed(2));
      });
    });
  };

  // The ticker shows what linked departments are doing, as a sample
  let tick = 0;
  const showTick = () => {
    const feed = DEPTS.filter((d) => linked.has(d.id)).flatMap((d) => d.events.map((e) => `${d.name} · ${e}`));
    ticker.textContent = feed.length ? feed[tick % feed.length] : 'Link a department to see it work';
    ticker.classList.remove('is-new');
    void ticker.offsetWidth; // restart the fade for each new line
    ticker.classList.add('is-new');
    tick += 1;
  };

  let visible = false;
  let lastTour = 0;
  let lastTick = 0;
  const loop = (time) => {
    if (!visible) return;
    frame(time);
    if (time - lastTick > 2600) { showTick(); lastTick = time; }
    // Until the visitor picks something, walk through the departments on its own
    if (!touched && time - lastTour > 5200) {
      if (lastTour) select(DEPTS[(DEPTS.findIndex((d) => d.id === selected) + 1) % DEPTS.length].id);
      lastTour = time;
    }
    requestAnimationFrame(loop);
  };

  layout();
  update();
  showTick();
  // Re-measure when the boxes move: window resizes, fonts arriving, the detail panel changing height
  if ('ResizeObserver' in window) new ResizeObserver(() => { layout(); if (still) placeStill(); }).observe(stage);
  else window.addEventListener('resize', layout);

  if (!still && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      const was = visible;
      visible = entry.isIntersecting;
      if (visible && !was) requestAnimationFrame(loop);
    }).observe(root);
  }
})();
