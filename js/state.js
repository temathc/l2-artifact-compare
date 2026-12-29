(function () {
'use strict';

let currentState;
let persist;

function start(initial, onSave) {
  currentState = normalizeState(initial);
  persist = onSave;
}

function escapeValue(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

const PROFILE_IDS = ['main', 'twin', 'lowTwin'];
const PROFILE_LABELS = { main: 'Основа', twin: 'Твин', lowTwin: 'Лоу твин' };

// В старых сохранениях по умолчанию надеты первые предметы каждой группы.
const equipmentSlots = {
  symbols: { ids: ['fatality-symbol', 'berserker-symbol'], count: 1 },
  rings: { ids: ['baium-ring', 'beleth-ring', 'queen-ant-ring'], count: 2 },
  earrings: { ids: ['zaken-earring', 'aztacan-earring', 'orfen-earring'], count: 2 },
};

function equippedIds(state, slot) {
  const { ids, count } = equipmentSlots[slot];
  const saved = state.profiles[state.activeProfile].equipment?.[slot];
  const selected = Array.isArray(saved) ? saved.filter(id => ids.includes(id)) : [];
  return [...new Set([...selected, ...ids])].slice(0, count);
}

function isEquipped(state, id) {
  const slot = Object.keys(equipmentSlots).find(key => equipmentSlots[key].ids.includes(id));
  return !slot || equippedIds(state, slot).includes(id);
}

function equip(state, slot, id, replaceId) {
  const selected = equippedIds(state, slot);
  const index = selected.indexOf(replaceId);
  if (index < 0 || !equipmentSlots[slot].ids.includes(id) || selected.includes(id)) return;
  selected[index] = id;
  const profile = state.profiles[state.activeProfile];
  profile.equipment = { ...profile.equipment, [slot]: selected };
  saveState(state);
}

const FARM_PROFILE_EXTRA = { main: false, twin: true, lowTwin: true };

const FARM_WEEK_HOURS = 168;
const FARM_ORE_UNIT_COST = 816;
const FARM_SHOTS_UNIT_COSTS = Object.freeze({ physical: 24, magic: 50 });
const FARM_ADENA_PER_KK = 1_000_000;

const FARM_SPOTS = [
  { id: 'field', label: 'Поле' },
  { id: 'training', label: 'Тренировка' },
  { id: 'alligators', label: 'Алигаторы' },
  { id: 'toi', label: 'ТоИ' },
  { id: 'gardens', label: 'Сады' },
  { id: 'hb', label: 'ХБ' },
  { id: 'loa', label: 'ЛОА' },
  { id: 'kelbim', label: 'Кельбим' },
];

function defaultFarmSpot() {
  return { rate: '', hours: '' };
}

function defaultFarmChar() {
  const spots = {};
  FARM_SPOTS.forEach((spot) => {
    spots[spot.id] = defaultFarmSpot();
  });
  return { spots, shots: '', shotsType: 'magic', ore: '' };
}

function normalizeFarmSpot(raw) {
  if (!raw || typeof raw !== 'object') return defaultFarmSpot();
  return { rate: raw.rate ?? '', hours: raw.hours ?? '' };
}

function normalizeFarmChar(raw) {
  const next = defaultFarmChar();
  if (!raw || typeof raw !== 'object') return next;
  FARM_SPOTS.forEach((spot) => {
    next.spots[spot.id] = normalizeFarmSpot(raw.spots?.[spot.id]);
  });
  next.shots = raw.shots ?? '';
  if (raw.shotsType === 'physical') next.shotsType = 'physical';
  next.ore = raw.ore ?? '';
  return next;
}

function normalizeFarm(farm) {
  if (!farm || typeof farm !== 'object') farm = {};
  const next = {
    rate: farm.rate ?? '',
    chars: {},
  };
  PROFILE_IDS.forEach((id) => {
    const ch = normalizeFarmChar(farm.chars?.[id]);
    if (!ch.spots.field.rate && farm[id]) ch.spots.field.rate = farm[id];
    next.chars[id] = ch;
  });
  return next;
}

const LEGACY_AGATHION_IDS = ['ignis-agathion', 'nebula-agathion', 'procella-agathion', 'petram-agathion', 'joy-agathion'];

function defaultBox() {
  return { price: '', seals: '', coupons: '', cashback: '', budget: '' };
}

function normalizeBox(raw) {
  if (Array.isArray(raw)) {
    const first = raw.find((b) => b?.price || b?.seals || b?.coupons || b?.other || b?.cashback || b?.cashBack || b?.budget) || raw[0];
    raw = first;
  }
  if (!raw || typeof raw !== 'object') return defaultBox();
  return {
    price: raw.price ?? '',
    seals: raw.seals ?? '',
    coupons: raw.coupons ?? raw.other ?? '',
    cashback: raw.cashback ?? raw.cashBack ?? '',
    budget: raw.budget ?? '',
  };
}

function migrateBoxItems(boxItems) {
  if (!boxItems || typeof boxItems !== 'object') return {};
  const next = { ...boxItems };
  if (!next['regular-agathions']) {
    const legacy = LEGACY_AGATHION_IDS.map((id) => next[id]).find((v) => v);
    if (legacy) next['regular-agathions'] = legacy;
  }
  LEGACY_AGATHION_IDS.forEach((id) => {
    delete next[id];
  });
  return next;
}

function defaultProfileData() {
  return {
    artifacts: {},
    expanded: {},
    analytics: {},
    ludkaCompareEnabled: false,
  };
}

function defaultSharedLudka() {
  return typeof LudkaCalc !== 'undefined' ? LudkaCalc.ludkaDefault() : { boxPrice: '', sealsPerBox: '', couponsPerBox: '', sealsPerCoupon: '', items: {} };
}

function normalizeProfileData(raw) {
  const p = raw && typeof raw === 'object' ? raw : defaultProfileData();
  if (!p.artifacts) p.artifacts = {};
  if (!p.expanded) p.expanded = {};
  if (!p.analytics) p.analytics = {};
  if (p.ludkaCompareEnabled == null) p.ludkaCompareEnabled = !!p.ludka?.enabled;
  p.ludkaCompareEnabled = !!p.ludkaCompareEnabled;
  delete p.ludka;
  delete p.box;
  delete p.boxItems;
  delete p.boxItemLevels;
  delete p.giantEvent;
  return p;
}

function normalizeSharedData(parsed) {
  let ludka = parsed.ludka;
  if (parsed.profiles) {
    for (const id of PROFILE_IDS) {
      const pl = parsed.profiles[id]?.ludka;
      if (!pl) continue;
      if (!ludka || (typeof LudkaCalc !== 'undefined' && !LudkaCalc.ludkaBoxConfigured(ludka))) {
        ludka = pl;
      } else if (pl.items) {
        ludka = { ...ludka, items: { ...(ludka.items ?? {}), ...pl.items } };
      }
    }
  }
  if (typeof LudkaCalc !== 'undefined') {
    parsed.ludka = LudkaCalc.ludkaNormalize(ludka);
    delete parsed.ludka.enabled;
  } else {
    parsed.ludka = ludka && typeof ludka === 'object' ? ludka : defaultSharedLudka();
    delete parsed.ludka.enabled;
  }

  let boxItems = migrateBoxItems(parsed.boxItems ?? {});
  let boxItemLevels = parsed.boxItemLevels ?? {};
  if (parsed.profiles) {
    for (const id of PROFILE_IDS) {
      const p = parsed.profiles[id];
      if (!p) continue;
      if (!Object.keys(boxItems).some((k) => boxItems[k]) && p.boxItems) {
        boxItems = migrateBoxItems(p.boxItems);
      }
      if (!Object.keys(boxItemLevels).length && p.boxItemLevels) {
        boxItemLevels = { ...p.boxItemLevels };
      }
    }
  }
  parsed.boxItems = boxItems;
  parsed.boxItemLevels = boxItemLevels;
  delete parsed.box;
  delete parsed.boxes;
}

function profileHasData(p) {
  if (!p) return false;
  if (Object.keys(p.artifacts || {}).length > 0) return true;
  if (Object.keys(p.expanded || {}).length > 0) return true;
  if (p.analytics?.character?.values && Object.values(p.analytics.character.values).some((v) => v)) return true;
  if (p.ludkaCompareEnabled) return true;
  return false;
}

function extractProfileFields(parsed) {
  return {
    artifacts: parsed.artifacts ?? {},
    expanded: parsed.expanded ?? {},
    analytics: parsed.analytics ?? {},
    ludkaCompareEnabled: !!parsed.ludka?.enabled,
  };
}

function recoverRootIntoProfiles(parsed) {
  const root = extractProfileFields(parsed);
  const rootHasData = profileHasData(root);
  if (!rootHasData) return;

  if (!parsed.profiles) parsed.profiles = {};
  if (!profileHasData(parsed.profiles.main)) {
    parsed.profiles.main = normalizeProfileData({ ...(parsed.profiles.main || {}), ...root });
  }
}

function stripRootProfileFields(parsed) {
  delete parsed.artifacts;
  delete parsed.expanded;
  delete parsed.analytics;
  delete parsed.boxes;
}

function serializeState(state) {
  return {
    farm: state.farm,
    activeProfile: PROFILE_IDS.includes(state.activeProfile) ? state.activeProfile : 'main',
    ludka: state.ludka,
    boxItems: state.boxItems,
    boxItemLevels: state.boxItemLevels,
    profiles: state.profiles,
  };
}

function migrateToProfiles(parsed) {
  if (parsed.profiles && typeof parsed.profiles === 'object') {
    if (!PROFILE_IDS.includes(parsed.activeProfile)) parsed.activeProfile = 'main';
    recoverRootIntoProfiles(parsed);
    normalizeSharedData(parsed);
    PROFILE_IDS.forEach((id) => {
      if (!parsed.profiles[id]) parsed.profiles[id] = defaultProfileData();
      parsed.profiles[id] = normalizeProfileData(parsed.profiles[id]);
    });
    stripRootProfileFields(parsed);
    return parsed;
  }

  const mainData = normalizeProfileData(extractProfileFields(parsed));
  parsed.farm = parsed.farm ?? { main: '', twin: '', lowTwin: '', rate: '' };
  parsed.activeProfile = PROFILE_IDS.includes(parsed.activeProfile) ? parsed.activeProfile : 'main';
  parsed.profiles = {
    main: mainData,
    twin: defaultProfileData(),
    lowTwin: defaultProfileData(),
  };
  normalizeSharedData(parsed);
  PROFILE_IDS.forEach((id) => {
    parsed.profiles[id] = normalizeProfileData(parsed.profiles[id]);
  });
  stripRootProfileFields(parsed);
  return parsed;
}

function hydrateFromProfile(state) {
  const id = PROFILE_IDS.includes(state.activeProfile) ? state.activeProfile : 'main';
  state.activeProfile = id;
  if (!state.profiles?.[id]) {
    if (!state.profiles) state.profiles = {};
    state.profiles[id] = defaultProfileData();
    state.profiles[id] = normalizeProfileData(state.profiles[id]);
  }
  const p = state.profiles[id];
  state.artifacts = p.artifacts;
  state.expanded = p.expanded;
  state.analytics = p.analytics;
  state.ludkaCompareEnabled = !!p.ludkaCompareEnabled;
  if (!state.ludka) state.ludka = defaultSharedLudka();
  if (!state.boxItems) state.boxItems = {};
  if (!state.boxItemLevels) state.boxItemLevels = {};
}

function switchProfile(state, profileId) {
  if (!PROFILE_IDS.includes(profileId) || profileId === state.activeProfile) return state;
  state.activeProfile = profileId;
  hydrateFromProfile(state);
  return state;
}

function normalizeState(parsed) {
  if (!parsed || typeof parsed !== 'object') parsed = {};
  parsed.farm = normalizeFarm(parsed.farm);
  if (parsed.selectedId && parsed.expanded && !parsed.expanded[parsed.selectedId]) {
    parsed.expanded[parsed.selectedId] = true;
  }
  delete parsed.selectedId;
  delete parsed.giantEvent;
  migrateToProfiles(parsed);
  hydrateFromProfile(parsed);
  return parsed;
}

function loadState() {
  return currentState;
}

function saveState(state) {
  persist(serializeState(state));
}

function parseFarmValue(raw) {
  if (raw == null || raw === '') return 0;
  const n = Number(String(raw).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

const FARM_EXCHANGE_TAX = 0.95;
const FARM_TWIN_EXTRA_TAX = 0.95;

function adenaKkToCoins(adenaKk, rate, isTwin = false) {
  if (!rate || !adenaKk) return 0;
  let coins = (adenaKk / 10) * rate * FARM_EXCHANGE_TAX;
  if (isTwin) coins *= FARM_TWIN_EXTRA_TAX;
  return coins;
}

function calcTotalFarmCoins(farm, rate) {
  const total = { hour: 0, day: 0, week: 0, month: 0 };
  PROFILE_IDS.forEach((id) => {
    const row = calcCharFarmBreakdown(farm, id);
    const isTwin = id === 'twin' || id === 'lowTwin';
    total.hour += adenaKkToCoins(row.hour, rate, isTwin);
    total.day += adenaKkToCoins(row.day, rate, isTwin);
    total.week += adenaKkToCoins(row.week, rate, isTwin);
    total.month += adenaKkToCoins(row.month, rate, isTwin);
  });
  return total;
}

function parseFarmHours(raw) {
  if (raw == null || raw === '') return null;
  const n = Number(String(raw).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function calcFieldHours(char) {
  let used = 0;
  FARM_SPOTS.forEach((spot) => {
    if (spot.id === 'field') return;
    const h = parseFarmHours(char.spots?.[spot.id]?.hours);
    if (h != null) used += h;
  });
  return Math.max(0, FARM_WEEK_HOURS - used);
}

function getSpotHours(char, spotId) {
  if (spotId === 'field') return calcFieldHours(char);
  return parseFarmHours(char.spots?.[spotId]?.hours) ?? 0;
}

function calcConsumableCost(raw, unitCost) {
  const n = parseFarmValue(raw);
  return n > 0 ? n * unitCost : 0;
}

function calcFarmConsumableCost(char, field) {
  const unitCost = field === 'shots'
    ? FARM_SHOTS_UNIT_COSTS[char.shotsType] ?? FARM_SHOTS_UNIT_COSTS.magic
    : FARM_ORE_UNIT_COST;
  return calcConsumableCost(char[field], unitCost);
}

function calcCharWeekAden(char) {
  let weekAden = 0;
  FARM_SPOTS.forEach((spot) => {
    const hours = getSpotHours(char, spot.id);
    const rate = parseFarmValue(char.spots[spot.id].rate);
    if (rate && hours) weekAden += rate * hours;
  });
  return weekAden;
}

function calcCharConsumablesHourAdena(char) {
  return calcFarmConsumableCost(char, 'shots') + calcFarmConsumableCost(char, 'ore');
}

function calcCharFarmBreakdown(farm, charId) {
  const ch = normalizeFarm(farm).chars[charId];
  if (!ch) return { hour: 0, day: 0, week: 0, month: 0 };
  const grossWeek = calcCharWeekAden(ch);
  const grossHour = grossWeek / FARM_WEEK_HOURS;
  const spendHour = calcCharConsumablesHourAdena(ch) / FARM_ADENA_PER_KK;
  const hour = Math.max(0, grossHour - spendHour);
  const day = hour * 24;
  const week = hour * FARM_WEEK_HOURS;
  const month = day * 30;
  return { hour, day, week, month };
}

function getNetFarmHour(farm, key) {
  return calcCharFarmBreakdown(farm, key).hour;
}

function calcDailyCoinsForActiveProfile(state) {
  const profileId = PROFILE_IDS.includes(state.activeProfile) ? state.activeProfile : 'main';
  const rate = parseFarmValue(state.farm?.rate);
  const row = calcCharFarmBreakdown(state.farm, profileId);
  const isTwin = profileId === 'twin' || profileId === 'lowTwin';
  return adenaKkToCoins(row.day, rate, isTwin);
}

function calcDailyCoinsTotal(state) {
  const rate = parseFarmValue(state.farm?.rate);
  return calcTotalFarmCoins(state.farm, rate).day;
}

async function bootstrapState(options = {}) {
  const state = loadState();
  if (options.expandFirstArtifactId && !Object.keys(state.artifacts).length && !Object.keys(state.expanded).length) {
    state.expanded[options.expandFirstArtifactId] = true;
  }
  return state;
}

function readActiveProfile() {
  return currentState.activeProfile;
}

function pageHasProfileSwitch() {
  const file = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0];
  if (!file || file === 'index.html') return true;
  if (file === 'analytics.html') return true;
  if (file === 'giant.html') return true;
  return false;
}

function initProfileSelectOptions() {
  if (!window.AppState || !pageHasProfileSwitch()) return;
  document.querySelectorAll('[data-profile-switch]').forEach((select) => {
    if (select.dataset.optionsReady) return;
    select.dataset.optionsReady = '1';
    select.innerHTML = AppState.PROFILE_IDS.map((id) => (
      `<option value="${id}">${AppState.PROFILE_LABELS[id]}</option>`
    )).join('');
    select.value = AppState.readActiveProfile();
  });
}

function bindProfileSwitcher(onChange) {
  if (!pageHasProfileSwitch()) return;
  initProfileSelectOptions();
  document.querySelectorAll('[data-profile-switch]').forEach((select) => {
    if (select.dataset.bound) return;
    select.dataset.bound = '1';
    select.addEventListener('change', () => {
      const state = loadState();
      switchProfile(state, select.value);
      saveState(state);
      document.querySelectorAll('[data-profile-switch]').forEach((el) => {
        el.value = state.activeProfile;
      });
      if (typeof onChange === 'function') onChange(state);
      else window.location.reload();
    });
  });
}

window.AppState = {
  start,
  escapeValue,
  equipmentSlots,
  equippedIds,
  isEquipped,
  equip,
  PROFILE_IDS,
  PROFILE_LABELS,
  FARM_SPOTS,
  FARM_WEEK_HOURS,
  FARM_ORE_UNIT_COST,
  FARM_SHOTS_UNIT_COSTS,
  normalizeFarm,
  calcFieldHours,
  calcConsumableCost,
  calcFarmConsumableCost,
  calcCharConsumablesHourAdena,
  calcCharFarmBreakdown,
  calcTotalFarmCoins,
  adenaKkToCoins,
  getNetFarmHour,
  defaultBox,
  normalizeBox,
  normalizeState,
  loadState,
  saveState,
  hydrateFromProfile,
  switchProfile,
  calcDailyCoinsForActiveProfile,
  calcDailyCoinsTotal,
  bootstrapState,
  bindProfileSwitcher,
  readActiveProfile,
  initProfileSelectOptions,
};
}());
