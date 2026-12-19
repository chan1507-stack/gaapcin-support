/* ============================================================
   GaapCin Live Collaborative Rooms (Firebase Firestore Spark)
   + Zero-Dependency ISO/IEC 18004 QR Code Encoder (V1–V10, EC M)
   ============================================================ */
(() => {
  'use strict';

  // ------------------------------------------------------------------
  // 1. Firebase Config (Fill in your free Spark project credentials)
  //    See FIREBASE_COLLAB_SETUP.md (2-minute setup guide)
  // ------------------------------------------------------------------
  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyCfM1KO6Wign9J36EX0li3YPb3-AjwhETc',
    authDomain: 'gaapcin-aa-split.firebaseapp.com',
    projectId: 'gaapcin-aa-split',
    storageBucket: 'gaapcin-aa-split.firebasestorage.app',
    messagingSenderId: '379614049922',
    appId: '1:379614049922:web:838dc77e60b0b3dc73669b'
  };

  const FIREBASE_SDK_VERSION = '13.4.0';
  const ROOM_TTL_DAYS = 30;
  const ROOM_TTL_MS = ROOM_TTL_DAYS * 24 * 60 * 60 * 1000;
  const WEB_ROOM_BASE_URL = 'https://chan1507-stack.github.io/gaapcin-support/room/';
  const SUPPORT_DOWNLOAD_URL = 'https://chan1507-stack.github.io/gaapcin-support/';

  // Crockford Base32 (excludes 0, O, 1, I, L to avoid human typos)
  const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

  function isFirebaseConfigured() {
    return !!(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
  }

  function generateRoomCode() {
    const arr = new Uint8Array(8);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < 8; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += CODE_ALPHABET[arr[i] % CODE_ALPHABET.length];
    }
    return code;
  }

  function normalizeRoomCode(raw) {
    if (!raw) return '';
    let str = String(raw).trim();
    // Support pasting full share URL
    const match = str.match(/[?&#]r=([A-Za-z0-9-]+)/i);
    if (match && match[1]) str = match[1];
    const clean = str.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 6 || clean.length > 16) return '';
    return clean;
  }

  function formatRoomCode(code) {
    const c = normalizeRoomCode(code);
    if (c.length === 8) return `${c.slice(0, 4)}-${c.slice(4)}`;
    return c;
  }

  function buildRoomShareUrl(roomCode) {
    const c = normalizeRoomCode(roomCode);
    return `${WEB_ROOM_BASE_URL}?r=${encodeURIComponent(c)}`;
  }

  function getRoomCodeFromCurrentUrl() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      const fromQuery = normalizeRoomCode(params.get('r') || params.get('room') || '');
      if (fromQuery) return fromQuery;
      const hash = window.location.hash || '';
      const m = hash.match(/r=([A-Za-z0-9-]+)/i);
      if (m && m[1]) return normalizeRoomCode(m[1]);
    } catch (e) {}
    return '';
  }

  function getDaysLeft(expireAtMs) {
    if (!expireAtMs) return ROOM_TTL_DAYS;
    const diff = Number(expireAtMs) - Date.now();
    if (diff <= 0) return 0;
    return Math.max(1, Math.ceil(diff / (24 * 60 * 60 * 1000)));
  }

  // ------------------------------------------------------------------
  // 2. Pure-JS ISO/IEC 18004 QR Code Generator (Byte Mode, EC Level M)
  //    Supports Versions 1..10 (up to 213 UTF-8 bytes)
  // ------------------------------------------------------------------
  const QR_V_SPEC = [
    null,
    // [totalCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, maxBytes, alignCoords]
    [26, 10, 1, 16, 0, 0, 14, []],
    [44, 16, 1, 28, 0, 0, 26, [6, 18]],
    [70, 26, 1, 44, 0, 0, 42, [6, 22]],
    [100, 18, 2, 32, 0, 0, 62, [6, 26]],
    [134, 24, 2, 43, 0, 0, 84, [6, 30]],
    [172, 16, 4, 27, 0, 0, 106, [6, 34]],
    [196, 18, 4, 31, 0, 0, 122, [6, 22, 38]],
    [242, 22, 2, 38, 2, 39, 152, [6, 24, 42]],
    [292, 22, 3, 36, 2, 37, 180, [6, 26, 46]],
    [346, 26, 4, 43, 1, 44, 213, [6, 28, 50]]
  ];

  const QR_VERSION_INFO = {
    7: 0x07C94,
    8: 0x085BC,
    9: 0x09A99,
    10: 0x0A4D3
  };

  // GF(256) with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const rem = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < ecCount - 1; j++) {
        rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
      }
      rem[ecCount - 1] = gfMul(gen[ecCount], factor);
    }
    return rem;
  }

  function bchFormatBits(maskId) {
    // EC Level M = 00
    const data = (0b00 << 3) | (maskId & 7);
    let rem = data << 10;
    for (let i = 14; i >= 10; i--) {
      if ((rem >> i) & 1) rem ^= (0x537 << (i - 10));
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const enc = unescape(encodeURIComponent(str));
    const out = [];
    for (let i = 0; i < enc.length; i++) out.push(enc.charCodeAt(i));
    return out;
  }

  function encodeQrMatrix(text) {
    const bytes = utf8Bytes(String(text || ''));
    let version = 0;
    for (let v = 1; v <= 10; v++) {
      if (bytes.length <= QR_V_SPEC[v][6]) {
        version = v;
        break;
      }
    }
    if (!version) throw new Error('QR text exceeds max length (213 bytes)');

    const [totalCw, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, , alignCoords] = QR_V_SPEC[version];
    const totalDataCw = g1Blocks * g1Data + g2Blocks * g2Data;

    // 1. Build bit stream: Mode (0100 = Byte) + Count + Data + Terminator + Pad
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4);
    pushBits(bytes.length, version >= 10 ? 16 : 8);
    for (const b of bytes) pushBits(b, 8);
    const maxDataBits = totalDataCw * 8;
    const termLen = Math.min(4, maxDataBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCodewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byteVal = 0;
      for (let j = 0; j < 8; j++) byteVal = (byteVal << 1) | bits[i + j];
      dataCodewords.push(byteVal);
    }
    const padBytes = [0xEC, 0x11];
    let padIdx = 0;
    while (dataCodewords.length < totalDataCw) {
      dataCodewords.push(padBytes[padIdx % 2]);
      padIdx++;
    }

    // 2. Split into RS blocks & compute EC codewords
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < g1Blocks; i++) {
      const blk = dataCodewords.slice(offset, offset + g1Data);
      offset += g1Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeRemainder(blk, ecPerBlock));
    }
    for (let i = 0; i < g2Blocks; i++) {
      const blk = dataCodewords.slice(offset, offset + g2Data);
      offset += g2Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeRemainder(blk, ecPerBlock));
    }

    // 3. Interleave data & EC codewords
    const finalCodewords = [];
    const maxDataLen = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) finalCodewords.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        finalCodewords.push(ecBlocks[b][i]);
      }
    }

    // 4. Construct module grid & function patterns
    const size = 17 + 4 * version;
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
    const baseModules = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, dark) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      isFunc[r][c] = 1;
      baseModules[r][c] = dark ? 1 : 0;
    };

    const drawFinder = (top, left) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark = inOuter && (
            dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
          );
          setFunc(r, c, dark);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Alignment patterns
    for (const r of alignCoords) {
      for (const c of alignCoords) {
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFunc(r + dr, c + dc, dist !== 1);
          }
        }
      }
    }

    // Dark module
    setFunc(4 * version + 9, 8, true);

    // Reserve format info cells
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) { setFunc(8, i, false); setFunc(i, 8, false); }
    }
    for (let i = 0; i < 8; i++) setFunc(8, size - 1 - i, false);
    for (let i = 0; i < 7; i++) setFunc(size - 1 - i, 8, false);

    // Version info for v >= 7
    if (version >= 7) {
      const verBits = QR_VERSION_INFO[version];
      for (let i = 0; i < 18; i++) {
        const dark = ((verBits >> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setFunc(a, b, dark);
        setFunc(b, a, dark);
      }
    }

    // 5. Place data bits in 2-column zig-zag
    const dataBits = [];
    for (const cw of finalCodewords) {
      for (let b = 7; b >= 0; b--) dataBits.push((cw >> b) & 1);
    }
    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col = 5; // skip vertical timing column
      for (let step = 0; step < size; step++) {
        const row = upward ? (size - 1 - step) : step;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (!isFunc[row][c]) {
            baseModules[row][c] = bitIdx < dataBits.length ? dataBits[bitIdx] : 0;
            bitIdx++;
          }
        }
      }
      upward = !upward;
    }

    // 6. Evaluate all 8 masks & pick lowest penalty
    const maskPred = [
      (r, c) => (r + c) % 2 === 0,
      (r) => r % 2 === 0,
      (_, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
    ];

    const writeFormat = (grid, maskId) => {
      const fmt = bchFormatBits(maskId);
      const topLeftCoords = [
        [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
        [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
      ];
      for (let i = 0; i < 15; i++) {
        const bit = (fmt >> (14 - i)) & 1;
        const [r, c] = topLeftCoords[i];
        grid[r][c] = bit;
      }
      for (let i = 0; i < 7; i++) {
        grid[size - 1 - i][8] = (fmt >> (14 - i)) & 1;
      }
      for (let i = 0; i < 8; i++) {
        grid[8][size - 8 + i] = (fmt >> (7 - i)) & 1;
      }
    };

    const scorePenalty = (grid) => {
      let penalty = 0;
      // Rule 1: runs of >= 5 same color
      for (let r = 0; r < size; r++) {
        let runColor = grid[r][0], runLen = 1;
        for (let c = 1; c < size; c++) {
          if (grid[r][c] === runColor) {
            runLen++;
            if (runLen === 5) penalty += 3;
            else if (runLen > 5) penalty += 1;
          } else {
            runColor = grid[r][c];
            runLen = 1;
          }
        }
      }
      for (let c = 0; c < size; c++) {
        let runColor = grid[0][c], runLen = 1;
        for (let r = 1; r < size; r++) {
          if (grid[r][c] === runColor) {
            runLen++;
            if (runLen === 5) penalty += 3;
            else if (runLen > 5) penalty += 1;
          } else {
            runColor = grid[r][c];
            runLen = 1;
          }
        }
      }
      // Rule 2: 2x2 blocks
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const v = grid[r][c];
          if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
            penalty += 3;
          }
        }
      }
      // Rule 4: balance
      let darkCount = 0;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) darkCount += grid[r][c];
      }
      const k = Math.floor(Math.abs((darkCount * 100 / (size * size)) - 50) / 5);
      penalty += k * 10;
      return penalty;
    };

    let bestGrid = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const grid = baseModules.map((row, r) => {
        const copy = new Uint8Array(row);
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && maskPred[m](r, c)) copy[c] ^= 1;
        }
        return copy;
      });
      writeFormat(grid, m);
      const sc = scorePenalty(grid);
      if (sc < bestScore) {
        bestScore = sc;
        bestGrid = grid;
      }
    }

    return { size, version, modules: bestGrid };
  }

  function renderQrToCanvas(canvas, text, opts = {}) {
    if (!canvas) return null;
    const qr = encodeQrMatrix(text);
    const quiet = opts.quietZone != null ? opts.quietZone : 4;
    const totalModules = qr.size + quiet * 2;
    const pixelSize = opts.size || 240;
    const scale = Math.max(2, Math.floor((pixelSize * 2) / totalModules));
    const dim = totalModules * scale;

    canvas.width = dim;
    canvas.height = dim;
    canvas.style.width = `${pixelSize}px`;
    canvas.style.height = `${pixelSize}px`;

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = opts.bgColor || '#FFFFFF';
    ctx.fillRect(0, 0, dim, dim);

    ctx.fillStyle = opts.fgColor || '#132A3E';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }
    return qr;
  }

  // ------------------------------------------------------------------
  // 3. Trip <-> Firestore Document Serialization (Conflict-Free Maps)
  // ------------------------------------------------------------------
  function clampMap(obj, maxKeys) {
    const out = {};
    let n = 0;
    for (const [k, v] of Object.entries(obj || {})) {
      if (n >= maxKeys) break;
      out[k] = v;
      n++;
    }
    return out;
  }

  function tripToRoomDoc(trip, hostUid, actorName, actionText, existingMeta = {}) {
    const now = Date.now();
    const safeActor = String(actorName || '房主').slice(0, 30);
    const membersMap = {};
    (trip.members || []).slice(0, 24).forEach((m, idx) => {
      membersMap[m.id] = { id: m.id, name: String(m.name || '成員').slice(0, 24), order: idx };
    });

    const expensesMap = {};
    (trip.expenses || []).slice(0, 300).forEach((exp) => {
      expensesMap[exp.id] = {
        ...exp,
        updatedAt: exp.updatedAt || exp.createdAt || now,
        updatedBy: String(exp.updatedBy || safeActor).slice(0, 30),
        deleted: false
      };
    });

    return {
      roomCode: existingMeta.roomCode || '',
      schemaVersion: 1,
      title: String(trip.title || '多人協作活動').slice(0, 80),
      type: trip.type === 'travel' ? 'travel' : 'dinner',
      baseCurrency: String(trip.baseCurrency || 'HKD').slice(0, 3),
      defaultExpenseCurrency: String(trip.defaultExpenseCurrency || trip.baseCurrency || 'HKD').slice(0, 3),
      rates: clampMap(trip.rates, 20),
      customRateCodes: clampMap(trip.customRateCodes, 20),
      fxUpdatedAt: trip.fxUpdatedAt || null,
      fxSource: String(trip.fxSource || 'offline').slice(0, 40),
      membersMap,
      expensesMap,
      paidTransferKeys: clampMap(trip.paidTransferKeys, 100),
      locked: !!existingMeta.locked,
      hostUid: existingMeta.hostUid || hostUid || 'local_host',
      createdAt: existingMeta.createdAt || now,
      updatedAt: now,
      lastActor: safeActor,
      lastAction: String(actionText || '開啟了多人即時協作房間').slice(0, 115),
      expireAtMs: now + ROOM_TTL_MS
    };
  }

  function roomDocToTrip(docData, fallbackTripId) {
    const membersArr = Object.values(docData.membersMap || {})
      .filter((m) => m && m.id && !m.deleted)
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
      .map((m) => ({ id: m.id, name: m.name }));

    const expensesArr = Object.values(docData.expensesMap || {})
      .filter((e) => e && e.id && !e.deleted)
      .sort((a, b) => (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0))
      .map((e) => ({
        id: e.id,
        category: e.category || 'other',
        title: e.title || '消費',
        amount: Number(e.amount) || 0,
        currency: e.currency || docData.baseCurrency || 'HKD',
        customRate: e.customRate || null,
        taxPct: Number(e.taxPct) || 0,
        payerId: e.payerId || (membersArr[0] ? membersArr[0].id : ''),
        splitMode: e.splitMode || 'equal',
        participants: Array.isArray(e.participants) ? e.participants : membersArr.map((m) => m.id),
        splitValues: e.splitValues && typeof e.splitValues === 'object' ? e.splitValues : {},
        createdAt: Number(e.createdAt) || Date.now(),
        updatedAt: Number(e.updatedAt) || Number(e.createdAt) || Date.now(),
        updatedBy: e.updatedBy || ''
      }));

    let expireAtMs = Number(docData.expireAtMs) || 0;
    if (!expireAtMs && docData.expireAt && typeof docData.expireAt.toMillis === 'function') {
      expireAtMs = docData.expireAt.toMillis();
    }

    return {
      trip: {
        id: fallbackTripId || `room_${docData.roomCode || 'shared'}`,
        title: docData.title || '多人協作活動',
        type: docData.type === 'travel' ? 'travel' : 'dinner',
        baseCurrency: docData.baseCurrency || 'HKD',
        defaultExpenseCurrency: docData.defaultExpenseCurrency || docData.baseCurrency || 'HKD',
        rates: docData.rates || {},
        customRateCodes: docData.customRateCodes || {},
        fxUpdatedAt: docData.fxUpdatedAt || null,
        fxSource: docData.fxSource || 'offline',
        members: membersArr,
        expenses: expensesArr,
        paidTransferKeys: docData.paidTransferKeys || {},
        createdAt: Number(docData.createdAt) || Date.now(),
        updatedAt: Number(docData.updatedAt) || Date.now(),
        collabRoomCode: docData.roomCode || ''
      },
      meta: {
        roomCode: docData.roomCode || '',
        locked: !!docData.locked,
        hostUid: docData.hostUid || '',
        updatedAt: Number(docData.updatedAt) || Date.now(),
        lastActor: docData.lastActor || '',
        lastAction: docData.lastAction || '',
        expireAtMs: expireAtMs || (Date.now() + ROOM_TTL_MS)
      }
    };
  }

  // ------------------------------------------------------------------
  // 4. Lazy Firebase SDK Loader + Live Firestore Client
  //    Falls back cleanly to Local Demo Sync (BroadcastChannel) if
  //    FIREBASE_CONFIG is not yet configured.
  // ------------------------------------------------------------------
  let fbLoadPromise = null;
  let fbDb = null;
  let fbAuth = null;
  let fbUid = null;
  let activeUnsub = null;
  let demoChannel = null;

  const DEMO_STORAGE_PREFIX = 'gaapcin_demo_room_v1_';
  const DEMO_UID_KEY = 'gaapcin_demo_uid_v1';
  const demoMemoryRooms = new Map();

  function getDemoUid() {
    try {
      let id = localStorage.getItem(DEMO_UID_KEY);
      if (!id) {
        id = `demo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem(DEMO_UID_KEY, id);
      }
      return id;
    } catch (e) {
      return 'demo_host';
    }
  }

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing && existing.dataset.loaded === '1') {
        resolve();
        return;
      }
      if (existing) existing.remove();
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => {
        s.dataset.loaded = '1';
        resolve();
      };
      s.onerror = () => {
        s.remove();
        reject(new Error('無法載入雲端同步元件（如在沙盒預覽視窗中會被攔截，請用 Safari / Chrome 開啟網頁連結測試）'));
      };
      document.head.appendChild(s);
    });
  }

  function withTimeout(promise, ms, errMsg) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(errMsg || '連線逾時，請檢查網絡')), ms);
      promise.then(
        (v) => { clearTimeout(timer); resolve(v); },
        (e) => { clearTimeout(timer); reject(e); }
      );
    });
  }

  function decodeFirestoreValue(val) {
    if (!val || typeof val !== 'object') return null;
    if ('nullValue' in val) return null;
    if ('booleanValue' in val) return !!val.booleanValue;
    if ('integerValue' in val) return Number(val.integerValue);
    if ('doubleValue' in val) return Number(val.doubleValue);
    if ('stringValue' in val) return String(val.stringValue);
    if ('timestampValue' in val) return { toMillis: () => Date.parse(val.timestampValue) || 0 };
    if ('arrayValue' in val) {
      const vals = (val.arrayValue && val.arrayValue.values) || [];
      return vals.map(decodeFirestoreValue);
    }
    if ('mapValue' in val) {
      const out = {};
      const fields = (val.mapValue && val.mapValue.fields) || {};
      Object.keys(fields).forEach((k) => {
        out[k] = decodeFirestoreValue(fields[k]);
      });
      return out;
    }
    return null;
  }

  async function fetchRoomViaRest(roomCode, authInstance) {
    const user = authInstance && authInstance.currentUser;
    if (!user) throw new Error('尚未完成匿名驗證');
    const idToken = await withTimeout(user.getIdToken(), 8000, '取得驗證憑證逾時');
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_CONFIG.projectId)}/databases/(default)/documents/rooms/${encodeURIComponent(roomCode)}`;
    const res = await withTimeout(fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
        Accept: 'application/json'
      }
    }), 10000, '連線至雲端房間逾時，請確認網絡或改用 Chrome / Safari 開啟');
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`無法讀取雲端房間（HTTP ${res.status}）`);
    }
    const json = await res.json();
    const fields = (json && json.fields) || {};
    const doc = {};
    Object.keys(fields).forEach((k) => {
      doc[k] = decodeFirestoreValue(fields[k]);
    });
    return doc;
  }

  async function ensureFirebaseReady() {
    if (!isFirebaseConfigured()) {
      return { mode: 'demo', uid: getDemoUid() };
    }
    if (fbDb && fbUid) {
      return { mode: 'firebase', db: fbDb, auth: fbAuth, uid: fbUid };
    }
    if (!fbLoadPromise) {
      fbLoadPromise = (async () => {
        const base = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
        await withTimeout(loadScriptOnce(`${base}/firebase-app-compat.js`), 12000, '載入雲端元件逾時，請檢查網絡連線');
        await withTimeout(Promise.all([
          loadScriptOnce(`${base}/firebase-auth-compat.js`),
          loadScriptOnce(`${base}/firebase-firestore-compat.js`)
        ]), 12000, '載入雲端元件逾時，請檢查網絡連線');

        if (!window.firebase) throw new Error('Firebase SDK 初始化失敗');
        const app = window.firebase.apps && window.firebase.apps.length
          ? window.firebase.app()
          : window.firebase.initializeApp(FIREBASE_CONFIG);

        fbAuth = window.firebase.auth(app);
        fbDb = window.firebase.firestore(app);

        // Best practice for Android WebViews (WhatsApp/WeChat/Chrome) & iOS Capacitor WKWebView:
        // force classic XHR long-polling without fetch streams and preserve default host with merge:true.
        try {
          fbDb.settings({
            experimentalForceLongPolling: true,
            useFetchStreams: false,
            merge: true
          });
        } catch (e) {
          try {
            fbDb.settings({ experimentalAutoDetectLongPolling: true, merge: true });
          } catch (e2) {}
        }

        if (!fbAuth.currentUser) {
          try {
            const cred = await withTimeout(fbAuth.signInAnonymously(), 10000, '雲端匿名登入逾時');
            fbUid = cred.user.uid;
          } catch (authErr) {
            // Fallback for Android in-app browsers / Incognito where IndexedDB persistence is restricted
            try {
              if (window.firebase.auth && window.firebase.auth.Auth && window.firebase.auth.Auth.Persistence) {
                await fbAuth.setPersistence(window.firebase.auth.Auth.Persistence.NONE);
              }
              const cred2 = await withTimeout(fbAuth.signInAnonymously(), 10000, '雲端匿名登入失敗，請改用 Chrome / Safari 開啟');
              fbUid = cred2.user.uid;
            } catch (authErr2) {
              throw authErr2 || authErr;
            }
          }
        } else {
          fbUid = fbAuth.currentUser.uid;
        }
        return { mode: 'firebase', db: fbDb, auth: fbAuth, uid: fbUid };
      })().catch((err) => {
        fbLoadPromise = null;
        throw err;
      });
    }
    return fbLoadPromise;
  }

  function makeExpireTimestamp() {
    const dt = new Date(Date.now() + ROOM_TTL_MS);
    if (window.firebase && window.firebase.firestore && window.firebase.firestore.Timestamp) {
      return window.firebase.firestore.Timestamp.fromDate(dt);
    }
    return dt;
  }

  function disconnect() {
    if (typeof activeUnsub === 'function') {
      try { activeUnsub(); } catch (e) {}
      activeUnsub = null;
    }
    if (demoChannel) {
      try { demoChannel.close(); } catch (e) {}
      demoChannel = null;
    }
  }

  function readDemoRoom(roomCode) {
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_PREFIX + roomCode);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return demoMemoryRooms.has(roomCode) ? JSON.parse(JSON.stringify(demoMemoryRooms.get(roomCode))) : null;
  }

  function writeDemoRoom(roomCode, docData) {
    demoMemoryRooms.set(roomCode, JSON.parse(JSON.stringify(docData)));
    try {
      localStorage.setItem(DEMO_STORAGE_PREFIX + roomCode, JSON.stringify(docData));
    } catch (e) {}
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('gaapcin_demo_rooms');
        bc.postMessage({ type: 'room_update', roomCode, docData });
        bc.close();
      }
    } catch (e) {}
  }

  async function createRoom(trip, actorName, callbacks = {}) {
    const ctx = await ensureFirebaseReady();
    const roomCode = generateRoomCode();
    const docData = tripToRoomDoc(trip, ctx.uid, actorName, '開啟了多人即時協作房間', { roomCode });

    if (ctx.mode === 'demo') {
      writeDemoRoom(roomCode, docData);
      subscribeDemoRoom(roomCode, ctx.uid, callbacks);
      return {
        mode: 'demo',
        roomCode,
        url: buildRoomShareUrl(roomCode),
        isHost: true,
        expireAtMs: docData.expireAtMs,
        uid: ctx.uid
      };
    }

    const payload = {
      ...docData,
      expireAt: makeExpireTimestamp()
    };
    await ctx.db.collection('rooms').doc(roomCode).set(payload);
    subscribeFirebaseRoom(ctx.db, roomCode, ctx.uid, callbacks);
    return {
      mode: 'firebase',
      roomCode,
      url: buildRoomShareUrl(roomCode),
      isHost: true,
      expireAtMs: docData.expireAtMs,
      uid: ctx.uid
    };
  }

  function subscribeDemoRoom(roomCode, uid, callbacks = {}) {
    disconnect();
    const deliver = (docData) => {
      if (!docData) {
        if (callbacks.onRoomDeleted) callbacks.onRoomDeleted();
        return;
      }
      const parsed = roomDocToTrip(docData);
      parsed.meta.isHost = parsed.meta.hostUid === uid;
      parsed.meta.mode = 'demo';
      if (callbacks.onRemoteUpdate) callbacks.onRemoteUpdate(parsed.trip, parsed.meta);
    };

    const existing = readDemoRoom(roomCode);
    if (existing) deliver(existing);

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        demoChannel = new BroadcastChannel('gaapcin_demo_rooms');
        demoChannel.onmessage = (ev) => {
          if (!ev.data || ev.data.roomCode !== roomCode) return;
          if (ev.data.type === 'room_deleted') deliver(null);
          else if (ev.data.type === 'room_update') deliver(ev.data.docData);
        };
      }
    } catch (e) {}
    const onStorage = (e) => {
      if (e.key !== DEMO_STORAGE_PREFIX + roomCode) return;
      deliver(e.newValue ? JSON.parse(e.newValue) : null);
    };
    window.addEventListener('storage', onStorage);
    activeUnsub = () => window.removeEventListener('storage', onStorage);
  }

  function subscribeFirebaseRoom(db, roomCode, uid, callbacks = {}) {
    disconnect();
    const ref = db.collection('rooms').doc(roomCode);
    activeUnsub = ref.onSnapshot(
      (snap) => {
        if (!snap.exists) {
          if (callbacks.onRoomDeleted) callbacks.onRoomDeleted();
          return;
        }
        const data = snap.data() || {};
        const parsed = roomDocToTrip(data);
        if (parsed.meta.expireAtMs && parsed.meta.expireAtMs < Date.now()) {
          if (callbacks.onRoomExpired) callbacks.onRoomExpired();
          return;
        }
        parsed.meta.isHost = parsed.meta.hostUid === uid;
        parsed.meta.mode = 'firebase';
        parsed.meta.fromCache = !!(snap.metadata && snap.metadata.fromCache);
        if (callbacks.onRemoteUpdate) callbacks.onRemoteUpdate(parsed.trip, parsed.meta);
      },
      (err) => {
        if (callbacks.onError) callbacks.onError(err);
      }
    );
  }

  async function joinRoom(rawCodeOrUrl, callbacks = {}) {
    const roomCode = normalizeRoomCode(rawCodeOrUrl);
    if (!roomCode) throw new Error('請輸入正確的 8 位房間代碼或邀請連結');
    const ctx = await ensureFirebaseReady();

    if (ctx.mode === 'demo') {
      const existing = readDemoRoom(roomCode);
      if (!existing) {
        throw new Error('找不到此示範房間（尚未填入 Firebase Config 時僅支援同一瀏覽器內分頁同步）');
      }
      subscribeDemoRoom(roomCode, ctx.uid, callbacks);
      const parsed = roomDocToTrip(existing);
      parsed.meta.isHost = parsed.meta.hostUid === ctx.uid;
      parsed.meta.mode = 'demo';
      return { ...parsed, mode: 'demo', uid: ctx.uid };
    }

    // Try fast single-request Firestore REST read first (avoids WebChannel hangs on Android WebViews),
    // falling back cleanly to SDK .get() if needed.
    let data = null;
    try {
      data = await fetchRoomViaRest(roomCode, ctx.auth);
    } catch (restErr) {
      const snap = await withTimeout(
        ctx.db.collection('rooms').doc(roomCode).get(),
        12000,
        '讀取雲端房間逾時，請檢查網絡或改用 Chrome / Safari 開啟'
      );
      if (snap.exists) data = snap.data() || {};
    }
    if (!data) {
      throw new Error('找不到此房間，可能代碼有誤或已超過 30 日自動清除');
    }
    const parsed = roomDocToTrip(data);
    if (parsed.meta.expireAtMs && parsed.meta.expireAtMs < Date.now()) {
      throw new Error('呢個協作房間已超過 30 日保存期並已過期');
    }
    parsed.meta.isHost = parsed.meta.hostUid === ctx.uid;
    parsed.meta.mode = 'firebase';
    subscribeFirebaseRoom(ctx.db, roomCode, ctx.uid, callbacks);
    return { ...parsed, mode: 'firebase', uid: ctx.uid };
  }

  async function pushExpense(roomCode, expense, actorName, isEdit = false) {
    const code = normalizeRoomCode(roomCode);
    if (!code) return;
    const ctx = await ensureFirebaseReady();
    const now = Date.now();
    const record = {
      ...expense,
      updatedAt: now,
      updatedBy: actorName || '成員',
      deleted: false
    };
    const actionText = `${isEdit ? '修改了' : '新增了'}「${String(expense.title || '消費').slice(0, 80)}」`.slice(0, 115);
    const safeActor = String(actorName || '成員').slice(0, 30);

    if (ctx.mode === 'demo') {
      const doc = readDemoRoom(code);
      if (!doc) return;
      doc.expensesMap = doc.expensesMap || {};
      doc.expensesMap[record.id] = record;
      doc.paidTransferKeys = {};
      doc.updatedAt = now;
      doc.lastActor = safeActor;
      doc.lastAction = actionText;
      doc.expireAtMs = now + ROOM_TTL_MS;
      writeDemoRoom(code, doc);
      return;
    }

    const patch = {
      [`expensesMap.${record.id}`]: record,
      paidTransferKeys: {},
      updatedAt: now,
      lastActor: safeActor,
      lastAction: actionText,
      expireAtMs: now + ROOM_TTL_MS,
      expireAt: makeExpireTimestamp()
    };
    await ctx.db.collection('rooms').doc(code).update(patch);
  }

  async function deleteExpense(roomCode, expId, title, actorName) {
    const code = normalizeRoomCode(roomCode);
    if (!code || !expId) return;
    const ctx = await ensureFirebaseReady();
    const now = Date.now();
    const safeActor = String(actorName || '成員').slice(0, 30);
    const actionText = `刪除了「${String(title || '消費').slice(0, 80)}」`.slice(0, 115);

    if (ctx.mode === 'demo') {
      const doc = readDemoRoom(code);
      if (!doc) return;
      doc.expensesMap = doc.expensesMap || {};
      doc.expensesMap[expId] = { ...(doc.expensesMap[expId] || { id: expId }), deleted: true, updatedAt: now, updatedBy: safeActor };
      doc.paidTransferKeys = {};
      doc.updatedAt = now;
      doc.lastActor = safeActor;
      doc.lastAction = actionText;
      doc.expireAtMs = now + ROOM_TTL_MS;
      writeDemoRoom(code, doc);
      return;
    }

    const patch = {
      [`expensesMap.${expId}.deleted`]: true,
      [`expensesMap.${expId}.updatedAt`]: now,
      [`expensesMap.${expId}.updatedBy`]: safeActor,
      paidTransferKeys: {},
      updatedAt: now,
      lastActor: safeActor,
      lastAction: actionText,
      expireAtMs: now + ROOM_TTL_MS,
      expireAt: makeExpireTimestamp()
    };
    await ctx.db.collection('rooms').doc(code).update(patch);
  }

  async function pushTripMeta(roomCode, trip, actorName, actionText = '更新了活動設定') {
    const code = normalizeRoomCode(roomCode);
    if (!code) return;
    const ctx = await ensureFirebaseReady();
    const now = Date.now();
    const membersMap = {};
    (trip.members || []).slice(0, 24).forEach((m, idx) => {
      membersMap[m.id] = { id: m.id, name: String(m.name || '成員').slice(0, 24), order: idx };
    });

    const patch = {
      title: String(trip.title || '多人協作活動').slice(0, 80),
      type: trip.type === 'travel' ? 'travel' : 'dinner',
      baseCurrency: String(trip.baseCurrency || 'HKD').slice(0, 3),
      defaultExpenseCurrency: String(trip.defaultExpenseCurrency || trip.baseCurrency || 'HKD').slice(0, 3),
      rates: clampMap(trip.rates, 20),
      customRateCodes: clampMap(trip.customRateCodes, 20),
      fxUpdatedAt: trip.fxUpdatedAt || null,
      fxSource: String(trip.fxSource || 'offline').slice(0, 40),
      membersMap,
      paidTransferKeys: clampMap(trip.paidTransferKeys, 100),
      updatedAt: now,
      lastActor: String(actorName || '成員').slice(0, 30),
      lastAction: String(actionText || '更新了活動設定').slice(0, 115),
      expireAtMs: now + ROOM_TTL_MS
    };

    if (ctx.mode === 'demo') {
      const doc = readDemoRoom(code);
      if (!doc) return;
      Object.assign(doc, patch);
      writeDemoRoom(code, doc);
      return;
    }

    patch.expireAt = makeExpireTimestamp();
    await ctx.db.collection('rooms').doc(code).update(patch);
  }

  async function setRoomLocked(roomCode, locked, actorName) {
    const code = normalizeRoomCode(roomCode);
    if (!code) return;
    const ctx = await ensureFirebaseReady();
    const now = Date.now();
    const safeActor = String(actorName || '房主').slice(0, 30);
    const actionText = locked ? '鎖定了房間（唯讀）' : '解鎖了房間（開放編輯）';

    if (ctx.mode === 'demo') {
      const doc = readDemoRoom(code);
      if (!doc) return;
      doc.locked = !!locked;
      doc.updatedAt = now;
      doc.lastActor = safeActor;
      doc.lastAction = actionText;
      doc.expireAtMs = now + ROOM_TTL_MS;
      writeDemoRoom(code, doc);
      return;
    }

    await ctx.db.collection('rooms').doc(code).update({
      locked: !!locked,
      updatedAt: now,
      lastActor: safeActor,
      lastAction: actionText,
      expireAtMs: now + ROOM_TTL_MS,
      expireAt: makeExpireTimestamp()
    });
  }

  async function deleteRoom(roomCode) {
    const code = normalizeRoomCode(roomCode);
    if (!code) return;
    const ctx = await ensureFirebaseReady();
    disconnect();

    if (ctx.mode === 'demo') {
      demoMemoryRooms.delete(code);
      try {
        localStorage.removeItem(DEMO_STORAGE_PREFIX + code);
      } catch (e) {}
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          const bc = new BroadcastChannel('gaapcin_demo_rooms');
          bc.postMessage({ type: 'room_deleted', roomCode: code });
          bc.close();
        }
      } catch (e) {}
      return;
    }

    await ctx.db.collection('rooms').doc(code).delete();
  }

  window.GaapCinCollab = {
    FIREBASE_CONFIG,
    ROOM_TTL_DAYS,
    WEB_ROOM_BASE_URL,
    SUPPORT_DOWNLOAD_URL,
    isFirebaseConfigured,
    normalizeRoomCode,
    formatRoomCode,
    buildRoomShareUrl,
    getRoomCodeFromCurrentUrl,
    getDaysLeft,
    encodeQrMatrix,
    renderQrToCanvas,
    createRoom,
    joinRoom,
    pushExpense,
    deleteExpense,
    pushTripMeta,
    setRoomLocked,
    deleteRoom,
    disconnect
  };
})();
