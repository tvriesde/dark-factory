(() => {
  "use strict";

  const AGENTS = {
    triage: { name: "Triage", role: "Coordinator", short: "TR", color: "#fd8ea1" },
    "business-analyst": { name: "Business Analyst", role: "Requirements", short: "BA", color: "#7dd3fc" },
    ux: { name: "UX Designer", role: "Design", short: "UX", color: "#c4b5fd" },
    "product-manager": { name: "Product Manager", role: "Scope & ship", short: "PM", color: "#fcd34d" },
    architecture: { name: "Architect", role: "Technical plan", short: "AR", color: "#5eead4" },
    developer: { name: "Developer", role: "Build", short: "DV", color: "#86efac" },
    tester: { name: "Tester", role: "Verify", short: "QA", color: "#fdba74" },
    deployment: { name: "Deployment", role: "Publish", short: "DP", color: "#a5b4fc" },
    maintainer: { name: "Maintainer", role: "Human reviewer", short: "MT", color: "#e2e8f0" },
  };
  const SPECIALISTS = ["business-analyst", "ux", "product-manager", "architecture", "developer", "tester", "deployment"];
  const TYPE_LABELS = {
    start: "Session started", handoff: "Handoff", reply: "Reports back", summary: "Summary",
    decision: "Decision", blocked: "Blocked", end: "Session ended",
  };
  const GOOD = new Set(["ship", "pass", "ready", "done", "success", "pr-opened", "approved"]);
  const BAD = new Set(["blocked", "fail", "failed", "rejected"]);
  const NS = "http://www.w3.org/2000/svg";
  const CENTER = { x: 320, y: 280 };
  const RADIUS = 212;
  const NODE_R = 34;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const $ = (id) => document.getElementById(id);
  const meta = (agent) => AGENTS[agent] || { name: agent, role: "", short: "?", color: "#94a3b8" };

  function el(tag, attrs = {}, text) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function svg(tag, attrs = {}, text) {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function outcomeClass(outcome) {
    const value = String(outcome || "").toLowerCase();
    if (GOOD.has(value)) return "badge good";
    if (BAD.has(value)) return "badge bad";
    return "badge warn";
  }

  function parseTime(ts) { return ts ? new Date(ts).getTime() : NaN; }

  function formatDate(ts) {
    return new Date(ts).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  }

  function stamp(entry, index) {
    const origin = parseTime(state.entries[0].ts);
    const at = parseTime(entry.ts);
    return Number.isFinite(origin) && Number.isFinite(at) ? formatOffset(at - origin) : `#${index + 1}`;
  }

  function formatDuration(ms) {
    if (!Number.isFinite(ms) || ms < 0) return "—";
    const minutes = Math.round(ms / 60000);
    if (minutes < 1) return `${Math.round(ms / 1000)}s`;
    if (minutes < 60) return `${minutes} min`;
    return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
  }

  function formatOffset(ms) {
    const total = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h ? `+${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `+${m}:${String(s).padStart(2, "0")}`;
  }

  function truncate(text, max) {
    return text.length > max ? `${text.slice(0, Math.max(1, max - 1)).trimEnd()}…` : text;
  }

  function focusing() {
    return state.playing || (state.step > 0 && state.step < state.entries.length);
  }

  function isMessage(entry) {
    return Boolean(entry.to) && entry.to !== entry.agent;
  }

  const data = JSON.parse($("session-data").textContent);
  const sessions = [...data.sessions].sort((a, b) => b.issue - a.issue);

  const state = {
    session: null, entries: [], step: 0, playing: false, timer: 0,
    filter: null, speed: 1, nodes: new Map(), edges: new Map(), rows: [], items: [], cards: new Map(),
  };

  // ---------- Session selection ----------

  function sessionLabel(session) {
    const start = session.entries[0];
    const name = `Issue #${session.issue}`;
    return start.ts ? `${name} · ${formatDate(start.ts)}` : `${name}${start.title ? ` · ${truncate(start.title, 40)}` : ""}`;
  }

  function populatePicker() {
    const select = $("session-select");
    for (const session of sessions) select.append(el("option", { value: session.id }, sessionLabel(session)));
    select.addEventListener("change", () => {
      history.replaceState(null, "", `#${select.value}`);
      loadSession(select.value);
    });
  }

  function loadSession(id) {
    stop();
    state.session = sessions.find((s) => s.id === id) || sessions[0];
    state.entries = state.session.entries;
    state.filter = null;
    $("session-select").value = state.session.id;
    renderHeader();
    renderGraph();
    renderLog();
    renderSummaries();
    renderTimeline();
    setStep(state.entries.length, { animate: false });
  }

  // ---------- Header ----------

  function renderHeader() {
    const entries = state.entries;
    const start = entries[0];
    $("session-title").textContent = [`Issue #${state.session.issue}`, start.title || start.text]
      .filter(Boolean).join(" · ");

    const participants = new Set();
    entries.forEach((e) => { participants.add(e.agent); if (e.to) participants.add(e.to); });
    const handoffs = entries.filter((e) => e.type === "handoff").length;
    const end = [...entries].reverse().find((e) => e.type === "end");
    const decision = [...entries].reverse().find((e) => e.outcome);
    const outcome = (end && end.outcome) || (decision && decision.outcome);
    const duration = parseTime(entries[entries.length - 1].ts) - parseTime(start.ts);

    const stats = $("stats");
    stats.replaceChildren();
    const add = (label, value, badge) => {
      const li = el("li", {}, label);
      li.append(badge ? el("span", { class: outcomeClass(value) }, value) : el("strong", {}, value));
      if (badge) li.lastChild.style.marginLeft = "0.4rem";
      stats.append(li);
    };
    if (start.ts) add("Started", formatDate(start.ts));
    if (Number.isFinite(duration)) add("Duration", formatDuration(duration));
    add("Agents", String(participants.size));
    add("Handoffs", String(handoffs));
    add("Messages", String(entries.length));
    if (outcome) add("Outcome", outcome, true);
  }

  // ---------- Network graph ----------

  function ringAgents() {
    const ring = [...SPECIALISTS];
    if (state.entries.some((e) => e.agent === "maintainer" || e.to === "maintainer")) ring.push("maintainer");
    return ring;
  }

  function nodePosition(agent, ring) {
    if (agent === "triage") return CENTER;
    const index = ring.indexOf(agent);
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / ring.length;
    return { x: CENTER.x + RADIUS * Math.cos(angle), y: CENTER.y + RADIUS * Math.sin(angle) };
  }

  function edgePath(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    // Bend each direction to its own side so A→B and B→A stay distinguishable.
    const bend = 30;
    const cx = (a.x + b.x) / 2 - uy * bend;
    const cy = (a.y + b.y) / 2 + ux * bend;
    const start = towards(a, { x: cx, y: cy }, NODE_R + 4);
    const end = towards(b, { x: cx, y: cy }, NODE_R + 8);
    return `M${start.x.toFixed(1)} ${start.y.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  }

  function towards(from, to, distance) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    return { x: from.x + (dx / length) * distance, y: from.y + (dy / length) * distance };
  }

  function arrowMarkers(defs, prefix) {
    for (const [agent, info] of Object.entries(AGENTS)) {
      const marker = svg("marker", {
        id: `${prefix}-${agent}`, viewBox: "0 0 10 10", refX: "7", refY: "5",
        markerWidth: "11", markerHeight: "11", markerUnits: "userSpaceOnUse", orient: "auto-start-reverse",
      });
      marker.append(svg("path", { d: "M0 0 L10 5 L0 10 z", fill: info.color }));
      defs.append(marker);
    }
  }

  function renderGraph() {
    const graph = $("graph");
    graph.replaceChildren();
    state.nodes.clear();
    state.edges.clear();
    const ring = ringAgents();
    const all = ["triage", ...ring];

    const defs = svg("defs");
    arrowMarkers(defs, "g");
    for (const agent of all) {
      const gradient = svg("radialGradient", { id: `glow-${agent}` });
      gradient.append(svg("stop", { offset: "0%", "stop-color": meta(agent).color, "stop-opacity": "0.55" }));
      gradient.append(svg("stop", { offset: "100%", "stop-color": meta(agent).color, "stop-opacity": "0" }));
      defs.append(gradient);
    }
    graph.append(defs);
    graph.append(svg("circle", { class: "ring", cx: CENTER.x, cy: CENTER.y, r: RADIUS }));

    const edgeLayer = svg("g");
    graph.append(edgeLayer);
    state.entries.forEach((entry, index) => {
      if (!isMessage(entry) || !all.includes(entry.agent) || !all.includes(entry.to)) return;
      const key = `${entry.agent}>${entry.to}`;
      if (!state.edges.has(key)) {
        const path = svg("path", {
          class: "edge", d: edgePath(nodePosition(entry.agent, ring), nodePosition(entry.to, ring)),
          stroke: meta(entry.agent).color, color: meta(entry.agent).color, "marker-end": `url(#g-${entry.agent})`,
        });
        edgeLayer.append(path);
        state.edges.set(key, { path, indexes: [] });
      }
      state.edges.get(key).indexes.push(index);
    });

    state.packetLayer = svg("g");
    graph.append(state.packetLayer);

    for (const agent of all) {
      const info = meta(agent);
      const { x, y } = nodePosition(agent, ring);
      const group = svg("g", { class: "node", tabindex: "0", role: "button", transform: `translate(${x} ${y})` });
      group.append(svg("circle", { class: "halo", r: NODE_R + 22, fill: `url(#glow-${agent})` }));
      group.append(svg("circle", { class: "disc", r: agent === "triage" ? NODE_R + 6 : NODE_R, stroke: info.color }));
      group.append(svg("text", { class: "initials", fill: info.color }, info.short));
      const labelY = (agent === "triage" ? NODE_R + 6 : NODE_R) + 18;
      group.append(svg("text", { class: "name", y: labelY }, info.name));
      group.append(svg("text", { class: "role", y: labelY + 14 }, info.role));
      const badge = svg("g", { transform: `translate(${NODE_R - 6} ${-NODE_R + 6})` });
      badge.append(svg("circle", { r: 11, fill: info.color }));
      const count = svg("text", { class: "count" }, "0");
      badge.append(count);
      group.append(badge);
      group.addEventListener("click", () => toggleFilter(agent));
      group.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggleFilter(agent); }
      });
      graph.append(group);
      state.nodes.set(agent, { group, count, badge });
    }
  }

  function updateGraph(step) {
    const sent = new Map();
    const seen = new Set();
    for (let i = 0; i < step; i++) {
      const entry = state.entries[i];
      sent.set(entry.agent, (sent.get(entry.agent) || 0) + 1);
      seen.add(entry.agent);
      if (entry.to) seen.add(entry.to);
    }
    const current = state.entries[step - 1];
    for (const [agent, node] of state.nodes) {
      const count = sent.get(agent) || 0;
      const active = Boolean(current) && focusing() && (current.agent === agent || current.to === agent);
      node.group.classList.toggle("idle", !seen.has(agent));
      node.group.classList.toggle("active", active);
      node.group.classList.toggle("selected", state.filter === agent);
      node.count.textContent = String(count);
      node.badge.style.display = count ? "" : "none";
      const info = meta(agent);
      node.group.setAttribute("aria-label",
        `${info.name}, ${info.role}. ${count} log entries. ${state.filter === agent ? "Showing only this agent; select to show all." : "Select to filter the log."}`);
      node.group.setAttribute("aria-pressed", String(state.filter === agent));
    }
    for (const [key, edge] of state.edges) {
      const traversed = edge.indexes.filter((i) => i < step).length;
      edge.path.classList.toggle("hidden", traversed === 0);
      edge.path.classList.toggle("active", Boolean(current) && focusing() && key === `${current.agent}>${current.to}`);
      edge.path.setAttribute("stroke-width", String(1.6 + Math.min(traversed, 6) * 0.9));
    }
  }

  function sendPacket(entry, duration) {
    if (reduceMotion || !isMessage(entry)) return;
    const edge = state.edges.get(`${entry.agent}>${entry.to}`);
    if (!edge) return;
    const color = meta(entry.agent).color;
    const packet = svg("circle", { class: "packet", r: 7, fill: color, color });
    state.packetLayer.append(packet);
    const length = edge.path.getTotalLength();
    const started = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - started) / duration);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const point = edge.path.getPointAtLength(eased * length);
      packet.setAttribute("cx", point.x);
      packet.setAttribute("cy", point.y);
      if (t < 1) requestAnimationFrame(frame);
      else packet.remove();
    };
    requestAnimationFrame(frame);
  }

  // ---------- Session log ----------

  function renderLog() {
    const log = $("log");
    log.replaceChildren();
    state.items = state.entries.map((entry, index) => {
      const info = meta(entry.agent);
      const item = el("li", { class: `entry type-${entry.type}` });
      item.style.setProperty("--c", info.color);
      const head = el("div", { class: "entry-head" });
      head.append(el("span", { class: "from" }, info.name));
      if (isMessage(entry)) {
        head.append(el("span", { class: "arrow", "aria-label": "to" }, "→"));
        const to = el("span", { class: "to" }, meta(entry.to).name);
        to.style.color = meta(entry.to).color;
        head.append(to);
      }
      head.append(el("span", { class: "badge" }, TYPE_LABELS[entry.type] || entry.type));
      if (entry.outcome) head.append(el("span", { class: outcomeClass(entry.outcome) }, entry.outcome));
      if (entry.recordedBy && entry.recordedBy !== entry.agent) {
        head.append(el("span", { class: "proxy" }, `recorded by ${meta(entry.recordedBy).name}`));
      }
      head.append(entry.ts
        ? el("time", { datetime: entry.ts, title: formatDate(entry.ts) }, stamp(entry, index))
        : el("span", { class: "step" }, stamp(entry, index)));
      item.append(head, el("p", {}, entry.text));
      item.addEventListener("click", () => { stop(); setStep(index + 1, { animate: false }); });
      log.append(item);
      return item;
    });
  }

  function updateLog(step, scroll) {
    state.items.forEach((item, index) => {
      const entry = state.entries[index];
      item.classList.toggle("future", index >= step);
      item.classList.toggle("current", index === step - 1 && focusing());
      item.classList.toggle("filtered", Boolean(state.filter) && entry.agent !== state.filter && entry.to !== state.filter);
    });
    const current = state.items[step - 1];
    if (scroll && current && !current.classList.contains("filtered")) {
      const log = $("log");
      const top = current.offsetTop + current.offsetHeight - log.clientHeight + 8;
      log.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? "auto" : "smooth" });
    }
  }

  function toggleFilter(agent) {
    state.filter = state.filter === agent ? null : agent;
    $("clear-filter").hidden = !state.filter;
    $("clear-filter").textContent = state.filter ? `Showing ${meta(state.filter).name} · show all` : "Show all agents";
    updateGraph(state.step);
    updateLog(state.step, false);
  }

  // ---------- Agent summaries ----------

  function renderSummaries() {
    const container = $("summaries");
    container.replaceChildren();
    state.cards.clear();
    const order = ["triage", ...ringAgents()];
    for (const agent of order) {
      const info = meta(agent);
      const card = el("article", { class: "agent-card" });
      card.style.setProperty("--c", info.color);
      const header = el("header");
      header.append(el("span", { class: "avatar", "aria-hidden": "true" }, info.short));
      const titles = el("div");
      titles.append(el("h3", {}, info.name), el("p", { class: "role" }, info.role));
      header.append(titles);
      const badge = el("span", { class: "badge" });
      header.append(badge);
      const text = el("p", { class: "text" });
      const metaLine = el("p", { class: "meta" });
      card.append(header, text, metaLine);
      container.append(card);
      state.cards.set(agent, { card, badge, text, metaLine });
    }
  }

  function updateSummaries(step) {
    const complete = step >= state.entries.length;
    for (const [agent, parts] of state.cards) {
      const revealed = state.entries.slice(0, step);
      const own = revealed.filter((e) => e.agent === agent);
      const inbound = revealed.filter((e) => e.to === agent);
      const everInvolved = state.entries.some((e) => e.agent === agent || e.to === agent);
      const summaries = own.filter((e) => e.type === "summary");
      const lastOutcome = [...own].reverse().find((e) => e.outcome);
      const fallback = [...own].reverse().find((e) => ["decision", "blocked", "end"].includes(e.type))
        || [...own].reverse().find((e) => e.type === "reply");
      parts.card.classList.toggle("pending", own.length === 0 && inbound.length === 0);
      if (summaries.length) parts.text.textContent = summaries[summaries.length - 1].text;
      else if (fallback) parts.text.textContent = fallback.text;
      else if (inbound.length && !own.length) parts.text.textContent = `Received: ${inbound[inbound.length - 1].text}`;
      else if (!everInvolved) parts.text.textContent = "Not involved in this session.";
      else parts.text.textContent = complete ? "No summary recorded." : "Waiting for a turn…";
      parts.badge.hidden = !lastOutcome;
      if (lastOutcome) {
        parts.badge.className = outcomeClass(lastOutcome.outcome);
        parts.badge.textContent = lastOutcome.outcome;
      }
      parts.metaLine.textContent = everInvolved ? `${own.length} sent · ${inbound.length} received` : "";
    }
  }

  // ---------- Sequence timeline ----------

  function renderTimeline() {
    const timeline = $("timeline");
    timeline.replaceChildren();
    const involved = new Set();
    state.entries.forEach((e) => { involved.add(e.agent); if (e.to) involved.add(e.to); });
    const lanes = ["triage", ...SPECIALISTS, "maintainer"].filter((a) => involved.has(a));
    for (const agent of involved) if (!lanes.includes(agent)) lanes.push(agent);
    const gutter = 64;
    const laneWidth = 128;
    const headerHeight = 64;
    const rowHeight = 36;
    const width = gutter + lanes.length * laneWidth + 16;
    const height = headerHeight + state.entries.length * rowHeight + 16;
    timeline.setAttribute("viewBox", `0 0 ${width} ${height}`);
    timeline.style.minWidth = `${Math.min(width, 1100)}px`;
    const laneX = (agent) => gutter + lanes.indexOf(agent) * laneWidth + laneWidth / 2;

    const defs = svg("defs");
    arrowMarkers(defs, "t");
    timeline.append(defs);

    for (const agent of lanes) {
      const x = laneX(agent);
      const info = meta(agent);
      timeline.append(svg("line", { class: "lane-line", x1: x, x2: x, y1: headerHeight - 6, y2: height - 8 }));
      timeline.append(svg("circle", { cx: x, cy: 20, r: 14, fill: info.color, opacity: "0.9" }));
      timeline.append(svg("text", { x, y: 24, "text-anchor": "middle", "font-size": "10", "font-weight": "800", fill: "#0d1017" }, info.short));
      timeline.append(svg("text", { class: "lane-label", x, y: 50, fill: info.color }, info.name));
    }

    state.rows = state.entries.map((entry, index) => {
      const y = headerHeight + index * rowHeight + rowHeight / 2;
      const info = meta(entry.agent);
      const row = svg("g", { class: "row", tabindex: "0", role: "button" });
      row.setAttribute("aria-label", `Step ${index + 1}: ${info.name}${isMessage(entry) ? ` to ${meta(entry.to).name}` : ""}, ${TYPE_LABELS[entry.type]}. ${entry.text}`);
      row.append(svg("rect", { class: "bg", x: 0, y: y - rowHeight / 2, width, height: rowHeight, rx: 8 }));
      row.append(svg("text", { class: "time", x: 8, y: y + 4 }, stamp(entry, index)));
      const x1 = laneX(entry.agent);
      row.append(svg("title", {}, entry.text));
      const label = (from, to) => {
        const right = Math.max(from, to);
        const left = Math.min(from, to);
        const roomRight = width - right - 28;
        const roomLeft = left - gutter - 20;
        const text = `${TYPE_LABELS[entry.type]}${entry.outcome ? ` (${entry.outcome})` : ""}: ${entry.text}`;
        const after = roomRight >= Math.min(roomLeft, 240);
        const room = Math.min(after ? roomRight : roomLeft, 420);
        return svg("text", {
          class: "msg", x: after ? right + 14 : left - 14, y: y + 4, "text-anchor": after ? "start" : "end",
        }, truncate(text, Math.max(14, Math.floor(room / 6))));
      };
      if (isMessage(entry) && lanes.includes(entry.to)) {
        const x2 = laneX(entry.to);
        const dir = Math.sign(x2 - x1);
        row.append(svg("line", {
          x1: x1 + dir * 6, x2: x2 - dir * 10, y1: y, y2: y,
          stroke: info.color, "stroke-width": "2", "marker-end": `url(#t-${entry.agent})`,
        }));
        row.append(svg("circle", { cx: x1, cy: y, r: 4, fill: info.color }));
        row.append(label(x1, x2));
      } else {
        row.append(svg("circle", { cx: x1, cy: y, r: 6, fill: entry.type === "blocked" ? "#f87171" : info.color }));
        row.append(label(x1, x1));
      }
      const jump = () => { stop(); setStep(index + 1, { animate: false }); };
      row.addEventListener("click", jump);
      row.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); jump(); }
      });
      timeline.append(row);
      return row;
    });
  }

  function updateTimeline(step) {
    state.rows.forEach((row, index) => {
      row.classList.toggle("future", index >= step);
      row.classList.toggle("current", index === step - 1 && focusing());
    });
  }

  // ---------- Replay ----------

  function updateNow(step) {
    const now = $("now");
    const entry = state.entries[step - 1];
    if (!entry || !focusing()) {
      now.classList.remove("show");
      now.replaceChildren();
      return;
    }
    const who = el("span", { class: "who" }, meta(entry.agent).name);
    who.style.color = meta(entry.agent).color;
    now.replaceChildren(who);
    if (isMessage(entry)) {
      const to = el("span", { class: "who" }, meta(entry.to).name);
      to.style.color = meta(entry.to).color;
      now.append(" → ", to);
    }
    now.append(` · ${TYPE_LABELS[entry.type]}: ${entry.text}`);
    now.classList.add("show");
  }

  function setStep(step, { animate = true } = {}) {
    const total = state.entries.length;
    state.step = Math.max(0, Math.min(total, step));
    updateGraph(state.step);
    updateLog(state.step, animate || state.playing);
    updateSummaries(state.step);
    updateTimeline(state.step);
    updateNow(state.step);
    $("scrubber").max = String(total);
    $("scrubber").value = String(state.step);
    $("scrubber").setAttribute("aria-valuetext", `Message ${state.step} of ${total}`);
    $("position").textContent = `${state.step} / ${total}`;
    $("prev").disabled = state.step === 0;
    $("next").disabled = state.step === total;
  }

  function delayFor(entry) {
    const base = 1100 + Math.min(entry ? entry.text.length : 0, 300) * 7;
    return base / state.speed;
  }

  function advance() {
    if (state.step >= state.entries.length) { stop(); return; }
    const entry = state.entries[state.step];
    setStep(state.step + 1);
    sendPacket(entry, Math.min(900, delayFor(entry) * 0.6));
    if (state.step >= state.entries.length) {
      state.timer = window.setTimeout(() => { stop(); }, delayFor(entry));
      return;
    }
    state.timer = window.setTimeout(advance, delayFor(entry));
  }

  function play() {
    if (state.step >= state.entries.length) setStep(0, { animate: false });
    state.playing = true;
    renderPlayButton();
    $("log").scrollTo({ top: 0 });
    state.timer = window.setTimeout(advance, 350 / state.speed);
  }

  function stop() {
    window.clearTimeout(state.timer);
    const wasPlaying = state.playing;
    state.playing = false;
    renderPlayButton();
    if (wasPlaying) setStep(state.step, { animate: false });
  }

  function renderPlayButton() {
    const button = $("play");
    button.setAttribute("aria-pressed", String(state.playing));
    const atEnd = state.step >= state.entries.length;
    $("play-label").textContent = state.playing ? "Pause" : atEnd ? "Replay" : "Resume";
  }

  function bindControls() {
    $("play").addEventListener("click", () => (state.playing ? stop() : play()));
    $("restart").addEventListener("click", () => { stop(); setStep(0, { animate: false }); play(); });
    $("prev").addEventListener("click", () => { stop(); setStep(state.step - 1); renderPlayButton(); });
    $("next").addEventListener("click", () => {
      stop();
      const entry = state.entries[state.step];
      setStep(state.step + 1);
      if (entry) sendPacket(entry, 700);
      renderPlayButton();
    });
    $("scrubber").addEventListener("input", (event) => {
      stop();
      setStep(Number(event.target.value), { animate: false });
      renderPlayButton();
    });
    $("speed").addEventListener("change", (event) => { state.speed = Number(event.target.value) || 1; });
    $("clear-filter").addEventListener("click", () => toggleFilter(state.filter));
    document.addEventListener("keydown", (event) => {
      if (event.target !== document.body) return;
      if (event.key === " " || event.key === "k") { event.preventDefault(); $("play").click(); }
      else if (event.key === "ArrowRight") $("next").click();
      else if (event.key === "ArrowLeft") $("prev").click();
    });
  }

  if (!sessions.length) return;
  populatePicker();
  bindControls();
  const requested = decodeURIComponent(window.location.hash.slice(1));
  loadSession(sessions.some((s) => s.id === requested) ? requested : sessions[0].id);
  renderPlayButton();
  window.addEventListener("hashchange", () => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id !== state.session.id && sessions.some((s) => s.id === id)) {
      loadSession(id);
      renderPlayButton();
    }
  });
})();
