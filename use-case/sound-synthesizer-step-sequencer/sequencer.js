"use strict";

(() => {
  const $ = (id) => document.getElementById(id);
  const notes = ["C4", "C♯4", "D4", "D♯4", "E4", "F4", "F♯4", "G4", "G♯4", "A4", "A♯4", "B4"];
  const steps = Array.from({ length: 16 }, () => ({ enabled: false, pitch: 0 }));
  const ui = {
    app: $("app"), grid: $("step-grid"), play: $("play"), playLabel: $("play-label"),
    status: $("transport-status"), message: $("transport-message"), announcement: $("announcement"),
    tempoForm: $("tempo-form"), tempo: $("tempo"), tempoApplied: $("tempo-applied"), tempoError: $("tempo-error"),
    badge: $("selected-badge"), caption: $("selected-caption"), enabled: $("enabled"), enableLabel: $("enable-label"),
    pitch: $("pitch"), preview: $("preview"), previewHelp: $("preview-help"),
    waveform: $("waveform"), volume: $("volume"), volumeValue: $("volume-value")
  };
  const audioError = "Audio could not start. Check browser audio permission and device output, then try Play or Preview again.";
  const emptyError = "Enable a step to play the sequence.";
  const tempoError = "Enter a whole number from 40 to 240 BPM.";
  const cells = [];
  let selected = 0;
  let tempo = 120;
  let phase = "stopped";
  let generation = 0;
  let pendingStartup = null;
  let context = null;
  let master = null;
  let voices = [];
  let timer = null;
  let frame = null;
  let boundaries = [];
  let nextBoundary = null;
  let currentStep = -1;
  let messageKind = "";

  function announce(text) {
    ui.announcement.textContent = text;
  }

  function message(text, kind) {
    ui.message.textContent = text;
    messageKind = kind || "";
    if (text) announce(text);
  }

  notes.forEach((note, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = note;
    ui.pitch.append(option);
  });

  steps.forEach((step, index) => {
    const wrapper = document.createElement("div");
    wrapper.className = "step";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "step";
    input.id = `step-${index + 1}`;
    input.className = "step-input";
    input.value = String(index);
    const label = document.createElement("label");
    label.className = "step-card";
    label.htmlFor = input.id;
    const top = document.createElement("span");
    top.className = "step-top";
    const number = document.createElement("span");
    number.textContent = String(index + 1).padStart(2, "0");
    const markers = document.createElement("span");
    markers.className = "step-markers";
    markers.setAttribute("aria-hidden", "true");
    top.append(number, markers);
    const state = document.createElement("span");
    state.className = "step-state";
    const pitch = document.createElement("span");
    pitch.className = "step-pitch";
    label.append(top, state, pitch);
    wrapper.append(input, label);
    ui.grid.append(wrapper);
    cells.push({ input, label, markers, state, pitch });
    input.addEventListener("change", () => {
      if (input.checked) {
        selected = index;
        renderEditor();
        renderSteps();
      }
    });
  });

  function renderSteps() {
    cells.forEach((cell, index) => {
      const step = steps[index];
      const playing = index === currentStep;
      cell.input.checked = index === selected;
      cell.input.setAttribute("aria-label", `Step ${index + 1}, ${step.enabled ? "Note" : "Rest"}, ${notes[step.pitch]}, ${playing ? "playing" : "not playing"}`);
      cell.label.classList.toggle("note", step.enabled);
      cell.label.classList.toggle("playing", playing);
      cell.markers.textContent = `${index === selected ? "✓" : ""}${playing ? "▶" : ""}`;
      cell.state.textContent = step.enabled ? "Note" : "Rest";
      cell.pitch.textContent = notes[step.pitch];
    });
  }

  function renderEditor() {
    ui.badge.textContent = String(selected + 1).padStart(2, "0");
    ui.caption.textContent = `Step ${selected + 1} selected`;
    ui.enableLabel.textContent = `Enable step ${selected + 1}`;
    ui.enabled.checked = steps[selected].enabled;
    ui.pitch.value = String(steps[selected].pitch);
  }

  function renderTransport() {
    const active = phase !== "stopped";
    ui.playLabel.textContent = active ? "Stop" : "Play";
    ui.play.querySelector(".play-icon").textContent = active ? "■" : "▶";
    ui.status.textContent = phase === "playing" ? "Playing" : phase === "starting" ? "Starting audio" : "Sequence stopped";
    ui.app.classList.toggle("is-playing", phase === "playing");
    ui.preview.disabled = active;
    ui.previewHelp.textContent = active ? "Stop playback to preview." : "Preview plays the pitch even when the step is a rest.";
  }

  function forgetVoice(voice) {
    voices = voices.filter((item) => item !== voice);
    try { voice.osc.disconnect(); } catch (_) { /* Already disconnected. */ }
    try { voice.gain.disconnect(); } catch (_) { /* Already disconnected. */ }
  }

  function silenceVoice(voice) {
    try { voice.osc.stop(context ? context.currentTime : 0); } catch (_) { /* Already stopped. */ }
    forgetVoice(voice);
  }

  function silenceAll() {
    voices.slice().forEach(silenceVoice);
  }

  function invalidateAudioRequest() {
    generation += 1;
    if (!pendingStartup) return;
    const pending = pendingStartup;
    pendingStartup = null;
    pending.cancel();
    if (context === pending.context) discardContext();
  }

  function stopTransport(announceStop = false) {
    if (timer !== null) clearInterval(timer);
    if (frame !== null) cancelAnimationFrame(frame);
    timer = null;
    frame = null;
    silenceAll();
    invalidateAudioRequest();
    boundaries = [];
    nextBoundary = null;
    currentStep = -1;
    phase = "stopped";
    renderSteps();
    renderTransport();
    if (announceStop) announce("Sequence stopped.");
  }

  function discardContext() {
    const old = context;
    context = null;
    master = null;
    if (old && old.state !== "closed") {
      try {
        const closing = old.close();
        if (closing && closing.catch) closing.catch(() => {});
      } catch (_) { /* Best effort; a later gesture can create a new context. */ }
    }
  }

  function failAudio(text = audioError) {
    stopTransport();
    discardContext();
    message(text, "audio");
  }

  // Called directly from a gesture: create and resume before the first await.
  async function readyAudio(token) {
    let watchdog;
    let startup;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) throw new Error("Audio unavailable");
      if (!context || context.state === "closed") {
        context = new AudioContext();
        const created = context;
        master = created.createGain();
        master.gain.value = Number(ui.volume.value) / 100;
        master.connect(created.destination);
        created.addEventListener("statechange", () => {
          const previewActive = voices.some((voice) =>
            voice.kind === "preview" && created.currentTime < voice.end);
          if (context === created && (phase === "playing" || previewActive) && created.state !== "running") {
            failAudio(`Playback was interrupted. ${audioError}`);
          }
        });
      }
      const requestedContext = context;
      let cancel;
      const cancelled = new Promise((resolve) => { cancel = () => resolve(false); });
      startup = { context: requestedContext, cancel };
      pendingStartup = startup;
      const resumed = requestedContext.state === "running" ? Promise.resolve() : requestedContext.resume();
      const started = await Promise.race([
        Promise.resolve(resumed).then(() => true),
        cancelled,
        new Promise((_, reject) => { watchdog = setTimeout(() => reject(new Error("Audio startup timed out")), 3000); })
      ]);
      if (!started || token !== generation) return false;
      if (context !== requestedContext || requestedContext.state !== "running") throw new Error("Audio did not start");
      return true;
    } finally {
      clearTimeout(watchdog);
      if (pendingStartup === startup) pendingStartup = null;
    }
  }

  function makeVoice(pitch, time, duration, kind) {
    let osc;
    let gain;
    try {
      osc = context.createOscillator();
      gain = context.createGain();
      osc.type = ui.waveform.value;
      osc.frequency.setValueAtTime(440 * 2 ** ((60 + pitch - 69) / 12), time);
      const attack = Math.min(0.005, duration / 4);
      const release = Math.min(0.006, duration / 4);
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(1, time + attack);
      gain.gain.setValueAtTime(1, time + duration - release);
      gain.gain.linearRampToValueAtTime(0, time + duration);
      osc.connect(gain);
      gain.connect(master);
      const voice = { osc, gain, time, end: time + duration, kind };
      voices.push(voice);
      osc.onended = () => forgetVoice(voice);
      osc.start(time);
      osc.stop(time + duration);
    } catch (error) {
      if (osc) {
        try { osc.stop(); } catch (_) { /* Not started or already stopped. */ }
        try { osc.disconnect(); } catch (_) { /* Not connected. */ }
      }
      if (gain) {
        try { gain.disconnect(); } catch (_) { /* Not connected. */ }
      }
      voices = voices.filter((voice) => voice.osc !== osc);
      throw error;
    }
  }

  function fillSchedule() {
    if (phase !== "playing") return;
    try {
      if (!context || context.state !== "running") throw new Error("Audio interrupted");
      const now = context.currentTime;
      if (nextBoundary.time < now) {
        failAudio(`Playback was interrupted. ${audioError}`);
        return;
      }
      while (nextBoundary.time < now + 0.1) {
        const { time, index } = nextBoundary;
        const duration = 60 / (4 * tempo);
        const step = steps[index];
        if (step.enabled) makeVoice(step.pitch, time, duration / 2, "sequence");
        boundaries.push({ time, index, duration, tempo });
        nextBoundary = { time: time + duration, index: (index + 1) % steps.length };
      }
    } catch (_) {
      failAudio();
    }
  }

  // Rebuild every future event, retaining the first future boundary's time and index.
  function rebuildFuture() {
    if (phase !== "playing" || !context) return;
    const now = context.currentTime;
    const future = boundaries.find((boundary) => boundary.time > now);
    const anchor = future ? { time: future.time, index: future.index } : nextBoundary;
    voices.filter((voice) => voice.kind === "sequence" && voice.time > now).forEach(silenceVoice);
    boundaries = boundaries.filter((boundary) => boundary.time <= now);
    nextBoundary = anchor;
    fillSchedule();
  }

  function updatePlayhead() {
    if (phase !== "playing" || !context) return;
    const now = context.currentTime;
    let reached = -1;
    for (let i = 0; i < boundaries.length; i += 1) {
      if (boundaries[i].time <= now) reached = i;
      else break;
    }
    if (reached >= 0) {
      const index = boundaries[reached].index;
      if (index !== currentStep) {
        currentStep = index;
        renderSteps();
      }
      if (reached > 0) boundaries.splice(0, reached);
    }
    frame = requestAnimationFrame(updatePlayhead);
  }

  async function play() {
    if (phase !== "stopped") {
      stopTransport(true);
      return;
    }
    silenceAll(); // An attempted Play also stops a preview.
    invalidateAudioRequest();
    const token = generation;
    if (!steps.some((step) => step.enabled)) {
      message(emptyError, "empty");
      return;
    }
    phase = "starting";
    renderTransport();
    try {
      if (!await readyAudio(token)) return;
      if (token !== generation) return;
      message("", "");
      phase = "playing";
      nextBoundary = { time: context.currentTime + 0.05, index: 0 };
      renderTransport();
      announce("Playing.");
      fillSchedule();
      if (phase !== "playing") return;
      timer = setInterval(fillSchedule, 20);
      frame = requestAnimationFrame(updatePlayhead);
    } catch (_) {
      if (token === generation) failAudio();
    }
  }

  async function preview() {
    if (phase !== "stopped") return;
    silenceAll();
    invalidateAudioRequest();
    const token = generation;
    try {
      if (!await readyAudio(token)) return;
      if (token !== generation || phase !== "stopped") return;
      makeVoice(steps[selected].pitch, context.currentTime, 0.5, "preview");
      if (messageKind === "audio") message("", "");
    } catch (_) {
      if (token === generation) failAudio();
    }
  }

  ui.play.addEventListener("click", play);
  ui.preview.addEventListener("click", preview);
  ui.enabled.addEventListener("change", () => {
    steps[selected].enabled = ui.enabled.checked;
    if (ui.enabled.checked && messageKind === "empty") message("", "");
    renderSteps();
    rebuildFuture();
  });
  ui.pitch.addEventListener("change", () => {
    steps[selected].pitch = Number(ui.pitch.value);
    renderSteps();
    rebuildFuture();
  });
  ui.waveform.addEventListener("change", rebuildFuture);
  ui.volume.addEventListener("input", () => {
    const value = Number(ui.volume.value);
    ui.volumeValue.textContent = `${value}%`;
    if (context && master && context.state !== "closed") {
      try { master.gain.setValueAtTime(value / 100, context.currentTime); } catch (_) { failAudio(); }
    }
  });
  ui.tempoForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = ui.tempo.value.trim();
    const value = Number(text);
    if (!/^\d+$/.test(text) || !Number.isSafeInteger(value) || value < 40 || value > 240) {
      ui.tempoError.textContent = tempoError;
      ui.tempo.setAttribute("aria-invalid", "true");
      announce(tempoError);
      return;
    }
    tempo = value;
    ui.tempoApplied.textContent = `Applied: ${tempo} BPM`;
    ui.tempoError.textContent = "";
    ui.tempo.removeAttribute("aria-invalid");
    announce(`Tempo applied: ${tempo} BPM.`);
    rebuildFuture();
  });

  renderSteps();
  renderEditor();
  renderTransport();
  ui.app.hidden = false;
})();
