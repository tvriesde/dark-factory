(() => {
  "use strict";

  const allPinIds = Array.from({ length: 10 }, (_, i) => i + 1);
  function calculateFrame(frameIndex, frames, rolls) {
    let cursor = 0;
    for (let i = 0; i < frameIndex; i += 1) cursor += frames[i].rolls.length;
    const frame = frames[frameIndex].rolls;
    if (!frame.length) return null;
    if (frameIndex === 9) {
      if (frame.length < 2) return null;
      if ((frame[0] === 10 || frame[0] + frame[1] === 10) && frame.length < 3) return null;
      return frame.reduce((sum, value) => sum + value, 0);
    }
    if (frame[0] === 10) return rolls[cursor + 2] === undefined ? null : 10 + rolls[cursor + 1] + rolls[cursor + 2];
    if (frame.length < 2) return null;
    if (frame[0] + frame[1] === 10) return rolls[cursor + 2] === undefined ? null : 10 + rolls[cursor + 2];
    return frame[0] + frame[1];
  }
  function calculateCumulativeScore(frames, rolls) {
    return frames.reduce((sum, _, i) => sum + (calculateFrame(i, frames, rolls) ?? 0), 0);
  }
  function makePlayer() {
    return { frames: Array.from({ length: 10 }, () => ({ rolls: [] })), rolls: [], frameIndex: 0,
      rollInFrame: 0, standingPins: [...allPinIds], complete: false };
  }
  function makeGame() {
    return { players: [makePlayer(), makePlayer()], active: 0, complete: false };
  }
  function resolvePinContacts(standingPins, aim) {
    const { pins, ballPath, ballPosition } = window.BowlingRenderer;
    const path = ballPath(aim), pathLength = path.end.z - path.start.z;
    const direct = standingPins.map(id => {
      const pin = pins[id - 1];
      const time = Math.max(0, Math.min(1, (pin.z - path.start.z) / pathLength));
      const ball = ballPosition(aim, time);
      return Math.hypot(pin.x - ball.x, pin.z - ball.z) <= 0.42
        ? { id, time, chainDepth: 0, source: "ball", directionX: 0, directionZ: 1 }
        : null;
    }).filter(Boolean);
    const events = direct.slice(), known = new Set(direct.map(event => event.id));
    const queue = direct.slice().sort((a, b) => a.time - b.time || a.chainDepth - b.chainDepth);
    while (queue.length) {
      const impact = queue.shift(), pin = pins[impact.id - 1];
      for (const id of standingPins) {
        if (known.has(id)) continue;
        const candidate = pins[id - 1], along = candidate.z - pin.z;
        if (along <= 0.08 || along > 1.2 || Math.abs(candidate.x - pin.x) > 0.42) continue;
        const event = { id, time: impact.time, chainDepth: impact.chainDepth + 1, source: "pin", sourceId: impact.id, directionX: 0, directionZ: 1 };
        known.add(id); events.push(event); queue.push(event);
      }
      queue.sort((a, b) => a.time - b.time || a.chainDepth - b.chainDepth);
    }
    return events.sort((a, b) => a.time - b.time);
  }
  function applyRoll(game, knockedIds) {
    if (game.complete) throw new Error("Game is complete");
    const player = game.players[game.active];
    if (new Set(knockedIds).size !== knockedIds.length || knockedIds.some(id => !player.standingPins.includes(id))) {
      throw new Error("Invalid pinfall");
    }
    const frame = player.frames[player.frameIndex].rolls;
    const roll = player.rollInFrame, count = knockedIds.length, tenth = player.frameIndex === 9;
    frame.push(count); player.rolls.push(count);
    player.standingPins = player.standingPins.filter(id => !knockedIds.includes(id));
    let done = false;
    let result = count === 0 ? "Gutter ball. 0 pins down." : `${count} ${count === 1 ? "pin" : "pins"} down.`;
    if (!tenth) {
      if (roll === 0 && count === 10) { done = true; result = "Strike!"; }
      else if (roll === 1) { done = true; if (frame[0] + count === 10) result = "Spare!"; }
    } else if (roll === 0 && count === 10) {
      player.standingPins = [...allPinIds]; result = "Strike!";
    } else if (roll === 1) {
      if (frame[0] === 10) {
        if (count === 10) { player.standingPins = [...allPinIds]; result = "Strike!"; }
      } else if (frame[0] + count === 10) {
        player.standingPins = [...allPinIds]; result = "Spare!";
      } else done = true;
    } else if (roll === 2) done = true;
    if (done) {
      if (tenth) player.complete = true;
      else { player.frameIndex += 1; player.rollInFrame = 0; player.standingPins = [...allPinIds]; }
      if (game.players.every(p => p.complete)) game.complete = true;
      else game.active = game.active === 0 ? 1 : 0;
    } else player.rollInFrame += 1;
    return result;
  }
  window.BowlingGameLogic = Object.freeze({ calculateFrame, calculateCumulativeScore, resolvePinContacts, makePlayer, makeGame, applyRoll });

  const lane = document.querySelector("#lane"), canvas = document.querySelector("#scene");
  const aim = document.querySelector("#aim"), aimValue = document.querySelector("#aim-value");
  const rollButton = document.querySelector("#roll-button"), resetButton = document.querySelector("#reset-button");
  const statusText = document.querySelector("#game-status"), error = document.querySelector("#graphics-error");
  const playerLabel = document.querySelector("#player-label"), frameLabel = document.querySelector("#frame-label"), rollLabel = document.querySelector("#roll-label");
  const currentFrame = document.querySelector("#current-frame"), pinsStanding = document.querySelector("#pins-standing"), currentScore = document.querySelector("#current-score");
  const cards = [document.querySelector("#scorecard-1"), document.querySelector("#scorecard-2")];
  const totals = [document.querySelector("#total-1"), document.querySelector("#total-2")];
  let game = makeGame(), aimPosition = 50, phase = "ready", renderer = null, graphicsFailed = false;
  let animation = null, generation = 0, pointerId = null, sceneProgress = null, scenePins = null, sceneFallingPins = [], settledPins = [];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const activePlayer = () => game.players[game.active];
  const unavailable = () => graphicsFailed || phase !== "ready" || game.complete;
  const turnText = () => `Player ${game.active + 1}, Frame ${activePlayer().frameIndex + 1}, Roll ${activePlayer().rollInFrame + 1}`;
  function setStatus(message) { statusText.textContent = message; }
  function clearPointer() {
    const id = pointerId;
    pointerId = null;
    lane.classList.remove("dragging");
    if (id !== null && lane.hasPointerCapture && lane.hasPointerCapture(id)) lane.releasePointerCapture(id);
  }
  function graphicsError() {
    graphicsFailed = true; generation += 1;
    if (animation !== null) cancelAnimationFrame(animation);
    animation = null; clearPointer(); sceneProgress = null; scenePins = null; sceneFallingPins = []; settledPins = []; phase = "error";
    error.hidden = false;
    setStatus("The 3D game could not start. Check your browser's graphics support and reload the page.");
    renderUI();
  }
  function draw() {
    if (graphicsFailed || !renderer) return;
    try { renderer.draw({ aim: aimPosition, progress: sceneProgress, standingPins: scenePins || activePlayer().standingPins, fallingPins: [...settledPins, ...sceneFallingPins] }); }
    catch (err) { console.error("Bowling graphics failed:", err); graphicsError(); }
  }
  function setAim(value) {
    aimPosition = Math.max(0, Math.min(100, Math.round(value)));
    aim.value = String(aimPosition); aimValue.textContent = `Aim: ${aimPosition}%`;
    draw();
  }
  function rollSymbol(frameIndex, frame, position) {
    const value = frame[position];
    if (value === undefined) return "";
    if (position === 1 && frame[0] !== 10 && frame[0] + value === 10) return "/";
    if (frameIndex === 9 && position === 2 && frame[0] === 10 && frame[1] !== 10 && frame[1] + value === 10) return "/";
    if (value === 10) return "X";
    return value === 0 ? "–" : String(value);
  }
  function scoreText(player) {
    const resolved = player.frames.some((_, i) => calculateFrame(i, player.frames, player.rolls) !== null);
    return resolved ? String(calculateCumulativeScore(player.frames, player.rolls)) : "—";
  }
  function buildScorecard(player, index) {
    const card = cards[index]; card.replaceChildren();
    totals[index].textContent = `Total: ${scoreText(player)}`;
    player.frames.forEach((frame, i) => {
      const container = document.createElement("div"); container.className = "frame";
      const number = document.createElement("div"); number.className = "frame-number"; number.textContent = String(i + 1);
      const rolls = document.createElement("div"); rolls.className = "rolls";
      const count = i === 9 && (frame.rolls[0] === 10 || (frame.rolls.length >= 2 && frame.rolls[0] + frame.rolls[1] === 10)) ? 3 : 2;
      const spoken = [];
      for (let r = 0; r < count; r += 1) {
        const box = document.createElement("span"); box.className = "roll-box";
        const symbol = rollSymbol(i, frame.rolls, r); box.textContent = symbol;
        if (symbol) spoken.push(symbol === "X" ? "strike" : symbol === "/" ? "spare" : symbol === "–" ? "zero pins" : `${symbol} pins`);
        rolls.append(box);
      }
      const score = document.createElement("div"); score.className = "frame-score";
      const value = calculateFrame(i, player.frames, player.rolls); score.textContent = value === null ? "—" : String(value);
      container.setAttribute("aria-label", `Player ${index + 1}, Frame ${i + 1}, ${spoken.length ? spoken.join(", ") : "no rolls"}, ${value === null ? "score pending" : `frame score ${value}`}`);
      container.append(number, rolls, score); card.append(container);
    });
  }
  function renderUI() {
    const player = activePlayer();
    playerLabel.textContent = `PLAYER ${game.active + 1}`;
    frameLabel.textContent = `FRAME ${player.frameIndex + 1}`;
    rollLabel.textContent = game.complete ? "COMPLETE" : `ROLL ${player.rollInFrame + 1}`;
    currentFrame.textContent = game.complete ? "Game complete" : turnText();
    pinsStanding.textContent = `Pins standing: ${(scenePins || player.standingPins).length}`;
    currentScore.textContent = scoreText(player);
    lane.setAttribute("aria-label", `Bowling lane, Player ${game.active + 1}, ${(scenePins || player.standingPins).length} pins standing, ${graphicsFailed ? "graphics unavailable" : game.complete ? "game complete" : phase !== "ready" ? "ball rolling" : "ball ready"}`);
    game.players.forEach(buildScorecard);
    const locked = unavailable();
    aim.setAttribute("aria-disabled", String(locked));
    rollButton.setAttribute("aria-disabled", String(locked));
    if (graphicsFailed) rollButton.textContent = "Graphics unavailable";
    else if (game.complete) rollButton.textContent = "Game Complete";
    else if (phase !== "ready") rollButton.textContent = "Rolling…";
    else rollButton.innerHTML = 'Roll Ball <span aria-hidden="true">↗</span>';
  }
  function resultMessage() {
    const a = calculateCumulativeScore(game.players[0].frames, game.players[0].rolls);
    const b = calculateCumulativeScore(game.players[1].frames, game.players[1].rolls);
    return `Game complete. Player 1: ${a}. Player 2: ${b}. ${a === b ? "It's a tie." : `Player ${a > b ? 1 : 2} wins.`}`;
  }
  function rollBall() {
    if (unavailable() || pointerId !== null) return;
    const player = activePlayer(), playerIndex = game.active, playerNumber = playerIndex + 1, frameIndex = player.frameIndex, capturedAim = aimPosition;
    const standingCount = player.standingPins.length;
    const impacts = resolvePinContacts(player.standingPins, capturedAim);
    const knocked = impacts.map(event => event.id);
    const token = generation, duration = reducedMotion.matches ? 500 : 1400, impactDuration = reducedMotion.matches ? 250 : 650;
    const completionTime = Math.max(duration, ...impacts.map(event => event.time * duration + impactDuration * (1 + event.chainDepth * 0.55)));
    phase = "rolling"; sceneProgress = 0; scenePins = [...player.standingPins]; sceneFallingPins = [];
    setStatus(`Player ${playerNumber} is rolling…`); renderUI(); draw();
    if (graphicsFailed) return;
    let start = null, impact = false;
    function tick(time) {
      if (token !== generation || graphicsFailed) return;
      if (start === null) start = time;
      const elapsed = time - start;
      sceneProgress = Math.min(1, elapsed / duration);
      if (elapsed >= duration && !impact) {
        impact = true; phase = "impact"; renderUI();
      }
      sceneFallingPins = impacts.map(event => ({
        ...event,
        progress: Math.max(0, Math.min(1, (elapsed - event.time * duration - event.chainDepth * impactDuration * 0.55) / impactDuration))
      }));
      draw();
      if (graphicsFailed) return;
      if (elapsed < completionTime) { animation = requestAnimationFrame(tick); return; }
      animation = null;
      const result = applyRoll(game, knocked);
      const sameRack = game.active === playerIndex && player.frameIndex === frameIndex &&
        player.standingPins.length === standingCount - knocked.length;
      settledPins = sameRack ? [...settledPins, ...sceneFallingPins] : [];
      scenePins = null; sceneProgress = null; sceneFallingPins = []; phase = "ready";
      setStatus(game.complete ? resultMessage() : `Player ${playerNumber}: ${result} ${turnText()}.`);
      renderUI(); draw();
    }
    animation = requestAnimationFrame(tick);
  }
  function resetGame() {
    generation += 1;
    if (animation !== null) cancelAnimationFrame(animation);
    animation = null; clearPointer(); game = makeGame(); scenePins = null; sceneProgress = null; sceneFallingPins = []; settledPins = [];
    phase = graphicsFailed ? "error" : "ready";
    setAim(50);
    if (!graphicsFailed) setStatus("Ready. Player 1, Frame 1, Roll 1.");
    renderUI(); draw();
  }
  aim.addEventListener("input", () => { if (unavailable()) aim.value = String(aimPosition); else setAim(Number(aim.value)); });
  aim.addEventListener("keydown", event => { if (unavailable() && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(event.key)) event.preventDefault(); });
  lane.addEventListener("pointerdown", event => {
    if (unavailable() || pointerId !== null || event.button !== 0) return;
    pointerId = event.pointerId; lane.classList.add("dragging");
    if (lane.setPointerCapture) {
      try { lane.setPointerCapture(event.pointerId); }
      catch (err) { console.warn("Pointer capture unavailable; using window events:", err); }
    }
  });
  window.addEventListener("pointermove", event => {
    if (event.pointerId !== pointerId || unavailable()) return;
    const rect = lane.getBoundingClientRect();
    if (event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom) setAim((event.clientX - rect.left) / rect.width * 100);
  });
  window.addEventListener("pointerup", event => {
    if (event.pointerId !== pointerId) return;
    clearPointer(); rollBall();
  });
  window.addEventListener("pointercancel", event => { if (event.pointerId === pointerId) clearPointer(); });
  lane.addEventListener("lostpointercapture", event => { if (event.pointerId === pointerId) clearPointer(); });
  canvas.addEventListener("contextlost", event => { event.preventDefault(); graphicsError(); });
  rollButton.addEventListener("click", rollBall);
  resetButton.addEventListener("click", resetGame);
  window.addEventListener("resize", draw);
  try { renderer = window.BowlingRenderer.createRenderer(canvas); draw(); }
  catch (err) { console.error("Bowling graphics initialization failed:", err); graphicsError(); }
  if (!graphicsFailed) resetGame();
})();
