const DEFAULT_ANALYTICS_TIER_KEYS = new Set(
  ANALYTICS_STAT_TIERS.flatMap((tier) => tier.keys),
);

// Веса без формулы остаются редактируемыми и в автоматическом режиме.
const ANALYTICS_MANUAL_WEIGHT_STATS = new Set([
  'combatPower', 'elementalAttack', 'critAtkPowerFlat', 'critSkillAtkPowerFlat', 'critRateCap',
  'skillCooldown', 'normalCritRateFlat', 'critRateFlat', 'pSkillCritRateFlat', 'mCritRateFlat',
  'str', 'int',
  'pAtk', 'mAtk', 'pAtkPct', 'mAtkPct', 'pDef', 'mDef',
]);

const ANALYTICS_LINEAR_STATS = new Set(['soulshotDamage']);

const ANALYTICS_CHARACTER_PRESETS = [
  'skillPower', 'pSkillPower', 'mSkillPower',
  'critRate', 'pSkillCritRate', 'mCritRate',
  'damageDealt', 'skillDamageBonus', 'pveDamageBonus',
  'critSkillAtkPower', 'critAtkPower', 'mSkillCritAtkPower', 'pSkillCritAtkPower',
  'soulshotDamage',
];

const ANALYTICS_BUILD_PHYSICAL_STATS = new Set([
  'pSkillPower', 'pSkillCritAtkPower', 'pSkillCritRate',
  'pAtk', 'pAtkPct', 'pDefPct', 'pAccuracy',
  'atkSpd', 'atkSpdPct',
  'normalCritAtkPower', 'normalCritRateFlat', 'pSkillCritRateFlat',
]);

const ANALYTICS_BUILD_MAGIC_STATS = new Set([
  'mSkillPower', 'mSkillCritAtkPower',
  'mAtk', 'mAtkPct', 'mDef', 'mDefPct', 'mAccuracy',
  'int', 'castSpd', 'castSpdPct',
  'mCritRate', 'mCritRateFlat',
]);

const ANALYTICS_BUILD_RESOLVE_GROUPS = [
  {
    keys: ['skillPower', 'pSkillPower', 'mSkillPower'],
    physical: ['pSkillPower', 'skillPower'],
    magic: ['mSkillPower', 'skillPower'],
  },
  {
    keys: ['critAtkPower', 'normalCritAtkPower', 'critSkillAtkPower', 'pSkillCritAtkPower', 'mSkillCritAtkPower'],
    physical: ['pSkillCritAtkPower', 'critSkillAtkPower', 'critAtkPower', 'normalCritAtkPower'],
    magic: ['mSkillCritAtkPower', 'critSkillAtkPower', 'critAtkPower'],
  },
  {
    keys: ['normalCritRateFlat', 'pSkillCritRateFlat', 'mCritRateFlat'],
    physical: ['pSkillCritRateFlat', 'normalCritRateFlat'],
    magic: ['mCritRateFlat'],
  },
  {
    keys: ['critRate', 'pSkillCritRate', 'mCritRate'],
    physical: ['pSkillCritRate', 'critRate'],
    magic: ['mCritRate', 'critRate'],
  },
  {
    keys: ['pAtk', 'mAtk'],
    physical: ['pAtk'],
    magic: ['mAtk'],
  },
  {
    keys: ['pAtkPct', 'mAtkPct'],
    physical: ['pAtkPct'],
    magic: ['mAtkPct'],
  },
  {
    keys: ['atkSpd', 'castSpd'],
    physical: ['atkSpd'],
    magic: ['castSpd'],
  },
  {
    keys: ['atkSpdPct', 'castSpdPct'],
    physical: ['atkSpdPct'],
    magic: ['castSpdPct'],
  },
];

function defaultStatWeight() {
  return 1;
}

function analyticsDefaultStats() {
  const stats = {};
  Object.keys(STAT_LABELS).forEach((key) => {
    stats[key] = {
      enabled: DEFAULT_ANALYTICS_TIER_KEYS.has(key),
      weight: String(defaultStatWeight()),
    };
  });
  return stats;
}

function analyticsDefaultCharacter() {
  return {
    weightMode: 'manual',
    buildType: 'magic',
    values: {},
    manualWeights: {},
  };
}

function parseAnalyticsNum(raw) {
  if (raw == null || raw === '') return null;
  const n = Number(String(raw).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

function parseAnalyticsWeight(raw) {
  const n = parseAnalyticsNum(raw);
  return n == null ? 0 : n;
}

function formatAnalyticsWeight(n) {
  const w = Math.round(n * 10) / 10;
  return Number.isInteger(w) ? String(w) : w.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
}

// Переносим настройки сравнения, но не процентные значения самого персонажа.
const LEGACY_STAT_KEYS = {
  critSkillAtkPowerFlat: 'critSkillAtkPower',
  normalCritRateFlat: 'critRate',
  pSkillCritRateFlat: 'critRate',
  critRateFlat: 'critRate',
  mCritRateFlat: 'mCritRate',
  hpRecoveryBonusPct: 'hpRecoveryBonus',
  normalCritDamageReceived: 'pCritDamageReceived',
  aoeSkillDamageReceivedPct: 'aoeSkillDamageReceived',
  damageReductionFlat: 'fixedDamageReceived',
};

function normalizeAnalyticsStats(raw) {
  const defaults = analyticsDefaultStats();
  if (!raw || typeof raw !== 'object') return defaults;
  const saved = raw.stats ?? raw;
  const stats = { ...defaults };
  Object.keys(defaults).forEach((key) => {
    const row = saved[key] ?? saved[LEGACY_STAT_KEYS[key]];
    if (!row || typeof row !== 'object') return;
    stats[key] = {
      enabled: row.enabled != null ? !!row.enabled : defaults[key].enabled,
      weight: row.weight != null ? String(row.weight) : defaults[key].weight,
    };
  });
  return stats;
}

function normalizeAnalyticsCharacter(raw) {
  const defaults = analyticsDefaultCharacter();
  if (!raw || typeof raw !== 'object') return defaults;
  const values = { ...(defaults.values ?? {}) };
  const manualWeights = { ...(defaults.manualWeights ?? {}) };
  if (raw.values && typeof raw.values === 'object') {
    Object.entries(raw.values).forEach(([key, val]) => {
      if (Object.hasOwn(STAT_LABELS, key) && val != null && val !== '') values[key] = String(val);
    });
  }
  if (raw.manualWeights && typeof raw.manualWeights === 'object') {
    Object.entries(raw.manualWeights).forEach(([key, val]) => {
      if (Object.hasOwn(STAT_LABELS, key) && val != null && val !== '') manualWeights[key] = String(val);
    });
  }
  for (const [key, previous] of Object.entries(LEGACY_STAT_KEYS)) {
    if (manualWeights[previous] != null) manualWeights[key] ??= manualWeights[previous];
  }
  let weightMode = defaults.weightMode;
  if (raw.weightMode === 'auto' || raw.weightMode === 'manual') {
    weightMode = raw.weightMode;
  } else if (raw.useScaling) {
    weightMode = 'auto';
  }
  let buildType = defaults.buildType;
  if (raw.buildType === 'physical' || raw.buildType === 'magic') {
    buildType = raw.buildType;
  }
  return { weightMode, buildType, values, manualWeights };
}

function normalizeAnalyticsState(state) {
  if (!state.analytics || typeof state.analytics !== 'object') state.analytics = {};
  state.analytics.stats = normalizeAnalyticsStats(state.analytics);
  state.analytics.character = normalizeAnalyticsCharacter(state.analytics.character);
  const char = state.analytics.character;
  if (!char.manualWeights || !Object.keys(char.manualWeights).length) {
    snapshotManualWeights(state.analytics.stats, char);
  }
  return state;
}

function isAnalyticsStatEnabled(stats, key) {
  return !!stats?.[key]?.enabled;
}

function isAutoWeights(character) {
  return character?.weightMode === 'auto';
}

function isManualWeightStat(key) {
  return ANALYTICS_MANUAL_WEIGHT_STATS.has(key);
}

function getBuildType(character) {
  return character?.buildType === 'physical' ? 'physical' : 'magic';
}

function isStatRelevantForBuild(key, buildType) {
  const build = buildType === 'physical' ? 'physical' : 'magic';
  if (build === 'magic' && ANALYTICS_BUILD_PHYSICAL_STATS.has(key)) return false;
  if (build === 'physical' && ANALYTICS_BUILD_MAGIC_STATS.has(key)) return false;
  return true;
}

function characterPresetsForBuild(buildType) {
  return ANALYTICS_CHARACTER_PRESETS.filter((key) => isStatRelevantForBuild(key, buildType));
}

function resolveStatsForBuild(deltaByKey, buildType) {
  const build = buildType === 'physical' ? 'physical' : 'magic';
  const skipped = new Set();
  const resolved = new Map();
  const groupedKeys = new Set();

  ANALYTICS_BUILD_RESOLVE_GROUPS.forEach((group) => {
    group.keys.forEach((k) => groupedKeys.add(k));
    const active = group.keys.filter((k) => {
      const d = deltaByKey.get(k);
      return d != null && Math.abs(d) > 1e-9;
    });
    if (!active.length) return;
    const priorities = build === 'magic' ? group.magic : group.physical;
    const picked = priorities.find((k) => active.includes(k));
    if (!picked) return;
    resolved.set(picked, deltaByKey.get(picked));
    active.forEach((k) => { if (k !== picked) skipped.add(k); });
  });

  deltaByKey.forEach((delta, key) => {
    if (skipped.has(key) || resolved.has(key)) return;
    if (groupedKeys.has(key)) return;
    if (!isStatRelevantForBuild(key, build)) return;
    resolved.set(key, delta);
  });

  return resolved;
}

function getMarginalMultiplier(key, character) {
  if (ANALYTICS_LINEAR_STATS.has(key)) return 1;
  const current = parseAnalyticsNum(character?.values?.[key]);
  if (current == null || current <= 0) return 1;
  return 1 + current / 100;
}

function computeAutoWeight(key, character) {
  return getMarginalMultiplier(key, character);
}

function getAnalyticsStatWeight(stats, key, character) {
  if (isManualWeightStat(key) || !isAutoWeights(character)) {
    return parseAnalyticsWeight(stats?.[key]?.weight);
  }
  return computeAutoWeight(key, character);
}

function snapshotManualWeights(stats, character) {
  if (!character.manualWeights) character.manualWeights = {};
  Object.keys(stats).forEach((key) => {
    character.manualWeights[key] = stats[key]?.weight ?? String(defaultStatWeight());
  });
}

function restoreManualWeights(stats, character) {
  const saved = character?.manualWeights;
  if (!saved || !Object.keys(saved).length) return;
  Object.keys(stats).forEach((key) => {
    if (saved[key] != null && saved[key] !== '') {
      stats[key].weight = String(saved[key]);
    }
  });
}

function setManualWeight(stats, character, key, value) {
  if (!stats[key]) stats[key] = { enabled: false, weight: '1' };
  stats[key].weight = value;
  if (!character.manualWeights) character.manualWeights = {};
  character.manualWeights[key] = value;
}

function sortedStatKeys() {
  return Object.keys(STAT_LABELS).sort((a, b) => (
    (STAT_LABELS[a] ?? a).localeCompare(STAT_LABELS[b] ?? b, 'ru')
  ));
}

window.AnalyticsConfig = {
  DEFAULT_ANALYTICS_TIER_KEYS,
  ANALYTICS_MANUAL_WEIGHT_STATS,
  ANALYTICS_CHARACTER_PRESETS,
  analyticsDefaultStats,
  analyticsDefaultCharacter,
  normalizeAnalyticsStats,
  normalizeAnalyticsCharacter,
  normalizeAnalyticsState,
  parseAnalyticsWeight,
  formatAnalyticsWeight,
  isAnalyticsStatEnabled,
  isAutoWeights,
  isManualWeightStat,
  getBuildType,
  isStatRelevantForBuild,
  characterPresetsForBuild,
  resolveStatsForBuild,
  getAnalyticsStatWeight,
  snapshotManualWeights,
  restoreManualWeights,
  setManualWeight,
  sortedStatKeys,
  defaultStatWeight,
};
