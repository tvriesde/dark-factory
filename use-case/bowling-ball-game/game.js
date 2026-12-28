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
  function makePlayer(seed = 173) {
    return { frames: Array.from({ length: 10 }, () => ({ rolls: [] })), rolls: [], frameIndex: 0,
      rollInFrame: 0, standingPins: [...allPinIds], seed, complete: false };
  }
  function makeGame() {
    return { players: [makePlayer(173), makePlayer(739)], active: 0, complete: false };
  }
  function resolveRollState(player, aim) {
    const available = player.standingPins.length;
    if (!available) return 0;
    player.seed = (player.seed * 48271) % 2147483647;
    const random = player.seed / 2147483647;
    player.seed = (player.seed * 48271) % 2147483647;
    const second = player.seed / 2147483647;
    if (available === 10 && random < 0.2 + (1 - Math.abs(aim - 50) / 50) * 0.42) return 10;
    if (second < 0.06) return 0;
    const upper = Math.max(1, Math.min(available, 3 + Math.floor(aim / 100 * available), player.rollInFrame > 0 ? available : available - 1));
    return Math.min(available, 1 + Math.floor(second * upper));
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
  window.BowlingGameLogic = Object.freeze({ calculateFrame, calculateCumulativeScore, resolveRollState, makePlayer, makeGame, applyRoll });

  const lane = document.querySelector("#lane"), canvas = document.querySelector("#scene");
  const aim = document.querySelector("#aim"), aimValue = document.querySelector("#aim-value");
  const rollButton = document.querySelector("#roll-button"), resetButton = document.querySelector("#reset-button");
  const statusText = document.querySelector("#game-status"), error = document.querySelector("#graphics-error");
  const playerLabel = document.querySelector("#player-label"), frameLabel = document.querySelector("#frame-label"), rollLabel = document.querySelector("#roll-label");
  const currentFrame = document.querySelector("#current-frame"), pinsStanding = document.querySelector("#pins-standing"), currentScore = document.querySelector("#current-score");
  const cards = [document.querySelector("#scorecard-1"), document.querySelector("#scorecard-2")];
  const totals = [document.querySelector("#total-1"), document.querySelector("#total-2")];
  let game = makeGame(), aimPosition = 50, phase = "ready", renderer = null, graphicsFailed = false;
  let animation = null, generation = 0, pointerId = null, sceneProgress = null, scenePins = null;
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
    animation = null; clearPointer(); phase = "error";
    error.hidden = false;
    setStatus("The 3D game could not start. Check your browser's graphics support and reload the page.");
    renderUI();
  }
  function draw() {
    if (graphicsFailed || !renderer) return;
    try { renderer.draw({ aim: aimPosition, progress: sceneProgress, standingPins: scenePins || activePlayer().standingPins }); }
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
    const player = activePlayer(), playerNumber = game.active + 1, capturedAim = aimPosition;
    const count = resolveRollState(player, capturedAim);
    const targetX = (capturedAim - 50) / 50 * 2.25;
    const knocked = player.standingPins.slice().sort((a, b) => {
      const pa = window.BowlingRenderer.pins[a - 1], pb = window.BowlingRenderer.pins[b - 1];
      return Math.abs(pa.x - targetX) - Math.abs(pb.x - targetX) || pa.z - pb.z;
    }).slice(0, count);
    const token = generation, duration = reducedMotion.matches ? 500 : 1400, impactDuration = reducedMotion.matches ? 250 : 650;
    phase = "rolling"; sceneProgress = 0; scenePins = [...player.standingPins];
    setStatus(`Player ${playerNumber} is rolling…`); renderUI(); draw();
    if (graphicsFailed) return;
    let start = null, impact = false;
    function tick(time) {
      if (token !== generation || graphicsFailed) return;
      if (start === null) start = time;
      const elapsed = time - start;
      sceneProgress = Math.min(1, elapsed / duration);
      if (elapsed >= duration && !impact) {
        impact = true; phase = "impact"; scenePins = player.standingPins.filter(id => !knocked.includes(id));
        renderUI();
      }
      draw();
      if (graphicsFailed) return;
      if (elapsed < duration + impactDuration) { animation = requestAnimationFrame(tick); return; }
      animation = null;
      const result = applyRoll(game, knocked);
      scenePins = null; sceneProgress = null; phase = "ready";
      setStatus(game.complete ? resultMessage() : `Player ${playerNumber}: ${result} ${turnText()}.`);
      renderUI(); draw();
    }
    animation = requestAnimationFrame(tick);
  }
  function resetGame() {
    generation += 1;
    if (animation !== null) cancelAnimationFrame(animation);
    animation = null; clearPointer(); game = makeGame(); scenePins = null; sceneProgress = null;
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
