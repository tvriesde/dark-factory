(() => {
  "use strict";

  function calculateFrame(frameIndex, frames, rolls) {
    let cursor = 0;
    for (let i = 0; i < frameIndex; i += 1) {
      if (i === 9) break;
      if (rolls[cursor] === 10) cursor += 1;
      else cursor += 2;
    }

    if (frameIndex === 9) {
      const frame = frames[9];
      if (!frame || !frame.rolls.length) return null;
      const tenth = frame.rolls;
      if (tenth[0] === 10) {
        return tenth.length >= 3 ? tenth[0] + tenth[1] + tenth[2] : null;
      }
      if (tenth.length < 2) return null;
      if (tenth[0] + tenth[1] === 10) {
        return tenth.length >= 3 ? tenth[0] + tenth[1] + tenth[2] : null;
      }
      return tenth[0] + tenth[1];
    }

    const frame = frames[frameIndex];
    if (!frame || !frame.rolls.length) return null;
    if (frame.rolls[0] === 10) {
      if (rolls[cursor + 1] === undefined || rolls[cursor + 2] === undefined) return null;
      return 10 + rolls[cursor + 1] + rolls[cursor + 2];
    }
    if (frame.rolls.length < 2) return null;
    if (frame.rolls[0] + frame.rolls[1] === 10) {
      if (rolls[cursor + 2] === undefined) return null;
      return 10 + rolls[cursor + 2];
    }
    return frame.rolls[0] + frame.rolls[1];
  }

  function calculateCumulativeScore(frames, rolls) {
    let total = 0;
    for (let i = 0; i < 10; i += 1) {
      const frameScore = calculateFrame(i, frames, rolls);
      if (frameScore !== null) total += frameScore;
    }
    return total;
  }

  function resolveRollState(state, aim) {
    const available = state.standingPins.length;
    if (!available) return 0;
    state.seed = (state.seed * 48271) % 2147483647;
    const random = state.seed / 2147483647;
    state.seed = (state.seed * 48271) % 2147483647;
    const second = state.seed / 2147483647;

    if (available === 10) {
      const centerBonus = (1 - Math.abs(aim - 50) / 50) * 0.42;
      if (random < 0.2 + centerBonus) return 10;
    }
    if (second < 0.06) return 0;

    const aimLimit = 3 + Math.floor((aim / 100) * available);
    const baseUpper = state.rollInFrame > 0 ? available : available - 1;
    const upper = Math.max(1, Math.min(available, aimLimit, baseUpper));
    const count = 1 + Math.floor(second * upper);
    return Math.min(available, count);
  }

  window.BowlingGameLogic = Object.freeze({
    calculateFrame,
    calculateCumulativeScore,
    resolveRollState
  });

  const allPinIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const lane = document.querySelector("#lane");
  const ball = document.querySelector("#ball");
  const target = document.querySelector("#target");
  const aim = document.querySelector("#aim");
  const aimValue = document.querySelector("#aim-value");
  const rollButton = document.querySelector("#roll-button");
  const resetButton = document.querySelector("#reset-button");
  const statusText = document.querySelector("#game-status");
  const frameLabel = document.querySelector("#frame-label");
  const rollLabel = document.querySelector("#roll-label");
  const currentFrame = document.querySelector("#current-frame");
  const pinsStanding = document.querySelector("#pins-standing");
  const currentScore = document.querySelector("#current-score");
  const scorecard = document.querySelector("#scorecard");

  let state;
  let rollTimer = null;
  const pointerDrag = {
    active: false,
    pointerId: null,
    capturedAim: 50
  };

  function updateAim(value) {
    const clamped = Math.max(0, Math.min(100, Math.round(value)));
    state.aim = clamped;
    pointerDrag.capturedAim = clamped;
    aim.value = String(clamped);
    aimValue.textContent = `Aim: ${clamped}%`;
    target.style.left = `${clamped}%`;
  }

  function makeInitialState() {
    return {
      frameIndex: 0,
      rollInFrame: 0,
      frames: Array.from({ length: 10 }, () => ({ rolls: [], resolved: false, type: null })),
      rolls: [],
      standingPins: [...allPinIds],
      aim: 50,
      isRolling: false,
      isComplete: false,
      status: "Ready. Frame 1, Roll 1.",
      seed: 173
    };
  }

  function setStatus(message) {
    state.status = message;
    statusText.textContent = message;
  }

  function getRollLabel() {
    if (state.isComplete) return "COMPLETE";
    if (state.frameIndex === 9 && state.rollInFrame >= 2) return "ROLL 3";
    return `ROLL ${state.rollInFrame + 1}`;
  }

  function cumulativeScore() {
    return calculateCumulativeScore(state.frames, state.rolls);
  }

  function rollSymbol(frameIndex, rollPosition) {
    const frame = state.frames[frameIndex];
    const value = frame.rolls[rollPosition];
    if (value === undefined) return "";
    if (value === 10) {
      if (frameIndex < 9 || rollPosition === 0 || (rollPosition === 1 && frame.rolls[0] === 10) || (rollPosition === 2 && frame.rolls[1] === 10)) return "X";
    }
    if (rollPosition === 1 && frame.rolls[0] !== 10 && frame.rolls[0] + value === 10) return "/";
    if (frameIndex === 9 && rollPosition === 2 && frame.rolls[0] === 10 && frame.rolls[1] + value === 10) return "/";
    if (frameIndex === 9 && rollPosition === 2 && frame.rolls[0] + frame.rolls[1] === 10) return value === 10 ? "X" : String(value);
    return value === 0 ? "–" : String(value);
  }

  function buildScorecard() {
    scorecard.innerHTML = "";
    for (let i = 0; i < 10; i += 1) {
      const frame = document.createElement("div");
      frame.className = "frame";
      frame.setAttribute("aria-label", `Frame ${i + 1}`);

      const number = document.createElement("div");
      number.className = "frame-number";
      number.textContent = i + 1;

      const rolls = document.createElement("div");
      rolls.className = "rolls";

      let rollCount = 2;
      if (i === 9) {
        const tenth = state.frames[9].rolls;
        if (tenth[0] === 10 || (tenth.length >= 2 && tenth[0] + tenth[1] === 10)) rollCount = 3;
      }

      for (let r = 0; r < rollCount; r += 1) {
        const box = document.createElement("span");
        box.className = "roll-box";
        box.textContent = rollSymbol(i, r);
        rolls.append(box);
      }

      const score = document.createElement("div");
      score.className = "frame-score";
      const frameScore = calculateFrame(i, state.frames, state.rolls);
      score.textContent = frameScore === null ? "—" : String(frameScore);

      frame.append(number, rolls, score);
      scorecard.append(frame);
    }
  }

  function renderPins() {
    document.querySelectorAll(".pin").forEach((pin) => {
      const id = Number(pin.dataset.pin);
      pin.classList.toggle("down", !state.standingPins.includes(id));
    });
  }

  function render() {
    frameLabel.textContent = `FRAME ${state.frameIndex + 1}`;
    rollLabel.textContent = getRollLabel();
    currentFrame.textContent = state.isComplete
      ? "Frame 10 / Complete"
      : `Frame ${state.frameIndex + 1} / Roll ${state.rollInFrame + 1}`;
    pinsStanding.textContent = `Pins standing: ${state.standingPins.length}`;
    const score = cumulativeScore();
    const resolvedAny = state.frames.some((frame, index) => calculateFrame(index, state.frames, state.rolls) !== null);
    currentScore.textContent = resolvedAny ? String(score) : "—";
    lane.setAttribute("aria-label", `Bowling lane, ${state.standingPins.length} pins standing, ${state.isComplete ? "game complete" : "ball ready"}`);
    renderPins();
    buildScorecard();

    const rollUnavailable = state.isRolling || state.isComplete;
    rollButton.setAttribute("aria-disabled", String(rollUnavailable));
    if (state.isRolling) rollButton.textContent = "Rolling…";
    else if (state.isComplete) rollButton.textContent = "Game Complete";
    else rollButton.innerHTML = 'Roll Ball <span aria-hidden="true">↗</span>';
  }

  function advanceFrame() {
    if (state.frameIndex < 9) {
      state.frameIndex += 1;
      state.rollInFrame = 0;
      state.standingPins = [...allPinIds];
    }
  }

  function resolveRoll(count, knockedIds) {
    const frame = state.frames[state.frameIndex];
    const standingBefore = [...state.standingPins];
    const isTenth = state.frameIndex === 9;

    frame.rolls.push(count);
    state.rolls.push(count);
    state.standingPins = standingBefore.filter((id) => !knockedIds.includes(id));

    if (!isTenth) {
      if (state.rollInFrame === 0 && count === 10) {
        frame.type = "strike";
        frame.resolved = false;
        setStatus("Strike!");
        advanceFrame();
      } else if (state.rollInFrame === 0) {
        state.rollInFrame = 1;
        setStatus(count === 0 ? "Gutter ball. 0 pins down. Roll 2." : `Roll recorded: ${count} pins down. Roll 2.`);
      } else {
        if (standingBefore.length - count === 0) {
          frame.type = "spare";
          setStatus("Spare!");
        } else {
          frame.type = "open";
          frame.resolved = true;
          setStatus(`Frame ${state.frameIndex + 1} complete: ${frame.rolls[0] + frame.rolls[1]} pins.`);
        }
        advanceFrame();
      }
    } else {
      if (state.rollInFrame === 0) {
        if (count === 10) {
          frame.type = "strike";
          state.rollInFrame = 1;
          state.standingPins = [...allPinIds];
          setStatus("Strike! Tenth frame: two extra rolls.");
        } else {
          state.rollInFrame = 1;
          setStatus(count === 0 ? "Gutter ball. 0 pins down. Roll 2." : `Roll recorded: ${count} pins down. Roll 2.`);
        }
      } else if (state.rollInFrame === 1) {
        if (frame.rolls[0] === 10) {
          state.rollInFrame = 2;
          state.standingPins = count === 10 ? [...allPinIds] : standingBefore.filter((id) => !knockedIds.includes(id));
          setStatus(count === 10 ? "Strike on extra roll! One roll remains." : `Extra roll recorded: ${count} pins down. Roll 3.`);
        } else if (frame.rolls[0] + count === 10) {
          frame.type = "spare";
          state.rollInFrame = 2;
          state.standingPins = [...allPinIds];
          setStatus("Spare! One extra roll.");
        } else {
          frame.type = "open";
          frame.resolved = true;
          state.isComplete = true;
          setStatus(`Game complete. Final score: ${calculateCumulativeScore(state.frames, state.rolls)}`);
        }
      } else {
        frame.resolved = true;
        state.isComplete = true;
        state.standingPins = standingBefore.filter((id) => !knockedIds.includes(id));
        setStatus(`Game complete. Final score: ${calculateCumulativeScore(state.frames, state.rolls)}`);
      }
    }

    state.isRolling = false;
    render();
  }

  function rollBall() {
    if (state.isRolling || state.isComplete) return;
    state.isRolling = true;
    const capturedAim = state.aim;
    rollButton.setAttribute("aria-disabled", "true");
    rollButton.textContent = "Rolling…";
    setStatus("Rolling…");

    const count = resolveRollState(state, capturedAim);
    const available = [...state.standingPins];
    const availableCount = Math.min(count, available.length);
    const shuffled = [...available].sort(() => (state.seed = (state.seed * 48271) % 2147483647) / 2147483647 - 0.5);
    const knockedIds = shuffled.slice(0, availableCount);

    target.style.left = `${capturedAim}%`;
    ball.style.setProperty("--start-x", "50%");
    ball.style.setProperty("--target-x", `${capturedAim}%`);
    ball.classList.remove("rolling");
    void ball.offsetWidth;
    ball.classList.add("rolling");

    rollTimer = window.setTimeout(() => {
      ball.classList.remove("rolling");
      resolveRoll(availableCount, knockedIds);
      rollTimer = null;
    }, 780);
  }

  function clearPointerDrag() {
    if (pointerDrag.pointerId !== null && lane.hasPointerCapture && lane.hasPointerCapture(pointerDrag.pointerId)) {
      try { lane.releasePointerCapture(pointerDrag.pointerId); } catch (_) {}
    }
    pointerDrag.active = false;
    pointerDrag.pointerId = null;
    lane.classList.remove("dragging");
  }

  function resetGame() {
    if (rollTimer !== null) window.clearTimeout(rollTimer);
    rollTimer = null;
    clearPointerDrag();
    state = makeInitialState();
    pointerDrag.capturedAim = 50;
    updateAim(50);
    ball.className = "ball";
    setStatus("Ready. Frame 1, Roll 1.");
    render();
  }

  aim.addEventListener("input", () => {
    updateAim(Number(aim.value));
  });

  lane.addEventListener("pointerdown", (event) => {
    if (state.isRolling || state.isComplete || pointerDrag.active) return;
    pointerDrag.active = true;
    pointerDrag.pointerId = event.pointerId;
    pointerDrag.capturedAim = state.aim;
    lane.classList.add("dragging");
    if (lane.setPointerCapture) {
      try { lane.setPointerCapture(event.pointerId); } catch (_) {}
    }
  });

  window.addEventListener("pointermove", (event) => {
    if (!pointerDrag.active || event.pointerId !== pointerDrag.pointerId) return;
    const rect = lane.getBoundingClientRect();
    if (event.clientX >= rect.left && event.clientX <= rect.right) {
      updateAim(((event.clientX - rect.left) / rect.width) * 100);
    }
  });

  window.addEventListener("pointerup", (event) => {
    if (!pointerDrag.active || event.pointerId !== pointerDrag.pointerId) return;
    updateAim(pointerDrag.capturedAim);
    clearPointerDrag();
    rollBall();
  });

  window.addEventListener("pointercancel", (event) => {
    if (!pointerDrag.active || event.pointerId !== pointerDrag.pointerId) return;
    clearPointerDrag();
  });

  rollButton.addEventListener("click", rollBall);
  resetButton.addEventListener("click", resetGame);

  resetGame();
})();
