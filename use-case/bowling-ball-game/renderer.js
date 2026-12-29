(() => {
  "use strict";

  const pins = [];
  for (let row = 0, id = 1; row < 4; row += 1) {
    for (let col = 0; col <= row; col += 1, id += 1) {
      pins.push({ id, x: (col - row / 2) * 0.66, z: 17 + row * 0.67 });
    }
  }

  function ballPath(aim) {
    const x = (Math.max(0, Math.min(100, aim)) - 50) / 50 * 1.8;
    return { start: { x: 0, z: 1.4 }, end: { x, z: 19.2 } };
  }
  function ballPosition(aim, progress) {
    const path = ballPath(aim);
    return { x: path.start.x + (path.end.x - path.start.x) * progress, z: path.start.z + (path.end.z - path.start.z) * progress };
  }

  function createRenderer(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D is unavailable");
    let width, height, focal, deck = null;
    const forwardY = -0.156, forwardZ = 0.988;

    function project(point) {
      if (deck) {
        const [x, y, z] = point;
        return [deck.x + deck.width / 2 + deck.scale * ((z - 18) * 0.9 - x * 0.42),
          deck.y + deck.height * 0.72 + deck.scale * (x * 1.1 - (z - 18) * 0.3 - y * 0.9)];
      }
      const dy = point[1] - 3.8, dz = point[2] + 7;
      const depth = dy * forwardY + dz * forwardZ;
      return [width / 2 + focal * point[0] / depth,
        height * 0.43 - focal * (dy * forwardZ - dz * forwardY) / depth];
    }
    function faceDepth(points) {
      // The close-up's view normal is the cross product of its projection axes.
      return points.reduce((sum, [x, y, z]) => sum + (deck ? -0.81 * x - 0.864 * y - 0.378 * z : y * forwardY + z * forwardZ), 0) / points.length;
    }
    function polygon(points, color, stroke) {
      ctx.beginPath();
      points.map(project).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 0.7; ctx.stroke(); }
    }
    function line(points, color, lineWidth = 1) {
      ctx.beginPath();
      points.map(project).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.strokeStyle = color; ctx.lineWidth = lineWidth; ctx.stroke();
    }
    function shadow(x, z, radius) {
      const p = project([x, 0.012, z]);
      const edge = project([x + radius, 0.012, z]);
      ctx.beginPath(); ctx.ellipse(p[0], p[1], Math.abs(edge[0] - p[0]), Math.max(1, Math.abs(edge[0] - p[0]) * 0.24), 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(21, 28, 22, .25)"; ctx.fill();
    }
    function pinMesh(pin, fall) {
      const profile = [[0, 0.12], [0.07, 0.22], [0.24, 0.24], [0.42, 0.18], [0.58, 0.105], [0.72, 0.10], [0.82, 0.15], [0.93, 0.13], [1.01, 0.05], [1.02, 0]];
      shadow(pin.x, pin.z, 0.27);
      const angle = (fall ? fall.progress : 0) * Math.PI / 2;
      const directionX = fall ? fall.directionX : 0, directionZ = fall ? fall.directionZ : 0;
      const transform = (x, y, z) => {
        const along = x * directionX + z * directionZ;
        const shift = along * (Math.cos(angle) - 1) + y * Math.sin(angle);
        return [pin.x + x + directionX * shift,
          y * Math.cos(angle) - along * Math.sin(angle) + 0.24 * Math.sin(angle),
          pin.z + z + directionZ * shift];
      };
      const segments = 16, faces = [];
      for (let j = 0; j < segments; j += 1) {
        const a = j * Math.PI * 2 / segments, b = (j + 1) * Math.PI * 2 / segments;
        const light = Math.round(210 + 35 * Math.cos(a - 2));
        for (let i = 0; i < profile.length - 1; i += 1) {
          const [y1, r1] = profile[i], [y2, r2] = profile[i + 1];
          const red = i === 4 || i === 5;
          const color = red ? `rgb(${Math.round(light * 0.72)},${Math.round(light * 0.23)},${Math.round(light * 0.18)})` : `rgb(${light},${light},${Math.round(light * 0.92)})`;
          const corners = [transform(Math.cos(a) * r1, y1, Math.sin(a) * r1), transform(Math.cos(b) * r1, y1, Math.sin(b) * r1), transform(Math.cos(b) * r2, y2, Math.sin(b) * r2), transform(Math.cos(a) * r2, y2, Math.sin(a) * r2)];
          faces.push({ corners, color, depth: faceDepth(corners) });
        }
      }
      faces.sort((a, b) => b.depth - a.depth).forEach(face => polygon(face.corners, face.color));
    }
    function ballMesh(x, z, rotation) {
      const radius = 0.2, centerY = radius;
      shadow(x, z, 0.3);
      // Rotating latitude and longitude bands make the ball's forward roll visible.
      const bands = 12, segments = 20;
      const point = (lat, lon) => {
        const px = radius * Math.cos(lat) * Math.cos(lon);
        const py = radius * Math.sin(lat), pz = radius * Math.cos(lat) * Math.sin(lon);
        return [x + px, centerY + py * Math.cos(rotation) - pz * Math.sin(rotation), z + py * Math.sin(rotation) + pz * Math.cos(rotation)];
      };
      const faces = [];
      for (let i = 0; i < bands; i += 1) {
        for (let j = 0; j < segments; j += 1) {
          const a = -Math.PI / 2 + i * Math.PI / bands, b = -Math.PI / 2 + (i + 1) * Math.PI / bands;
          const c = j * Math.PI * 2 / segments, d = (j + 1) * Math.PI * 2 / segments;
          const corners = [point(a, c), point(a, d), point(b, d), point(b, c)];
          const depth = faceDepth(corners);
          const shade = Math.round(48 + 28 * (1 + Math.cos(c - 2)) / 2 + 20 * (1 + Math.sin(a + rotation)) / 2);
          const marked = (i === 6 && (j === 12 || j === 14)) || (i === 8 && j === 13);
          faces.push({ corners, depth, color: marked ? "#172523" : `rgb(${Math.round(shade * 0.55)},${shade},${Math.round(shade * 0.94)})` });
        }
      }
      faces.sort((a, b) => b.depth - a.depth).forEach(face => polygon(face.corners, face.color));
    }
    function drawPinDeck(scene, falling) {
      const panelWidth = Math.min(width - 20, 340), panelHeight = Math.min(height * 0.67, 200);
      deck = { x: (width - panelWidth) / 2, y: 10, width: panelWidth, height: panelHeight,
        scale: Math.min((panelWidth - 28) / 5, (panelHeight - 28) / 3.9) };
      ctx.save();
      ctx.fillStyle = "rgba(35, 49, 42, .94)";
      ctx.fillRect(deck.x, deck.y, deck.width, deck.height);
      ctx.strokeStyle = "rgba(236, 239, 216, .65)";
      ctx.lineWidth = 1;
      ctx.strokeRect(deck.x + 0.5, deck.y + 0.5, deck.width - 1, deck.height - 1);
      ctx.fillStyle = "#edf1d9";
      ctx.font = "bold 10px sans-serif";
      ctx.fillText("PIN DECK  /  CLOSE-UP", deck.x + 10, deck.y + 15);
      ctx.beginPath();
      ctx.rect(deck.x + 1, deck.y + 19, deck.width - 2, deck.height - 20);
      ctx.clip();
      polygon([[-1.6, 0, 15.5], [1.6, 0, 15.5], [1.6, 0, 20.5], [-1.6, 0, 20.5]], "#bc956c");
      for (let z = 16; z <= 20; z += 1) line([[-1.6, 0.01, z], [1.6, 0.01, z]], "rgba(90,65,41,.25)");
      const path = ballPath(scene.aim);
      const start = ballPosition(scene.aim, (15.5 - path.start.z) / (path.end.z - path.start.z));
      line([[start.x, 0.03, start.z], [path.end.x, 0.03, path.end.z]], "rgba(37,76,53,.8)", 2);
      const objects = pins.filter(pin => scene.standingPins.includes(pin.id) || falling.has(pin.id)).map(pin => {
        const fall = falling.get(pin.id), angle = (fall ? fall.progress : 0) * Math.PI / 2;
        return { depth: faceDepth([[pin.x + (fall ? fall.directionX : 0) * 0.5 * Math.sin(angle),
          0.5 * Math.cos(angle), pin.z + (fall ? fall.directionZ : 0) * 0.5 * Math.sin(angle)]]),
          draw: () => pinMesh(pin, fall) };
      });
      if (scene.progress !== null && scene.progress < 1) {
        const position = ballPosition(scene.aim, scene.progress);
        if (position.z >= 15.5) objects.push({ depth: faceDepth([[position.x, 0.2, position.z]]),
          draw: () => ballMesh(position.x, position.z, scene.progress * 22) });
      }
      objects.sort((a, b) => b.depth - a.depth).forEach(object => object.draw());
      for (const fall of falling.values()) {
        if (fall.source !== "pin" || fall.progress <= 0 || fall.progress >= 1) continue;
        const source = pins[fall.sourceId - 1], target = pins[fall.id - 1];
        line([[source.x, 0.1, source.z], [target.x, 0.1, target.z]], "#ffe29a", 3);
      }
      ctx.restore();
      deck = null;
    }
    function draw(scene) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) throw new Error("Canvas has no drawable size");
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(rect.width * ratio), h = Math.round(rect.height * ratio);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      width = rect.width; height = rect.height;
      const deckHeight = Math.min(height * 0.67, 200) + 15;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = "#263631"; ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.translate(0, deckHeight);
      height -= deckHeight;
      ctx.beginPath(); ctx.rect(0, 0, width, height); ctx.clip();
      focal = Math.min(width * 1.15, height * 1.5);
      const backdrop = ctx.createLinearGradient(0, 0, 0, height);
      backdrop.addColorStop(0, "#202c2b"); backdrop.addColorStop(0.52, "#6e786b"); backdrop.addColorStop(1, "#303c36");
      ctx.fillStyle = backdrop; ctx.fillRect(0, 0, width, height);
      polygon([[-8, 0, 21], [8, 0, 21], [8, 5, 21], [-8, 5, 21]], "#40504a");
      polygon([[-8, 1.2, 20.95], [8, 1.2, 20.95], [8, 1.7, 20.95], [-8, 1.7, 20.95]], "#263631");
      for (const x of [-4, 0, 4]) polygon([[x - 1.1, 3.25, 20.9], [x + 1.1, 3.25, 20.9], [x + 1.1, 3.5, 20.9], [x - 1.1, 3.5, 20.9]], "#d8d6b7");
      polygon([[-7, 0, 0], [7, 0, 0], [7, 0, 21], [-7, 0, 21]], "#49554a");
      polygon([[-2.65, 0.015, 0], [2.65, 0.015, 0], [2.65, 0.015, 21], [-2.65, 0.015, 21]], "#51564b");
      polygon([[-2.1, 0.03, 0], [2.1, 0.03, 0], [2.1, 0.03, 21], [-2.1, 0.03, 21]], "#c69c6a");
      for (let i = 0; i < 16; i += 1) {
        const x1 = -2.1 + i * 4.2 / 16, x2 = -2.1 + (i + 1) * 4.2 / 16;
        polygon([[x1, 0.032, 0], [x2, 0.032, 0], [x2, 0.032, 21], [x1, 0.032, 21]], i % 2 ? "#cba474" : "#d8b381", "rgba(90,65,41,.22)");
      }
      for (let z = 2; z < 17; z += 3) line([[-2.1, 0.035, z], [2.1, 0.035, z]], "rgba(90,65,41,.14)");
      line([[-2.1, 0.04, 0], [-2.1, 0.04, 21]], "#8a6e4f", 2);
      line([[2.1, 0.04, 0], [2.1, 0.04, 21]], "#8a6e4f", 2);
      const path = ballPath(scene.aim);
      if (scene.progress === null) {
        line([[path.start.x, 0.05, path.start.z], [path.end.x, 0.05, path.end.z]], "rgba(37,76,53,.75)", 2);
        polygon([[path.end.x, 0.06, path.end.z + 0.3], [path.end.x - 0.18, 0.06, path.end.z - 0.4], [path.end.x + 0.18, 0.06, path.end.z - 0.4]], "#385b42");
      }
      const falling = new Map((scene.fallingPins || []).map(pin => [pin.id, pin]));
      pins.slice().sort((a, b) => b.z - a.z).filter(pin => scene.standingPins.includes(pin.id) || falling.has(pin.id)).forEach(pin => pinMesh(pin, falling.get(pin.id)));
      if (scene.progress === null || scene.progress < 1) {
        const t = scene.progress === null ? 0 : scene.progress;
        const position = ballPosition(scene.aim, t);
        ballMesh(position.x, position.z, t * 22);
      }
      ctx.restore();
      height = rect.height;
      drawPinDeck(scene, falling);
    }
    return { draw };
  }
  window.BowlingRenderer = Object.freeze({ createRenderer, pins, ballPath, ballPosition });
})();
