(() => {
  'use strict';

  const STORAGE_KEY = 'gaapcin_aa_split_v1';
  const PRO_PRODUCT_ID = 'com.chan1507.gaapcin.pro.unlock';
  const TIP_PRODUCT_ID = 'com.chan1507.gaapcin.tip.coffee18';
  const PRO_FREE_HISTORY_LIMIT = 3;
  // Fill in your numeric Apple ID after creating the app in App Store Connect (e.g. '6844927134')
  const APP_STORE_ID = '6847173751';

  const CATEGORIES = [
    { id: 'food', icon: '🍜', label: '餐飲' },
    { id: 'drink', icon: '🍻', label: '飲品/宵夜' },
    { id: 'transport', icon: '🚕', label: '交通' },
    { id: 'hotel', icon: '🏨', label: '住宿' },
    { id: 'ticket', icon: '🎟', label: '玩樂/門票' },
    { id: 'shop', icon: '🛍', label: '購物/手信' },
    { id: 'other', icon: '🧾', label: '其他' }
  ];

  // Reference rates relative to 1 unit -> HKD (editable offline by user)
  const CURRENCIES = [
    { code: 'HKD', symbol: 'HK$', name: '港幣', toHkd: 1, zeroDec: false },
    { code: 'JPY', symbol: '¥', name: '日圓', toHkd: 0.052, zeroDec: true },
    { code: 'TWD', symbol: 'NT$', name: '台幣', toHkd: 0.245, zeroDec: false },
    { code: 'KRW', symbol: '₩', name: '韓元', toHkd: 0.0056, zeroDec: true },
    { code: 'THB', symbol: '฿', name: '泰銖', toHkd: 0.23, zeroDec: false },
    { code: 'CNY', symbol: '¥', name: '人民幣', toHkd: 1.08, zeroDec: false },
    { code: 'USD', symbol: 'US$', name: '美元', toHkd: 7.78, zeroDec: false },
    { code: 'EUR', symbol: '€', name: '歐元', toHkd: 8.45, zeroDec: false },
    { code: 'GBP', symbol: '£', name: '英鎊', toHkd: 9.95, zeroDec: false },
    { code: 'SGD', symbol: 'S$', name: '新加坡元', toHkd: 5.85, zeroDec: false },
    { code: 'AUD', symbol: 'A$', name: '澳元', toHkd: 5.10, zeroDec: false },
    { code: 'MOP', symbol: 'MOP$', name: '澳門元', toHkd: 0.97, zeroDec: false }
  ];

  const TRIP_PRESETS = {
    hk_dinner: { title: '朋友飯局', type: 'dinner', baseCurrency: 'HKD', defaultExpenseCurrency: 'HKD' },
    jp_trip: { title: '日本自由行', type: 'travel', baseCurrency: 'HKD', defaultExpenseCurrency: 'JPY' },
    tw_trip: { title: '台灣美食之旅', type: 'travel', baseCurrency: 'HKD', defaultExpenseCurrency: 'TWD' },
    th_trip: { title: '泰國曼谷遊', type: 'travel', baseCurrency: 'HKD', defaultExpenseCurrency: 'THB' },
    kr_trip: { title: '韓國首爾遊', type: 'travel', baseCurrency: 'HKD', defaultExpenseCurrency: 'KRW' },
    eu_trip: { title: '歐美長途旅行', type: 'travel', baseCurrency: 'HKD', defaultExpenseCurrency: 'EUR' }
  };

  const $ = (id) => document.getElementById(id);

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function roundMoney(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function roundRate(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100000) / 100000;
  }

  const MAX_CUSTOM_CURRENCIES = 8;
  const POPULAR_EXTRA_CURRENCIES = [
    { code: 'MYR', symbol: 'RM', name: '馬來西亞令吉', toHkd: 1.78, zeroDec: false },
    { code: 'VND', symbol: '₫', name: '越南盾', toHkd: 0.00031, zeroDec: true },
    { code: 'IDR', symbol: 'Rp', name: '印尼盾', toHkd: 0.00049, zeroDec: true },
    { code: 'CHF', symbol: 'CHF ', name: '瑞士法郎', toHkd: 8.95, zeroDec: false },
    { code: 'CAD', symbol: 'CA$', name: '加拿大元', toHkd: 5.65, zeroDec: false },
    { code: 'NZD', symbol: 'NZ$', name: '紐西蘭元', toHkd: 4.65, zeroDec: false },
    { code: 'PHP', symbol: '₱', name: '菲律賓披索', toHkd: 0.135, zeroDec: false },
    { code: 'TRY', symbol: '₺', name: '土耳其里拉', toHkd: 0.22, zeroDec: false },
    { code: 'ISK', symbol: 'kr ', name: '冰島克朗', toHkd: 0.056, zeroDec: true },
    { code: 'CZK', symbol: 'Kč ', name: '捷克克朗', toHkd: 0.34, zeroDec: false },
    { code: 'AED', symbol: 'AED ', name: '阿聯酋迪拉姆', toHkd: 2.12, zeroDec: false },
    { code: 'EGP', symbol: 'E£', name: '埃及鎊', toHkd: 0.16, zeroDec: false }
  ];

  function isValidCurrencyCode(code) {
    return typeof code === 'string' && /^[A-Z]{3}$/.test(code);
  }

  function isBuiltInCurrency(code) {
    return CURRENCIES.some((c) => c.code === code);
  }

  let state = null;

  function getSavedCustomCurrencies() {
    if (!state || !Array.isArray(state.customCurrencies)) return [];
    return state.customCurrencies;
  }

  function getCurrencyMeta(code) {
    const clean = String(code || '').toUpperCase().trim();
    const builtIn = CURRENCIES.find((c) => c.code === clean);
    if (builtIn) return builtIn;
    const saved = getSavedCustomCurrencies().find((c) => c.code === clean);
    if (saved) return saved;
    const pop = POPULAR_EXTRA_CURRENCIES.find((c) => c.code === clean);
    if (pop) return pop;
    if (isValidCurrencyCode(clean)) {
      return { code: clean, symbol: `${clean} `, name: clean, toHkd: 1, zeroDec: false, isCustom: true };
    }
    return CURRENCIES[0];
  }

  function getAllCurrencies(trip = null) {
    const list = [...CURRENCIES];
    const seen = new Set(list.map((c) => c.code));
    for (const c of getSavedCustomCurrencies()) {
      if (isValidCurrencyCode(c.code) && !seen.has(c.code)) {
        seen.add(c.code);
        list.push({ ...c, isCustom: true });
      }
    }
    if (trip && typeof trip === 'object') {
      const extraCodes = [
        trip.baseCurrency,
        trip.defaultExpenseCurrency,
        ...Object.keys(trip.rates || {}),
        ...(trip.expenses || []).map((e) => e.currency)
      ];
      for (const raw of extraCodes) {
        const code = String(raw || '').toUpperCase().trim();
        if (isValidCurrencyCode(code) && !seen.has(code)) {
          seen.add(code);
          list.push({ ...getCurrencyMeta(code), isCustom: true });
        }
      }
    }
    return list;
  }

  function getCategoryMeta(id) {
    return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
  }

  function makeDefaultRates(baseCode = 'HKD') {
    const base = getCurrencyMeta(baseCode);
    const rates = {};
    for (const c of getAllCurrencies()) {
      if (c.code === base.code) rates[c.code] = 1;
      else rates[c.code] = roundRate((Number(c.toHkd) || 1) / (Number(base.toHkd) || 1));
    }
    return rates;
  }

  function fmtMoney(n, currencyCode = 'HKD', withSign = false) {
    const meta = getCurrencyMeta(currencyCode);
    const val = roundMoney(n);
    const abs = Math.abs(val);
    let numStr;
    if (meta.zeroDec && Math.abs(abs - Math.round(abs)) < 0.005) {
      numStr = Math.round(abs).toLocaleString('en-US');
    } else if (Number.isInteger(abs)) {
      numStr = abs.toLocaleString('en-US');
    } else {
      numStr = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    if (Math.abs(val) < 0.005) return `${meta.symbol}0`;
    if (withSign) return `${val > 0 ? '+' : '-'}${meta.symbol}${numStr}`;
    return `${val < 0 ? '-' : ''}${meta.symbol}${numStr}`;
  }

  function escHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatShortDate(ts) {
    const d = new Date(ts || Date.now());
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
  }

  function formatDateTime(ts) {
    const d = new Date(ts || Date.now());
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  // ---------- Exact Proportional / Equal Distribution (Zero-Sum Safe, Reused from 開檯) ----------
  function distributeExact(total, ids, weightsMap = null) {
    const out = {};
    ids.forEach((id) => { out[id] = 0; });
    const cleanTotal = roundMoney(total);
    if (!ids.length || Math.abs(cleanTotal) < 0.001) return out;

    let totalWeight = 0;
    const weights = {};
    ids.forEach((id) => {
      const w = weightsMap ? Math.max(0, Number(weightsMap[id]) || 0) : 1;
      weights[id] = w;
      totalWeight += w;
    });
    if (totalWeight <= 0) {
      ids.forEach((id) => { weights[id] = 1; });
      totalWeight = ids.length;
    }

    let allocated = 0;
    let maxWeightIdx = 0;
    ids.forEach((id, idx) => {
      if (weights[id] > weights[ids[maxWeightIdx]]) maxWeightIdx = idx;
      const share = Math.floor(((cleanTotal * weights[id]) / totalWeight) * 100) / 100;
      out[id] = roundMoney(share);
      allocated = roundMoney(allocated + out[id]);
    });
    const rem = roundMoney(cleanTotal - allocated);
    if (Math.abs(rem) > 0.0001) {
      out[ids[maxWeightIdx]] = roundMoney(out[ids[maxWeightIdx]] + rem);
    }
    return out;
  }

  // ---------- Minimum Transfers Settlement Solver (Reused from 開檯) ----------
  function solveMinimumTransfers(members, finalNet) {
    const debtors = [];
    const creditors = [];

    for (const m of members) {
      const bal = roundMoney(finalNet[m.id] || 0);
      if (bal < -0.004) debtors.push({ id: m.id, name: m.name, amt: Math.abs(bal) });
      else if (bal > 0.004) creditors.push({ id: m.id, name: m.name, amt: bal });
    }

    const transfers = [];
    // Pass 1: Exact 1-to-1 match eliminates direct pairs in 1 transfer
    for (let di = 0; di < debtors.length; di++) {
      if (debtors[di].amt <= 0.004) continue;
      for (let ci = 0; ci < creditors.length; ci++) {
        if (creditors[ci].amt <= 0.004) continue;
        if (Math.abs(debtors[di].amt - creditors[ci].amt) < 0.005) {
          const amt = roundMoney(debtors[di].amt);
          transfers.push({
            key: `${debtors[di].id}->${creditors[ci].id}_${amt}`,
            fromId: debtors[di].id,
            toId: creditors[ci].id,
            from: debtors[di].name,
            to: creditors[ci].name,
            amount: amt
          });
          debtors[di].amt = 0;
          creditors[ci].amt = 0;
          break;
        }
      }
    }

    // Pass 2: Greedy largest-debtor <-> largest-creditor matching
    let guard = 0;
    while (guard++ < 200) {
      debtors.sort((a, b) => b.amt - a.amt);
      creditors.sort((a, b) => b.amt - a.amt);
      const d = debtors[0];
      const c = creditors[0];
      if (!d || !c || d.amt <= 0.004 || c.amt <= 0.004) break;
      const amt = roundMoney(Math.min(d.amt, c.amt));
      transfers.push({
        key: `${d.id}->${c.id}_${amt}`,
        fromId: d.id,
        toId: c.id,
        from: d.name,
        to: c.name,
        amount: amt
      });
      d.amt = roundMoney(d.amt - amt);
      c.amt = roundMoney(c.amt - amt);
    }

    return transfers;
  }

  // ---------- Expense & Trip Math ----------
  function computeExpenseShares(exp, trip) {
    const memberIds = trip.members.map((m) => m.id);
    const subtotal = Math.max(0, roundMoney(Number(exp.amount) || 0));
    const taxPct = Math.max(0, Number(exp.taxPct) || 0);
    const finalOrig = roundMoney(subtotal * (1 + taxPct / 100));
    const rawCur = String(exp.currency || trip.baseCurrency || 'HKD').toUpperCase().trim();
    const cur = isValidCurrencyCode(rawCur) ? rawCur : (trip.baseCurrency || 'HKD');
    const rate = cur === trip.baseCurrency
      ? 1
      : Math.max(0.00001, Number(exp.customRate) || Number(trip.rates[cur]) || 1);
    const finalBase = roundMoney(finalOrig * rate);

    const mode = exp.splitMode || 'equal';
    let sharesBase = {};
    memberIds.forEach((id) => { sharesBase[id] = 0; });

    if (mode === 'equal') {
      const picked = (Array.isArray(exp.participants) ? exp.participants : memberIds)
        .filter((id) => memberIds.includes(id));
      const ids = picked.length > 0 ? picked : memberIds;
      sharesBase = { ...sharesBase, ...distributeExact(finalBase, ids, null) };
    } else if (mode === 'shares') {
      const weights = exp.splitValues || {};
      const activeIds = memberIds.filter((id) => (Number(weights[id]) || 0) > 0);
      const ids = activeIds.length > 0 ? activeIds : memberIds;
      sharesBase = { ...sharesBase, ...distributeExact(finalBase, ids, activeIds.length > 0 ? weights : null) };
    } else if (mode === 'exact' || mode === 'percent') {
      const vals = exp.splitValues || {};
      const activeIds = memberIds.filter((id) => (Number(vals[id]) || 0) > 0);
      const ids = activeIds.length > 0 ? activeIds : memberIds;
      sharesBase = { ...sharesBase, ...distributeExact(finalBase, ids, activeIds.length > 0 ? vals : null) };
    }

    return {
      subtotal,
      taxPct,
      finalOrig,
      currency: cur,
      rate,
      finalBase,
      sharesBase
    };
  }

  function computeTripMetrics(trip) {
    const paid = {};
    const owed = {};
    const net = {};
    const foreignTotals = {};
    let totalBase = 0;

    for (const m of trip.members) {
      paid[m.id] = 0;
      owed[m.id] = 0;
      net[m.id] = 0;
    }

    for (const exp of (trip.expenses || [])) {
      const calc = computeExpenseShares(exp, trip);
      totalBase = roundMoney(totalBase + calc.finalBase);
      foreignTotals[calc.currency] = roundMoney((foreignTotals[calc.currency] || 0) + calc.finalOrig);

      const payerId = trip.members.some((m) => m.id === exp.payerId)
        ? exp.payerId
        : (trip.members[0] ? trip.members[0].id : null);
      if (payerId) {
        paid[payerId] = roundMoney((paid[payerId] || 0) + calc.finalBase);
      }
      for (const [mid, share] of Object.entries(calc.sharesBase)) {
        if (owed[mid] === undefined) owed[mid] = 0;
        owed[mid] = roundMoney(owed[mid] + share);
      }
    }

    let sumNet = 0;
    for (const m of trip.members) {
      net[m.id] = roundMoney((paid[m.id] || 0) - (owed[m.id] || 0));
      sumNet = roundMoney(sumNet + net[m.id]);
    }

    const avgBase = trip.members.length > 0 ? roundMoney(totalBase / trip.members.length) : 0;
    const transfers = solveMinimumTransfers(trip.members, net);

    return {
      paid,
      owed,
      net,
      totalBase,
      avgBase,
      foreignTotals,
      zeroCheck: roundMoney(sumNet),
      transfers
    };
  }

  // ---------- State Model & Persistence ----------
  function makeDefaultMembers(names = ['我', '阿明', '阿欣', 'Kevin']) {
    return names.map((name, idx) => ({ id: `m${idx + 1}_${Date.now().toString(36).slice(-3)}`, name }));
  }

  function makeTrip({ title = '朋友飯局', type = 'dinner', baseCurrency = 'HKD', defaultExpenseCurrency = 'HKD', memberNames = null } = {}) {
    const members = Array.isArray(memberNames) && memberNames.length >= 2
      ? makeDefaultMembers(memberNames)
      : makeDefaultMembers();
    return {
      id: uid('trip'),
      title,
      type, // 'dinner' | 'travel'
      baseCurrency,
      defaultExpenseCurrency: defaultExpenseCurrency || baseCurrency,
      rates: makeDefaultRates(baseCurrency),
      customRateCodes: {},
      fxUpdatedAt: null,
      fxSource: 'offline',
      members,
      expenses: [],
      paidTransferKeys: {},
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
  }

  function normalizeTrip(raw) {
    if (!raw || typeof raw !== 'object') return makeTrip();
    const rawBase = String(raw.baseCurrency || '').toUpperCase().trim();
    const baseCurrency = isValidCurrencyCode(rawBase) ? rawBase : 'HKD';
    const members = Array.isArray(raw.members) && raw.members.length >= 2
      ? raw.members.map((m, i) => ({ id: m.id || `m_${i}`, name: (m.name || `朋友${i + 1}`).trim() || `朋友${i + 1}` }))
      : makeDefaultMembers();
    const defRates = makeDefaultRates(baseCurrency);
    const rates = { ...defRates, ...(raw.rates || {}) };
    rates[baseCurrency] = 1;
    const rawDefExp = String(raw.defaultExpenseCurrency || '').toUpperCase().trim();
    return {
      id: raw.id || uid('trip'),
      title: (raw.title || '朋友飯局').trim() || '朋友飯局',
      type: raw.type === 'travel' ? 'travel' : 'dinner',
      baseCurrency,
      defaultExpenseCurrency: isValidCurrencyCode(rawDefExp) ? rawDefExp : baseCurrency,
      rates,
      customRateCodes: (raw.customRateCodes && typeof raw.customRateCodes === 'object') ? raw.customRateCodes : {},
      fxUpdatedAt: raw.fxUpdatedAt || null,
      fxSource: raw.fxSource || 'offline',
      members,
      expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
      paidTransferKeys: (raw.paidTransferKeys && typeof raw.paidTransferKeys === 'object') ? raw.paidTransferKeys : {},
      createdAt: raw.createdAt || Date.now(),
      updatedAt: raw.updatedAt || Date.now(),
      archivedAt: raw.archivedAt || null,
      collabRoomCode: raw.collabRoomCode || '',
      collabExpireAtMs: Number(raw.collabExpireAtMs) || 0,
      collabLocked: !!raw.collabLocked,
      collabIsHost: !!raw.collabIsHost,
      collabLastActor: raw.collabLastActor || '',
      collabLastAction: raw.collabLastAction || ''
    };
  }

  function createDefaultState() {
    return {
      currentTrip: makeTrip({ title: '朋友飯局', type: 'dinner', baseCurrency: 'HKD' }),
      history: [],
      savedFriends: [],
      customCurrencies: [],
      payNote: '',
      shareStyle: 'compact', // 'compact' | 'detailed'
      proUnlocked: false,
      tipCount: 0,
      collabIdentityByRoom: {}
    };
  }

  function isGenericName(name) {
    return /^(我|朋友\d+|成員\d+)$/.test((name || '').trim());
  }

  function rememberFriends(members) {
    const incoming = (members || []).map((m) => (m.name || '').trim()).filter((n) => n && !isGenericName(n));
    const merged = [...incoming, ...(state.savedFriends || [])];
    const seen = new Set();
    state.savedFriends = merged.filter((n) => {
      if (seen.has(n)) return false;
      seen.add(n);
      return true;
    }).slice(0, 24);
  }

  function sanitizeCustomCurrencies(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set(CURRENCIES.map((c) => c.code));
    const out = [];
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      const code = String(item.code || '').toUpperCase().trim();
      if (!isValidCurrencyCode(code) || seen.has(code)) continue;
      seen.add(code);
      out.push({
        code,
        symbol: String(item.symbol || `${code} `).slice(0, 6),
        name: String(item.name || code).trim().slice(0, 12) || code,
        toHkd: Math.max(0.00001, Number(item.toHkd) || 1),
        zeroDec: !!item.zeroDec,
        isCustom: true
      });
      if (out.length >= MAX_CUSTOM_CURRENCIES) break;
    }
    return out;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const def = createDefaultState();
      const currentTrip = normalizeTrip(parsed.currentTrip);
      const history = Array.isArray(parsed.history) ? parsed.history.map(normalizeTrip) : [];
      return {
        ...def,
        ...parsed,
        currentTrip,
        history,
        savedFriends: Array.isArray(parsed.savedFriends) ? parsed.savedFriends.slice(0, 24) : [],
        customCurrencies: sanitizeCustomCurrencies(parsed.customCurrencies),
        shareStyle: parsed.shareStyle === 'detailed' ? 'detailed' : 'compact',
        proUnlocked: !!parsed.proUnlocked,
        tipCount: Number(parsed.tipCount) || 0,
        collabIdentityByRoom: (parsed.collabIdentityByRoom && typeof parsed.collabIdentityByRoom === 'object') ? parsed.collabIdentityByRoom : {}
      };
    } catch (e) {
      return createDefaultState();
    }
  }

  state = loadState();

  function saveState() {
    try {
      state.currentTrip.updatedAt = Date.now();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function getMemberName(trip, id) {
    const m = trip.members.find((x) => x.id === id);
    return m ? m.name : '未知成員';
  }

  // ---------- Toast & Native-Style iOS Confirm Dialog ----------
  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  let confirmCallback = null;
  function showConfirm({ title = '確認操作', message = '', confirmText = '確定', cancelText = '取消', danger = false, onConfirm }) {
    $('confirmTitle').textContent = title;
    $('confirmMsg').textContent = message;
    $('btnDialogCancel').textContent = cancelText;
    const okBtn = $('btnDialogOk');
    okBtn.textContent = confirmText;
    okBtn.className = 'ios-dialog-btn ' + (danger ? 'danger' : 'confirm');
    confirmCallback = onConfirm || null;
    $('confirmDialog').classList.add('open');
  }

  function closeConfirm() {
    $('confirmDialog').classList.remove('open');
    confirmCallback = null;
  }

  $('btnDialogCancel').addEventListener('click', closeConfirm);
  $('btnDialogOk').addEventListener('click', () => {
    const cb = confirmCallback;
    closeConfirm();
    if (cb) cb();
  });
  $('confirmDialog').addEventListener('click', (e) => {
    if (e.target === $('confirmDialog')) closeConfirm();
  });

  // ---------- Sheets & Tabs ----------
  function openSheet(id) {
    const el = $(id);
    if (!el) return;
    el.classList.add('open');
    const body = el.querySelector('.sheet-body');
    if (body) body.scrollTop = 0;
    document.body.style.overflow = 'hidden';
  }

  function closeSheet(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove('open');
    if (!document.querySelector('.sheet-backdrop.open')) {
      document.body.style.overflow = '';
    }
  }

  document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
    btn.addEventListener('click', () => closeSheet(btn.dataset.closeSheet));
  });

  document.querySelectorAll('.sheet-backdrop').forEach((bg) => {
    bg.addEventListener('click', (e) => {
      if (e.target === bg) closeSheet(bg.id);
    });
  });

  function switchTab(tabName) {
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
    const panel = $('tab-' + tabName);
    if (panel) panel.classList.add('active');
    const navBtn = document.querySelector(`.nav-item[data-tab="${tabName}"]`);
    if (navBtn) navBtn.classList.add('active');
    renderAll();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  function setSegmentedActive(containerId, val) {
    const wrap = $(containerId);
    if (!wrap) return;
    wrap.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.val === val);
    });
  }

  function bindSegmented(containerId, onChange) {
    const wrap = $(containerId);
    if (!wrap) return;
    wrap.querySelectorAll('.seg-btn').forEach((b) => {
      b.addEventListener('click', () => {
        setSegmentedActive(containerId, b.dataset.val);
        onChange(b.dataset.val);
      });
    });
  }

  function copyText(text, successMsg = '已複製到剪貼簿！') {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg);
    } catch (e) {
      showToast('無法自動複製，請手動長按複製');
    }
    document.body.removeChild(ta);
  }

  // ---------- Share Text Generator ----------
  function buildShareText(trip, payNote, style = 'compact') {
    const m = computeTripMetrics(trip);
    const base = trip.baseCurrency;
    const typeIcon = trip.type === 'travel' ? '✈️' : '🍽';
    const lines = [];

    if (style === 'compact') {
      lines.push(`${typeIcon} 【${trip.title}】AA 夾錢結算 · ${formatShortDate(trip.archivedAt || Date.now())}`);
      lines.push(`💰 總消費 ${fmtMoney(m.totalBase, base)}（${trip.members.length}人 · 人均 ${fmtMoney(m.avgBase, base)} · 共 ${trip.expenses.length} 筆）`);

      const foreignEntries = Object.entries(m.foreignTotals).filter(([code, amt]) => code !== base && amt > 0.005);
      if (foreignEntries.length > 0) {
        const fxStr = foreignEntries.map(([code, amt]) => `${code} ${fmtMoney(amt, code)}`).join(' · ');
        lines.push(`💱 外幣合計：${fxStr}`);
      }

      if (m.transfers.length > 0) {
        lines.push('');
        lines.push(`💸 最少轉帳（只需 ${m.transfers.length} 筆清數）：`);
        m.transfers.forEach((t) => {
          const doneMark = trip.paidTransferKeys && trip.paidTransferKeys[t.key] ? ' ✅' : '';
          lines.push(`• ${t.from} ➔ ${t.to}  ${fmtMoney(t.amount, base)}${doneMark}`);
        });
      } else {
        lines.push('');
        lines.push('✅ 全部人收支平衡，無需轉帳！');
      }
    } else {
      lines.push(`${typeIcon} 【夾錢】${trip.title} 詳細結算單`);
      lines.push(`📅 ${formatDateTime(trip.archivedAt || Date.now())}｜${trip.members.length} 人｜共 ${trip.expenses.length} 筆`);
      lines.push(`💰 總消費：${fmtMoney(m.totalBase, base)}（人均 ${fmtMoney(m.avgBase, base)}）`);
      lines.push('');
      lines.push('📊 各人收支：');
      const ranked = [...trip.members].sort((a, b) => (m.net[b.id] || 0) - (m.net[a.id] || 0));
      ranked.forEach((mem) => {
        lines.push(`• ${mem.name}：${fmtMoney(m.net[mem.id], base, true)}（實付 ${fmtMoney(m.paid[mem.id], base)}｜應付 ${fmtMoney(m.owed[mem.id], base)}）`);
      });

      if (m.transfers.length > 0) {
        lines.push('');
        lines.push(`💸 最少轉帳（共 ${m.transfers.length} 筆）：`);
        m.transfers.forEach((t) => {
          const doneMark = trip.paidTransferKeys && trip.paidTransferKeys[t.key] ? ' ✅' : '';
          lines.push(`• ${t.from} ➔ ${t.to}  ${fmtMoney(t.amount, base)}${doneMark}`);
        });
      }

      if (trip.expenses.length > 0) {
        lines.push('');
        lines.push('🧾 消費明細：');
        trip.expenses.forEach((exp, idx) => {
          const c = computeExpenseShares(exp, trip);
          const payer = getMemberName(trip, exp.payerId);
          const fxNote = c.currency !== base ? ` (${fmtMoney(c.finalOrig, c.currency)})` : '';
          const taxNote = c.taxPct > 0 ? ` [+${c.taxPct}%]` : '';
          lines.push(`${idx + 1}. ${exp.title}：${fmtMoney(c.finalBase, base)}${fxNote}${taxNote} — ${payer}先付`);
        });
      }
    }

    if (payNote && payNote.trim()) {
      lines.push('');
      lines.push(`💳 收款備註：${payNote.trim()}`);
    }
    return lines.join('\n');
  }

  // ---------- Render: Header & Expenses Tab ----------
  function renderHeader() {
    const t = state.currentTrip;
    const typeLabel = t.type === 'travel' ? '✈️ 旅行' : '🍽 飯局';
    $('headerTripTitle').textContent = t.title;
    $('headerTripSummary').textContent = `${typeLabel} · ${t.baseCurrency} · ${t.members.length}人 · ${t.expenses.length} 筆`;
  }

  function splitModeShortLabel(exp, trip) {
    if (exp.splitMode === 'shares') return '按份數';
    if (exp.splitMode === 'exact') return '自訂金額';
    if (exp.splitMode === 'percent') return '百分比';
    const count = Array.isArray(exp.participants) ? exp.participants.length : trip.members.length;
    if (count === trip.members.length) return `全員 ${count} 人均分`;
    return `${count}/${trip.members.length} 人有份`;
  }

  function renderExpensesTab() {
    const t = state.currentTrip;
    const m = computeTripMetrics(t);
    const base = t.baseCurrency;

    $('heroBaseCurrency').textContent = base;
    $('heroTotalAmount').textContent = fmtMoney(m.totalBase, base);
    $('heroTripBadge').textContent = t.type === 'travel' ? '✈️ 旅行' : '🍽 飯局';
    $('heroAvgAmount').textContent = `人均 ${fmtMoney(m.avgBase, base)}`;

    const foreignEntries = Object.entries(m.foreignTotals).filter(([code, amt]) => code !== base && amt > 0.005);
    const fxStrip = $('heroFxStrip');
    if (foreignEntries.length > 0) {
      fxStrip.style.display = 'flex';
      fxStrip.innerHTML = foreignEntries.map(([code, amt]) =>
        `<span class="fx-pill-tag tabular">${escHtml(code)} ${escHtml(fmtMoney(amt, code))}</span>`
      ).join('');
    } else {
      fxStrip.style.display = 'none';
    }

    $('btnUndoExpense').disabled = t.expenses.length === 0;
    $('memberCountMeta').textContent = `${t.members.length} 人`;
    $('expenseCountLabel').textContent = `共 ${t.expenses.length} 筆`;

    // Member Cards
    $('membersGrid').innerHTML = t.members.map((mem) => {
      const netVal = m.net[mem.id] || 0;
      const cls = netVal > 0.004 ? 'score-pos' : netVal < -0.004 ? 'score-neg' : 'score-zero';
      const initial = (mem.name || '?').slice(0, 1);
      return `
        <div class="member-card" data-quick-payer="${escHtml(mem.id)}">
          <div class="member-card-top">
            <span class="member-avatar">${escHtml(initial)}</span>
            <span class="member-name">${escHtml(mem.name)}</span>
          </div>
          <div class="member-net tabular ${cls}">${fmtMoney(netVal, base, true)}</div>
          <div class="member-sub tabular">
            <span>付 ${fmtMoney(m.paid[mem.id], base)}</span>
            <span>攤 ${fmtMoney(m.owed[mem.id], base)}</span>
          </div>
        </div>
      `;
    }).join('');

    document.querySelectorAll('[data-quick-payer]').forEach((card) => {
      card.addEventListener('click', () => openExpenseSheet(null, card.dataset.quickPayer));
    });

    // Quick Settle Bar
    if (m.transfers.length === 0) {
      $('quickSettleHeadline').textContent = t.expenses.length === 0 ? '尚未有消費紀錄' : '目前收支已完全平衡';
      $('quickSettleSub').textContent = t.expenses.length === 0
        ? '點上面「＋ 記一筆消費」或點成員卡片即刻開數'
        : '無需任何轉帳即可清數 ✓';
    } else {
      const paidCnt = m.transfers.filter((tr) => t.paidTransferKeys && t.paidTransferKeys[tr.key]).length;
      $('quickSettleHeadline').textContent = `只需 ${m.transfers.length} 筆轉帳即可全部清數`;
      $('quickSettleSub').textContent = paidCnt > 0
        ? `已標記 ${paidCnt}/${m.transfers.length} 筆找數 · 可複製 WhatsApp 催數`
        : '一鍵生成 WhatsApp 催數文字或高清結算長圖';
    }

    // Expense Feed
    if (t.expenses.length === 0) {
      $('expenseList').innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🧾</div>
          <strong>仲未有消費紀錄</strong>
          <p>按上面「＋ 記一筆消費」，支援加一服務費、外幣匯率及 4 種分攤方式</p>
        </div>
      `;
      return;
    }

    $('expenseList').innerHTML = [...t.expenses].reverse().map((exp) => {
      const calc = computeExpenseShares(exp, t);
      const cat = getCategoryMeta(exp.category);
      const payerName = getMemberName(t, exp.payerId);
      const isFx = calc.currency !== base;
      const origHtml = isFx
        ? `<div class="exp-orig-amt tabular">${escHtml(calc.currency)} ${escHtml(fmtMoney(calc.finalOrig, calc.currency))}</div>`
        : '';
      const taxPill = calc.taxPct > 0 ? `<span class="mini-pill tax">+${calc.taxPct}% 服務費</span>` : '';
      const actorTag = (t.collabRoomCode && exp.updatedBy)
        ? `<span class="exp-actor-tag">由 ${escHtml(exp.updatedBy)} 記帳</span>`
        : '';
      return `
        <div class="expense-item" data-edit-exp="${escHtml(exp.id)}">
          <div class="expense-item-top">
            <div class="expense-left">
              <div class="exp-cat-icon">${cat.icon}</div>
              <div>
                <div class="exp-title">${escHtml(exp.title || cat.label)}${actorTag}</div>
                <div class="exp-meta">
                  <span>${formatShortDate(exp.createdAt)}</span>
                  <span>·</span>
                  <span>${escHtml(splitModeShortLabel(exp, t))}</span>
                </div>
              </div>
            </div>
            <div class="exp-right">
              <div class="exp-base-amt tabular">${fmtMoney(calc.finalBase, base)}</div>
              ${origHtml}
            </div>
          </div>
          <div class="exp-tags">
            <div class="exp-tag-group">
              <span class="mini-pill payer">💳 ${escHtml(payerName)} 先付</span>
              ${taxPill}
            </div>
            <button type="button" class="exp-del-btn" data-del-exp="${escHtml(exp.id)}">刪除</button>
          </div>
        </div>
      `;
    }).join('');

    document.querySelectorAll('[data-edit-exp]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-del-exp]')) return;
        openExpenseSheet(row.dataset.editExp, null);
      });
    });

    document.querySelectorAll('[data-del-exp]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        confirmDeleteExpense(btn.dataset.delExp);
      });
    });
  }

  // ---------- Render: Settle Tab ----------
  function renderSettleTab() {
    const t = state.currentTrip;
    const m = computeTripMetrics(t);
    const base = t.baseCurrency;
    const balanced = Math.abs(m.zeroCheck) < 0.02;

    const banner = $('balanceBanner');
    banner.classList.toggle('warn', !balanced);
    banner.innerHTML = `
      <span>${balanced ? '✓ 總帳零和驗算平衡 ($0)' : `⚠️ 帳目誤差 ${fmtMoney(m.zeroCheck, base)}`}</span>
      <span class="tabular">${t.members.length}人 · 共 ${t.expenses.length} 筆 · ${fmtMoney(m.totalBase, base)}</span>
    `;

    // Transfers List
    const paidCount = m.transfers.filter((tr) => t.paidTransferKeys && t.paidTransferKeys[tr.key]).length;
    $('btnResetPaid').style.display = paidCount > 0 ? 'inline-block' : 'none';

    if (m.transfers.length === 0) {
      $('transferCountHint').textContent = '目前未有任何需要轉帳的項目';
      $('transferList').innerHTML = `
        <div class="empty-state" style="padding:20px 12px;">
          <div class="empty-state-icon">✅</div>
          <strong>全部清數平衡</strong>
          <p>${t.expenses.length === 0 ? '加入消費紀錄後會自動算出最少轉帳方案' : '大家實付與應付剛剛好相等！'}</p>
        </div>
      `;
    } else {
      $('transferCountHint').textContent = `只需 ${m.transfers.length} 筆轉帳即可清數（點擊打勾標記已找數）`;
      $('transferList').innerHTML = m.transfers.map((tr) => {
        const isPaid = !!(t.paidTransferKeys && t.paidTransferKeys[tr.key]);
        return `
          <div class="transfer-row ${isPaid ? 'is-paid' : ''}" data-toggle-paid="${escHtml(tr.key)}">
            <div class="transfer-left">
              <span class="transfer-check">${isPaid ? '✓' : ''}</span>
              <div class="transfer-names">
                ${escHtml(tr.from)} <span class="transfer-arrow">➔</span> ${escHtml(tr.to)}
              </div>
            </div>
            <div class="transfer-right">
              <span class="transfer-amt tabular">${fmtMoney(tr.amount, base)}</span>
              <button type="button" class="transfer-nudge-btn" data-nudge-key="${escHtml(tr.key)}">催數</button>
            </div>
          </div>
        `;
      }).join('');

      document.querySelectorAll('[data-toggle-paid]').forEach((row) => {
        row.addEventListener('click', (e) => {
          if (e.target.closest('[data-nudge-key]')) return;
          if (guardCollabLocked()) return;
          const key = row.dataset.togglePaid;
          if (!state.currentTrip.paidTransferKeys) state.currentTrip.paidTransferKeys = {};
          state.currentTrip.paidTransferKeys[key] = !state.currentTrip.paidTransferKeys[key];
          saveState();
          renderSettleTab();
          syncCollabMeta('更新了找數狀態');
        });
      });

      document.querySelectorAll('[data-nudge-key]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const tr = m.transfers.find((x) => x.key === btn.dataset.nudgeKey);
          if (!tr) return;
          const notePart = state.payNote && state.payNote.trim() ? `\n💳 ${state.payNote.trim()}` : '';
          const msg = `Hi ${tr.from}，今次「${t.title}」AA 夾錢麻煩過數 ${fmtMoney(tr.amount, base)} 俾 ${tr.to} 🙏${notePart}`;
          copyText(msg, `已複製俾 ${tr.from} 嘅催數訊息！`);
        });
      });
    }

    // Member Breakdown
    const ranked = [...t.members].sort((a, b) => (m.net[b.id] || 0) - (m.net[a.id] || 0));
    $('settleMemberBreakdown').innerHTML = ranked.map((mem) => {
      const netVal = m.net[mem.id] || 0;
      const cls = netVal > 0.004 ? 'score-pos' : netVal < -0.004 ? 'score-neg' : 'score-zero';
      const label = netVal > 0.004 ? '應收返' : netVal < -0.004 ? '應補俾人' : '已平衡';
      return `
        <div class="breakdown-row">
          <div>
            <div class="breakdown-name">${escHtml(mem.name)}</div>
            <div class="breakdown-sub tabular">實付 ${fmtMoney(m.paid[mem.id], base)} · 應分攤 ${fmtMoney(m.owed[mem.id], base)}</div>
          </div>
          <div class="breakdown-net tabular ${cls}">
            ${fmtMoney(netVal, base, true)}
            <div style="font-size:11px;font-weight:700;opacity:0.8;">${label}</div>
          </div>
        </div>
      `;
    }).join('');

    // Share Text
    if (document.activeElement !== $('inputPayNote')) {
      $('inputPayNote').value = state.payNote || '';
    }
    setSegmentedActive('segShareStyle', state.shareStyle);
    $('sharePreview').textContent = buildShareText(t, state.payNote, state.shareStyle);
  }

  // ---------- Render: History Tab ----------
  function renderHistoryTab() {
    const quota = $('historyQuotaBadge');
    if (state.proUnlocked) {
      quota.textContent = `👑 Pro · 已存 ${state.history.length} 個`;
      quota.classList.add('pro');
    } else {
      quota.textContent = `免費 ${state.history.length}/${PRO_FREE_HISTORY_LIMIT}`;
      quota.classList.remove('pro');
    }

    if (state.history.length === 0) {
      $('historyList').innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🗂</div>
          <strong>仲未有封存歷史紀錄</strong>
          <p>去「結算」頁封存完成咗嘅旅行或飯局，就會喺度長期離線保存</p>
        </div>
      `;
      return;
    }

    $('historyList').innerHTML = state.history.map((h) => {
      const m = computeTripMetrics(h);
      const icon = h.type === 'travel' ? '✈️' : '🍽';
      return `
        <div class="history-card">
          <div class="history-card-top">
            <div>
              <div class="history-card-title">${icon} ${escHtml(h.title)}</div>
              <div class="history-card-meta">${formatDateTime(h.archivedAt || h.updatedAt)} · ${h.members.length}人 · ${h.expenses.length} 筆</div>
            </div>
            <div class="history-card-total tabular">${fmtMoney(m.totalBase, h.baseCurrency)}</div>
          </div>
          <div class="history-card-actions">
            <button type="button" class="history-btn primary" data-hist-view="${escHtml(h.id)}">查看結算</button>
            <button type="button" class="history-btn" data-hist-reuse="${escHtml(h.id)}">沿用成員開新局</button>
            <button type="button" class="history-btn danger" data-hist-del="${escHtml(h.id)}">刪除</button>
          </div>
        </div>
      `;
    }).join('');

    document.querySelectorAll('[data-hist-view]').forEach((btn) => {
      btn.addEventListener('click', () => openHistoryDetail(btn.dataset.histView));
    });
    document.querySelectorAll('[data-hist-reuse]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const h = state.history.find((x) => x.id === btn.dataset.histReuse);
        if (!h) return;
        openNewTripSheet(h.members.map((x) => x.name));
      });
    });
    document.querySelectorAll('[data-hist-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.histDel;
        const h = state.history.find((x) => x.id === id);
        if (!h) return;
        showConfirm({
          title: '刪除歷史紀錄？',
          message: `確定永久刪除「${h.title}」？刪除後無法還原。`,
          confirmText: '刪除',
          danger: true,
          onConfirm: () => {
            state.history = state.history.filter((x) => x.id !== id);
            saveState();
            renderHistoryTab();
            showToast('已刪除該歷史紀錄');
          }
        });
      });
    });
  }

  // ---------- Render: Settings Tab ----------
  function populateCurrencySelect(selectEl, selectedCode, { allowAddOption = false } = {}) {
    const all = getAllCurrencies(state.currentTrip);
    const opts = all.map((c) =>
      `<option value="${escHtml(c.code)}"${c.code === selectedCode ? ' selected' : ''}>${escHtml(c.code)} ${escHtml(c.name)}</option>`
    );
    if (allowAddOption) {
      opts.push('<option value="__ADD_CUSTOM__">＋ 新增自訂旅行幣種…</option>');
    }
    selectEl.innerHTML = opts.join('');
  }

  let fxSyncBusy = false;

  function renderFxSyncStatus() {
    const statusEl = $('fxSyncStatus');
    const btnEl = $('btnSyncRates');
    const t = state.currentTrip;
    if (btnEl) {
      btnEl.disabled = fxSyncBusy;
      btnEl.textContent = fxSyncBusy ? '⏳ 同步中…' : '🔄 更新最新匯率';
    }
    if (!statusEl) return;
    if (fxSyncBusy) {
      statusEl.textContent = '⏳ 正在向公開匯率伺服器同步…';
      return;
    }
    if (t.fxUpdatedAt && t.fxSource && t.fxSource !== 'offline') {
      statusEl.textContent = `🟢 線上匯率 · 更新於 ${formatDateTime(t.fxUpdatedAt).slice(5)}`;
    } else {
      statusEl.textContent = '📦 本機內置參考匯率（點擊右側同步最新）';
    }
  }

  async function fetchRatesFromEndpoint(url) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 6500) : null;
    try {
      const res = await fetch(url, { signal: ctrl ? ctrl.signal : undefined, cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function syncLiveExchangeRates({ silent = false, forceOverwriteCustom = false } = {}) {
    if (fxSyncBusy) return false;
    const t = state.currentTrip;
    const base = t.baseCurrency || 'HKD';
    fxSyncBusy = true;
    renderFxSyncStatus();

    try {
      let apiRates = null;
      let sourceName = 'open.er-api.com';

      try {
        const data = await fetchRatesFromEndpoint(`https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`);
        if (data && data.result === 'success' && data.rates && typeof data.rates === 'object') {
          apiRates = data.rates;
        }
      } catch (e1) {
        // Fallback to Frankfurter public ECB API
        try {
          const data2 = await fetchRatesFromEndpoint(`https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(base)}`);
          if (data2 && data2.rates && typeof data2.rates === 'object') {
            apiRates = data2.rates;
            sourceName = 'frankfurter.dev';
          }
        } catch (e2) {}
      }

      if (!apiRates) {
        if (!silent) showToast('目前離線或無法連線，沿用本機快取匯率');
        return false;
      }

      const customMap = forceOverwriteCustom ? {} : (t.customRateCodes || {});
      if (forceOverwriteCustom) t.customRateCodes = {};

      let updatedCount = 0;
      for (const c of getAllCurrencies(t)) {
        if (c.code === base) {
          t.rates[c.code] = 1;
          continue;
        }
        if (customMap[c.code]) continue; // Respect manually edited money-changer rates
        const perBase = Number(apiRates[c.code]);
        if (perBase > 0) {
          t.rates[c.code] = roundRate(1 / perBase);
          updatedCount++;
        }
      }

      t.fxUpdatedAt = Date.now();
      t.fxSource = sourceName;
      saveState();
      renderAll();
      if (!silent) {
        const customCnt = Object.keys(customMap).filter((k) => customMap[k]).length;
        const extra = customCnt > 0 ? `（保留了 ${customCnt} 個自訂匯率）` : '';
        showToast(`已同步 ${updatedCount} 種最新線上匯率 ✓${extra}`);
      }
      return true;
    } finally {
      fxSyncBusy = false;
      renderFxSyncStatus();
    }
  }

  function autoSyncRatesIfStale() {
    const t = state.currentTrip;
    const SIX_HOURS = 6 * 60 * 60 * 1000;
    if (!t.fxUpdatedAt || (Date.now() - t.fxUpdatedAt) > SIX_HOURS) {
      syncLiveExchangeRates({ silent: true, forceOverwriteCustom: false });
    }
  }

  function renderSettingsTab() {
    const t = state.currentTrip;
    if (document.activeElement !== $('inputTripTitle')) {
      $('inputTripTitle').value = t.title;
    }
    setSegmentedActive('segTripType', t.type);
    populateCurrencySelect($('selectBaseCurrency'), t.baseCurrency);
    $('fxBaseLabel').textContent = t.baseCurrency;
    renderFxSyncStatus();

    const customMap = t.customRateCodes || {};
    const allForeign = getAllCurrencies(t).filter((c) => c.code !== t.baseCurrency);
    // Show user-added custom currencies at the top for quick visibility
    const foreignCurrencies = [
      ...allForeign.filter((c) => !isBuiltInCurrency(c.code)),
      ...allForeign.filter((c) => isBuiltInCurrency(c.code))
    ];
    $('fxRatesGrid').innerHTML = foreignCurrencies.map((c) => {
      const val = t.rates[c.code] ?? roundRate((Number(c.toHkd) || 1) / (Number(getCurrencyMeta(t.baseCurrency).toHkd) || 1));
      const isCustomRate = !!customMap[c.code];
      const isCustomCur = !isBuiltInCurrency(c.code);
      const delBtn = isCustomCur
        ? `<button type="button" class="fx-del-btn" data-del-cur="${escHtml(c.code)}" title="移除自訂幣種" aria-label="移除 ${escHtml(c.code)}">✕</button>`
        : '';
      return `
        <div class="fx-rate-item">
          <div class="fx-rate-head">
            <span>1 ${escHtml(c.code)}${isCustomRate ? '<span class="fx-custom-tag">自訂</span>' : (isCustomCur ? '<span class="fx-custom-tag">新增</span>' : '')}</span>
            <span>${escHtml(c.name)}${delBtn}</span>
          </div>
          <input type="number" class="fx-rate-input tabular" data-fx-code="${escHtml(c.code)}" inputmode="decimal" step="any" min="0" value="${val}">
        </div>
      `;
    }).join('');

    document.querySelectorAll('[data-fx-code]').forEach((inp) => {
      inp.addEventListener('change', () => {
        if (guardCollabLocked()) {
          renderSettingsTab();
          return;
        }
        const code = inp.dataset.fxCode;
        const num = Number(inp.value);
        if (num > 0) {
          state.currentTrip.rates[code] = roundRate(num);
          if (!state.currentTrip.customRateCodes) state.currentTrip.customRateCodes = {};
          state.currentTrip.customRateCodes[code] = true;
          saveState();
          renderExpensesTab();
          renderSettleTab();
          renderSettingsTab();
          syncCollabMeta(`更新了 ${code} 匯率為 ${state.currentTrip.rates[code]}`);
          showToast(`已手動鎖定 ${code} 匯率為 ${state.currentTrip.rates[code]}`);
        }
      });
    });

    document.querySelectorAll('[data-del-cur]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (guardCollabLocked()) return;
        const code = btn.dataset.delCur;
        const usedInExp = state.currentTrip.expenses.some((e) => e.currency === code);
        if (usedInExp) {
          showToast(`目前有消費使用 ${code}，請先修改或刪除相關消費`);
          return;
        }
        state.customCurrencies = (state.customCurrencies || []).filter((c) => c.code !== code);
        delete state.currentTrip.rates[code];
        if (state.currentTrip.customRateCodes) delete state.currentTrip.customRateCodes[code];
        if (state.currentTrip.defaultExpenseCurrency === code) {
          state.currentTrip.defaultExpenseCurrency = state.currentTrip.baseCurrency;
        }
        saveState();
        renderAll();
        syncCollabMeta(`移除了自訂幣種 ${code}`);
        showToast(`已移除自訂幣種 ${code}`);
      });
    });
  }

  // ---------- Add Custom Travel Currency Sheet ----------
  let addCurrencyReturnToExpense = false;

  function openAddCurrencySheet({ returnToExpense = false } = {}) {
    if (guardCollabLocked()) return;
    addCurrencyReturnToExpense = !!returnToExpense;
    const base = state.currentTrip.baseCurrency || 'HKD';
    if ($('addCurBaseLabel')) $('addCurBaseLabel').textContent = base;
    $('inputCustomCurCode').value = '';
    $('inputCustomCurName').value = '';
    $('inputCustomCurRate').value = '';

    const existingSet = new Set(getAllCurrencies(state.currentTrip).map((c) => c.code));
    const chipsWrap = $('popularCustomCurChips');
    if (chipsWrap) {
      const avail = POPULAR_EXTRA_CURRENCIES.filter((c) => !existingSet.has(c.code));
      chipsWrap.innerHTML = avail.length > 0
        ? avail.map((c) => `<button type="button" class="pill-chip" data-pop-cur="${escHtml(c.code)}">${escHtml(c.code)} ${escHtml(c.name)}</button>`).join('')
        : '<span style="font-size:12px;color:var(--text-muted);">所有熱門旅行幣種均已加入，可直接輸入任意 3 位幣種碼。</span>';
      chipsWrap.querySelectorAll('[data-pop-cur]').forEach((b) => {
        b.addEventListener('click', () => {
          const meta = POPULAR_EXTRA_CURRENCIES.find((x) => x.code === b.dataset.popCur);
          if (!meta) return;
          $('inputCustomCurCode').value = meta.code;
          $('inputCustomCurName').value = meta.name;
          const refRate = roundRate(meta.toHkd / (Number(getCurrencyMeta(base).toHkd) || 1));
          $('inputCustomCurRate').placeholder = `留空自動抓線上價（參考 ≈ ${refRate}）`;
        });
      });
    }
    openSheet('sheetAddCurrency');
  }

  if ($('btnOpenAddCurrency')) {
    $('btnOpenAddCurrency').addEventListener('click', () => openAddCurrencySheet({ returnToExpense: false }));
  }

  if ($('btnConfirmAddCurrency')) {
    $('btnConfirmAddCurrency').addEventListener('click', async () => {
      if (guardCollabLocked()) return;
      const code = ($('inputCustomCurCode').value || '').toUpperCase().trim();
      if (!isValidCurrencyCode(code)) {
        showToast('請輸入 3 位英文字母幣種碼（例如 MYR、VND、ISK）');
        return;
      }
      const existingAll = getAllCurrencies(state.currentTrip);
      if (existingAll.some((c) => c.code === code)) {
        showToast(`${code} 已經喺幣種清單入面啦`);
        closeSheet('sheetAddCurrency');
        if (addCurrencyReturnToExpense && expDraft) {
          expDraft.currency = code;
          populateCurrencySelect($('selectExpCurrency'), code, { allowAddOption: true });
          renderExpenseSheetUI();
        }
        return;
      }
      if ((state.customCurrencies || []).length >= MAX_CUSTOM_CURRENCIES) {
        showToast(`最多可同時新增 ${MAX_CUSTOM_CURRENCIES} 種自訂幣種，請先移除唔用嘅幣種`);
        return;
      }

      const pop = POPULAR_EXTRA_CURRENCIES.find((x) => x.code === code);
      const name = ($('inputCustomCurName').value || '').trim().slice(0, 12) || (pop ? pop.name : code);
      const manualRate = Number($('inputCustomCurRate').value);
      const base = state.currentTrip.baseCurrency || 'HKD';
      const baseToHkd = Number(getCurrencyMeta(base).toHkd) || 1;
      const fallbackRate = pop ? roundRate(pop.toHkd / baseToHkd) : 1;

      const newMeta = {
        code,
        symbol: pop ? pop.symbol : `${code} `,
        name,
        toHkd: manualRate > 0 ? roundRate(manualRate * baseToHkd) : (pop ? pop.toHkd : 1),
        zeroDec: pop ? !!pop.zeroDec : false,
        isCustom: true
      };

      if (!Array.isArray(state.customCurrencies)) state.customCurrencies = [];
      state.customCurrencies.push(newMeta);
      state.currentTrip.rates[code] = manualRate > 0 ? roundRate(manualRate) : fallbackRate;
      if (manualRate > 0) {
        if (!state.currentTrip.customRateCodes) state.currentTrip.customRateCodes = {};
        state.currentTrip.customRateCodes[code] = true;
      }

      saveState();
      closeSheet('sheetAddCurrency');
      renderAll();

      if (addCurrencyReturnToExpense && expDraft) {
        expDraft.currency = code;
        expDraft.customRate = null;
        expDraft.showCustomFx = false;
        populateCurrencySelect($('selectExpCurrency'), code, { allowAddOption: true });
        renderExpenseSheetUI();
      }

      syncCollabMeta(`新增了旅行幣種 ${code}`);
      if (manualRate > 0) {
        showToast(`已新增 ${code}（${name}）並鎖定匯率 ${state.currentTrip.rates[code]} ✓`);
      } else {
        showToast(`已新增 ${code}（${name}），正在抓取最新線上匯率…`);
        syncLiveExchangeRates({ silent: true, forceOverwriteCustom: false }).then((ok) => {
          if (ok) {
            syncCollabMeta(`同步了 ${code} 最新匯率`);
            if (expDraft && expDraft.currency === code) renderExpenseSheetUI();
            showToast(`已自動取得 ${code} 線上匯率：1 ${code} = ${state.currentTrip.rates[code]} ${base} ✓`);
          }
        });
      }
    });
  }

  // ---------- Add / Edit Expense Sheet ----------
  let expDraft = null;

  function openExpenseSheet(editId = null, preselectPayerId = null) {
    if (guardCollabLocked()) return;
    const t = state.currentTrip;
    const allIds = t.members.map((m) => m.id);
    if (editId) {
      const existing = t.expenses.find((x) => x.id === editId);
      if (!existing) return;
      expDraft = {
        editId: existing.id,
        category: existing.category || 'food',
        title: existing.title || '',
        currency: existing.currency || t.baseCurrency,
        amount: existing.amount,
        customRate: existing.customRate || null,
        showCustomFx: !!existing.customRate,
        taxPct: Number(existing.taxPct) || 0,
        isCustomTax: ![0, 8, 10, 15].includes(Number(existing.taxPct) || 0),
        payerId: existing.payerId || allIds[0],
        splitMode: existing.splitMode || 'equal',
        participants: Array.isArray(existing.participants) ? [...existing.participants] : [...allIds],
        splitValues: { ...(existing.splitValues || {}) }
      };
      $('expSheetTitle').textContent = '✏️ 編輯消費紀錄';
      $('btnSaveExpense').textContent = '✓ 更新消費紀錄';
      $('btnDeleteExpInSheet').style.display = 'inline-block';
    } else {
      const defCur = t.defaultExpenseCurrency || t.baseCurrency;
      const defaultShares = {};
      allIds.forEach((id) => { defaultShares[id] = 1; });
      const myCollabMid = getMyCollabMemberId();
      const defaultPayer = (preselectPayerId && allIds.includes(preselectPayerId))
        ? preselectPayerId
        : ((myCollabMid && allIds.includes(myCollabMid)) ? myCollabMid : allIds[0]);
      expDraft = {
        editId: null,
        category: 'food',
        title: '',
        currency: defCur,
        amount: '',
        customRate: null,
        showCustomFx: false,
        taxPct: 0,
        isCustomTax: false,
        payerId: defaultPayer,
        splitMode: 'equal',
        participants: [...allIds],
        splitValues: defaultShares
      };
      $('expSheetTitle').textContent = '＋ 記一筆消費';
      $('btnSaveExpense').textContent = '✓ 儲存呢筆消費';
      $('btnDeleteExpInSheet').style.display = 'none';
    }

    populateCurrencySelect($('selectExpCurrency'), expDraft.currency, { allowAddOption: true });
    $('inputExpTitle').value = expDraft.title;
    $('inputExpAmount').value = expDraft.amount === '' ? '' : expDraft.amount;
    $('inputExpCustomTax').value = expDraft.isCustomTax ? expDraft.taxPct : '';
    renderExpenseSheetUI();
    openSheet('sheetExpense');
  }

  function getDraftRate() {
    const t = state.currentTrip;
    if (expDraft.currency === t.baseCurrency) return 1;
    return Math.max(0.00001, Number(expDraft.customRate) || Number(t.rates[expDraft.currency]) || 1);
  }

  function getDraftFinalAmounts() {
    const subtotal = Math.max(0, roundMoney(Number(expDraft.amount) || 0));
    const taxPct = Math.max(0, Number(expDraft.taxPct) || 0);
    const finalOrig = roundMoney(subtotal * (1 + taxPct / 100));
    const rate = getDraftRate();
    const finalBase = roundMoney(finalOrig * rate);
    return { subtotal, taxPct, finalOrig, rate, finalBase };
  }

  function renderExpenseSheetUI() {
    if (!expDraft) return;
    const t = state.currentTrip;
    const base = t.baseCurrency;
    const { subtotal, taxPct, finalOrig, rate, finalBase } = getDraftFinalAmounts();

    // Category chips
    $('expCatChips').innerHTML = CATEGORIES.map((c) =>
      `<button type="button" class="pill-chip ${expDraft.category === c.id ? 'active' : ''}" data-pick-cat="${c.id}">${c.icon} ${c.label}</button>`
    ).join('');
    document.querySelectorAll('[data-pick-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        expDraft.category = b.dataset.pickCat;
        renderExpenseSheetUI();
      });
    });

    // FX live row
    const isFx = expDraft.currency !== base;
    $('expFxLiveRow').style.display = isFx ? 'flex' : 'none';
    if (isFx) {
      $('expFxLiveText').textContent = `1 ${expDraft.currency} = ${rate} ${base} ➔ 折合 ${fmtMoney(finalBase, base)}`;
      $('expCustomFxBox').style.display = expDraft.showCustomFx ? 'block' : 'none';
      $('customFxCode').textContent = expDraft.currency;
      $('customFxBase').textContent = base;
      if (document.activeElement !== $('inputExpCustomRate')) {
        $('inputExpCustomRate').value = expDraft.customRate || rate;
      }
    } else {
      $('expCustomFxBox').style.display = 'none';
    }

    // Tax chips
    $('expTaxChips').querySelectorAll('.pill-chip').forEach((b) => {
      const tv = b.dataset.tax;
      const active = tv === 'custom' ? expDraft.isCustomTax : (!expDraft.isCustomTax && Number(tv) === taxPct);
      b.classList.toggle('accent-active', active);
    });
    $('expCustomTaxWrap').style.display = expDraft.isCustomTax ? 'block' : 'none';
    $('expTotalWithTaxHint').textContent = taxPct > 0 && subtotal > 0
      ? `含稅總額：${fmtMoney(finalOrig, expDraft.currency)}`
      : '';

    // Payer chips
    $('expPayerChips').innerHTML = t.members.map((m) =>
      `<button type="button" class="pill-chip ${expDraft.payerId === m.id ? 'active' : ''}" data-pick-payer="${escHtml(m.id)}">${escHtml(m.name)}</button>`
    ).join('');
    document.querySelectorAll('[data-pick-payer]').forEach((b) => {
      b.addEventListener('click', () => {
        expDraft.payerId = b.dataset.pickPayer;
        renderExpenseSheetUI();
      });
    });

    // Split Mode
    setSegmentedActive('segSplitMode', expDraft.splitMode);
    renderExpenseSplitDetail(finalOrig, finalBase);
    renderExpenseSplitPreview(finalOrig, finalBase);
  }

  function renderExpenseSplitDetail(finalOrig, finalBase) {
    const t = state.currentTrip;
    const box = $('expSplitDetail');
    const mode = expDraft.splitMode;

    if (mode === 'equal') {
      const pickedSet = new Set(expDraft.participants);
      const count = expDraft.participants.length;
      const perBase = count > 0 ? roundMoney(finalBase / count) : 0;
      box.innerHTML = `
        <div class="split-toolbar">
          <span>點選有份參與嘅朋友（${count}/${t.members.length} 人）</span>
          <button type="button" class="link-mini-btn" id="btnToggleAllPart">${count === t.members.length ? '只選付款人' : '全選'}</button>
        </div>
        <div class="member-pick-chips">
          ${t.members.map((m) => {
            const on = pickedSet.has(m.id);
            return `<button type="button" class="pill-chip ${on ? 'active' : ''}" data-toggle-part="${escHtml(m.id)}">${on ? '✓ ' : ''}${escHtml(m.name)}</button>`;
          }).join('')}
        </div>
        ${count > 0 && finalBase > 0 ? `<div class="split-status-bar ok tabular"><span>均分每人約</span><span>${fmtMoney(perBase, t.baseCurrency)}</span></div>` : ''}
      `;
      $('btnToggleAllPart').addEventListener('click', () => {
        if (expDraft.participants.length === t.members.length) {
          expDraft.participants = [expDraft.payerId];
        } else {
          expDraft.participants = t.members.map((m) => m.id);
        }
        renderExpenseSheetUI();
      });
      box.querySelectorAll('[data-toggle-part]').forEach((b) => {
        b.addEventListener('click', () => {
          const id = b.dataset.togglePart;
          if (expDraft.participants.includes(id)) {
            if (expDraft.participants.length <= 1) {
              showToast('至少要保留 1 位分攤成員');
              return;
            }
            expDraft.participants = expDraft.participants.filter((x) => x !== id);
          } else {
            expDraft.participants.push(id);
          }
          renderExpenseSheetUI();
        });
      });
      return;
    }

    if (mode === 'shares') {
      const totalShares = t.members.reduce((acc, m) => acc + Math.max(0, Number(expDraft.splitValues[m.id]) || 0), 0);
      box.innerHTML = `
        <div class="split-toolbar">
          <span>按份數分攤（例如飲酒 1.5 份、情侶 2 份）</span>
          <span class="tabular">共 ${roundMoney(totalShares)} 份</span>
        </div>
        ${t.members.map((m) => {
          const val = Number(expDraft.splitValues[m.id]) || 0;
          return `
            <div class="split-member-row">
              <span class="split-member-name">${escHtml(m.name)}</span>
              <div class="stepper">
                <button type="button" class="step-btn" data-share-dec="${escHtml(m.id)}">−</button>
                <span class="step-val tabular">${val}</span>
                <button type="button" class="step-btn" data-share-inc="${escHtml(m.id)}">＋</button>
              </div>
            </div>
          `;
        }).join('')}
      `;
      box.querySelectorAll('[data-share-dec]').forEach((b) => {
        b.addEventListener('click', () => {
          const id = b.dataset.shareDec;
          const cur = Number(expDraft.splitValues[id]) || 0;
          expDraft.splitValues[id] = Math.max(0, roundMoney(cur - 0.5));
          renderExpenseSheetUI();
        });
      });
      box.querySelectorAll('[data-share-inc]').forEach((b) => {
        b.addEventListener('click', () => {
          const id = b.dataset.shareInc;
          const cur = Number(expDraft.splitValues[id]) || 0;
          expDraft.splitValues[id] = roundMoney(cur + 0.5);
          renderExpenseSheetUI();
        });
      });
      return;
    }

    if (mode === 'exact') {
      const sum = roundMoney(t.members.reduce((acc, m) => acc + Math.max(0, Number(expDraft.splitValues[m.id]) || 0), 0));
      const diff = roundMoney(finalOrig - sum);
      const isOk = Math.abs(diff) < 0.02 && finalOrig > 0;
      box.innerHTML = `
        <div class="split-toolbar">
          <span>輸入每人金額（${expDraft.currency}，含服務費）</span>
          <button type="button" class="link-mini-btn" id="btnAutoFillRemainder">餘額填最後一位</button>
        </div>
        ${t.members.map((m) => {
          const val = expDraft.splitValues[m.id] ?? '';
          return `
            <div class="split-member-row">
              <span class="split-member-name">${escHtml(m.name)}</span>
              <input type="number" class="split-num-input tabular" data-exact-id="${escHtml(m.id)}" inputmode="decimal" step="any" min="0" placeholder="0" value="${val}">
            </div>
          `;
        }).join('')}
        <div class="split-status-bar ${isOk ? 'ok' : 'err'} tabular">
          <span>已分配 ${fmtMoney(sum, expDraft.currency)} / 總額 ${fmtMoney(finalOrig, expDraft.currency)}</span>
          <span>${isOk ? '✓ 剛剛好' : diff > 0 ? `尚欠 ${fmtMoney(diff, expDraft.currency)}` : `超出 ${fmtMoney(Math.abs(diff), expDraft.currency)}`}</span>
        </div>
      `;
      $('btnAutoFillRemainder').addEventListener('click', () => {
        if (t.members.length === 0) return;
        const lastId = t.members[t.members.length - 1].id;
        const othersSum = t.members.slice(0, -1).reduce((acc, m) => acc + Math.max(0, Number(expDraft.splitValues[m.id]) || 0), 0);
        expDraft.splitValues[lastId] = Math.max(0, roundMoney(finalOrig - othersSum));
        renderExpenseSheetUI();
      });
      box.querySelectorAll('[data-exact-id]').forEach((inp) => {
        inp.addEventListener('input', () => {
          expDraft.splitValues[inp.dataset.exactId] = inp.value === '' ? '' : Number(inp.value);
          renderExpenseSplitPreview(finalOrig, finalBase);
          // update status bar live without losing focus
          const newSum = roundMoney(t.members.reduce((acc, m) => acc + Math.max(0, Number(expDraft.splitValues[m.id]) || 0), 0));
          const newDiff = roundMoney(finalOrig - newSum);
          const ok = Math.abs(newDiff) < 0.02 && finalOrig > 0;
          const bar = box.querySelector('.split-status-bar');
          if (bar) {
            bar.className = `split-status-bar ${ok ? 'ok' : 'err'} tabular`;
            bar.innerHTML = `<span>已分配 ${fmtMoney(newSum, expDraft.currency)} / 總額 ${fmtMoney(finalOrig, expDraft.currency)}</span><span>${ok ? '✓ 剛剛好' : newDiff > 0 ? `尚欠 ${fmtMoney(newDiff, expDraft.currency)}` : `超出 ${fmtMoney(Math.abs(newDiff), expDraft.currency)}`}</span>`;
          }
        });
      });
      return;
    }

    if (mode === 'percent') {
      const sum = roundMoney(t.members.reduce((acc, m) => acc + Math.max(0, Number(expDraft.splitValues[m.id]) || 0), 0));
      const diff = roundMoney(100 - sum);
      const isOk = Math.abs(diff) < 0.05;
      box.innerHTML = `
        <div class="split-toolbar">
          <span>輸入每人百分比（合計 100%）</span>
          <button type="button" class="link-mini-btn" id="btnAutoFillPct">均分 %</button>
        </div>
        ${t.members.map((m) => {
          const val = expDraft.splitValues[m.id] ?? '';
          return `
            <div class="split-member-row">
              <span class="split-member-name">${escHtml(m.name)}</span>
              <div style="display:flex;align-items:center;gap:4px;">
                <input type="number" class="split-num-input tabular" data-pct-id="${escHtml(m.id)}" inputmode="decimal" step="any" min="0" max="100" placeholder="0" value="${val}">
                <span style="font-weight:700;color:var(--text-muted);">%</span>
              </div>
            </div>
          `;
        }).join('')}
        <div class="split-status-bar ${isOk ? 'ok' : 'err'} tabular">
          <span>目前合計 ${sum}%</span>
          <span>${isOk ? '✓ 剛剛好 100%' : diff > 0 ? `尚欠 ${diff}%` : `超出 ${Math.abs(diff)}%`}</span>
        </div>
      `;
      $('btnAutoFillPct').addEventListener('click', () => {
        const eq = distributeExact(100, t.members.map((m) => m.id), null);
        expDraft.splitValues = { ...eq };
        renderExpenseSheetUI();
      });
      box.querySelectorAll('[data-pct-id]').forEach((inp) => {
        inp.addEventListener('input', () => {
          expDraft.splitValues[inp.dataset.pctId] = inp.value === '' ? '' : Number(inp.value);
          renderExpenseSplitPreview(finalOrig, finalBase);
          const newSum = roundMoney(t.members.reduce((acc, m) => acc + Math.max(0, Number(expDraft.splitValues[m.id]) || 0), 0));
          const newDiff = roundMoney(100 - newSum);
          const ok = Math.abs(newDiff) < 0.05;
          const bar = box.querySelector('.split-status-bar');
          if (bar) {
            bar.className = `split-status-bar ${ok ? 'ok' : 'err'} tabular`;
            bar.innerHTML = `<span>目前合計 ${newSum}%</span><span>${ok ? '✓ 剛剛好 100%' : newDiff > 0 ? `尚欠 ${newDiff}%` : `超出 ${Math.abs(newDiff)}%`}</span>`;
          }
        });
      });
    }
  }

  function renderExpenseSplitPreview(finalOrig, finalBase) {
    const t = state.currentTrip;
    const box = $('expSplitPreview');
    if (finalBase <= 0) {
      box.innerHTML = '<strong>即時分攤預覽</strong><div style="margin-top:4px;opacity:0.75;">輸入消費金額後即自動算出每人應付金額</div>';
      return;
    }
    const calc = computeExpenseShares({
      amount: Number(expDraft.amount) || 0,
      taxPct: expDraft.taxPct,
      currency: expDraft.currency,
      customRate: expDraft.customRate,
      payerId: expDraft.payerId,
      splitMode: expDraft.splitMode,
      participants: expDraft.participants,
      splitValues: expDraft.splitValues
    }, t);
    const chips = t.members
      .filter((m) => (calc.sharesBase[m.id] || 0) > 0.004)
      .map((m) => `<span class="preview-share-chip tabular">${escHtml(m.name)} ${fmtMoney(calc.sharesBase[m.id], t.baseCurrency)}</span>`)
      .join('');
    box.innerHTML = `
      <strong>即時分攤預覽（合計 ${fmtMoney(calc.finalBase, t.baseCurrency)}）</strong>
      <div class="split-preview-chips">${chips || '<span style="opacity:0.7;">未有分攤對象</span>'}</div>
    `;
  }

  // Expense sheet input listeners
  $('selectExpCurrency').addEventListener('change', (e) => {
    if (!expDraft) return;
    if (e.target.value === '__ADD_CUSTOM__') {
      e.target.value = expDraft.currency;
      openAddCurrencySheet({ returnToExpense: true });
      return;
    }
    expDraft.currency = e.target.value;
    expDraft.customRate = null;
    expDraft.showCustomFx = false;
    renderExpenseSheetUI();
  });

  $('inputExpAmount').addEventListener('input', (e) => {
    if (!expDraft) return;
    expDraft.amount = e.target.value;
    const { finalOrig, finalBase } = getDraftFinalAmounts();
    const isFx = expDraft.currency !== state.currentTrip.baseCurrency;
    if (isFx) {
      $('expFxLiveText').textContent = `1 ${expDraft.currency} = ${getDraftRate()} ${state.currentTrip.baseCurrency} ➔ 折合 ${fmtMoney(finalBase, state.currentTrip.baseCurrency)}`;
    }
    $('expTotalWithTaxHint').textContent = expDraft.taxPct > 0 && Number(expDraft.amount) > 0
      ? `含稅總額：${fmtMoney(finalOrig, expDraft.currency)}`
      : '';
    if (expDraft.splitMode === 'equal' || expDraft.splitMode === 'exact') {
      renderExpenseSplitDetail(finalOrig, finalBase);
    }
    renderExpenseSplitPreview(finalOrig, finalBase);
  });

  $('btnToggleCustomFx').addEventListener('click', () => {
    if (!expDraft) return;
    expDraft.showCustomFx = !expDraft.showCustomFx;
    renderExpenseSheetUI();
  });

  $('inputExpCustomRate').addEventListener('input', (e) => {
    if (!expDraft) return;
    const num = Number(e.target.value);
    expDraft.customRate = num > 0 ? roundRate(num) : null;
    const { finalOrig, finalBase } = getDraftFinalAmounts();
    $('expFxLiveText').textContent = `1 ${expDraft.currency} = ${getDraftRate()} ${state.currentTrip.baseCurrency} ➔ 折合 ${fmtMoney(finalBase, state.currentTrip.baseCurrency)}`;
    renderExpenseSplitPreview(finalOrig, finalBase);
  });

  $('expTaxChips').querySelectorAll('.pill-chip').forEach((b) => {
    b.addEventListener('click', () => {
      if (!expDraft) return;
      if (b.dataset.tax === 'custom') {
        expDraft.isCustomTax = true;
        expDraft.taxPct = Math.max(0, Number($('inputExpCustomTax').value) || 0);
      } else {
        expDraft.isCustomTax = false;
        expDraft.taxPct = Number(b.dataset.tax) || 0;
      }
      renderExpenseSheetUI();
    });
  });

  $('inputExpCustomTax').addEventListener('input', (e) => {
    if (!expDraft) return;
    expDraft.isCustomTax = true;
    expDraft.taxPct = Math.max(0, Number(e.target.value) || 0);
    const { finalOrig, finalBase } = getDraftFinalAmounts();
    $('expTotalWithTaxHint').textContent = expDraft.taxPct > 0 && Number(expDraft.amount) > 0
      ? `含稅總額：${fmtMoney(finalOrig, expDraft.currency)}`
      : '';
    if (expDraft.splitMode === 'equal' || expDraft.splitMode === 'exact') {
      renderExpenseSplitDetail(finalOrig, finalBase);
    }
    renderExpenseSplitPreview(finalOrig, finalBase);
  });

  bindSegmented('segSplitMode', (mode) => {
    if (!expDraft) return;
    expDraft.splitMode = mode;
    const t = state.currentTrip;
    const { finalOrig } = getDraftFinalAmounts();
    if (mode === 'shares') {
      const vals = {};
      t.members.forEach((m) => { vals[m.id] = expDraft.participants.includes(m.id) ? 1 : 0; });
      expDraft.splitValues = vals;
    } else if (mode === 'exact') {
      const vals = {};
      const eq = finalOrig > 0 ? distributeExact(finalOrig, expDraft.participants, null) : {};
      t.members.forEach((m) => { vals[m.id] = eq[m.id] || ''; });
      expDraft.splitValues = vals;
    } else if (mode === 'percent') {
      const eq = distributeExact(100, expDraft.participants, null);
      expDraft.splitValues = { ...eq };
    }
    renderExpenseSheetUI();
  });

  $('btnSaveExpense').addEventListener('click', () => {
    if (!expDraft) return;
    const t = state.currentTrip;
    const amount = roundMoney(Number($('inputExpAmount').value) || 0);
    if (amount <= 0) {
      showToast('請先輸入消費金額');
      return;
    }
    const { finalOrig } = getDraftFinalAmounts();
    if (expDraft.splitMode === 'shares') {
      const sum = t.members.reduce((acc, m) => acc + Math.max(0, Number(expDraft.splitValues[m.id]) || 0), 0);
      if (sum <= 0) {
        showToast('總份數必須大於 0');
        return;
      }
    } else if (expDraft.splitMode === 'exact') {
      const sum = roundMoney(t.members.reduce((acc, m) => acc + Math.max(0, Number(expDraft.splitValues[m.id]) || 0), 0));
      if (Math.abs(sum - finalOrig) > 0.05) {
        showToast(`自訂金額合計 (${fmtMoney(sum, expDraft.currency)}) 未等於總額 (${fmtMoney(finalOrig, expDraft.currency)})`);
        return;
      }
    } else if (expDraft.splitMode === 'percent') {
      const sum = roundMoney(t.members.reduce((acc, m) => acc + Math.max(0, Number(expDraft.splitValues[m.id]) || 0), 0));
      if (Math.abs(sum - 100) > 0.1) {
        showToast(`百分比合計為 ${sum}%，請調整至 100%`);
        return;
      }
    }

    const cat = getCategoryMeta(expDraft.category);
    const title = ($('inputExpTitle').value || '').trim() || cat.label;
    const isEdit = !!expDraft.editId;
    const actorName = getMyCollabActorName();
    const record = {
      id: expDraft.editId || uid('exp'),
      category: expDraft.category,
      title,
      amount,
      currency: expDraft.currency,
      customRate: (expDraft.currency !== t.baseCurrency && expDraft.customRate > 0) ? expDraft.customRate : null,
      taxPct: Math.max(0, Number(expDraft.taxPct) || 0),
      payerId: expDraft.payerId,
      splitMode: expDraft.splitMode,
      participants: [...expDraft.participants],
      splitValues: { ...(expDraft.splitValues || {}) },
      createdAt: expDraft.editId
        ? ((t.expenses.find((x) => x.id === expDraft.editId) || {}).createdAt || Date.now())
        : Date.now(),
      updatedAt: Date.now(),
      updatedBy: t.collabRoomCode ? actorName : ''
    };

    // Remember last-used expense currency for quick travel entry
    t.defaultExpenseCurrency = expDraft.currency;

    if (isEdit) {
      t.expenses = t.expenses.map((x) => (x.id === expDraft.editId ? record : x));
      showToast(t.collabRoomCode ? '已更新並即時同步 ✓' : '已更新消費紀錄 ✓');
    } else {
      t.expenses.push(record);
      showToast(t.collabRoomCode ? '已記帳並即時同步到房間 ✓' : '已記錄一筆消費 ✓');
    }

    t.paidTransferKeys = {};
    saveState();
    closeSheet('sheetExpense');
    renderAll();
    syncCollabExpense(record, isEdit);
    if (!isEdit && t.collabRoomCode) {
      maybeShowWebDownloadNudge();
    }
  });

  $('btnDeleteExpInSheet').addEventListener('click', () => {
    if (!expDraft || !expDraft.editId) return;
    const id = expDraft.editId;
    closeSheet('sheetExpense');
    confirmDeleteExpense(id);
  });

  function confirmDeleteExpense(id) {
    if (guardCollabLocked()) return;
    const exp = state.currentTrip.expenses.find((x) => x.id === id);
    if (!exp) return;
    showConfirm({
      title: '刪除消費紀錄？',
      message: `確定刪除「${exp.title}」？`,
      confirmText: '刪除',
      danger: true,
      onConfirm: () => {
        state.currentTrip.expenses = state.currentTrip.expenses.filter((x) => x.id !== id);
        state.currentTrip.paidTransferKeys = {};
        saveState();
        renderAll();
        syncCollabDeleteExpense(id, exp.title);
        showToast('已刪除該筆消費');
      }
    });
  }

  // ---------- Manage Members Sheet ----------
  function renderMembersSheet() {
    const t = state.currentTrip;
    const currentNames = new Set(t.members.map((m) => m.name));
    const availableFriends = (state.savedFriends || []).filter((n) => !currentNames.has(n));

    if (availableFriends.length > 0) {
      $('savedFriendsWrap').style.display = 'block';
      $('savedFriendsChips').innerHTML = availableFriends.map((n) =>
        `<button type="button" class="pill-chip" data-add-saved="${escHtml(n)}">＋ ${escHtml(n)}</button>`
      ).join('');
      document.querySelectorAll('[data-add-saved]').forEach((b) => {
        b.addEventListener('click', () => addMemberByName(b.dataset.addSaved));
      });
    } else {
      $('savedFriendsWrap').style.display = 'none';
    }

    $('membersEditList').innerHTML = t.members.map((m) => `
      <div class="member-edit-row">
        <input type="text" class="text-input" data-rename-mid="${escHtml(m.id)}" value="${escHtml(m.name)}" maxlength="16">
        <button type="button" class="btn-danger-outline" data-remove-mid="${escHtml(m.id)}" style="padding:8px 11px;font-size:12.5px;">移除</button>
      </div>
    `).join('');

    document.querySelectorAll('[data-rename-mid]').forEach((inp) => {
      inp.addEventListener('change', () => {
        if (guardCollabLocked()) {
          renderMembersSheet();
          return;
        }
        const mid = inp.dataset.renameMid;
        const name = inp.value.trim();
        if (!name) return;
        const mem = state.currentTrip.members.find((x) => x.id === mid);
        if (mem) {
          mem.name = name;
          rememberFriends(state.currentTrip.members);
          saveState();
          renderAll();
          syncCollabMeta(`將成員改名為「${name}」`);
        }
      });
    });

    document.querySelectorAll('[data-remove-mid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (guardCollabLocked()) return;
        const mid = btn.dataset.removeMid;
        if (state.currentTrip.members.length <= 2) {
          showToast('分帳至少需要 2 位成員');
          return;
        }
        const used = state.currentTrip.expenses.some((e) =>
          e.payerId === mid ||
          (Array.isArray(e.participants) && e.participants.includes(mid)) ||
          (e.splitValues && Number(e.splitValues[mid]) > 0)
        );
        if (used) {
          showToast('呢位成員已有消費紀錄，請先刪除或修改相關消費');
          return;
        }
        const removed = state.currentTrip.members.find((x) => x.id === mid);
        state.currentTrip.members = state.currentTrip.members.filter((x) => x.id !== mid);
        saveState();
        renderMembersSheet();
        renderAll();
        syncCollabMeta(`移除了成員「${removed ? removed.name : ''}」`);
      });
    });
  }

  function addMemberByName(rawName) {
    if (guardCollabLocked()) return null;
    const name = (rawName || '').trim();
    if (!name) {
      showToast('請輸入朋友名稱');
      return null;
    }
    if (state.currentTrip.members.length >= 20) {
      showToast('單個活動最多支援 20 位成員');
      return null;
    }
    if (state.currentTrip.members.some((m) => m.name === name)) {
      showToast(`「${name}」已經喺成員清單入面`);
      return null;
    }
    const newMem = { id: uid('m'), name };
    state.currentTrip.members.push(newMem);
    rememberFriends(state.currentTrip.members);
    saveState();
    if ($('inputNewMemberName')) $('inputNewMemberName').value = '';
    renderMembersSheet();
    renderAll();
    syncCollabMeta(`加入了新成員「${name}」`);
    showToast(`已加入「${name}」✓`);
    return newMem;
  }

  $('btnAddMember').addEventListener('click', () => addMemberByName($('inputNewMemberName').value));
  $('inputNewMemberName').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addMemberByName($('inputNewMemberName').value);
    }
  });

  // ---------- New Trip / Dinner Sheet & Archiving ----------
  let newTripDraft = { preset: 'hk_dinner', type: 'dinner', baseCurrency: 'HKD', defaultExpenseCurrency: 'HKD' };

  function openNewTripSheet(prefillNames = null) {
    newTripDraft = { preset: 'hk_dinner', type: 'dinner', baseCurrency: 'HKD', defaultExpenseCurrency: 'HKD' };
    populateCurrencySelect($('selectNewTripBase'), 'HKD');
    $('inputNewTripTitle').value = '';
    setSegmentedActive('segNewTripType', 'dinner');
    $('newTripPresets').querySelectorAll('.preset-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.preset === 'hk_dinner');
    });
    const names = Array.isArray(prefillNames) && prefillNames.length >= 2
      ? prefillNames
      : state.currentTrip.members.map((m) => m.name);
    $('inputNewTripMembers').value = names.join(', ');

    const friendsWrap = $('newTripSavedFriends');
    if ((state.savedFriends || []).length > 0) {
      friendsWrap.innerHTML = state.savedFriends.map((n) =>
        `<button type="button" class="pill-chip" data-nt-friend="${escHtml(n)}">＋ ${escHtml(n)}</button>`
      ).join('');
      friendsWrap.querySelectorAll('[data-nt-friend]').forEach((b) => {
        b.addEventListener('click', () => {
          const cur = $('inputNewTripMembers').value.split(/[,，、\s]+/).map((s) => s.trim()).filter(Boolean);
          if (!cur.includes(b.dataset.ntFriend)) {
            cur.push(b.dataset.ntFriend);
            $('inputNewTripMembers').value = cur.join(', ');
          }
        });
      });
    } else {
      friendsWrap.innerHTML = '';
    }

    const hasExp = state.currentTrip.expenses.length > 0;
    $('newTripArchiveCheckWrap').style.display = hasExp ? 'flex' : 'none';
    $('chkArchiveBeforeNew').checked = hasExp;
    openSheet('sheetNewTrip');
  }

  $('newTripPresets').querySelectorAll('.preset-pill').forEach((b) => {
    b.addEventListener('click', () => {
      const p = TRIP_PRESETS[b.dataset.preset];
      if (!p) return;
      newTripDraft = { preset: b.dataset.preset, type: p.type, baseCurrency: p.baseCurrency, defaultExpenseCurrency: p.defaultExpenseCurrency };
      $('newTripPresets').querySelectorAll('.preset-pill').forEach((x) => x.classList.toggle('active', x === b));
      $('inputNewTripTitle').placeholder = `例如：${p.title}`;
      setSegmentedActive('segNewTripType', p.type);
      $('selectNewTripBase').value = p.baseCurrency;
    });
  });

  bindSegmented('segNewTripType', (val) => { newTripDraft.type = val; });

  $('btnReuseCurrentMembers').addEventListener('click', () => {
    $('inputNewTripMembers').value = state.currentTrip.members.map((m) => m.name).join(', ');
  });

  let pendingNewTripConfig = null;

  function commitStartNewTrip(cfg, doArchive) {
    disconnectCollabListener();
    if (doArchive && state.currentTrip.expenses.length > 0) {
      const snap = JSON.parse(JSON.stringify(state.currentTrip));
      snap.archivedAt = Date.now();
      snap.collabRoomCode = '';
      state.history.unshift(snap);
    }
    state.currentTrip = makeTrip(cfg);
    rememberFriends(state.currentTrip.members);
    saveState();
    pendingNewTripConfig = null;
    switchTab('expenses');
    showToast(`已開啟「${state.currentTrip.title}」🎉`);
  }

  $('btnConfirmNewTrip').addEventListener('click', () => {
    const rawTitle = ($('inputNewTripTitle').value || '').trim();
    const presetMeta = TRIP_PRESETS[newTripDraft.preset] || TRIP_PRESETS.hk_dinner;
    const title = rawTitle || presetMeta.title;
    const baseCurrency = $('selectNewTripBase').value || 'HKD';
    const rawNames = ($('inputNewTripMembers').value || '')
      .split(/[,，、\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const uniqueNames = [...new Set(rawNames)];
    if (uniqueNames.length < 2) {
      showToast('請至少填寫 2 位成員（用逗號分隔）');
      return;
    }

    const wantArchive = state.currentTrip.expenses.length > 0 && $('chkArchiveBeforeNew').checked;
    const cfg = {
      title,
      type: newTripDraft.type,
      baseCurrency,
      defaultExpenseCurrency: newTripDraft.defaultExpenseCurrency || baseCurrency,
      memberNames: uniqueNames
    };

    closeSheet('sheetNewTrip');
    if (wantArchive && !state.proUnlocked && state.history.length >= PRO_FREE_HISTORY_LIMIT) {
      pendingNewTripConfig = cfg;
      openProSheet('archive');
      return;
    }
    commitStartNewTrip(cfg, wantArchive);
  });

  function archiveCurrentTripFromSettle() {
    if (state.currentTrip.expenses.length === 0) {
      showToast('目前未有消費紀錄可封存');
      return;
    }
    if (!state.proUnlocked && state.history.length >= PRO_FREE_HISTORY_LIMIT) {
      pendingNewTripConfig = {
        title: state.currentTrip.type === 'travel' ? '下一次旅行' : '朋友飯局',
        type: state.currentTrip.type,
        baseCurrency: state.currentTrip.baseCurrency,
        defaultExpenseCurrency: state.currentTrip.defaultExpenseCurrency,
        memberNames: state.currentTrip.members.map((m) => m.name)
      };
      openProSheet('archive');
      return;
    }
    showConfirm({
      title: '封存今次活動？',
      message: `將「${state.currentTrip.title}」存入歷史紀錄，並沿用相同成員開新活動。`,
      confirmText: '封存並開新局',
      danger: false,
      onConfirm: () => {
        commitStartNewTrip({
          title: state.currentTrip.type === 'travel' ? '下一次旅行' : '朋友飯局',
          type: state.currentTrip.type,
          baseCurrency: state.currentTrip.baseCurrency,
          defaultExpenseCurrency: state.currentTrip.defaultExpenseCurrency,
          memberNames: state.currentTrip.members.map((m) => m.name)
        }, true);
      }
    });
  }

  // ---------- High-DPI Settlement Card Canvas Export ----------
  let activeCardTrip = null;
  let lastCardDataUrl = '';

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function renderShareCardCanvas(trip) {
    activeCardTrip = trip;
    const m = computeTripMetrics(trip);
    const base = trip.baseCurrency;
    const canvas = $('shareCardCanvas');
    const ctx = canvas.getContext('2d');

    const W = 840;
    const pad = 40;
    const headerH = 220;
    const transfersH = 74 + Math.max(1, m.transfers.length) * 62 + 24;
    const membersH = 74 + trip.members.length * 56 + 24;
    const noteText = (state.payNote || '').trim();
    const noteH = noteText ? 96 : 0;
    const footerH = 74;
    const H = headerH + 28 + transfersH + 22 + membersH + (noteH ? noteH + 22 : 0) + footerH;

    canvas.width = W;
    canvas.height = H;

    // Page background
    ctx.fillStyle = '#F6F5F1';
    ctx.fillRect(0, 0, W, H);

    // Header gradient banner
    const grad = ctx.createLinearGradient(0, 0, W, headerH);
    grad.addColorStop(0, '#1C3D58');
    grad.addColorStop(1, '#0C1C2B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, headerH);

    // Header content
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
    const typeLabel = trip.type === 'travel' ? '✈️ 旅行 AA 結算單' : '🍽 飯局 AA 結算單';
    ctx.fillText(`${typeLabel} · ${formatShortDate(trip.archivedAt || Date.now())}`, pad, 56);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 38px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
    ctx.fillText(trip.title.slice(0, 18), pad, 108);

    ctx.fillStyle = '#F8D8BC';
    ctx.font = '800 44px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
    ctx.fillText(fmtMoney(m.totalBase, base), pad, 174);

    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${trip.members.length} 人 · 共 ${trip.expenses.length} 筆`, W - pad, 150);
    ctx.fillText(`人均 ${fmtMoney(m.avgBase, base)}`, W - pad, 182);
    ctx.textAlign = 'left';

    let y = headerH + 28;

    // Card 1: Minimum Transfers
    drawRoundedRect(ctx, pad, y, W - pad * 2, transfersH, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E6E3DA';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#132A3E';
    ctx.font = '800 26px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
    ctx.fillText(`💸 最少轉帳找數（${m.transfers.length} 筆清數）`, pad + 26, y + 48);

    let ty = y + 76;
    if (m.transfers.length === 0) {
      ctx.fillStyle = '#15803D';
      ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
      ctx.fillText('✅ 全部成員收支平衡，無需轉帳！', pad + 26, ty + 32);
    } else {
      m.transfers.forEach((tr) => {
        drawRoundedRect(ctx, pad + 22, ty, W - pad * 2 - 44, 50, 14);
        ctx.fillStyle = '#F9F8F5';
        ctx.fill();
        ctx.fillStyle = '#181A1F';
        ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
        ctx.fillText(`${tr.from}  ➔  ${tr.to}`, pad + 40, ty + 33);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#D96B27';
        ctx.font = '800 26px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
        ctx.fillText(fmtMoney(tr.amount, base), W - pad - 40, ty + 34);
        ctx.textAlign = 'left';
        ty += 62;
      });
    }

    y += transfersH + 22;

    // Card 2: Member Breakdown
    drawRoundedRect(ctx, pad, y, W - pad * 2, membersH, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E6E3DA';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#132A3E';
    ctx.font = '800 26px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
    ctx.fillText('📊 各人實付 / 應付淨額', pad + 26, y + 48);

    let my = y + 76;
    const ranked = [...trip.members].sort((a, b) => (m.net[b.id] || 0) - (m.net[a.id] || 0));
    ranked.forEach((mem, idx) => {
      const nv = m.net[mem.id] || 0;
      ctx.fillStyle = '#181A1F';
      ctx.font = '700 23px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
      ctx.fillText(mem.name, pad + 26, my + 24);

      ctx.fillStyle = '#7A8089';
      ctx.font = '500 19px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
      ctx.fillText(`實付 ${fmtMoney(m.paid[mem.id], base)} · 應付 ${fmtMoney(m.owed[mem.id], base)}`, pad + 26, my + 48);

      ctx.textAlign = 'right';
      ctx.fillStyle = nv > 0.004 ? '#15803D' : nv < -0.004 ? '#C83E37' : '#8B8F96';
      ctx.font = '800 25px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
      ctx.fillText(fmtMoney(nv, base, true), W - pad - 26, my + 34);
      ctx.textAlign = 'left';

      if (idx < ranked.length - 1) {
        ctx.strokeStyle = '#EEEDE7';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pad + 26, my + 56);
        ctx.lineTo(W - pad - 26, my + 56);
        ctx.stroke();
      }
      my += 56;
    });

    y += membersH + 22;

    // Card 3: Payment Note
    if (noteText) {
      drawRoundedRect(ctx, pad, y, W - pad * 2, noteH, 20);
      ctx.fillStyle = '#E8F1F7';
      ctx.fill();
      ctx.fillStyle = '#132A3E';
      ctx.font = '700 21px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
      ctx.fillText('💳 收款備註（FPS / PayMe）', pad + 24, y + 36);
      ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
      ctx.fillText(noteText.slice(0, 42), pad + 24, y + 72);
      y += noteH + 22;
    }

    // Footer
    ctx.fillStyle = '#8B8F96';
    ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "PingFang HK", sans-serif';
    ctx.textAlign = 'center';
    const footText = state.proUnlocked
      ? '✓ 總帳零和驗算平衡 ($0)'
      : '✓ 總帳零和驗算平衡 ($0) · 由「夾錢 AA分帳」生成';
    ctx.fillText(footText, W / 2, H - 28);
    ctx.textAlign = 'left';

    lastCardDataUrl = canvas.toDataURL('image/png');
    $('shareCardImg').src = lastCardDataUrl;
    openSheet('sheetShareCard');
  }

  function downloadShareCard() {
    if (!lastCardDataUrl) return;
    const a = document.createElement('a');
    a.href = lastCardDataUrl;
    a.download = `gaapcin-settle-${formatShortDate(Date.now()).replace('/', '')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('已開始儲存結算長圖 🖼');
  }

  async function shareCardImageNative() {
    const canvas = $('shareCardCanvas');
    if (!canvas) return;
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (blob && navigator.share && navigator.canShare) {
        const file = new File([blob], 'gaapcin-settlement.png', { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `${activeCardTrip ? activeCardTrip.title : '夾錢'} · 結算長圖`,
            files: [file]
          });
          return;
        }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
    downloadShareCard();
  }

  $('btnDownloadCardImg').addEventListener('click', downloadShareCard);
  $('btnNativeShareCardImg').addEventListener('click', shareCardImageNative);

  // ---------- History Detail Sheet ----------
  let viewingHistTrip = null;

  function openHistoryDetail(id) {
    const h = state.history.find((x) => x.id === id);
    if (!h) return;
    viewingHistTrip = h;
    const m = computeTripMetrics(h);
    const base = h.baseCurrency;
    $('histDetailTitle').textContent = `${h.type === 'travel' ? '✈️' : '🍽'} ${h.title}`;

    const transfersHtml = m.transfers.length === 0
      ? '<p style="color:var(--pos);font-weight:700;">✅ 全部平衡無需轉帳</p>'
      : m.transfers.map((tr) => `
          <div style="display:flex;justify-content:space-between;padding:8px 10px;background:#FFF;border:1px solid var(--border);border-radius:10px;margin-bottom:6px;font-weight:700;">
            <span>${escHtml(tr.from)} ➔ ${escHtml(tr.to)}</span>
            <span class="tabular" style="color:var(--accent-700);">${fmtMoney(tr.amount, base)}</span>
          </div>
        `).join('');

    const expHtml = h.expenses.map((e) => {
      const c = computeExpenseShares(e, h);
      return `
        <div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--border);font-size:13px;">
          <span>${getCategoryMeta(e.category).icon} ${escHtml(e.title)}（${escHtml(getMemberName(h, e.payerId))}付）</span>
          <strong class="tabular">${fmtMoney(c.finalBase, base)}</strong>
        </div>
      `;
    }).join('');

    $('histDetailBody').innerHTML = `
      <div class="card" style="margin-bottom:10px;">
        <div style="font-size:12px;color:var(--text-muted);">${formatDateTime(h.archivedAt || h.updatedAt)} · ${h.members.length}人 · ${h.expenses.length}筆</div>
        <div class="tabular" style="font-size:26px;font-weight:900;color:var(--navy-900);margin-top:4px;">總消費 ${fmtMoney(m.totalBase, base)}</div>
        <div class="tabular" style="font-size:12.5px;color:var(--text-secondary);">人均 ${fmtMoney(m.avgBase, base)}</div>
      </div>
      <div class="field-label">💸 最少轉帳清單</div>
      <div style="margin-bottom:12px;">${transfersHtml}</div>
      <div class="field-label">🧾 消費明細</div>
      <div class="card" style="padding:8px 12px;">${expHtml || '<span style="color:var(--text-muted);">無消費明細</span>'}</div>
    `;
    openSheet('sheetHistoryDetail');
  }

  $('btnHistCopyText').addEventListener('click', () => {
    if (!viewingHistTrip) return;
    copyText(buildShareText(viewingHistTrip, state.payNote, 'compact'), '已複製歷史結算文字！');
  });

  $('btnHistExportImg').addEventListener('click', () => {
    if (!viewingHistTrip) return;
    closeSheet('sheetHistoryDetail');
    renderShareCardCanvas(viewingHistTrip);
  });

  // ---------- Main Event Bindings ----------
  $('btnOpenExpense').addEventListener('click', () => openExpenseSheet(null, null));
  $('btnQuickFx').addEventListener('click', () => switchTab('settings'));
  $('btnGoSettle').addEventListener('click', () => switchTab('settle'));
  $('btnEditMembers').addEventListener('click', () => {
    renderMembersSheet();
    openSheet('sheetMembers');
  });
  $('btnSettingsManageMembers').addEventListener('click', () => {
    renderMembersSheet();
    openSheet('sheetMembers');
  });
  $('btnNewTrip').addEventListener('click', () => openNewTripSheet());
  $('btnArchiveTrip').addEventListener('click', archiveCurrentTripFromSettle);

  $('btnUndoExpense').addEventListener('click', () => {
    if (guardCollabLocked()) return;
    if (state.currentTrip.expenses.length === 0) return;
    const last = state.currentTrip.expenses[state.currentTrip.expenses.length - 1];
    showConfirm({
      title: '復原上一筆消費？',
      message: `將撤銷最近一筆「${last.title}」。`,
      confirmText: '復原刪除',
      danger: true,
      onConfirm: () => {
        const removed = state.currentTrip.expenses.pop();
        state.currentTrip.paidTransferKeys = {};
        saveState();
        renderAll();
        if (removed) syncCollabDeleteExpense(removed.id, removed.title);
        showToast('已復原上一筆消費');
      }
    });
  });

  $('btnResetPaid').addEventListener('click', () => {
    if (guardCollabLocked()) return;
    state.currentTrip.paidTransferKeys = {};
    saveState();
    renderSettleTab();
    syncCollabMeta('重設了找數狀態');
    showToast('已重設找數打勾狀態');
  });

  $('inputPayNote').addEventListener('input', (e) => {
    state.payNote = e.target.value;
    saveState();
    $('sharePreview').textContent = buildShareText(state.currentTrip, state.payNote, state.shareStyle);
  });

  bindSegmented('segShareStyle', (val) => {
    state.shareStyle = val;
    saveState();
    $('sharePreview').textContent = buildShareText(state.currentTrip, state.payNote, state.shareStyle);
  });

  $('btnCopyShare').addEventListener('click', () => {
    copyText(buildShareText(state.currentTrip, state.payNote, state.shareStyle), '已複製結算清單，可以貼去 WhatsApp！');
  });

  $('btnNativeShare').addEventListener('click', () => {
    const text = buildShareText(state.currentTrip, state.payNote, state.shareStyle);
    if (navigator.share) {
      navigator.share({ title: `${state.currentTrip.title} · AA 結算`, text }).catch((err) => {
        if (err && err.name === 'AbortError') return;
        copyText(text, '已複製結算清單，可以貼去 WhatsApp！');
      });
    } else {
      copyText(text, '已複製結算清單，可以貼去 WhatsApp！');
    }
  });

  $('btnOpenShareCard').addEventListener('click', () => {
    renderShareCardCanvas(state.currentTrip);
  });

  const DEFAULT_TRIP_TITLES = new Set(['', '朋友飯局', '旅行夾錢', '下一次旅行', '多人協作活動']);

  function defaultTitleForType(type) {
    return type === 'travel' ? '旅行夾錢' : '朋友飯局';
  }

  // Settings bindings
  $('inputTripTitle').addEventListener('input', (e) => {
    if (guardCollabLocked()) {
      e.target.value = state.currentTrip.title;
      return;
    }
    state.currentTrip.title = e.target.value.trim() || defaultTitleForType(state.currentTrip.type);
    saveState();
    renderHeader();
  });
  $('inputTripTitle').addEventListener('change', () => {
    if (isCollabLockedForMe()) return;
    syncCollabMeta(`修改了活動名稱為「${state.currentTrip.title}」`);
  });

  bindSegmented('segTripType', (val) => {
    if (guardCollabLocked()) {
      setSegmentedActive('segTripType', state.currentTrip.type);
      return;
    }
    state.currentTrip.type = val;
    const curTitle = (state.currentTrip.title || '').trim();
    if (DEFAULT_TRIP_TITLES.has(curTitle)) {
      state.currentTrip.title = defaultTitleForType(val);
      $('inputTripTitle').value = state.currentTrip.title;
    }
    saveState();
    renderHeader();
    renderExpensesTab();
    renderSettleTab();
    syncCollabMeta(`切換活動類型為${val === 'travel' ? '旅行' : '飯局'}`);
  });

  $('selectBaseCurrency').addEventListener('change', (e) => {
    if (guardCollabLocked()) {
      e.target.value = state.currentTrip.baseCurrency;
      return;
    }
    const newBase = e.target.value;
    state.currentTrip.baseCurrency = newBase;
    state.currentTrip.rates = makeDefaultRates(newBase);
    state.currentTrip.customRateCodes = {};
    state.currentTrip.fxUpdatedAt = null;
    state.currentTrip.fxSource = 'offline';
    saveState();
    renderAll();
    syncCollabMeta(`將主結算幣種改為 ${newBase}`);
    showToast(`主結算幣種已切換為 ${newBase}，正在同步匯率…`);
    syncLiveExchangeRates({ silent: true, forceOverwriteCustom: true }).then((ok) => {
      if (ok) syncCollabMeta('同步了最新線上匯率');
    });
  });

  $('btnSyncRates').addEventListener('click', () => {
    if (guardCollabLocked()) return;
    syncLiveExchangeRates({ silent: false, forceOverwriteCustom: false }).then((ok) => {
      if (ok) syncCollabMeta('更新了最新線上匯率');
    });
  });

  $('btnResetRates').addEventListener('click', () => {
    if (guardCollabLocked()) return;
    state.currentTrip.rates = makeDefaultRates(state.currentTrip.baseCurrency);
    state.currentTrip.customRateCodes = {};
    state.currentTrip.fxUpdatedAt = null;
    state.currentTrip.fxSource = 'offline';
    saveState();
    renderAll();
    syncCollabMeta('重設了行程匯率');
    showToast('已重設並清除自訂匯率，正在重新同步最新匯率…');
    syncLiveExchangeRates({ silent: false, forceOverwriteCustom: true }).then((ok) => {
      if (ok) syncCollabMeta('同步了最新線上匯率');
    });
  });

  // JSON Backup & Restore
  $('btnExportJson').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gaapcin-backup-${formatShortDate(Date.now()).replace('/', '')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('已匯出 JSON 備份檔 ✓');
  });

  $('btnImportJson').addEventListener('click', () => $('inputImportJson').click());
  $('inputImportJson').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || !parsed.currentTrip) throw new Error('Invalid backup');
        showConfirm({
          title: '確定匯入還原備份？',
          message: '匯入會覆蓋目前本機的活動與歷史紀錄，確定繼續？',
          confirmText: '確定還原',
          danger: true,
          onConfirm: () => {
            state = {
              ...createDefaultState(),
              ...parsed,
              currentTrip: normalizeTrip(parsed.currentTrip),
              history: Array.isArray(parsed.history) ? parsed.history.map(normalizeTrip) : []
            };
            saveState();
            renderAll();
            showToast('已成功還原備份資料 ✓');
          }
        });
      } catch (err) {
        showToast('備份檔案格式不正確');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  // Demo Trip Loader (Great for instant testing & App Store Review)
  $('btnLoadDemoTrip').addEventListener('click', () => {
    showConfirm({
      title: '載入東京 4 人旅行示範？',
      message: '會以「東京 5 日遊（HKD + JPY 多幣種＋加一＋自訂分攤）」替換目前活動，方便即時體驗所有功能。',
      confirmText: '載入示範',
      danger: false,
      onConfirm: () => {
        const demo = makeTrip({
          title: '東京 5 日美食遊',
          type: 'travel',
          baseCurrency: 'HKD',
          defaultExpenseCurrency: 'JPY',
          memberNames: ['Sam', 'Alex', 'Chloe', 'Wing']
        });
        const [m1, m2, m3, m4] = demo.members.map((x) => x.id);
        demo.expenses = [
          {
            id: uid('exp'),
            category: 'hotel',
            title: '新宿酒店 4 晚（Agoda 先付）',
            amount: 6400,
            currency: 'HKD',
            taxPct: 0,
            payerId: m1,
            splitMode: 'equal',
            participants: [m1, m2, m3, m4],
            splitValues: {},
            createdAt: Date.now() - 86400000 * 2
          },
          {
            id: uid('exp'),
            category: 'food',
            title: '敘敘苑燒肉晚餐',
            amount: 32000,
            currency: 'JPY',
            taxPct: 10,
            payerId: m2,
            splitMode: 'equal',
            participants: [m1, m2, m3, m4],
            splitValues: {},
            createdAt: Date.now() - 86400000
          },
          {
            id: uid('exp'),
            category: 'drink',
            title: '新宿居酒屋宵夜（Wing 冇飲酒）',
            amount: 12600,
            currency: 'JPY',
            taxPct: 0,
            payerId: m3,
            splitMode: 'equal',
            participants: [m1, m2, m3],
            splitValues: {},
            createdAt: Date.now() - 43200000
          },
          {
            id: uid('exp'),
            category: 'transport',
            title: '成田特快 N\'EX 車票',
            amount: 16280,
            currency: 'JPY',
            taxPct: 0,
            payerId: m4,
            splitMode: 'equal',
            participants: [m1, m2, m3, m4],
            splitValues: {},
            createdAt: Date.now() - 7200000
          }
        ];
        disconnectCollabListener();
        state.currentTrip = demo;
        rememberFriends(demo.members);
        saveState();
        switchTab('expenses');
        showToast('已載入東京 4 人示範活動 ✈️');
      }
    });
  });

  // ---------- 夾錢 Pro 專業版 (Apple StoreKit 2 Non-Consumable IAP — Reused from 開檯) ----------
  let proDisplayPrice = 'HK$28';
  let proBusy = false;
  let proSheetSource = 'settings'; // 'settings' | 'archive'

  function getTipPlugin() {
    return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TipJar) || null;
  }

  function isNativeCapacitor() {
    return !!(window.Capacitor && (
      (typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) ||
      (window.Capacitor.Plugins && window.Capacitor.Plugins.TipJar)
    ));
  }

  function renderProUi() {
    const unlocked = !!state.proUnlocked;
    const badge = $('proStatusBadge');
    const buyWrap = $('proBuyControls');
    const unlockedBox = $('proUnlockedBox');
    const btnSet = $('btnSettingsUnlockPro');
    const btnSheet = $('btnSheetUnlockPro');
    const btnSetRestore = $('btnSettingsRestorePro');
    const btnSheetRestore = $('btnSheetRestorePro');

    if (badge) {
      badge.textContent = unlocked ? '已解鎖 ✓' : '一次買斷';
      badge.classList.toggle('unlocked', unlocked);
    }
    if (buyWrap) buyWrap.style.display = unlocked ? 'none' : 'block';
    if (unlockedBox) unlockedBox.style.display = unlocked ? 'block' : 'none';

    const buyLabel = proBusy
      ? '⏳ 正在連接 App Store...'
      : `👑 一次買斷解鎖 Pro（${proDisplayPrice}）`;
    if (btnSet) { btnSet.disabled = proBusy; btnSet.textContent = buyLabel; }
    if (btnSheet) { btnSheet.disabled = proBusy; btnSheet.textContent = buyLabel; }
    if (btnSetRestore) btnSetRestore.disabled = proBusy;
    if (btnSheetRestore) btnSheetRestore.disabled = proBusy;
  }

  function openProSheet(source = 'settings') {
    proSheetSource = source;
    const used = state.history.length;
    const headline = $('proSheetHeadline');
    const reason = $('proSheetReason');
    const skipBtn = $('btnSheetDiscardNoSave');

    if (source === 'archive') {
      if (headline) headline.textContent = `免費歷史儲存額度已滿（${used}/${PRO_FREE_HISTORY_LIMIT} 個）`;
      if (reason) reason.textContent = '一次買斷解鎖「夾錢 Pro」，即刻幫你封存今次活動，以後所有旅行同飯局紀錄無限任存！';
      if (skipBtn) skipBtn.style.display = 'block';
    } else {
      if (headline) headline.textContent = '無限儲存旅行及飯局歷史紀錄';
      if (reason) reason.textContent = `免費版可免費儲存 ${PRO_FREE_HISTORY_LIMIT} 個歷史活動（目前 ${used}/${PRO_FREE_HISTORY_LIMIT} 個）；所有核心分帳功能永久免費。`;
      if (skipBtn) skipBtn.style.display = 'none';
    }

    renderProUi();
    openSheet('sheetProUpgrade');
  }

  function onProUnlockedSuccess(msg) {
    state.proUnlocked = true;
    saveState();
    const shouldFinishArchive = proSheetSource === 'archive' && pendingNewTripConfig;
    closeSheet('sheetProUpgrade');
    if (shouldFinishArchive) {
      commitStartNewTrip(pendingNewTripConfig, true);
      showToast('👑 已解鎖夾錢 Pro，並成功封存歷史紀錄！');
    } else {
      renderAll();
      showToast(msg || '👑 恭喜已永久解鎖「夾錢 Pro 專業版」！');
    }
  }

  async function handleUnlockPro() {
    if (proBusy || state.proUnlocked) return;
    const plugin = getTipPlugin();

    // Non-native browser preview mode: allow testing unlock flow safely
    // Native Capacitor iOS ALWAYS routes through StoreKit 2 (Apple Guideline 3.1.1)
    if (!isNativeCapacitor()) {
      showConfirm({
        title: '🧪 預覽模擬解鎖 Pro',
        message: `喺 iPhone 原生 App 會經 Apple App Store 付款（${proDisplayPrice}，一次買斷）。\n\n依家係網頁預覽版，要唔要模擬解鎖「夾錢 Pro」睇效果？`,
        confirmText: '模擬解鎖 Pro',
        danger: false,
        onConfirm: () => onProUnlockedSuccess('🧪 已模擬解鎖夾錢 Pro（預覽測試用）')
      });
      return;
    }

    if (!plugin || typeof plugin.purchaseTip !== 'function') {
      showToast('未能連接 App Store，請稍後再試');
      return;
    }

    proBusy = true;
    renderProUi();
    try {
      const res = await plugin.purchaseTip({ productId: PRO_PRODUCT_ID });
      if (res && res.status === 'purchased') {
        onProUnlockedSuccess('👑 多謝升級！已永久解鎖「夾錢 Pro 專業版」！');
      } else if (res && res.status === 'pending') {
        showToast('付款審批中，完成後將自動解鎖夾錢 Pro！');
      } else if (res && res.status === 'unavailable') {
        showToast(res.message || 'App Store Pro 內購項目尚待啟用');
      }
    } catch (err) {
      showToast((err && err.message) ? err.message : '未能完成付款，請稍後再試');
    } finally {
      proBusy = false;
      renderProUi();
    }
  }

  async function handleRestorePro() {
    if (proBusy) return;
    const plugin = getTipPlugin();
    if (!isNativeCapacitor() || !plugin || typeof plugin.restorePurchases !== 'function') {
      showToast('回復購買會喺 iPhone 原生 App 透過 Apple ID 自動驗證');
      return;
    }
    proBusy = true;
    renderProUi();
    try {
      const res = await plugin.restorePurchases();
      const owned = (res && Array.isArray(res.productIds)) ? res.productIds : [];
      if (owned.includes(PRO_PRODUCT_ID)) {
        onProUnlockedSuccess('✅ 已成功回復「夾錢 Pro 專業版」！');
      } else {
        showToast('呢個 Apple ID 暫未搵到「夾錢 Pro」購買紀錄');
      }
    } catch (err) {
      showToast((err && err.message) ? err.message : '回復購買失敗，請稍後再試');
    } finally {
      proBusy = false;
      renderProUi();
    }
  }

  function loadNativeProProductAndEntitlements() {
    const plugin = getTipPlugin();
    if (!plugin) return;
    if (typeof plugin.getProduct === 'function') {
      plugin.getProduct({ productId: PRO_PRODUCT_ID }).then((res) => {
        if (res && res.available && res.displayPrice) {
          proDisplayPrice = res.displayPrice;
          renderProUi();
        }
      }).catch(() => {});
    }
    if (typeof plugin.getEntitlements === 'function') {
      plugin.getEntitlements().then((res) => {
        const owned = (res && Array.isArray(res.productIds)) ? res.productIds : [];
        if (owned.includes(PRO_PRODUCT_ID) && !state.proUnlocked) {
          state.proUnlocked = true;
          saveState();
          renderAll();
        }
      }).catch(() => {});
    }
  }

  $('btnSettingsUnlockPro').addEventListener('click', handleUnlockPro);
  $('btnSheetUnlockPro').addEventListener('click', handleUnlockPro);
  $('btnSettingsRestorePro').addEventListener('click', handleRestorePro);
  $('btnSheetRestorePro').addEventListener('click', handleRestorePro);
  $('btnSheetDiscardNoSave').addEventListener('click', () => {
    closeSheet('sheetProUpgrade');
    showConfirm({
      title: '唔封存直接開新活動？',
      message: '目前活動唔會存入歷史紀錄，確定清空開新活動？',
      confirmText: '確定開新活動',
      danger: true,
      onConfirm: () => {
        const cfg = pendingNewTripConfig || {
          title: '朋友飯局',
          type: 'dinner',
          baseCurrency: state.currentTrip.baseCurrency,
          memberNames: state.currentTrip.members.map((m) => m.name)
        };
        commitStartNewTrip(cfg, false);
      }
    });
  });

  // ---------- Tip Jar (Apple StoreKit 2 Consumable IAP — Reused from 開檯) ----------
  let tipDisplayPrice = 'HK$18';
  let tipBusy = false;

  function renderTipJar() {
    const btn = $('btnTipCoffee');
    const thanks = $('tipThanksMsg');
    const badge = $('tipBadge');
    if (!btn) return;
    btn.disabled = tipBusy;
    btn.textContent = tipBusy ? '⏳ 正在連接 App Store...' : `☕ 請作者飲杯咖啡（${tipDisplayPrice}）`;
    const count = Number(state.tipCount) || 0;
    if (count > 0) {
      thanks.style.display = 'block';
      thanks.textContent = `💛 多謝支持！你已請過作者飲 ${count} 杯咖啡，祝你旅途愉快、食得開心！`;
      if (badge) badge.textContent = `已支持 ${count} 次`;
    } else {
      thanks.style.display = 'none';
      if (badge) badge.textContent = '無廣告';
    }
  }

  function loadNativeTipProduct() {
    const plugin = getTipPlugin();
    if (!plugin || typeof plugin.getProduct !== 'function') return;
    plugin.getProduct({ productId: TIP_PRODUCT_ID }).then((res) => {
      if (res && res.available && res.displayPrice) {
        tipDisplayPrice = res.displayPrice;
        renderTipJar();
      }
    }).catch(() => {});
  }

  $('btnTipCoffee').addEventListener('click', async () => {
    if (tipBusy) return;
    const plugin = getTipPlugin();
    if (!isNativeCapacitor() || !plugin || typeof plugin.purchaseTip !== 'function') {
      showToast('請喺 iPhone App Store / TestFlight 原生 App 內打賞 ☕');
      return;
    }
    tipBusy = true;
    renderTipJar();
    try {
      const res = await plugin.purchaseTip({ productId: TIP_PRODUCT_ID });
      if (res && res.status === 'purchased') {
        state.tipCount = (Number(state.tipCount) || 0) + 1;
        saveState();
        showToast('多謝請飲咖啡！祝你每次旅行同飯局都開開心心！☕✈️');
      } else if (res && res.status === 'pending') {
        showToast('付款審批中，完成後感謝你嘅支持！');
      } else if (res && res.status === 'unavailable') {
        showToast(res.message || 'App Store 打賞項目尚待啟用');
      }
    } catch (err) {
      showToast((err && err.message) ? err.message : '未能完成付款，請稍後再試');
    } finally {
      tipBusy = false;
      renderTipJar();
    }
  });

  // ---------- Cold-Launch-Only App Store Update Prompt (Reused from 開檯) ----------
  let updateCheckedThisLaunch = false;

  function checkAppUpdateOnceOnColdLaunch() {
    if (updateCheckedThisLaunch) return;
    updateCheckedThisLaunch = true;
    if (!APP_STORE_ID || !/^\d+$/.test(APP_STORE_ID)) return;
    const plugin = getTipPlugin();
    if (!plugin || typeof plugin.checkAppUpdate !== 'function') return;

    setTimeout(() => {
      plugin.checkAppUpdate({ appId: APP_STORE_ID, country: 'hk' }).then((res) => {
        if (!res || !res.hasUpdate || !res.latestVersion) return;
        if (document.querySelector('.sheet-backdrop.open') || $('confirmDialog').classList.contains('open')) return;
        const curVer = res.currentVersion ? `（現時 v${res.currentVersion}）` : '';
        const storeUrl = res.storeUrl || `https://apps.apple.com/hk/app/id${APP_STORE_ID}`;
        showConfirm({
          title: `🆕 發現新版本 v${res.latestVersion}`,
          message: `App Store 已經推出「夾錢」最新版 v${res.latestVersion}${curVer}，建議更新體驗最新功能同優化！`,
          confirmText: '前往更新',
          cancelText: '稍後再說',
          danger: false,
          onConfirm: () => {
            if (typeof plugin.openAppStore === 'function') {
              plugin.openAppStore({ url: storeUrl }).catch(() => {});
            } else {
              window.open(storeUrl, '_blank');
            }
          }
        });
      }).catch(() => {});
    }, 800);
  }

  // ---------- Live Collaborative Room (Firebase Firestore Spark + QR Code) ----------
  let collabBusy = false;
  let webNudgeShownThisSession = false;
  let webBannerDismissed = false;

  function getCollabApi() {
    return window.GaapCinCollab || null;
  }

  function getAppStoreDownloadUrl() {
    if (APP_STORE_ID && /^\d+$/.test(APP_STORE_ID)) {
      return `https://apps.apple.com/hk/app/id${APP_STORE_ID}`;
    }
    const api = getCollabApi();
    return (api && api.SUPPORT_DOWNLOAD_URL) || 'https://chan1507-stack.github.io/gaapcin-support/';
  }

  function isAndroidBrowser() {
    return /Android/i.test(navigator.userAgent || '');
  }

  function getMyCollabMemberId() {
    const code = state.currentTrip && state.currentTrip.collabRoomCode;
    if (!code || !state.collabIdentityByRoom) return '';
    return state.collabIdentityByRoom[code] || '';
  }

  function setMyCollabMemberId(memberId) {
    const code = state.currentTrip && state.currentTrip.collabRoomCode;
    if (!code) return;
    if (!state.collabIdentityByRoom) state.collabIdentityByRoom = {};
    state.collabIdentityByRoom[code] = memberId;
    saveState();
  }

  function getMyCollabActorName() {
    const t = state.currentTrip;
    const mid = getMyCollabMemberId();
    if (mid) {
      const m = t.members.find((x) => x.id === mid);
      if (m) return m.name;
    }
    return t.collabIsHost ? (t.members[0] ? t.members[0].name : '房主') : '朋友';
  }

  function isCollabLockedForMe() {
    const t = state.currentTrip;
    return !!(t && t.collabRoomCode && t.collabLocked && !t.collabIsHost);
  }

  function guardCollabLocked() {
    if (isCollabLockedForMe()) {
      showToast('🔒 房主已鎖定房間（目前為唯讀狀態）');
      return true;
    }
    return false;
  }

  function disconnectCollabListener() {
    const api = getCollabApi();
    if (api && typeof api.disconnect === 'function') api.disconnect();
  }

  function handleRemoteCollabUpdate(remoteTrip, meta) {
    const cur = state.currentTrip;
    const merged = normalizeTrip({
      ...remoteTrip,
      id: cur.id || remoteTrip.id,
      collabRoomCode: meta.roomCode,
      collabExpireAtMs: meta.expireAtMs,
      collabLocked: !!meta.locked,
      collabIsHost: !!meta.isHost,
      collabLastActor: meta.lastActor || '',
      collabLastAction: meta.lastAction || ''
    });

    const prevUpdatedAt = Number(cur.updatedAt) || 0;
    state.currentTrip = merged;
    rememberFriends(merged.members);
    saveState();
    renderAll();

    // Gently notify if another participant updated the room while user is viewing
    if (meta.updatedAt > prevUpdatedAt + 500 && meta.lastActor && meta.lastActor !== getMyCollabActorName()) {
      showToast(`🔄 ${meta.lastActor} ${meta.lastAction || '更新了帳單'}`);
    }
  }

  function makeCollabCallbacks() {
    return {
      onRemoteUpdate: (remoteTrip, meta) => {
        handleRemoteCollabUpdate(remoteTrip, meta);
      },
      onRoomDeleted: () => {
        if (!state.currentTrip.collabRoomCode) return;
        state.currentTrip.collabRoomCode = '';
        state.currentTrip.collabLocked = false;
        state.currentTrip.collabIsHost = false;
        saveState();
        renderAll();
        showToast('房主已關閉雲端協作房間，本機已保留最終帳單');
      },
      onRoomExpired: () => {
        disconnectCollabListener();
        state.currentTrip.collabRoomCode = '';
        saveState();
        renderAll();
        showToast('此協作房間已超過 30 日自動過期，本機已保留帳單紀錄');
      },
      onError: () => {
        showToast('目前無法連線至雲端房間，離線期間仍可瀏覽本機紀錄');
      }
    };
  }

  function syncCollabExpense(record, isEdit) {
    const api = getCollabApi();
    const code = state.currentTrip.collabRoomCode;
    if (!api || !code) return;
    api.pushExpense(code, record, getMyCollabActorName(), isEdit).catch((err) => {
      showToast((err && err.message) ? `同步失敗：${err.message}` : '未能同步到雲端房間，請檢查網絡');
    });
  }

  function syncCollabDeleteExpense(expId, title) {
    const api = getCollabApi();
    const code = state.currentTrip.collabRoomCode;
    if (!api || !code) return;
    api.deleteExpense(code, expId, title, getMyCollabActorName()).catch(() => {});
  }

  function syncCollabMeta(actionText) {
    const api = getCollabApi();
    const code = state.currentTrip.collabRoomCode;
    if (!api || !code) return;
    api.pushTripMeta(code, state.currentTrip, getMyCollabActorName(), actionText).catch(() => {});
  }

  function renderCollabUi() {
    const api = getCollabApi();
    const t = state.currentTrip;
    const code = t.collabRoomCode || '';
    const isActive = !!code;
    const isDemo = api ? !api.isFirebaseConfigured() : true;
    const formattedCode = api && isActive ? api.formatRoomCode(code) : '';
    const daysLeft = api && isActive ? api.getDaysLeft(t.collabExpireAtMs) : 30;
    const myMid = getMyCollabMemberId();
    const myName = myMid ? getMemberName(t, myMid) : '';

    // 1. Top live strip
    const strip = $('collabStrip');
    if (strip) {
      strip.style.display = isActive ? 'flex' : 'none';
      strip.classList.toggle('locked', !!t.collabLocked);
      if (isActive) {
        $('collabStripTitle').textContent = t.collabLocked
          ? `🔒 已鎖定唯讀 · ${formattedCode}`
          : `${isDemo ? '🧪 示範同步中' : '🟢 多人即時同步中'} · ${formattedCode}`;
        const lastTxt = t.collabLastActor
          ? `${t.collabLastActor}${t.collabLastAction ? ' ' + t.collabLastAction : ''}`
          : `剩餘 ${daysLeft} 日`;
        $('collabStripSub').textContent = `剩餘 ${daysLeft} 日 · ${lastTxt}`;
        $('btnStripPickMe').textContent = myName ? `👤 ${myName}` : '👤 我係…';
      }
    }

    // 2. Hero Collab Bar
    const heroBtn = $('btnHeroCollab');
    if (heroBtn) {
      heroBtn.classList.toggle('active', isActive);
      if (isActive) {
        $('heroCollabText').textContent = t.collabLocked
          ? `🔒 房間 ${formattedCode} 已鎖定（剩餘 ${daysLeft} 日）`
          : `🟢 房間 ${formattedCode} 即時同步中（剩餘 ${daysLeft} 日）`;
        $('heroCollabAction').textContent = '顯示 QR →';
      } else {
        $('heroCollabText').textContent = '🔗 多人掃 QR 一齊記帳（30 日同步）';
        $('heroCollabAction').textContent = '開房 / 加入 →';
      }
    }

    // 3. Settings Collab Card
    const setBadge = $('settingsCollabBadge');
    const setBtn = $('btnSettingsOpenCollab');
    if (setBadge && setBtn) {
      setBadge.classList.toggle('live', isActive);
      setBadge.textContent = isActive ? (t.collabLocked ? '已鎖定' : `同步中 ${formattedCode}`) : '單機模式';
      setBtn.textContent = isActive ? `📱 查看房間 QR Code 與管理（${formattedCode}）` : '🔗 開啟 / 加入多人協作房間';
    }

    // 4. Sheet 7 contents
    const inactiveView = $('collabInactiveView');
    const activeView = $('collabActiveView');
    if (inactiveView && activeView) {
      inactiveView.style.display = isActive ? 'none' : 'block';
      activeView.style.display = isActive ? 'block' : 'none';
      if ($('collabDemoHintInactive')) $('collabDemoHintInactive').style.display = isDemo ? 'block' : 'none';
      if ($('collabDemoHintActive')) $('collabDemoHintActive').style.display = isDemo ? 'block' : 'none';

      if (isActive && api) {
        const shareUrl = api.buildRoomShareUrl(code);
        $('collabRoomCodeVal').textContent = formattedCode;
        $('collabRoomUrlText').textContent = shareUrl;
        $('collabRoomTtlPill').textContent = `雲端保存剩餘 ${daysLeft} 日`;

        const livePill = $('collabRoomLivePill');
        livePill.classList.toggle('locked', !!t.collabLocked);
        livePill.textContent = t.collabLocked
          ? '🔒 房間已鎖定（唯讀）'
          : (isDemo ? '🧪 本機體驗同步中' : '🟢 雲端即時同步中');

        $('collabLastActivity').textContent = t.collabLastActor
          ? `🕒 最新動態：${t.collabLastActor} ${t.collabLastAction || '更新了帳單'}（${formatDateTime(t.updatedAt)}）`
          : '🕒 已開啟多人即時協作，朋友掃 QR Code 即可加入';

        // Render QR Canvas
        try {
          api.renderQrToCanvas($('collabQrCanvas'), shareUrl, { size: 204 });
        } catch (e) {}

        // Identity chips
        $('collabIdentityChips').innerHTML = t.members.map((m) => `
          <button type="button" class="pill-chip ${m.id === myMid ? 'accent-active' : ''}" data-pick-collab-id="${escHtml(m.id)}">${escHtml(m.name)}</button>
        `).join('');
        document.querySelectorAll('[data-pick-collab-id]').forEach((b) => {
          b.addEventListener('click', () => {
            setMyCollabMemberId(b.dataset.pickCollabId);
            renderCollabUi();
            showToast(`已設定身份為「${getMemberName(state.currentTrip, b.dataset.pickCollabId)}」✓`);
          });
        });

        // Host vs Guest controls
        $('collabHostControls').style.display = t.collabIsHost ? 'block' : 'none';
        $('collabGuestControls').style.display = t.collabIsHost ? 'none' : 'block';
        if (t.collabIsHost) {
          $('btnToggleRoomLock').textContent = t.collabLocked
            ? '🔓 解鎖房間（重新開放朋友編輯）'
            : '🔒 鎖定房間（結完數防止誤改）';
        }
      }
    }
  }

  function openIdentityPickerSheet() {
    const t = state.currentTrip;
    const myMid = getMyCollabMemberId();
    $('pickIdentityIntro').textContent = `你已加入「${t.title}」！揀選你嘅名字，之後加消費會自動幫你填好付款人並標記紀錄：`;
    $('pickIdentityChips').innerHTML = t.members.map((m) => `
      <button type="button" class="pill-chip ${m.id === myMid ? 'accent-active' : ''}" data-quick-pick-id="${escHtml(m.id)}">${escHtml(m.name)}</button>
    `).join('');
    document.querySelectorAll('[data-quick-pick-id]').forEach((b) => {
      b.addEventListener('click', () => {
        setMyCollabMemberId(b.dataset.quickPickId);
        closeSheet('sheetPickIdentity');
        renderCollabUi();
        showToast(`你好，${getMemberName(state.currentTrip, b.dataset.quickPickId)}！可以開始一齊記帳 🎉`);
      });
    });
    $('inputPickNewIdentity').value = '';
    openSheet('sheetPickIdentity');
  }

  function openCollabRoomSheet() {
    renderCollabUi();
    openSheet('sheetCollabRoom');
  }

  if ($('btnHeroCollab')) $('btnHeroCollab').addEventListener('click', openCollabRoomSheet);
  if ($('btnStripOpenRoom')) $('btnStripOpenRoom').addEventListener('click', openCollabRoomSheet);
  if ($('btnSettingsOpenCollab')) $('btnSettingsOpenCollab').addEventListener('click', openCollabRoomSheet);
  if ($('btnStripPickMe')) $('btnStripPickMe').addEventListener('click', openIdentityPickerSheet);

  if ($('btnAddAndPickIdentity')) {
    $('btnAddAndPickIdentity').addEventListener('click', () => {
      const name = ($('inputPickNewIdentity').value || '').trim();
      const added = addMemberByName(name);
      if (added) {
        setMyCollabMemberId(added.id);
        closeSheet('sheetPickIdentity');
        renderCollabUi();
      }
    });
  }

  if ($('btnCreateCollabRoom')) {
    $('btnCreateCollabRoom').addEventListener('click', async () => {
      const api = getCollabApi();
      if (!api || collabBusy) return;
      collabBusy = true;
      const btn = $('btnCreateCollabRoom');
      btn.disabled = true;
      btn.textContent = '⏳ 正在建立 30 日協作房間…';
      try {
        const defaultHostMember = state.currentTrip.members[0];
        const actorName = defaultHostMember ? defaultHostMember.name : '房主';
        const res = await api.createRoom(state.currentTrip, actorName, makeCollabCallbacks());
        state.currentTrip.collabRoomCode = res.roomCode;
        state.currentTrip.collabExpireAtMs = res.expireAtMs;
        state.currentTrip.collabLocked = false;
        state.currentTrip.collabIsHost = true;
        state.currentTrip.collabLastActor = actorName;
        state.currentTrip.collabLastAction = '開啟了多人協作房間';
        if (defaultHostMember) setMyCollabMemberId(defaultHostMember.id);
        saveState();
        renderAll();
        showToast(res.mode === 'demo'
          ? '已開啟本機示範房！QR Code 已就緒 🧪'
          : '已建立 30 日雲端協作房間！俾朋友掃 QR Code 啦 🎉');
      } catch (err) {
        showToast((err && err.message) ? err.message : '未能建立協作房間，請檢查網絡連線');
      } finally {
        collabBusy = false;
        btn.disabled = false;
        btn.textContent = '🚀 開啟多人協作房間（產生 QR Code）';
      }
    });
  }

  let lastFailedJoinCode = '';

  function setCollabJoinBanner(mode, title, sub, retryCode = '') {
    const el = $('collabJoinBanner');
    if (!el) return;
    if (!mode || mode === 'hide') {
      el.style.display = 'none';
      el.classList.remove('error');
      lastFailedJoinCode = '';
      return;
    }
    el.style.display = 'flex';
    el.classList.toggle('error', mode === 'error');
    if ($('collabJoinTitle')) $('collabJoinTitle').textContent = title || '';
    if ($('collabJoinSub')) $('collabJoinSub').textContent = sub || '';
    const retryBtn = $('btnRetryJoinRoom');
    if (retryBtn) {
      lastFailedJoinCode = retryCode || '';
      retryBtn.style.display = (mode === 'error' && retryCode) ? 'inline-flex' : 'none';
    }
  }

  if ($('btnRetryJoinRoom')) {
    $('btnRetryJoinRoom').addEventListener('click', () => {
      if (lastFailedJoinCode) {
        performJoinCollabRoom(lastFailedJoinCode, { autoFromUrl: true, archiveCurrent: false });
      }
    });
  }

  async function performJoinCollabRoom(code, { autoFromUrl = false, archiveCurrent = false } = {}) {
    const api = getCollabApi();
    if (!api || collabBusy) return;
    collabBusy = true;
    const fmtCode = api.formatRoomCode(code);
    const btn = $('btnJoinCollabRoom');
    if (btn) { btn.disabled = true; btn.textContent = '加入中…'; }
    setCollabJoinBanner(
      'loading',
      `⏳ 正在載入協作房間（${fmtCode}）…`,
      '正在從雲端同步成員與消費紀錄，請稍候片刻'
    );
    try {
      const res = await api.joinRoom(code, makeCollabCallbacks());
      if (archiveCurrent && state.currentTrip.expenses.length > 0 && state.currentTrip.collabRoomCode !== code) {
        const snap = JSON.parse(JSON.stringify(state.currentTrip));
        snap.archivedAt = Date.now();
        snap.collabRoomCode = '';
        state.history.unshift(snap);
      }
      setCollabJoinBanner('hide');
      handleRemoteCollabUpdate(res.trip, res.meta);
      if ($('inputJoinRoomCode')) $('inputJoinRoomCode').value = '';
      closeSheet('sheetCollabRoom');
      switchTab('expenses');
      updateWebOpenInAppButton();
      showToast(`已加入「${state.currentTrip.title}」即時協作房間 🎉`);
      if (!getMyCollabMemberId()) {
        setTimeout(openIdentityPickerSheet, 320);
      }
    } catch (err) {
      const msg = (err && err.message) ? err.message : '加入房間失敗，請檢查房號或網絡';
      const hint = isAndroidBrowser()
        ? `${msg} · 如喺 WhatsApp／微信內置瀏覽器開啟，請按右上角 ⋮ 揀「以 Chrome 開啟」`
        : `${msg} · 請檢查網絡連線後按重試`;
      setCollabJoinBanner('error', `⚠️ 暫時未能載入房間 ${fmtCode}`, hint, code);
      showToast(msg);
    } finally {
      collabBusy = false;
      if (btn) { btn.disabled = false; btn.textContent = '加入'; }
    }
  }

  function joinCollabRoomByCode(rawInput, { autoFromUrl = false } = {}) {
    const api = getCollabApi();
    if (!api || collabBusy) return;
    const code = api.normalizeRoomCode(rawInput);
    if (!code) {
      if (!autoFromUrl) showToast('請輸入正確的 8 位房號或邀請連結');
      return;
    }

    const cur = state.currentTrip;
    const hasUnsavedDifferentTrip = cur && cur.expenses.length > 0 && cur.collabRoomCode !== code;
    if (hasUnsavedDifferentTrip) {
      const fmtCode = api.formatRoomCode(code);
      closeSheet('sheetCollabRoom');
      showConfirm({
        title: `儲存現有活動並加入房間？`,
        message: `你目前有進行中嘅「${cur.title}」（共 ${cur.expenses.length} 筆消費）。\n\n加入房間 ${fmtCode} 前，會先幫你儲存原本活動到「歷史紀錄」（唔會遺失任何資料），確定切換？`,
        confirmText: '儲存並加入房間',
        cancelText: '留喺原活動',
        danger: false,
        onConfirm: () => {
          performJoinCollabRoom(code, { autoFromUrl, archiveCurrent: true });
        }
      });
      return;
    }

    performJoinCollabRoom(code, { autoFromUrl, archiveCurrent: false });
  }

  if ($('btnJoinCollabRoom')) {
    $('btnJoinCollabRoom').addEventListener('click', () => {
      joinCollabRoomByCode($('inputJoinRoomCode').value, { autoFromUrl: false });
    });
  }
  if ($('inputJoinRoomCode')) {
    $('inputJoinRoomCode').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        joinCollabRoomByCode($('inputJoinRoomCode').value, { autoFromUrl: false });
      }
    });
  }

  function buildRoomInviteText() {
    const api = getCollabApi();
    const t = state.currentTrip;
    const code = t.collabRoomCode;
    const url = api.buildRoomShareUrl(code);
    const fmtCode = api.formatRoomCode(code);
    return `我開咗「${t.title}」多人 AA 分帳房 🧾\n撳下面連結（免下載、免登入）就可以一齊加單同睇結算：\n${url}\n\n有裝「夾錢」App 亦可以直接輸入房號：${fmtCode}`;
  }

  if ($('btnCopyRoomLink')) {
    $('btnCopyRoomLink').addEventListener('click', () => {
      const api = getCollabApi();
      if (!api || !state.currentTrip.collabRoomCode) return;
      copyText(api.buildRoomShareUrl(state.currentTrip.collabRoomCode), '已複製房間邀請連結 ✓');
    });
  }

  if ($('btnShareRoomLink')) {
    $('btnShareRoomLink').addEventListener('click', () => {
      if (!state.currentTrip.collabRoomCode) return;
      const text = buildRoomInviteText();
      if (navigator.share) {
        navigator.share({ title: `${state.currentTrip.title} · 夾錢多人分帳`, text }).catch((err) => {
          if (err && err.name === 'AbortError') return;
          copyText(text, '已複製群組邀請訊息，直接貼去 WhatsApp！');
        });
      } else {
        copyText(text, '已複製群組邀請訊息，直接貼去 WhatsApp！');
      }
    });
  }

  if ($('btnDownloadRoomQr')) {
    $('btnDownloadRoomQr').addEventListener('click', () => {
      const canvas = $('collabQrCanvas');
      if (!canvas) return;
      try {
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `gaapcin-room-${state.currentTrip.collabRoomCode || 'qr'}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showToast('已儲存 QR Code 圖片 ✓');
      } catch (e) {
        showToast('未能儲存圖片，建議直接截圖分享');
      }
    });
  }

  if ($('btnToggleRoomLock')) {
    $('btnToggleRoomLock').addEventListener('click', async () => {
      const api = getCollabApi();
      const t = state.currentTrip;
      if (!api || !t.collabRoomCode || !t.collabIsHost) return;
      const nextLock = !t.collabLocked;
      try {
        await api.setRoomLocked(t.collabRoomCode, nextLock, getMyCollabActorName());
        t.collabLocked = nextLock;
        saveState();
        renderCollabUi();
        showToast(nextLock ? '🔒 已鎖定房間（其他人目前唯讀）' : '🔓 已解鎖房間（開放編輯）');
      } catch (err) {
        showToast('操作失敗，請檢查網絡連線');
      }
    });
  }

  if ($('btnCloseCollabRoom')) {
    $('btnCloseCollabRoom').addEventListener('click', () => {
      const api = getCollabApi();
      const code = state.currentTrip.collabRoomCode;
      if (!api || !code) return;
      showConfirm({
        title: '關閉並刪除雲端房間？',
        message: '刪除後條連結同 QR Code 會即刻失效，但你自己部手機會保留成個活動帳單。確定繼續？',
        confirmText: '確定刪除雲端房',
        danger: true,
        onConfirm: async () => {
          try {
            await api.deleteRoom(code);
          } catch (e) {}
          state.currentTrip.collabRoomCode = '';
          state.currentTrip.collabLocked = false;
          state.currentTrip.collabIsHost = false;
          saveState();
          closeSheet('sheetCollabRoom');
          renderAll();
          showToast('已關閉並刪除雲端房間，本機帳單已保留 ✓');
        }
      });
    });
  }

  if ($('btnLeaveCollabRoom')) {
    $('btnLeaveCollabRoom').addEventListener('click', () => {
      showConfirm({
        title: '離開呢個多人房間？',
        message: '離開後會停止同步，但會保留目前一份本機副本喺你裝置上。',
        confirmText: '離開房間',
        danger: false,
        onConfirm: () => {
          disconnectCollabListener();
          state.currentTrip.collabRoomCode = '';
          state.currentTrip.collabLocked = false;
          state.currentTrip.collabIsHost = false;
          saveState();
          closeSheet('sheetCollabRoom');
          renderAll();
          showToast('已離開多人房間，本機已保留副本');
        }
      });
    });
  }

  // ---------- Web Link Version (Safari / Chrome) App Download Conversion UI ----------
  function isWebLinkVersion() {
    if (isNativeCapacitor()) return false;
    if (window.GAAPCIN_WEB_LINK_MODE === true) return true;
    try {
      const api = getCollabApi();
      if (api && api.getRoomCodeFromCurrentUrl()) return true;
      const proto = window.location.protocol;
      const path = window.location.pathname || '';
      const qs = new URLSearchParams(window.location.search || '');
      if (qs.get('web') === '1') return true;
      if ((proto === 'https:' || proto === 'http:') && /\/room(\/|$)/i.test(path)) return true;
    } catch (e) {}
    return false;
  }

  const WEB_NUDGE_SEEN_KEY = 'gaapcin_web_nudge_seen_v1';
  const WEB_BANNER_DISMISSED_KEY = 'gaapcin_web_banner_dismissed_at_v1';
  const WEB_BANNER_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

  function hasSeenWebNudge() {
    if (webNudgeShownThisSession) return true;
    try {
      return localStorage.getItem(WEB_NUDGE_SEEN_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function isWebBannerDismissed() {
    if (webBannerDismissed) return true;
    try {
      const ts = Number(localStorage.getItem(WEB_BANNER_DISMISSED_KEY)) || 0;
      return ts > 0 && (Date.now() - ts) < WEB_BANNER_COOLDOWN_MS;
    } catch (e) {
      return false;
    }
  }

  function initWebAppDownloadUi() {
    if (!isWebLinkVersion()) return; // Only show App Store download promos on the Web Link version

    const downloadUrl = getAppStoreDownloadUrl();
    const isAndroid = isAndroidBrowser();

    ['btnBannerDownloadApp', 'btnSettleDownloadApp', 'btnSettingsDownloadApp', 'btnNudgeDownloadApp'].forEach((id) => {
      const el = $(id);
      if (el) el.href = downloadUrl;
    });

    if (isAndroid) {
      if ($('wabSubText')) $('wabSubText').textContent = 'iPhone App Store 版 · Android 網頁版照常免費協作';
      if ($('btnBannerDownloadApp')) $('btnBannerDownloadApp').textContent = '查看 App';
      if ($('wdcSettleDesc')) $('wdcSettleDesc').textContent = '有 iPhone 嘅朋友推薦下載原生 App（離線永久記帳＋2x 高清長圖）；Android 用家直接收藏呢個網頁版即可免費使用！';
      if ($('btnSettleDownloadApp')) $('btnSettleDownloadApp').textContent = '📱 查看 iOS App 詳情';
      if ($('btnSettingsDownloadApp')) $('btnSettingsDownloadApp').textContent = '📱 查看 iOS App 詳情';
      if ($('btnNudgeDownloadApp')) $('btnNudgeDownloadApp').textContent = '📱 查看 iOS App 詳情';
    }

    if ($('webAppBanner') && !isWebBannerDismissed()) {
      $('webAppBanner').style.display = 'flex';
    }
    if ($('webSettleDownloadCard')) $('webSettleDownloadCard').style.display = 'block';
    if ($('webSettingsDownloadCard')) $('webSettingsDownloadCard').style.display = 'block';
    updateWebOpenInAppButton();
  }

  function isIosBrowser() {
    const ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function updateWebOpenInAppButton() {
    const btn = $('btnBannerOpenInApp');
    if (!btn) return;
    if (!isWebLinkVersion() || !isIosBrowser()) {
      btn.style.display = 'none';
      return;
    }
    const api = getCollabApi();
    const code = (api && api.getRoomCodeFromCurrentUrl()) || (state.currentTrip && state.currentTrip.collabRoomCode) || '';
    if (code) {
      btn.href = `gaapcin://room?r=${encodeURIComponent(code)}`;
      btn.style.display = 'inline-flex';
    } else {
      btn.style.display = 'none';
    }
  }

  function handleIncomingDeepLinkUrl(url) {
    const api = getCollabApi();
    if (!api || !url) return;
    const code = api.normalizeRoomCode(url);
    if (code) {
      joinCollabRoomByCode(code, { autoFromUrl: true });
    }
  }

  function initNativeDeepLinkListener() {
    if (!isNativeCapacitor()) return;
    const plugin = getTipPlugin();
    if (!plugin) return;
    if (typeof plugin.addListener === 'function') {
      try {
        plugin.addListener('deepLink', (ev) => {
          if (ev && ev.url) handleIncomingDeepLinkUrl(ev.url);
        });
      } catch (e) {}
    }
    if (typeof plugin.getPendingDeepLink === 'function') {
      plugin.getPendingDeepLink().then((res) => {
        if (res && res.url) handleIncomingDeepLinkUrl(res.url);
      }).catch(() => {});
    }
  }

  if ($('btnCloseWebBanner')) {
    $('btnCloseWebBanner').addEventListener('click', () => {
      webBannerDismissed = true;
      try { localStorage.setItem(WEB_BANNER_DISMISSED_KEY, String(Date.now())); } catch (e) {}
      if ($('webAppBanner')) $('webAppBanner').style.display = 'none';
    });
  }

  function maybeShowWebDownloadNudge() {
    if (!isWebLinkVersion() || hasSeenWebNudge()) return;
    webNudgeShownThisSession = true;
    try { localStorage.setItem(WEB_NUDGE_SEEN_KEY, '1'); } catch (e) {}
    setTimeout(() => {
      if (document.querySelector('.sheet-backdrop.open') || $('confirmDialog').classList.contains('open')) return;
      openSheet('sheetWebDownloadNudge');
    }, 650);
  }

  function initCollabOnStartup() {
    const api = getCollabApi();
    if (!api) return;
    const urlCode = api.getRoomCodeFromCurrentUrl();
    if (urlCode) {
      joinCollabRoomByCode(urlCode, { autoFromUrl: true });
      return;
    }
    if (state.currentTrip && state.currentTrip.collabRoomCode) {
      api.joinRoom(state.currentTrip.collabRoomCode, makeCollabCallbacks()).catch(() => {
        // Offline or expired: keep local snapshot silently usable
      });
    }
  }

  function renderAll() {
    renderHeader();
    renderExpensesTab();
    renderSettleTab();
    renderHistoryTab();
    renderSettingsTab();
    renderProUi();
    renderTipJar();
    renderCollabUi();
    updateWebOpenInAppButton();
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || (location.protocol === 'http:' && location.hostname === 'localhost'))) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  renderAll();
  initWebAppDownloadUi();
  initCollabOnStartup();
  initNativeDeepLinkListener();
  autoSyncRatesIfStale();
  loadNativeProProductAndEntitlements();
  loadNativeTipProduct();
  checkAppUpdateOnceOnColdLaunch();
})();
