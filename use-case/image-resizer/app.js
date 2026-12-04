(function () {
  'use strict';

  /* §5.1 step 1: the CSP forbids inline script, so the no-js class is removed here. */
  document.documentElement.classList.remove('no-js');

  /* ---------- Constants ---------- */

  var LIMITS = {
    maxBytes: 26214400,
    maxInPixels: 50000000,
    maxSide: 8192,
    maxOutPixels: 16777216,
    pctMin: 1,
    pctMax: 400,
    qMin: 1,
    qMax: 100,
    qDefault: 85,
    headerBytes: 524288,
    alphaScanPixels: 4000000
  };

  var MIME = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };
  var EXT = { png: 'png', jpeg: 'jpg', webp: 'webp' };
  var LABEL = { png: 'PNG', jpeg: 'JPEG', webp: 'WebP' };
  var ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
  var ACCEPTED_EXTS = ['png', 'jpg', 'jpeg', 'webp'];

  var MSG = {
    unsupported: 'This file isn\'t a supported image. Choose a PNG, JPEG or WebP file.',
    tooLarge: 'This file is too large. Choose an image of 25 MB or less.',
    tooManyPixels: 'This image has too many pixels. Choose one of 50 megapixels or less (for example 8,000 \u00D7 6,000).',
    unreadable: 'This image couldn\'t be read. The file may be damaged. Try another file.',
    several: 'Only the first file was loaded. This tool handles one image at a time.',
    px: 'Enter a whole number from 1 to 8,192.',
    pct: 'Enter a whole number from 1 to 400.',
    quality: 'Enter a whole number from 1 to 100.',
    encode: 'Couldn\'t create the resized image. Try smaller dimensions.',
    fallback: 'WebP output isn\'t supported in this browser, so PNG is selected.',
    stale: 'Not updated \u2013 fix the highlighted field',
    processing: 'Processing\u2026',
    qualityHelp: 'Lower quality makes a smaller file.',
    pngHelp: 'PNG is lossless, so quality doesn\'t apply.',
    choose: 'Choose image',
    chooseAnother: 'Choose another image',
    downloadStarted: 'Download started',
    cleared: 'Cleared'
  };

  var TIMES = { debounce: 300, overlay: 150, reading: 300, announce: 50 };
  var X = ' \u00D7 ';

  /* ---------- DOM ---------- */

  function byId(id) {
    return document.getElementById(id);
  }

  var dom = {
    body: document.body,
    lead: byId('lead'),
    source: byId('source'),
    fileBar: byId('file-bar'),
    thumb: byId('original-thumb'),
    originalName: byId('original-name'),
    originalMeta: byId('original-meta'),
    choose: byId('choose'),
    file: byId('file'),
    reading: byId('reading'),
    fileMessage: byId('file-message'),
    fileMessageIcon: byId('file-message-icon'),
    fileMessageText: byId('file-message-text'),
    dismiss: byId('dismiss'),
    settings: byId('settings'),
    pxFields: byId('px-fields'),
    pctFields: byId('pct-fields'),
    lock: byId('lock'),
    pctTarget: byId('pct-target'),
    formatSet: byId('format'),
    fmt: { png: byId('fmt-png'), jpeg: byId('fmt-jpeg'), webp: byId('fmt-webp') },
    webpUnsupported: byId('webp-unsupported'),
    fallbackNote: byId('fallback-note'),
    alphaNote: byId('alpha-note'),
    qualityRange: byId('quality-range'),
    qualityHelp: byId('quality-help'),
    preview: byId('preview'),
    frame: byId('preview-frame'),
    previewImg: byId('preview-img'),
    overlay: byId('preview-overlay'),
    overlaySpinner: byId('overlay-spinner'),
    overlayText: byId('overlay-text'),
    caption: byId('scale-caption'),
    compareOriginal: byId('compare-original'),
    compareResized: byId('compare-resized'),
    ready: byId('ready'),
    encodeError: byId('encode-error'),
    download: byId('download'),
    saveName: byId('save-name'),
    startOver: byId('start-over'),
    status: byId('status'),
    alert: byId('alert')
  };

  var inputs = {
    width: byId('width'),
    height: byId('height'),
    percent: byId('percent'),
    quality: byId('quality')
  };

  var errorBoxes = {
    width: byId('width-error'),
    height: byId('height-error'),
    percent: byId('percent-error'),
    quality: byId('quality-error'),
    size: byId('size-error')
  };

  var modeRadios = Array.prototype.slice.call(document.querySelectorAll('input[name="mode"]'));
  var formatRadios = Array.prototype.slice.call(document.querySelectorAll('input[name="format"]'));

  /* ---------- State (§4). Nothing here is ever saved. ---------- */

  function initialState(webpEncode) {
    return {
      webpEncode: webpEncode,
      loadToken: 0,
      source: null,
      mode: 'px',
      lock: true,
      raw: { width: '', height: '', percent: '100', quality: String(LIMITS.qDefault) },
      committed: { width: '', height: '', percent: '100', quality: String(LIMITS.qDefault) },
      errors: { width: null, height: null, percent: null, quality: null, size: null },
      target: null,
      format: 'png',
      fallbackNote: false,
      output: null,
      outputStale: false,
      processing: false,
      overlayDue: false,
      encodeError: false,
      renderToken: 0,
      lastKey: null,
      renderTarget: null,
      timers: { debounce: {}, overlay: null, reading: null }
    };
  }

  var state = initialState(detectWebpEncode());
  var pendingAlerts = [];
  var announceTimers = {};

  /* ---------- Small helpers ---------- */

  function fmtThousands(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function fmtBytes(n) {
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }

  function dims(w, h) {
    return w + X + h;
  }

  function parseWhole(raw, min, max) {
    var s = String(raw == null ? '' : raw).trim();
    if (!/^\d+$/.test(s)) return null;
    var n = Number(s);
    if (!Number.isSafeInteger(n) || n < min || n > max) return null;
    return n;
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function addToken(node, attr, id) {
    var list = (node.getAttribute(attr) || '').split(/\s+/).filter(Boolean);
    if (list.indexOf(id) === -1) list.push(id);
    node.setAttribute(attr, list.join(' '));
  }

  function removeToken(node, attr, id) {
    var list = (node.getAttribute(attr) || '').split(/\s+/).filter(function (t) {
      return t && t !== id;
    });
    if (list.length) node.setAttribute(attr, list.join(' '));
    else node.removeAttribute(attr);
  }

  function setToken(node, attr, id, on) {
    if (on) addToken(node, attr, id);
    else removeToken(node, attr, id);
  }

  /* §5.11 live region helper: clear, then set after 50 ms so repeats are read again. */
  function announce(region, text) {
    clearTimeout(announceTimers[region.id]);
    region.textContent = '';
    announceTimers[region.id] = setTimeout(function () {
      region.textContent = text;
    }, TIMES.announce);
  }

  function flushAlerts() {
    if (!pendingAlerts.length) return;
    var text = uniq(pendingAlerts).join(' ');
    pendingAlerts = [];
    announce(dom.alert, text);
  }

  function uniq(list) {
    return list.filter(function (v, i) {
      return list.indexOf(v) === i;
    });
  }

  function nextFrame() {
    return new Promise(function (resolve) {
      var done = false;
      function go() {
        if (done) return;
        done = true;
        setTimeout(resolve, 0);
      }
      if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(go);
      setTimeout(go, 100);
    });
  }

  function revoke(url) {
    if (url) URL.revokeObjectURL(url);
  }

  /* ---------- §5.6 WebP encode detection (behaviour, never the user agent) ---------- */

  function detectWebpEncode() {
    try {
      var c = document.createElement('canvas');
      c.width = 1;
      c.height = 1;
      var ok = c.toDataURL('image/webp').indexOf('data:image/webp') === 0;
      c.width = 0;
      c.height = 0;
      return ok;
    } catch (e) {
      return false;
    }
  }

  /* ---------- §5.2 header sniffing and dimension parsing ---------- */

  function ascii(b, at, len) {
    var s = '';
    for (var i = 0; i < len && at + i < b.length; i++) s += String.fromCharCode(b[at + i]);
    return s;
  }

  function u16be(b, i) { return (b[i] << 8) | b[i + 1]; }
  function u32be(b, i) { return ((b[i] << 24) >>> 0) + ((b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]); }
  function u16le(b, i) { return b[i] | (b[i + 1] << 8); }
  function u24le(b, i) { return b[i] | (b[i + 1] << 8) | (b[i + 2] << 16); }

  function sniffFormat(b) {
    if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47 &&
        b[4] === 0x0D && b[5] === 0x0A && b[6] === 0x1A && b[7] === 0x0A) return 'png';
    if (b.length >= 3 && b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'jpeg';
    if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'webp';
    return null;
  }

  function parsePng(b) {
    if (b.length < 33 || ascii(b, 12, 4) !== 'IHDR') return null;
    var colorType = b[25];
    var alpha = colorType === 4 || colorType === 6;
    var off = 8;
    while (!alpha && off + 8 <= b.length) {
      var len = u32be(b, off);
      var type = ascii(b, off + 4, 4);
      if (type === 'tRNS') alpha = true;
      if (type === 'IDAT' || type === 'IEND') break;
      off += 12 + len;
    }
    return { w: u32be(b, 16), h: u32be(b, 20), alpha: alpha };
  }

  function parseJpeg(b) {
    var i = 2;
    var n = b.length;
    while (i < n) {
      if (b[i] !== 0xFF) return null;
      while (i < n && b[i] === 0xFF) i++;
      if (i >= n) return null;
      var m = b[i];
      i++;
      if (m === 0x01 || m === 0xD8 || (m >= 0xD0 && m <= 0xD7)) continue;
      if (m === 0xD9 || m === 0xDA) return null;
      if (i + 1 >= n) return null;
      var len = u16be(b, i);
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        if (i + 6 >= n) return null;
        return { w: u16be(b, i + 5), h: u16be(b, i + 3), alpha: false };
      }
      if (len < 2) return null;
      i += len;
    }
    return null;
  }

  function parseWebp(b) {
    if (b.length < 30) return null;
    var chunk = ascii(b, 12, 4);
    if (chunk === 'VP8 ') {
      return { w: u16le(b, 26) & 0x3FFF, h: u16le(b, 28) & 0x3FFF, alpha: false };
    }
    if (chunk === 'VP8L') {
      if (b[20] !== 0x2F) return null;
      var b21 = b[21];
      var b22 = b[22];
      var b23 = b[23];
      var b24 = b[24];
      return {
        w: 1 + (((b22 & 0x3F) << 8) | b21),
        h: 1 + (((b24 & 0x0F) << 10) | (b23 << 2) | ((b22 & 0xC0) >> 6)),
        alpha: ((b24 >> 4) & 1) === 1
      };
    }
    if (chunk === 'VP8X') {
      return { w: 1 + u24le(b, 24), h: 1 + u24le(b, 27), alpha: (b[20] & 0x10) !== 0 };
    }
    return null;
  }

  function parseHeader(b, format) {
    try {
      if (format === 'png') return parsePng(b);
      if (format === 'jpeg') return parseJpeg(b);
      if (format === 'webp') return parseWebp(b);
    } catch (e) {
      return null;
    }
    return null;
  }

  /*
   * AC-24: browsers partly decode truncated files (a grey area instead of an
   * error), so check that the file is complete before decoding:
   * JPEG needs an EOI marker (FF D9) after the scan starts (FF D9 cannot occur
   * inside entropy-coded data); PNG needs an IEND chunk; WebP needs the full
   * RIFF length. The tail is checked first, so complete files are cheap.
   */
  function jpegScanStart(b) {
    var i = 2;
    var n = b.length;
    while (i < n) {
      if (b[i] !== 0xFF) return -1;
      while (i < n && b[i] === 0xFF) i++;
      if (i >= n) return -1;
      var m = b[i];
      i++;
      if (m === 0x01 || m === 0xD8 || (m >= 0xD0 && m <= 0xD7)) continue;
      if (m === 0xDA) return i;
      if (m === 0xD9 || i + 1 >= n) return -1;
      var len = u16be(b, i);
      if (len < 2) return -1;
      i += len;
    }
    return -1;
  }

  function findSeq(b, seq, from) {
    var last = b.length - seq.length;
    for (var i = Math.max(0, from); i <= last; i++) {
      var hit = true;
      for (var k = 0; k < seq.length; k++) {
        if (b[i + k] !== seq[k]) {
          hit = false;
          break;
        }
      }
      if (hit) return i;
    }
    return -1;
  }

  async function isComplete(file, format, header) {
    if (format === 'webp') {
      var riff = (header[4] | (header[5] << 8) | (header[6] << 16) | (header[7] << 24)) >>> 0;
      return file.size >= riff + 8;
    }
    var seq = format === 'png' ? [0x49, 0x45, 0x4E, 0x44] : [0xFF, 0xD9];
    var start = 8;
    if (format === 'jpeg') {
      start = jpegScanStart(header);
      if (start < 0) start = 2;
    }
    var tailStart = Math.max(start, file.size - 65536);
    var tail = new Uint8Array(await file.slice(tailStart).arrayBuffer());
    if (findSeq(tail, seq, 0) !== -1) return true;
    if (tailStart <= start) return false;
    var whole = new Uint8Array(await file.slice(start, tailStart + seq.length).arrayBuffer());
    return findSeq(whole, seq, 0) !== -1;
  }

  function isAcceptedType(file) {
    if (file.type) return ACCEPTED_TYPES.indexOf(file.type) !== -1;
    var dot = file.name.lastIndexOf('.');
    var ext = dot >= 0 ? file.name.slice(dot + 1).toLowerCase() : '';
    return ACCEPTED_EXTS.indexOf(ext) !== -1;
  }

  /* ---------- Canvas helpers (§5.5, §5.7) ---------- */

  function newCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function context2d(canvas, opts) {
    var ctx = canvas.getContext('2d', opts);
    if (!ctx) throw new Error('2d context unavailable');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    return ctx;
  }

  function release(canvas) {
    canvas.width = 0;
    canvas.height = 0;
  }

  function drawResized(src, sw, sh, tw, th, fillWhite, temps) {
    var cur = src;
    var cw = sw;
    var ch = sh;
    while (cw >= 2 * tw || ch >= 2 * th) {
      var nw = cw >= 2 * tw ? Math.ceil(cw / 2) : cw;
      var nh = ch >= 2 * th ? Math.ceil(ch / 2) : ch;
      if (nw * nh > LIMITS.maxOutPixels) break;
      var step = newCanvas(nw, nh);
      temps.push(step);
      context2d(step).drawImage(cur, 0, 0, nw, nh);
      if (cur !== src) release(cur);
      cur = step;
      cw = nw;
      ch = nh;
    }
    var out = newCanvas(tw, th);
    temps.push(out);
    var ctx = context2d(out);
    if (fillWhite) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, tw, th);
    }
    ctx.drawImage(cur, 0, 0, tw, th);
    if (cur !== src) release(cur);
    return out;
  }

  function toBlobP(canvas, type, quality) {
    return new Promise(function (resolve) {
      try {
        canvas.toBlob(function (blob) { resolve(blob); }, type, quality);
      } catch (e) {
        resolve(null);
      }
    });
  }

  function scanAlpha(img, w, h) {
    var s = Math.min(1, Math.sqrt(LIMITS.alphaScanPixels / (w * h)));
    var cw = Math.max(1, Math.round(w * s));
    var ch = Math.max(1, Math.round(h * s));
    var c = newCanvas(cw, ch);
    try {
      var ctx = context2d(c, { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, cw, ch);
      var data = ctx.getImageData(0, 0, cw, ch).data;
      for (var i = 3; i < data.length; i += 4) {
        if (data[i] < 255) return true;
      }
      return false;
    } catch (e) {
      return true;
    } finally {
      release(c);
    }
  }

  function decodeImage(img) {
    function waitLoad() {
      return new Promise(function (resolve, reject) {
        if (img.complete) {
          if (img.naturalWidth > 0) resolve();
          else reject(new Error('decode failed'));
          return;
        }
        img.onload = function () { resolve(); };
        img.onerror = function () { reject(new Error('decode failed')); };
      });
    }
    if (typeof img.decode === 'function') {
      return img.decode().catch(waitLoad);
    }
    return waitLoad();
  }

  /* ---------- §5.4 size math: one integer division, Math.round ---------- */

  function lockedHeight(w) {
    var s = state.source;
    return Math.max(1, Math.round(w * s.height / s.width));
  }

  function lockedWidth(h) {
    var s = state.source;
    return Math.max(1, Math.round(h * s.width / s.height));
  }

  function pctTarget(p) {
    var s = state.source;
    return {
      w: Math.max(1, Math.round(s.width * p / 100)),
      h: Math.max(1, Math.round(s.height * p / 100))
    };
  }

  function pctFromWidth(w) {
    return clamp(Math.round(w * 100 / state.source.width), LIMITS.pctMin, LIMITS.pctMax);
  }

  function areaMessage(w, h) {
    return 'That\'s too big. The output can have at most 16,777,216 pixels (for example 4,096' + X +
      '4,096). This size is ' + fmtThousands(w) + X + fmtThousands(h) + ' = ' + fmtThousands(w * h) + ' pixels.';
  }

  function sideMessage(w, h) {
    return 'That\'s too big. Each side can be at most 8,192 pixels. This size is ' +
      fmtThousands(w) + X + fmtThousands(h) + ' pixels.';
  }

  /* ---------- §5.8 file name ---------- */

  function outputFileName(name, w, h, format) {
    var dot = name.lastIndexOf('.');
    var base = dot > 0 ? name.slice(0, dot) : name;
    /* eslint-disable-next-line no-control-regex */
    base = base.replace(/[<>:"/\\|?*\u0000-\u001F\u007F]+/g, '-');
    base = base.replace(/^[\s.-]+|[\s.-]+$/g, '');
    base = Array.from(base).slice(0, 100).join('');
    base = base.replace(/[\s.-]+$/g, '');
    if (!base) base = 'image';
    return base + '-' + w + 'x' + h + '.' + EXT[format];
  }

  /* ---------- Errors and field state (§5.3) ---------- */

  function setFieldError(name, msg) {
    var prev = state.errors[name];
    state.errors[name] = msg || null;
    var box = errorBoxes[name];
    if (msg) {
      box.querySelector('.err-text').textContent = msg;
      box.hidden = false;
    } else {
      box.hidden = true;
    }
    if (name === 'size') {
      linkSizeError();
    } else {
      var input = inputs[name];
      if (msg) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
      setToken(input, 'aria-describedby', box.id, !!msg);
    }
    if (msg && msg !== prev) pendingAlerts.push(msg);
  }

  function linkSizeError() {
    var on = !!state.errors.size;
    setToken(inputs.width, 'aria-describedby', 'size-error', on && state.mode === 'px');
    setToken(inputs.height, 'aria-describedby', 'size-error', on && state.mode === 'px');
    setToken(inputs.percent, 'aria-describedby', 'size-error', on && state.mode === 'pct');
  }

  function clearAllErrors() {
    ['width', 'height', 'percent', 'quality', 'size'].forEach(function (n) {
      setFieldError(n, null);
    });
  }

  function setRaw(name, value) {
    clearTimeout(state.timers.debounce[name]);
    delete state.timers.debounce[name];
    state.raw[name] = value;
    state.committed[name] = value;
    inputs[name].value = value;
  }

  function hasBlockingError() {
    var e = state.errors;
    return !!(e.width || e.height || e.percent || e.size || (state.format !== 'png' && e.quality));
  }

  /* ---------- Commit pipeline: validate → lock sync → output size → render ---------- */

  function validateField(name) {
    if (name === 'width' || name === 'height') {
      var v = parseWhole(state.raw[name], 1, LIMITS.maxSide);
      setFieldError(name, v === null ? MSG.px : null);
      if (v !== null && state.lock) {
        var other = name === 'width' ? 'height' : 'width';
        var ov = name === 'width' ? lockedHeight(v) : lockedWidth(v);
        setRaw(other, String(ov));
        setFieldError(other, ov > LIMITS.maxSide ? MSG.px : null);
      }
    } else if (name === 'percent') {
      var p = parseWhole(state.raw.percent, LIMITS.pctMin, LIMITS.pctMax);
      setFieldError('percent', p === null ? MSG.pct : null);
    } else if (name === 'quality') {
      validateQuality();
    }
  }

  function validateQuality() {
    if (state.format === 'png') {
      setFieldError('quality', null);
      return;
    }
    var q = parseWhole(state.raw.quality, LIMITS.qMin, LIMITS.qMax);
    setFieldError('quality', q === null ? MSG.quality : null);
    if (q !== null) dom.qualityRange.value = String(q);
  }

  /* Commit one text field. Returns true when something changed. */
  function commitValue(name) {
    clearTimeout(state.timers.debounce[name]);
    delete state.timers.debounce[name];
    var value = inputs[name].value;
    if (state.committed[name] === value) return false;
    state.committed[name] = value;
    state.raw[name] = value;
    validateField(name);
    return true;
  }

  function commitField(name) {
    if (!state.source) return;
    if (commitValue(name)) {
      evaluate(true);
      flushAlerts();
    }
  }

  /* Commit any field still waiting for its typing pause, without rendering. */
  function flushPending() {
    Object.keys(state.timers.debounce).forEach(function (name) {
      commitValue(name);
    });
  }

  function scheduleCommit(name) {
    clearTimeout(state.timers.debounce[name]);
    state.timers.debounce[name] = setTimeout(function () {
      delete state.timers.debounce[name];
      commitField(name);
    }, TIMES.debounce);
  }

  function evaluate(announceRender) {
    if (!state.source) return;
    var t = null;
    var sizeMsg = null;
    if (state.mode === 'px') {
      var w = parseWhole(state.raw.width, 1, LIMITS.maxSide);
      var h = parseWhole(state.raw.height, 1, LIMITS.maxSide);
      if (w !== null && h !== null) {
        if (w * h > LIMITS.maxOutPixels) sizeMsg = areaMessage(w, h);
        else t = { w: w, h: h };
      }
    } else {
      var p = parseWhole(state.raw.percent, LIMITS.pctMin, LIMITS.pctMax);
      if (p !== null) {
        var c = pctTarget(p);
        dom.pctTarget.textContent = 'Target: ' + dims(c.w, c.h) + ' px';
        if (c.w * c.h > LIMITS.maxOutPixels) sizeMsg = areaMessage(c.w, c.h);
        else if (c.w > LIMITS.maxSide || c.h > LIMITS.maxSide) sizeMsg = sideMessage(c.w, c.h);
        else t = c;
      } else {
        dom.pctTarget.textContent = 'Target: \u2014';
      }
    }
    setFieldError('size', sizeMsg);
    if (t && !hasBlockingError()) {
      state.target = t;
      requestRender(announceRender);
    } else {
      markStale();
    }
    syncUi();
  }

  function currentQuality() {
    return state.format === 'png' ? null : parseWhole(state.raw.quality, LIMITS.qMin, LIMITS.qMax);
  }

  function requestRender(announceRender) {
    var t = state.target;
    var key = [t.w, t.h, state.format, state.format === 'png' ? '' : currentQuality()].join('|');
    if (!state.outputStale && !state.encodeError && key === state.lastKey &&
        (state.output || state.processing)) {
      return;
    }
    state.lastKey = key;
    render(announceRender);
  }

  function stopProcessing() {
    clearTimeout(state.timers.overlay);
    state.timers.overlay = null;
    state.processing = false;
    state.overlayDue = false;
    dom.frame.setAttribute('aria-busy', 'false');
  }

  /* Invalid input: keep the last valid preview, mark it "Not updated", drop any render in flight. */
  function markStale() {
    if (state.processing) {
      state.renderToken++;
      stopProcessing();
    }
    state.outputStale = true;
    state.lastKey = null;
  }

  /* ---------- §5.5 render pipeline ---------- */

  async function render(announceRender) {
    var src = state.source;
    var t = state.target;
    var fmt = state.format;
    var lossy = fmt !== 'png';
    var q = currentQuality();
    var token = ++state.renderToken;

    state.processing = true;
    state.outputStale = false;
    state.encodeError = false;
    state.overlayDue = false;
    state.renderTarget = { w: t.w, h: t.h, format: fmt };
    dom.frame.setAttribute('aria-busy', 'true');
    clearTimeout(state.timers.overlay);
    state.timers.overlay = setTimeout(function () {
      if (token === state.renderToken && state.processing) {
        state.overlayDue = true;
        syncUi();
      }
    }, TIMES.overlay);
    syncUi();

    await nextFrame();
    if (token !== state.renderToken) return;

    var blob = null;
    var temps = [];
    try {
      var canvas = drawResized(src.img, src.width, src.height, t.w, t.h, fmt === 'jpeg', temps);
      blob = await toBlobP(canvas, MIME[fmt], lossy ? q / 100 : undefined);
    } catch (e) {
      blob = null;
    } finally {
      temps.forEach(release);
    }
    if (token !== state.renderToken) return;

    stopProcessing();
    if (!blob || blob.size === 0 || blob.type !== MIME[fmt]) {
      state.encodeError = true;
      pendingAlerts.push(MSG.encode);
      flushAlerts();
    } else {
      if (state.output) revoke(state.output.url);
      state.output = {
        blob: blob,
        url: URL.createObjectURL(blob),
        w: t.w,
        h: t.h,
        format: fmt,
        bytes: blob.size,
        name: outputFileName(src.name, t.w, t.h, fmt)
      };
      dom.previewImg.alt = 'Resized preview, ' + dims(t.w, t.h) + ' pixels';
      dom.previewImg.src = state.output.url;
      dom.previewImg.hidden = false;
      if (announceRender) announce(dom.status, 'Resized to ' + dims(t.w, t.h) + ' pixels');
    }
    syncUi();
  }

  /* ---------- UI sync ---------- */

  function canDownload() {
    return !!state.output && !state.processing && !state.outputStale && !state.encodeError && !hasBlockingError();
  }

  function syncDownload() {
    var enabled = canDownload();
    if (!enabled && document.activeElement === dom.download) dom.startOver.focus();
    dom.download.disabled = !enabled;
  }

  function syncModeUi() {
    var pct = state.mode === 'pct';
    dom.pxFields.hidden = pct;
    dom.pctFields.hidden = !pct;
    modeRadios.forEach(function (r) { r.checked = r.value === state.mode; });
    dom.lock.checked = state.lock;
    dom.pxFields.classList.toggle('is-unlocked', !state.lock);
    linkSizeError();
  }

  function syncOutputUi() {
    var fmt = state.format;
    var png = fmt === 'png';
    formatRadios.forEach(function (r) { r.checked = r.value === fmt; });
    dom.qualityRange.disabled = png;
    inputs.quality.disabled = png;
    dom.qualityHelp.textContent = png ? MSG.pngHelp : MSG.qualityHelp;

    dom.fallbackNote.hidden = !state.fallbackNote;
    setToken(dom.formatSet, 'aria-describedby', 'fallback-note', state.fallbackNote);

    var alpha = !!(state.source && state.source.hasAlpha && fmt === 'jpeg');
    dom.alphaNote.hidden = !alpha;
    setToken(dom.fmt.jpeg, 'aria-describedby', 'alpha-note', alpha);
  }

  function syncPreviewUi() {
    var showProcessing = state.processing && state.overlayDue;
    var showStale = !state.processing && (state.outputStale || state.encodeError);
    dom.overlay.hidden = !(showProcessing || showStale);
    dom.overlaySpinner.hidden = !showProcessing;
    dom.overlayText.textContent = showProcessing ? MSG.processing : MSG.stale;

    var s = state.source;
    if (s) {
      dom.compareOriginal.textContent = dims(s.width, s.height) + ' px \u00B7 ' + LABEL[s.format] + ' \u00B7 ' + fmtBytes(s.bytes);
    }
    var o = state.output;
    if (state.processing && state.renderTarget) {
      var r = state.renderTarget;
      dom.compareResized.textContent = dims(r.w, r.h) + ' px \u00B7 ' + LABEL[r.format] + ' \u00B7 \u2014';
    } else if (o) {
      dom.compareResized.textContent = dims(o.w, o.h) + ' px \u00B7 ' + LABEL[o.format] + ' \u00B7 ' + fmtBytes(o.bytes);
    } else {
      dom.compareResized.textContent = '\u2014';
    }

    var ready = canDownload();
    dom.ready.hidden = !ready;
    dom.encodeError.hidden = !state.encodeError;
    if (o) {
      dom.saveName.textContent = 'Saves as ' + o.name;
      dom.saveName.hidden = false;
    } else {
      dom.saveName.textContent = '';
      dom.saveName.hidden = true;
    }
    if (!o) dom.caption.textContent = '';
  }

  function syncUi() {
    syncOutputUi();
    syncPreviewUi();
    syncDownload();
  }

  /* §5.13 scale caption */
  function updateCaption() {
    var o = state.output;
    if (!o || dom.previewImg.hidden || !dom.previewImg.complete || !dom.previewImg.naturalWidth) {
      if (!o) dom.caption.textContent = '';
      return;
    }
    var shown = dom.previewImg.getBoundingClientRect().width;
    if (!shown) return;
    var ratio = shown / o.w;
    dom.caption.textContent = ratio >= 0.995
      ? 'Shown at actual size'
      : 'Shown at ' + clamp(Math.round(ratio * 100), 1, 99) + ' % of actual size';
  }

  /* ---------- File messages (S9, S10) ---------- */

  function showFileMessage(text, kind) {
    var info = kind === 'info';
    dom.fileMessage.classList.toggle('is-info', info);
    dom.fileMessageIcon.textContent = info ? '\u24D8' : '\u26A0';
    dom.fileMessageText.textContent = text;
    dom.fileMessage.hidden = false;
  }

  function hideFileMessage() {
    dom.fileMessage.hidden = true;
    dom.fileMessageText.textContent = '';
  }

  function hideReading() {
    clearTimeout(state.timers.reading);
    state.timers.reading = null;
    dom.reading.hidden = true;
  }

  function rejectFile(token, msg) {
    if (token !== state.loadToken) return;
    hideReading();
    showFileMessage(msg, 'error');
    announce(dom.alert, msg);
  }

  /* ---------- §5.2 loading pipeline ---------- */

  async function handleFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    var file = files[0];
    var several = files.length > 1;
    var token = ++state.loadToken;
    hideReading();

    if (!isAcceptedType(file)) return rejectFile(token, MSG.unsupported);
    if (file.size > LIMITS.maxBytes) return rejectFile(token, MSG.tooLarge);

    state.timers.reading = setTimeout(function () {
      if (token === state.loadToken) dom.reading.hidden = false;
    }, TIMES.reading);

    var header;
    try {
      header = new Uint8Array(await file.slice(0, LIMITS.headerBytes).arrayBuffer());
    } catch (e) {
      return rejectFile(token, MSG.unreadable);
    }
    if (token !== state.loadToken) return;

    var format = sniffFormat(header);
    if (!format) return rejectFile(token, MSG.unreadable);
    var info = parseHeader(header, format);
    if (info && info.w * info.h > LIMITS.maxInPixels) return rejectFile(token, MSG.tooManyPixels);

    var complete = false;
    try {
      complete = await isComplete(file, format, header);
    } catch (e) {
      complete = false;
    }
    if (token !== state.loadToken) return;
    if (!complete) return rejectFile(token, MSG.unreadable);

    var url = URL.createObjectURL(file);
    var img = new Image();
    img.decoding = 'async';
    var ok = false;
    try {
      img.src = url;
      await decodeImage(img);
      ok = img.naturalWidth > 0 && img.naturalHeight > 0;
    } catch (e) {
      ok = false;
    }
    if (token !== state.loadToken) {
      revoke(url);
      return;
    }
    if (!ok) {
      revoke(url);
      return rejectFile(token, MSG.unreadable);
    }
    var w = img.naturalWidth;
    var h = img.naturalHeight;
    if (w * h > LIMITS.maxInPixels) {
      revoke(url);
      return rejectFile(token, MSG.tooManyPixels);
    }

    var alphaPossible = format === 'jpeg' ? false : (info ? info.alpha : true);
    var hasAlpha = false;
    if (alphaPossible) hasAlpha = scanAlpha(img, w, h);

    commitSource({
      name: file.name,
      bytes: file.size,
      format: format,
      width: w,
      height: h,
      url: url,
      img: img,
      hasAlpha: hasAlpha
    }, several);
  }

  function clearTimers() {
    Object.keys(state.timers.debounce).forEach(function (k) {
      clearTimeout(state.timers.debounce[k]);
    });
    state.timers.debounce = {};
    clearTimeout(state.timers.overlay);
    state.timers.overlay = null;
    hideReading();
  }

  function commitSource(src, several) {
    clearTimers();
    state.renderToken++;
    stopProcessing();
    if (state.source) revoke(state.source.url);
    if (state.output) revoke(state.output.url);

    /* AC-8, AC-9: reset everything to the defaults for this image. */
    state.source = src;
    state.output = null;
    state.renderTarget = null;
    state.mode = 'px';
    state.lock = true;
    state.target = null;
    state.outputStale = false;
    state.encodeError = false;
    state.lastKey = null;
    var fallback = src.format === 'webp' && !state.webpEncode;
    state.format = fallback ? 'png' : src.format;
    state.fallbackNote = fallback;
    setRaw('width', String(src.width));
    setRaw('height', String(src.height));
    setRaw('percent', '100');
    setRaw('quality', String(LIMITS.qDefault));
    dom.qualityRange.value = String(LIMITS.qDefault);
    clearAllErrors();
    pendingAlerts = [];

    dom.previewImg.removeAttribute('src');
    dom.previewImg.alt = '';
    dom.previewImg.hidden = true;
    dom.caption.textContent = '';
    dom.thumb.src = src.url;
    dom.thumb.alt = 'Original image, ' + dims(src.width, src.height) + ' pixels';
    dom.originalName.textContent = src.name;
    dom.originalMeta.textContent = 'Original \u00B7 ' + LABEL[src.format] + ' \u00B7 ' +
      dims(src.width, src.height) + ' px \u00B7 ' + fmtBytes(src.bytes);
    dom.pctTarget.textContent = 'Target: ' + dims(src.width, src.height) + ' px';

    dom.choose.textContent = MSG.chooseAnother;
    dom.body.classList.add('is-loaded');
    dom.lead.hidden = true;
    dom.fileBar.hidden = false;
    dom.settings.hidden = false;
    dom.preview.hidden = false;
    hideFileMessage();
    if (several) showFileMessage(MSG.several, 'info');
    syncModeUi();

    /* F2: defaults may already be over the output limits; errors join the load message. */
    setFieldError('width', src.width > LIMITS.maxSide ? MSG.px : null);
    setFieldError('height', src.height > LIMITS.maxSide ? MSG.px : null);
    evaluate(false);

    var extras = [];
    if (fallback) extras.push(MSG.fallback);
    uniq(pendingAlerts).forEach(function (m) { extras.push(m); });
    pendingAlerts = [];
    if (several) extras.push(MSG.several);
    var text = 'Loaded ' + src.name + ', ' + dims(src.width, src.height) + ' pixels';
    if (extras.length) text += '. ' + extras.join(' ');
    announce(dom.status, text);
  }

  /* ---------- §5.4 mode switching and lock ---------- */

  function setMode(mode) {
    if (!state.source || mode === state.mode) return;
    flushPending();
    if (mode === 'pct') {
      var p = state.target ? pctFromWidth(state.target.w) : 100;
      setRaw('percent', String(p));
      setFieldError('percent', null);
      setFieldError('width', null);
      setFieldError('height', null);
      state.mode = 'pct';
    } else {
      var t = state.target || { w: state.source.width, h: state.source.height };
      setRaw('width', String(t.w));
      setRaw('height', String(t.h));
      setFieldError('percent', null);
      setFieldError('width', t.w > LIMITS.maxSide ? MSG.px : null);
      setFieldError('height', t.h > LIMITS.maxSide ? MSG.px : null);
      state.lock = true;
      state.mode = 'px';
    }
    syncModeUi();
    evaluate(true);
    flushAlerts();
  }

  function setLock(on) {
    if (!state.source) return;
    flushPending();
    state.lock = on;
    syncModeUi();
    if (on) {
      var w = parseWhole(state.raw.width, 1, LIMITS.maxSide);
      if (w !== null) {
        var h = lockedHeight(w);
        setRaw('height', String(h));
        setFieldError('height', h > LIMITS.maxSide ? MSG.px : null);
      }
    }
    evaluate(true);
    flushAlerts();
  }

  function setFormat(fmt) {
    if (!state.source || fmt === state.format) return;
    flushPending();
    state.format = fmt;
    state.fallbackNote = false;
    validateQuality();
    evaluate(true);
    flushAlerts();
  }

  /* ---------- §5.8 download ---------- */

  function download() {
    if (!canDownload()) return;
    var a = document.createElement('a');
    a.href = state.output.url;
    a.download = state.output.name;
    a.hidden = true;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    announce(dom.status, MSG.downloadStarted);
  }

  /* ---------- §5.9 start over ---------- */

  function startOver() {
    clearTimers();
    var webp = state.webpEncode;
    var loadToken = state.loadToken + 1;
    var renderToken = state.renderToken + 1;
    if (state.source) revoke(state.source.url);
    if (state.output) revoke(state.output.url);
    dom.thumb.removeAttribute('src');
    dom.thumb.alt = '';
    dom.previewImg.removeAttribute('src');
    dom.previewImg.alt = '';
    dom.previewImg.hidden = true;

    state = initialState(webp);
    state.loadToken = loadToken;
    state.renderToken = renderToken;
    pendingAlerts = [];
    stopProcessing();
    clearAllErrors();
    pendingAlerts = [];

    ['width', 'height', 'percent', 'quality'].forEach(function (n) {
      inputs[n].value = state.raw[n];
    });
    dom.qualityRange.value = String(LIMITS.qDefault);
    dom.body.classList.remove('is-loaded');
    dom.source.classList.remove('is-dragover');
    dom.lead.hidden = false;
    dom.fileBar.hidden = true;
    dom.settings.hidden = true;
    dom.preview.hidden = true;
    dom.originalName.textContent = '';
    dom.originalMeta.textContent = '';
    dom.caption.textContent = '';
    hideFileMessage();
    dom.choose.textContent = MSG.choose;
    dom.file.value = '';
    syncModeUi();
    syncUi();
    clearTimeout(announceTimers.alert);
    dom.alert.textContent = '';
    dom.choose.focus();
    announce(dom.status, MSG.cleared);
  }

  /* ---------- §5.10 drag and drop ---------- */

  var dragDepth = 0;

  function hasFiles(e) {
    var types = e.dataTransfer && e.dataTransfer.types;
    return !!types && Array.prototype.indexOf.call(types, 'Files') !== -1;
  }

  function endDrag() {
    dragDepth = 0;
    dom.source.classList.remove('is-dragover');
  }

  dom.source.addEventListener('dragenter', function (e) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth++;
    dom.source.classList.add('is-dragover');
  });

  dom.source.addEventListener('dragover', function (e) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    dom.source.classList.add('is-dragover');
  });

  dom.source.addEventListener('dragleave', function (e) {
    if (!hasFiles(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dom.source.classList.remove('is-dragover');
  });

  dom.source.addEventListener('drop', function (e) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    endDrag();
    handleFiles(e.dataTransfer.files);
  });

  window.addEventListener('dragover', function (e) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    if (!dom.source.contains(e.target)) e.dataTransfer.dropEffect = 'none';
  });

  window.addEventListener('drop', function (e) {
    if (hasFiles(e)) e.preventDefault();
    endDrag();
  });

  /* ---------- Event wiring ---------- */

  dom.choose.addEventListener('click', function () {
    dom.file.click();
  });

  dom.file.addEventListener('change', function () {
    var files = Array.prototype.slice.call(dom.file.files || []);
    dom.file.value = '';
    handleFiles(files);
  });

  dom.dismiss.addEventListener('click', function () {
    hideFileMessage();
    dom.choose.focus();
  });

  Object.keys(inputs).forEach(function (name) {
    var input = inputs[name];
    input.addEventListener('input', function () {
      if (name === 'quality') {
        var q = parseWhole(input.value, LIMITS.qMin, LIMITS.qMax);
        if (q !== null) dom.qualityRange.value = String(q);
      }
      scheduleCommit(name);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') commitField(name);
    });
    input.addEventListener('change', function () {
      commitField(name);
    });
  });

  dom.qualityRange.addEventListener('input', function () {
    inputs.quality.value = dom.qualityRange.value;
    scheduleCommit('quality');
  });

  modeRadios.forEach(function (r) {
    r.addEventListener('change', function () {
      if (r.checked) setMode(r.value);
    });
  });

  formatRadios.forEach(function (r) {
    r.addEventListener('change', function () {
      if (r.checked) setFormat(r.value);
    });
  });

  dom.lock.addEventListener('change', function () {
    setLock(dom.lock.checked);
  });

  dom.download.addEventListener('click', download);
  dom.startOver.addEventListener('click', startOver);

  dom.previewImg.addEventListener('load', updateCaption);
  if (typeof window.ResizeObserver === 'function') {
    new window.ResizeObserver(function () { updateCaption(); }).observe(dom.frame);
  } else {
    window.addEventListener('resize', updateCaption);
  }

  window.addEventListener('pagehide', function (e) {
    if (e.persisted) return;
    if (state.source) revoke(state.source.url);
    if (state.output) revoke(state.output.url);
  });

  /* ---------- §5.1 start-up ---------- */

  if (!state.webpEncode) {
    dom.fmt.webp.disabled = true;
    addToken(dom.fmt.webp, 'aria-describedby', 'webp-unsupported');
    dom.webpUnsupported.hidden = false;
  }
  syncModeUi();
})();
