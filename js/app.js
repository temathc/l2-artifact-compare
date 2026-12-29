const ARTIFACT_GROUPS = [
  {
    title: 'Внутрянка',
    ids: [
      'hero-crown',
      'phantom-mask',
      'protection-cloak',
      'dragon-belt',
      'einhasad-pendant',
    ],
  },
  {
    title: 'Талисманы',
    ids: [
      'talisman-bracelet',
      'hell-island-talisman',
      'aden-talisman',
      'authority-talisman',
      'speed-talisman',
      'venir-talisman',
      'baium-talisman',
      'heavenly-talisman',
    ],
  },
  {
    title: 'Агатионы',
    ids: [
      'agathion-bracelet',
      'dragon-egg-agathion',
      'ignis-agathion',
      'nebula-agathion',
      'procella-agathion',
      'petram-agathion',
      'joy-agathion',
    ],
  },
  {
    title: 'Камни в брошь',
    ids: [
      'brooch',
      'opal-jewel',
      'amber-jewel',
      'emerald-jewel',
      'aquamarine-jewel',
      'ruby-jewel',
      'sapphire-jewel',
    ],
  },
  {
    title: 'Оружие / доспехи',
    equipment: true,
    ids: [
      'beleth-soul-eater',
      'weapon-blessing',
      'silence-gloves',
      'majestic-gloves',
      'evasion-boots',
    ],
  },
  { title: 'Символы', slot: 'symbols', ids: AppState.equipmentSlots.symbols.ids },
  {
    title: 'Кристаллы',
    ids: [
      'aden-soul-crystal-weapon',
      'aden-soul-crystal-armor',
      'hardin-soul-crystal',
    ],
  },
  { title: 'Кольца', slot: 'rings', ids: AppState.equipmentSlots.rings.ids },
  { title: 'Серьги', slot: 'earrings', ids: AppState.equipmentSlots.earrings.ids },
  { title: 'Ожерелья', ids: ['frintezza-necklace'] },
];

const RESALE_COST_ARTIFACT_IDS = new Set([
  'talisman-bracelet',
  'agathion-bracelet',
  'brooch',
  'silence-gloves',
  'majestic-gloves',
  'evasion-boots',
  'beleth-soul-eater',
  ...AppState.equipmentSlots.symbols.ids,
  'aden-soul-crystal-weapon',
  'aden-soul-crystal-armor',
  'hardin-soul-crystal',
  ...AppState.equipmentSlots.rings.ids,
  ...AppState.equipmentSlots.earrings.ids,
  'frintezza-necklace',
  'hell-island-talisman',
]);

function supportsResaleCost(artifactId) {
  return RESALE_COST_ARTIFACT_IDS.has(artifactId);
}

function findItem(id) {
  return ARTIFACTS.find((a) => a.id === id) || OTHER_UPGRADES.find((a) => a.id === id);
}

function isPointsUpgrade(artifact) {
  return artifact?.kind === 'points';
}

function getGroupedOtherUpgrades() {
  const byId = new Map(OTHER_UPGRADES.map((a) => [a.id, a]));
  return OTHER_UPGRADE_GROUPS.map((group) => ({
    title: group.title,
    artifacts: group.ids.map((id) => byId.get(id)).filter(Boolean),
  }));
}

function getTotalPointsAtLevel(artifact, level) {
  return artifact.totalPoints?.[level] ?? 0;
}

function calcPointsNeeded(artifact, fromLevel, toLevel) {
  if (toLevel <= fromLevel) return 0;
  return getTotalPointsAtLevel(artifact, toLevel) - getTotalPointsAtLevel(artifact, fromLevel);
}

function calcExpectedPointsPerTry(artifact) {
  return (artifact.enhanceOdds ?? []).reduce((s, o) => s + o.points * o.chance, 0);
}

function calcExpectedTries(points, artifact) {
  const avg = calcExpectedPointsPerTry(artifact);
  if (!points || !avg) return null;
  return Math.ceil(points / avg);
}

function calcClickPacksNeeded(tries, artifact) {
  const packSize = artifact.clickPack?.size ?? 20;
  if (!tries) return 0;
  return Math.ceil(tries / packSize);
}

function calcClickPackCost(tries, artifact) {
  return calcClickPacksNeeded(tries, artifact) * (artifact.clickPack?.cost ?? 800);
}

function formatPoints(n) {
  return Math.round(n).toLocaleString('ru-RU');
}

function isRateLevelCost(artifact) {
  return !!artifact?.levelRateMultipliers;
}

function calcRateLevelCost(artifact, fromLevel, toLevel, state) {
  const mult = artifact.levelRateMultipliers;
  if (!mult || toLevel <= fromLevel) return 0;
  const rate = parseFarmValue(state.farm?.rate);
  if (!rate) return 0;
  let sum = 0;
  for (let lv = fromLevel + 1; lv <= toLevel; lv++) {
    sum += mult[lv] ?? 0;
  }
  return sum * rate;
}

function getArtifactCostValue(artifact, aState, state) {
  if (isRateLevelCost(artifact)) {
    return calcRateLevelCost(artifact, aState.level, aState.targetLevel, state);
  }
  const cost = parseFarmValue(getArtifactCostRaw(artifact, aState));
  if (!supportsResaleCost(artifact.id)) return cost;
  const resale = parseFarmValue(getArtifactResaleCostRaw(artifact, aState));
  return Math.max(cost - resale, 0);
}

function getGroupedArtifacts() {
  const byId = new Map(ARTIFACTS.map((a) => [a.id, a]));
  const used = new Set();
  const groups = ARTIFACT_GROUPS.map((group) => {
    const artifacts = group.ids.map((id) => byId.get(id)).filter(Boolean);
    artifacts.forEach((a) => used.add(a.id));
    return { ...group, artifacts };
  });
  const rest = ARTIFACTS.filter((a) => !used.has(a.id));
  if (rest.length) groups.push({ title: 'Прочее', artifacts: rest });
  return groups;
}

const saveState = (state) => AppState.saveState(state);

function hasVariants(artifact) {
  return !!artifact.variants;
}

function getMinLevel(artifact, variant) {
  if (variant && artifact.variants?.[variant]?.minLevel != null) {
    return artifact.variants[variant].minLevel;
  }
  return artifact.minLevel ?? 1;
}

function getMaxLevel(artifact, variant) {
  if (variant && artifact.variants?.[variant]?.maxLevel != null) {
    return artifact.variants[variant].maxLevel;
  }
  return artifact.maxLevel ?? 10;
}

function clampLevel(artifact, variant, level) {
  const min = getMinLevel(artifact, variant);
  const max = getMaxLevel(artifact, variant);
  return Math.min(Math.max(level ?? min, min), max);
}

function defaultVariant(artifact) {
  if (!artifact.variants) return 'normal';
  return Object.keys(artifact.variants)[0] ?? 'normal';
}

function resolveVariant(artifact, variant) {
  if (!artifact.variants) return variant ?? 'normal';
  if (variant && artifact.variants[variant]) return variant;
  return defaultVariant(artifact);
}

function normalizeArtifactState(artifact, aState) {
  aState.variant = resolveVariant(artifact, aState.variant);
  aState.targetVariant = resolveVariant(artifact, aState.targetVariant);
  if (artifact.linkedVariants) {
    aState.targetVariant = aState.variant;
  }
  aState.level = clampLevel(artifact, aState.variant, aState.level);
  aState.targetLevel = clampLevel(artifact, aState.targetVariant, aState.targetLevel);
}

function getLevels(artifact, variant) {
  if (artifact.variants) return artifact.variants[variant]?.levels ?? {};
  return artifact.levels;
}

function getArtifactState(state, id) {
  const artifact = findItem(id);
  const min = getMinLevel(artifact);
  const max = artifact?.maxLevel ?? 10;

  if (!state.artifacts[id]) {
    state.artifacts[id] = {
      level: min,
      targetLevel: Math.min(min + 1, max),
      variant: 'normal',
      targetVariant: 'normal',
      costs: {},
      resaleCosts: {},
    };
  }

  const a = state.artifacts[id];
  if (a.targetLevel == null) a.targetLevel = Math.min(a.level + 1, max);
  if (!a.resaleCosts) a.resaleCosts = {};
  if (hasVariants(artifact)) {
    if (!a.variant) a.variant = 'normal';
    if (!a.targetVariant) a.targetVariant = 'normal';
    normalizeArtifactState(artifact, a);
  }
  return a;
}

function isExpanded(state, id) {
  return !!state.expanded[id];
}

function costKey(from, to, fromVariant, toVariant) {
  if (fromVariant != null || toVariant != null) {
    return `${fromVariant ?? 'normal'}:${from}-${toVariant ?? 'normal'}:${to}`;
  }
  return `${from}-${to}`;
}

function formatLevelLabel(artifact, level, variant) {
  if (isPointsUpgrade(artifact)) return String(level);
  if (artifact.levelLabels?.[level]) return artifact.levelLabels[level];
  return getMinLevel(artifact, variant) === 0 ? `+${level}` : `${level}`;
}

function variantLabel(artifact, variant) {
  if (!hasVariants(artifact)) return '';
  return artifact.variants[variant]?.label ?? variant;
}

function artifactIcon(artifact, variant) {
  if (variant && artifact.variants?.[variant]?.icon) return artifact.variants[variant].icon;
  return artifact.icon;
}

function colHeadLabel(artifact, level, variant) {
  const lv = formatLevelLabel(artifact, level, variant);
  if (artifact.id === 'weapon-blessing') return lv;
  if (isPointsUpgrade(artifact)) return `${lv} ур.`;
  if (!hasVariants(artifact)) return `Ур.${lv}`;
  return `${lv} · ${variantLabel(artifact, variant)}`;
}

const PERCENT_KEYS = [
  'normalCritAtkPower', 'imprisonmentChance',
  'pveDamageBonus', 'pvpDamageBonus', 'weaponDamageBonus', 'expSpBonus', 'pvpDamageReceived', 'debuffResist', 'critDamageReduction', 'damageDealt',
  'pDefPct', 'mDefPct', 'pAtkPct', 'mAtkPct', 'damageReceived', 'critDamageReceived', 'critSkillPower', 'procChance',
  'paralysisResist', 'imprisonmentResist', 'sleepResist', 'holdResist', 'shockResist', 'silenceResist', 'fearResist', 'pullResist', 'knockbackResist', 'suppressionResist', 'pveDamageReceived',
  'maxHpPct', 'maxMpPct', 'bowResist', 'weaponResist',
  'critDamageChance', 'fixedDamageReceived', 'disarmResist', 'skillPower', 'pSkillPower', 'mSkillPower', 'skillCooldown', 'mpCost',
  'critAtkPower', 'critSkillAtkPower', 'mSkillCritAtkPower', 'pSkillCritAtkPower',
  'healingReceived', 'critRate', 'mCritRate', 'holdChance', 'sleepChance', 'paralysisChance',
  'shockChance', 'silenceChance', 'fearChance', 'infectionChance', 'infectionResist',
  'atkSpdPct', 'castSpdPct', 'pCritDamageReceived', 'mCritDamageReceived',
  'sayhaExpBonus', 'sayhaConsumption', 'lampExpBonus',
  'fortifiedBodyPct', 'damageReflect', 'hpRecoveryBonus', 'mpRecoveryRate',
  'vampiricChance', 'vampiricHeal', 'healProcChance', 'healProcPercent',
  'mpLeechChance', 'mpLeechPercent', 'soulshotDamage',
];

const NEGATIVE_GOOD_KEYS = [
  'pvpDamageReceived', 'critDamageReduction', 'damageReceived', 'critDamageReceived',
  'pveDamageReceived', 'critDamageChance', 'fixedDamageReceived', 'skillCooldown', 'mpCost',
  'aoeSkillDamageReceived', 'pCritDamageReceived', 'mCritDamageReceived',
  'sayhaConsumption', 'critDamageReductionFlat',
];

const SEC_KEYS = ['procDuration', 'procCooldown'];

function roundStat(n) {
  return Math.round(n * 10) / 10;
}

function formatNum(n) {
  const r = roundStat(n);
  return Number.isInteger(r) ? String(r) : String(r);
}

function formatPercentDisplay(n) {
  if (n === 0) return '0%';
  const sign = n > 0 ? '+' : '-';
  const abs = Math.abs(n);
  const str = Number.isInteger(abs) ? String(abs) : abs.toFixed(2).replace(/\.?0+$/, '');
  return `${sign}${str}%`;
}

function isPositiveDelta(key, delta) {
  if (NEGATIVE_GOOD_KEYS.includes(key)) return delta < 0;
  return delta > 0;
}

function formatStatValue(key, value) {
  if (value == null) return '—';
  if (key === 'critRateCap') return value ? 'Повышен' : '—';
  if (SEC_KEYS.includes(key)) return `${value} сек.`;
  if (PERCENT_KEYS.includes(key)) {
    return formatPercentDisplay(value);
  }
  return value >= 0 ? `+${value}` : String(value);
}

function formatDelta(key, from, to) {
  if (from == null && to == null) return null;

  const fromVal = from ?? 0;
  const toVal = to ?? 0;
  const raw = toVal - fromVal;

  if (raw === 0) return { text: '0', positive: false };
  if (key === 'critRateCap') return { text: raw > 0 ? 'Выше' : 'Ниже', positive: raw > 0 };

  if (SEC_KEYS.includes(key)) {
    const sign = raw > 0 ? '+' : '';
    return { text: `${sign}${raw} сек.`, positive: raw > 0 };
  }

  if (PERCENT_KEYS.includes(key)) {
    return { text: formatPercentDisplay(raw), positive: isPositiveDelta(key, raw) };
  }

  const sign = raw > 0 ? '+' : '';
  return { text: `${sign}${raw}`, positive: isPositiveDelta(key, raw) };
}

function deltaClass(delta) {
  if (!delta) return '';
  if (delta.text === '0') return 'stat-same';
  return delta.positive ? 'stat-up' : 'stat-down';
}

const HIGHLIGHT_STAT_KEYS = new Set(ANALYTICS_STAT_TIERS.flatMap((t) => t.keys));

function hasKeyStatGrowth(artifact, aState) {
  const variant = aState.variant ?? 'normal';
  const targetVariant = aState.targetVariant ?? 'normal';
  const currentStats = getLevels(artifact, variant)[aState.level] ?? {};
  const targetStats = getLevels(artifact, targetVariant)[aState.targetLevel] ?? {};
  const statKeys = getAllStatKeys(artifact, currentStats, targetStats, variant, targetVariant);

  return statKeys.some((key) => {
    if (!HIGHLIGHT_STAT_KEYS.has(key)) return false;
    const delta = formatDelta(key, currentStats[key], targetStats[key]);
    return delta && delta.text !== '0';
  });
}

function levelOptions(artifact, selected, variant) {
  const min = getMinLevel(artifact, variant);
  const max = getMaxLevel(artifact, variant);
  return Object.keys(getLevels(artifact, variant)).map(Number)
    .filter((lv) => lv >= min && lv <= max)
    .map((lv) => `<option value="${lv}"${lv === selected ? ' selected' : ''}>${formatLevelLabel(artifact, lv, variant)}</option>`)
    .join('');
}

function variantOptions(artifact, selected) {
  return Object.entries(artifact.variants)
    .map(([key, v]) => `<option value="${key}"${key === selected ? ' selected' : ''}>${v.label}</option>`)
    .join('');
}

function getAllStatKeys(artifact, levelStats, targetStats, variant, targetVariant) {
  if (artifact.statKey) return [artifact.statKey];
  if (artifact.variants) {
    const keys = [];
    const add = (arr) => {
      arr.forEach((k) => {
        if (!keys.includes(k)) keys.push(k);
      });
    };
    const vDef = artifact.variants[variant];
    const tDef = artifact.variants[targetVariant];
    if (vDef?.statKeys) add(vDef.statKeys);
    else add(Object.keys(levelStats || {}));
    if (tDef?.statKeys) add(tDef.statKeys);
    else add(Object.keys(targetStats || {}));
    return keys;
  }
  const keys = new Set([...Object.keys(levelStats || {}), ...Object.keys(targetStats || {})]);
  return Object.keys(STAT_LABELS).filter((k) => keys.has(k));
}

function statRowLabel(artifact, key) {
  if (artifact.statLabel && key === artifact.statKey) return artifact.statLabel;
  return STAT_LABELS[key];
}

function formatEnhanceOddsLine(artifact) {
  return (artifact.enhanceOdds ?? [])
    .map((o) => `${o.label} ${(o.chance * 100).toFixed(0)}%`)
    .join(' · ');
}

function buildPointsCompareHtml(artifact, aState, state) {
  const level = aState.level;
  const targetLevel = aState.targetLevel;
  const currentStats = getLevels(artifact)[level] ?? {};
  const targetStats = getLevels(artifact)[targetLevel] ?? {};
  const statKeys = getAllStatKeys(artifact, currentStats, targetStats);
  const points = calcPointsNeeded(artifact, level, targetLevel);
  const tries = calcExpectedTries(points, artifact);
  const avgPts = calcExpectedPointsPerTry(artifact);
  const packs = calcClickPacksNeeded(tries, artifact);
  const costL = calcClickPackCost(tries, artifact);
  const dailyCoins = calcDailyCoinsTotal(state);
  const packSize = artifact.clickPack?.size ?? 20;

  const statRows = statKeys
    .map((key) => {
      const delta = formatDelta(key, currentStats[key], targetStats[key]);
      const deltaCell = !delta
        ? '<div class="cell">—</div>'
        : `<div class="cell ${deltaClass(delta)}">${delta.text}</div>`;
      return `
        <div class="compare-row">
          <div class="cell cell-label">${statRowLabel(artifact, key)}</div>
          <div class="cell">${formatStatValue(key, currentStats[key])}</div>
          <div class="cell cell-next">${formatStatValue(key, targetStats[key])}</div>
          ${deltaCell}
        </div>
      `;
    })
    .join('');

  const pointsText = points ? formatPoints(points) : '—';
  const triesText = tries ? `~${formatPoints(tries)}` : '—';
  const packsText = packs ? `${packs}×${packSize}` : '—';
  const costText = costL ? `${formatCoins(costL)} L` : '—';
  const daysText = formatCostDaysLabel(costL, dailyCoins);

  return `
    <div class="panel-body" data-id="${artifact.id}">
      <div class="detail-toolbar">
        <div class="ctrl-group">
          <span class="ctrl-group-label">Сейчас</span>
          <label class="ctrl">Ур. <select data-field="level">${levelOptions(artifact, level)}</select></label>
        </div>
        <div class="ctrl-group">
          <span class="ctrl-group-label">Будет</span>
          <label class="ctrl">Ур. <select data-field="targetLevel">${levelOptions(artifact, targetLevel)}</select></label>
        </div>
        <div class="points-row">
          <span class="points-stat">Очков: <strong>${pointsText}</strong></span>
          <span class="points-stat">~Кликов: <strong>${triesText}</strong></span>
          <span class="points-stat">Паков: <strong>${packsText}</strong></span>
          <span class="points-stat">Стоимость: <strong>${costText}</strong></span>
          <span class="points-stat points-days" data-points-days>${daysText}</span>
        </div>
      </div>
      <div class="enhance-odds">Шанс за клик: ${formatEnhanceOddsLine(artifact)} · ср. +${avgPts.toFixed(2)} очк.</div>
      <div class="compare">
        <div class="compare-row compare-head">
          <div class="cell cell-label">Характеристика</div>
          <div class="cell">${colHeadLabel(artifact, level)}</div>
          <div class="cell cell-next-head">${colHeadLabel(artifact, targetLevel)}</div>
          <div class="cell cell-delta-head">Прирост</div>
        </div>
        ${statRows}
      </div>
    </div>
  `;
}

function getLudkaPlan(artifact, aState, state) {
  if (!LudkaCalc.ludkaCanShowOnCompareState(state)) return null;
  if (!LudkaCalc.LUDKA_BOX_ITEM_IDS.includes(artifact.id)) return null;
  if (!LudkaCalc.ludkaItemConfigured(state.ludka, artifact.id)) return null;
  const daily = AppState.calcDailyCoinsForActiveProfile(state);
  return LudkaCalc.ludkaCalcUpgrade(artifact.id, aState.targetLevel, state.ludka, daily, {
    targetVariant: aState.targetVariant ?? 'normal',
  });
}

function ludkaHintText(plan) {
  return `Лудка ${LudkaCalc.ludkaPlanLabel(plan)} · ~${LudkaCalc.ludkaFormatNum(plan.itemsNeeded)} шт · ${LudkaCalc.ludkaFormatNum(plan.couponsNeeded)} куп. · ${LudkaCalc.ludkaFormatNum(plan.boxesNeeded)} бокс.${plan.targetQty > 1 ? ` (×${plan.targetQty} благ.)` : ''}`;
}

function ludkaCostRowHtml(artifact, aState, state, fromLabel, toLabel) {
  const plan = getLudkaPlan(artifact, aState, state);
  if (!plan) return '';
  const days = plan.days != null ? `${plan.days} дн.` : '—';
  return `
    <div class="cost-row">
      <span class="ctrl">Цена ${fromLabel}→${toLabel}
        <strong class="cost-auto" data-ludka-cost>${formatCoins(plan.costL)} L</strong>
      </span>
      <span class="cost-days" data-ludka-days>${days}</span>
    </div>
    <div class="ludka-hint-row" data-ludka-hint>${ludkaHintText(plan)}</div>`;
}

function updateLudkaCostForBody(body, artifact, aState, state) {
  const plan = getLudkaPlan(artifact, aState, state);
  const costEl = body.querySelector('[data-ludka-cost]');
  const daysEl = body.querySelector('[data-ludka-days]');
  const hintEl = body.querySelector('[data-ludka-hint]');
  if (!costEl && !hintEl) return;
  if (!plan) {
    if (hintEl) hintEl.style.display = 'none';
    return;
  }
  if (costEl) costEl.textContent = `${formatCoins(plan.costL)} L`;
  if (daysEl) daysEl.textContent = plan.days != null ? `${plan.days} дн.` : '—';
  if (hintEl) {
    hintEl.style.display = '';
    hintEl.textContent = ludkaHintText(plan);
  }
}

function updateAllLudkaCosts(state) {
  document.querySelectorAll('.panel-body').forEach((body) => {
    const artifact = findItem(body.dataset.id);
    if (!artifact) return;
    updateLudkaCostForBody(body, artifact, getArtifactState(state, artifact.id), state);
  });
  document.querySelectorAll('.artifact-panel').forEach((panel) => {
    const artifact = findItem(panel.dataset.id);
    if (artifact) updateTileCostForPanel(panel, getArtifactState(state, artifact.id), state);
  });
}

function buildCompareHtml(artifact, aState, state) {
  if (isPointsUpgrade(artifact)) return buildPointsCompareHtml(artifact, aState, state);
  const level = aState.level;
  const targetLevel = aState.targetLevel;
  const variant = aState.variant ?? 'normal';
  const targetVariant = aState.targetVariant ?? 'normal';
  const dailyCoins = calcDailyCoinsTotal(state);

  const [currentStats, targetStats] = comparableStats(
    getLevels(artifact, variant)[level] ?? {},
    getLevels(artifact, targetVariant)[targetLevel] ?? {},
  );
  const statKeys = getAllStatKeys(artifact, currentStats, targetStats, variant, targetVariant);
  const ck = costKey(level, targetLevel, hasVariants(artifact) ? variant : null, hasVariants(artifact) ? targetVariant : null);
  const cost = aState.costs[ck] || '';
  const resaleCost = aState.resaleCosts?.[ck] || '';
  const netCost = Math.max(parseFarmValue(cost) - parseFarmValue(resaleCost), 0);

  function statRow(key, label, from, to) {
    const delta = formatDelta(key, from, to);
    const deltaCell = !delta
      ? '<div class="cell">—</div>'
      : `<div class="cell ${deltaClass(delta)}">${delta.text}</div>`;
    return `
      <div class="compare-row">
        <div class="cell cell-label">${label}</div>
        <div class="cell">${formatStatValue(key, from)}</div>
        <div class="cell cell-next">${formatStatValue(key, to)}</div>
        ${deltaCell}
      </div>
    `;
  }
  const statRows = statKeys.map(key => statRow(key, STAT_LABELS[key], currentStats[key], targetStats[key])).join('');
  const baseRow = artifact.baseMDef
    ? statRow('mDef', 'Маг. Защ. (заточка)', artifact.baseMDef[level], artifact.baseMDef[targetLevel])
    : '';

  const id = artifact.id;
  const variantCtrls = hasVariants(artifact)
    ? `<label class="ctrl">Тип <select data-field="variant">${variantOptions(artifact, variant)}</select></label>`
    : '';
  const targetVariantCtrls = hasVariants(artifact)
    ? `<label class="ctrl">Тип <select data-field="targetVariant">${variantOptions(artifact, targetVariant)}</select></label>`
    : '';

  const fromLabel = formatLevelLabel(artifact, level, variant);
  const toLabel = formatLevelLabel(artifact, targetLevel, targetVariant);
  const autoCost = isRateLevelCost(artifact)
    ? calcRateLevelCost(artifact, level, targetLevel, state)
    : null;
  const ludkaPlan = getLudkaPlan(artifact, aState, state);
  const costRow = ludkaPlan
    ? ludkaCostRowHtml(artifact, aState, state, fromLabel, toLabel)
    : autoCost != null
    ? `<div class="cost-row">
          <span class="ctrl">Цена ${fromLabel}→${toLabel}
            <strong class="cost-auto" data-cost-auto>${autoCost ? `${formatCoins(autoCost)} L` : '—'}</strong>
          </span>
          <span class="cost-days" data-cost-days>${formatCostDaysLabel(autoCost, dailyCoins)}</span>
        </div>`
    : `<div class="cost-row">
          ${supportsResaleCost(id) ? `<label class="ctrl">Текущий ${fromLabel}
            <span class="cost-input-wrap">
              <input type="text" data-field="resaleCost" inputmode="decimal" placeholder="0" value="${AppState.escapeValue(resaleCost)}" />
              <span class="cost-unit">L</span>
            </span>
          </label>` : ''}
          <label class="ctrl">Цена ${fromLabel}→${toLabel}
            <span class="cost-input-wrap">
              <input type="text" data-field="cost" inputmode="decimal" placeholder="—" value="${AppState.escapeValue(cost)}" />
              <span class="cost-unit">L</span>
            </span>
          </label>
          ${supportsResaleCost(id) ? `<span class="ctrl">Итого
            <strong class="cost-auto" data-cost-net>${netCost ? `${formatCoins(netCost)} L` : '—'}</strong>
          </span>` : ''}
          <span class="cost-days" data-cost-days>${formatCostDaysLabel(supportsResaleCost(id) ? netCost : cost, dailyCoins)}</span>
        </div>`;

  return `
    <div class="panel-body" data-id="${id}">
      <div class="detail-toolbar">
        <div class="ctrl-group">
          <span class="ctrl-group-label">Сейчас</span>
          <label class="ctrl">Ур. <select data-field="level">${levelOptions(artifact, level, variant)}</select></label>
          ${variantCtrls}
        </div>
        <div class="ctrl-group">
          <span class="ctrl-group-label">Будет</span>
          <label class="ctrl">Ур. <select data-field="targetLevel">${levelOptions(artifact, targetLevel, targetVariant)}</select></label>
          ${targetVariantCtrls}
        </div>
        ${costRow}
      </div>
      <div class="compare">
        <div class="compare-row compare-head">
          <div class="cell cell-label">Характеристика</div>
          <div class="cell">${colHeadLabel(artifact, level, variant)}</div>
          <div class="cell cell-next-head">${colHeadLabel(artifact, targetLevel, targetVariant)}</div>
          <div class="cell cell-delta-head">Прирост</div>
        </div>
        ${baseRow}
        ${statRows}
      </div>
      ${artifact.note ? `<p class="equipment-note">${artifact.note}</p>` : ''}
    </div>
  `;
}

function isSpecialVariant(variant) {
  return !!variant && variant !== 'normal';
}

function getArtifactCostRaw(artifact, aState) {
  const ck = costKey(
    aState.level,
    aState.targetLevel,
    hasVariants(artifact) ? aState.variant : null,
    hasVariants(artifact) ? aState.targetVariant : null,
  );
  return aState.costs[ck] || '';
}

function getArtifactResaleCostRaw(artifact, aState) {
  const ck = costKey(
    aState.level,
    aState.targetLevel,
    hasVariants(artifact) ? aState.variant : null,
    hasVariants(artifact) ? aState.targetVariant : null,
  );
  return aState.resaleCosts?.[ck] || '';
}

function tilePointsHtml(artifact, aState, state) {
  const pts = calcPointsNeeded(artifact, aState.level, aState.targetLevel);
  if (!pts) return '';
  const tries = calcExpectedTries(pts, artifact);
  const costL = calcClickPackCost(tries, artifact);
  const days = formatCostDaysLabel(costL, calcDailyCoinsTotal(state));
  return `<span class="tile-cost">${formatCoins(costL)} L</span><span class="tile-cost-dot">·</span><span class="tile-days">~${formatPoints(tries)} кл. · ${days}</span>`;
}

function tileMetaHtml(artifact, aState, state) {
  if (isPointsUpgrade(artifact)) return tilePointsHtml(artifact, aState, state);
  return tileCostHtml(artifact, aState, state);
}

function tileCostHtml(artifact, aState, state) {
  const ludkaPlan = getLudkaPlan(artifact, aState, state);
  if (ludkaPlan) {
    const days = ludkaPlan.days != null ? `${ludkaPlan.days} дн.` : '—';
    return `<span class="tile-cost">${formatCoins(ludkaPlan.costL)} L</span><span class="tile-cost-dot">·</span><span class="tile-days">${days}</span>`;
  }
  const cost = getArtifactCostValue(artifact, aState, state);
  if (!cost) return '';
  const days = formatCostDaysLabel(cost, calcDailyCoinsTotal(state));
  return `<span class="tile-cost">${formatCoins(cost)} L</span><span class="tile-cost-dot">·</span><span class="tile-days">${days}</span>`;
}

function updateTileCostForPanel(panel, aState, state) {
  const artifact = findItem(panel.dataset.id);
  if (!artifact) return;
  const html = tileMetaHtml(artifact, aState, state);
  panel.querySelectorAll('[data-tile-cost]').forEach((el) => {
    el.innerHTML = html;
    el.hidden = !html;
  });
}

function tileUpgradeHtml(artifact, aState) {
  const variant = aState.variant ?? 'normal';
  const targetVariant = aState.targetVariant ?? 'normal';
  const from = formatLevelLabel(artifact, aState.level, variant);
  const to = formatLevelLabel(artifact, aState.targetLevel, targetVariant);
  const fromStar = isSpecialVariant(variant) ? ' <span class="panel-star">★</span>' : '';
  const toStar = isSpecialVariant(targetVariant) ? ' <span class="panel-star">★</span>' : '';
  return `${from}${fromStar}→${to}${toStar}`;
}

function equipmentControl(artifact, state, slot) {
  const selected = AppState.equippedIds(state, slot);
  const bar = document.createElement('div');
  bar.className = 'equipment-bar';
  if (selected.includes(artifact.id)) {
    bar.classList.add('is-equipped');
    bar.textContent = { symbols: '✓ Надет', rings: '✓ Надето', earrings: '✓ Надета' }[slot];
    return bar;
  }

  const replace = oldId => {
    AppState.equip(state, slot, artifact.id, oldId);
    render(state);
    document.querySelector(`.artifact-panel[data-id="${artifact.id}"] .panel-header`)?.focus({ preventScroll: true });
  };
  bar.textContent = 'В запасе';
  if (selected.length > 1) {
    const select = document.createElement('select');
    const question = slot === 'earrings' ? 'Какую серьгу снять' : 'Какое кольцо снять';
    select.setAttribute('aria-label', `${question}, чтобы надеть «${artifact.name}»?`);
    const prompt = new Option('Надеть вместо…', '', true, true);
    prompt.disabled = true;
    select.add(prompt);
    for (const id of selected) {
      const current = findItem(id);
      const level = getArtifactState(state, id).level;
      select.add(new Option(`${current.name} +${level}`, id));
    }
    select.addEventListener('change', () => replace(select.value));
    bar.append(select);
  } else {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Надеть';
    button.setAttribute('aria-label', `Надеть ${artifact.name}`);
    button.addEventListener('click', () => replace(selected[0]));
    bar.append(button);
  }
  return bar;
}

function createArtifactPanel(artifact, state, slot) {
  const aState = getArtifactState(state, artifact.id);
  const expanded = isExpanded(state, artifact.id);
  const keyStat = hasKeyStatGrowth(artifact, aState);
  const tileMeta = tileMetaHtml(artifact, aState, state);

  const panel = document.createElement('article');
  panel.className = `artifact-panel${expanded ? ' expanded' : ''}${keyStat ? ' panel-key-stat' : ''}`;
  panel.dataset.id = artifact.id;
  panel.innerHTML = `
    <button type="button" class="panel-header" aria-expanded="${expanded}">
      <span class="panel-chevron">${expanded ? '▼' : '▶'}</span>
      <img src="${artifactIcon(artifact, aState.variant)}" alt="" />
      <div class="panel-title">
        <strong>${artifact.name}</strong>
        <span class="panel-category">${artifact.category}</span>
        <span class="panel-meta">
          <span class="panel-upgrade">${tileUpgradeHtml(artifact, aState)}</span>
          <span class="panel-tile-cost" data-tile-cost>${tileMeta}</span>
        </span>
      </div>
      <span class="panel-summary">
        <span class="panel-meta">
          <span>${tileUpgradeHtml(artifact, aState)}</span>
          <span class="panel-summary-cost" data-tile-cost>${tileMeta}</span>
        </span>
      </span>
    </button>
    ${expanded ? buildCompareHtml(artifact, aState, state) : ''}
  `;
  if (slot) {
    panel.classList.toggle('in-reserve', !AppState.isEquipped(state, artifact.id));
    panel.querySelector('.panel-header').after(equipmentControl(artifact, state, slot));
  }
  return panel;
}

function render(state) {
  activeCompareState = state;
  const list = document.getElementById('artifact-list');
  list.innerHTML = '';

  getGroupedArtifacts().forEach((group, i) => {
    const section = document.createElement('section');
    section.className = `artifact-group${i === 0 ? ' artifact-group-first' : ''}`;

    if (group.title) {
      const title = document.createElement('h2');
      title.className = 'artifact-group-title';
      title.textContent = group.title;
      if (group.slot) {
        const { count, ids } = AppState.equipmentSlots[group.slot];
        const hint = document.createElement('span');
        hint.className = 'equipment-count';
        hint.textContent = `В КПД · ${count} из ${ids.length}`;
        title.append(hint);
      }
      section.appendChild(title);
    }

    const grid = document.createElement('div');
    grid.className = 'artifact-group-grid';
    group.artifacts.forEach((artifact) => {
      const panel = createArtifactPanel(artifact, state, group.slot);
      if (group.slot || group.equipment) panel.classList.add('equipment-panel');
      grid.appendChild(panel);
    });
    section.appendChild(grid);
    list.appendChild(section);
  });

  getGroupedOtherUpgrades().forEach((group) => {
    const section = document.createElement('section');
    section.className = 'artifact-group';

    const title = document.createElement('h2');
    title.className = 'artifact-group-title';
    title.textContent = group.title;
    section.appendChild(title);

    const grid = document.createElement('div');
    grid.className = 'artifact-group-grid';
    group.artifacts.forEach((artifact) => {
      grid.appendChild(createArtifactPanel(artifact, state));
    });
    section.appendChild(grid);
    list.appendChild(section);
  });

  bindEvents(state);
  updateAllCostDays(state);
  updateAllLudkaCosts(state);
}

function bindEvents(state) {
  document.querySelectorAll('.panel-header').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.closest('.artifact-panel').dataset.id;
      state.expanded[id] = !state.expanded[id];
      saveState(state);
      render(state);
    });
  });

  document.querySelectorAll('.panel-body').forEach((body) => {
    const id = body.dataset.id;
    const artifact = findItem(id);
    const aState = getArtifactState(state, id);

    body.querySelectorAll('select[data-field]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const field = sel.dataset.field;
        aState[field] = field === 'level' || field === 'targetLevel' ? Number(sel.value) : sel.value;
        if (artifact.linkedVariants && field === 'variant') {
          aState.targetVariant = sel.value;
        }
        saveState(state);
        render(state);
      });
    });

    const costInput = body.querySelector('input[data-field="cost"]');
    if (costInput && artifact && !isPointsUpgrade(artifact) && !isRateLevelCost(artifact)) {
      costInput.addEventListener('input', () => {
        const ck = costKey(
          aState.level,
          aState.targetLevel,
          hasVariants(artifact) ? aState.variant : null,
          hasVariants(artifact) ? aState.targetVariant : null,
        );
        aState.costs[ck] = costInput.value;
        saveState(state);
        if (supportsResaleCost(artifact.id)) {
          const resaleInput = body.querySelector('input[data-field="resaleCost"]');
          const resaleRaw = resaleInput ? resaleInput.value : '';
          const net = Math.max(parseFarmValue(costInput.value) - parseFarmValue(resaleRaw), 0);
          const netEl = body.querySelector('[data-cost-net]');
          if (netEl) netEl.textContent = net ? `${formatCoins(net)} L` : '—';
          updateCostDaysForBody(body, net, state);
        } else {
          updateCostDaysForBody(body, costInput.value, state);
        }
        const panel = body.closest('.artifact-panel');
        if (panel) {
          updateTileCostForPanel(panel, aState, state);
          updateLudkaCostForBody(panel.querySelector('.panel-body'), artifact, aState, state);
        }
      });
    }

    const resaleInput = body.querySelector('input[data-field="resaleCost"]');
    if (resaleInput && artifact && supportsResaleCost(artifact.id)) {
      resaleInput.addEventListener('input', () => {
        const ck = costKey(
          aState.level,
          aState.targetLevel,
          hasVariants(artifact) ? aState.variant : null,
          hasVariants(artifact) ? aState.targetVariant : null,
        );
        if (!aState.resaleCosts) aState.resaleCosts = {};
        aState.resaleCosts[ck] = resaleInput.value;
        saveState(state);
        const costInputEl = body.querySelector('input[data-field="cost"]');
        const baseCost = costInputEl ? costInputEl.value : '';
        const net = Math.max(parseFarmValue(baseCost) - parseFarmValue(resaleInput.value), 0);
        const netEl = body.querySelector('[data-cost-net]');
        if (netEl) netEl.textContent = net ? `${formatCoins(net)} L` : '—';
        updateCostDaysForBody(body, net, state);
        const panel = body.closest('.artifact-panel');
        if (panel) {
          updateTileCostForPanel(panel, aState, state);
          updateLudkaCostForBody(panel.querySelector('.panel-body'), artifact, aState, state);
        }
      });
    }
  });
}

function parseFarmValue(raw) {
  if (raw == null || raw === '') return 0;
  const n = Number(String(raw).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

function formatFarmSum(n) {
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? String(r) : String(r);
}

function formatCoins(n) {
  return Math.round(n).toLocaleString('ru-RU');
}

function convertFarmToCoins(amount, rate) {
  if (!rate) return 0;
  return (amount / 10) * rate;
}

function formatAden(n) {
  if (!n) return '—';
  return `${formatFarmSum(n)} kk аден`;
}

function formatCoinsLabel(n) {
  if (!n) return '—';
  return `${formatCoins(n)} L`;
}

const FARM_ROWS = ['main', 'twin', 'lowTwin'];

function getNetFarmHour(state, key) {
  return AppState.getNetFarmHour(state.farm, key);
}

function coinsToGiranSeals(coins) {
  if (!coins) return 0;
  return (coins * GIRAN_SEAL_RATE.seals) / GIRAN_SEAL_RATE.coins;
}

function formatGiranSeals(coins) {
  const n = coinsToGiranSeals(coins);
  if (!n) return '—';
  return `${Math.floor(n).toLocaleString('ru-RU')}`;
}

function setGiranOut(id, coins) {
  const el = document.querySelector(`[data-giran-out="${id}"]`);
  if (el) el.textContent = formatGiranSeals(coins);
}

function setFarmOut(id, text) {
  const el = document.querySelector(`[data-farm-out="${id}"]`);
  if (el) el.textContent = text;
}

function calcDailyCoinsTotal(state) {
  return AppState.calcDailyCoinsTotal(state);
}

function formatCostDaysLabel(costRaw, dailyCoins) {
  const cost = parseFarmValue(costRaw);
  if (!cost || !dailyCoins) return '—';
  return `${Math.ceil(cost / dailyCoins)} дн.`;
}

function updateCostDaysForBody(body, costRaw, state) {
  const el = body.querySelector('[data-cost-days]');
  if (el) el.textContent = formatCostDaysLabel(costRaw, calcDailyCoinsTotal(state));
}

function updateAllCostDays(state) {
  document.querySelectorAll('.panel-body').forEach((body) => {
    const id = body.dataset.id;
    const artifact = findItem(id);
    const aState = getArtifactState(state, id);

    if (artifact && isRateLevelCost(artifact)) {
      const cost = calcRateLevelCost(artifact, aState.level, aState.targetLevel, state);
      const autoEl = body.querySelector('[data-cost-auto]');
      if (autoEl) autoEl.textContent = cost ? `${formatCoins(cost)} L` : '—';
      updateCostDaysForBody(body, cost, state);
      return;
    }

    const input = body.querySelector('input[data-field="cost"]');
    if (input) {
      if (supportsResaleCost(id)) {
        const resaleInput = body.querySelector('input[data-field="resaleCost"]');
        const net = Math.max(parseFarmValue(input.value) - parseFarmValue(resaleInput?.value), 0);
        const netEl = body.querySelector('[data-cost-net]');
        if (netEl) netEl.textContent = net ? `${formatCoins(net)} L` : '—';
        updateCostDaysForBody(body, net, state);
      } else {
        updateCostDaysForBody(body, input.value, state);
      }
    }

    if (!artifact || !isPointsUpgrade(artifact)) return;
    const tries = calcExpectedTries(
      calcPointsNeeded(artifact, aState.level, aState.targetLevel),
      artifact,
    );
    const daysEl = body.querySelector('[data-points-days]');
    if (daysEl) {
      daysEl.textContent = formatCostDaysLabel(calcClickPackCost(tries, artifact), calcDailyCoinsTotal(state));
    }
  });
  document.querySelectorAll('.artifact-panel').forEach((panel) => {
    const id = panel.dataset.id;
    const artifact = findItem(id);
    if (artifact) updateTileCostForPanel(panel, getArtifactState(state, id), state);
  });
}

function updateFarmSum(state) {
  const rate = parseFarmValue(state.farm.rate);
  const totals = { hour: 0, day: 0, week: 0, month: 0 };

  FARM_ROWS.forEach((key) => {
    const row = AppState.calcCharFarmBreakdown(state.farm, key);
    setFarmOut(`${key}-hour`, formatAden(row.hour));
    setFarmOut(`${key}-day`, formatAden(row.day));
    setFarmOut(`${key}-week`, formatAden(row.week));
    setFarmOut(`${key}-month`, formatAden(row.month));
    setGiranOut(`${key}-hour`, convertFarmToCoins(row.hour, rate));
    setGiranOut(`${key}-day`, convertFarmToCoins(row.day, rate));
    setGiranOut(`${key}-week`, convertFarmToCoins(row.week, rate));
    setGiranOut(`${key}-month`, convertFarmToCoins(row.month, rate));
    totals.hour += row.hour;
    totals.day += row.day;
    totals.week += row.week;
    totals.month += row.month;
  });

  setFarmOut('total-hour', formatAden(totals.hour));
  setFarmOut('total-day', formatAden(totals.day));
  setFarmOut('total-week', formatAden(totals.week));
  setFarmOut('total-month', formatAden(totals.month));
  setGiranOut('total-hour', convertFarmToCoins(totals.hour, rate));
  setGiranOut('total-day', convertFarmToCoins(totals.day, rate));
  setGiranOut('total-week', convertFarmToCoins(totals.week, rate));
  setGiranOut('total-month', convertFarmToCoins(totals.month, rate));

  const coinsTotal = AppState.calcTotalFarmCoins(state.farm, rate);
  setFarmOut('coins-total-hour', formatCoinsLabel(coinsTotal.hour));
  setFarmOut('coins-total-day', formatCoinsLabel(coinsTotal.day));
  setFarmOut('coins-total-week', formatCoinsLabel(coinsTotal.week));
  setFarmOut('coins-total-month', formatCoinsLabel(coinsTotal.month));

  updateAllCostDays(state);
  updateAllLudkaCosts(state);
}

function syncLudkaToggleUi(state) {
  const cb = document.querySelector('[data-ludka-enabled]');
  if (cb) cb.checked = !!state.ludkaCompareEnabled;
}

let activeCompareState = null;

function bindLudkaToggle(state) {
  activeCompareState = state;
  const cb = document.querySelector('[data-ludka-enabled]');
  if (!cb) return;
  cb.checked = !!state.ludkaCompareEnabled;
  if (cb.dataset.bound) return;
  cb.dataset.bound = '1';
  cb.addEventListener('change', () => {
    const s = activeCompareState || AppState.loadState();
    s.ludkaCompareEnabled = cb.checked;
    const pid = s.activeProfile || 'main';
    if (s.profiles?.[pid]) s.profiles[pid].ludkaCompareEnabled = cb.checked;
    saveState(s);
    render(s);
  });
}

function farmPlanInput(charId, name, value, extraClass = '') {
  const cls = extraClass ? ` ${extraClass}` : '';
  return `<input type="text" class="farm-plan-input${cls}" data-farm-char="${charId}" data-farm-field="${name}" inputmode="decimal" placeholder="—" value="${AppState.escapeValue(value ?? '')}" />`;
}

function formatFarmCostOut(n) {
  if (!n) return '—';
  return Math.round(n).toLocaleString('ru-RU');
}

const FARM_PLAN_VERSION = '3';

function renderFarmPlanHtml(farm) {
  const chars = AppState.PROFILE_IDS;
  const labels = AppState.PROFILE_LABELS;
  const spots = AppState.FARM_SPOTS;
  const charHeads = chars.map((id) => (
    `<th colspan="2" class="farm-plan-char farm-plan-char--${id}">${labels[id]}</th>`
  )).join('');
  const subHeads = chars.map((id) => (
    `<th class="farm-plan-sub farm-plan-sub--${id} farm-plan-sub-aden">kk</th><th class="farm-plan-sub farm-plan-sub-hours">ч</th>`
  )).join('');
  const spotRows = spots.map((spot) => {
    const cells = chars.map((id) => {
      const row = farm.chars[id].spots[spot.id];
      const hoursCell = spot.id === 'field'
        ? `<td class="farm-plan-td"><span class="farm-plan-computed farm-plan-hours-computed" data-farm-field-hours="${id}">${AppState.calcFieldHours(farm.chars[id]) || '—'}</span></td>`
        : `<td class="farm-plan-td">${farmPlanInput(id, `spot:${spot.id}:hours`, row.hours, 'farm-plan-hours')}</td>`;
      return `<td class="farm-plan-td farm-plan-td--${id}">${farmPlanInput(id, `spot:${spot.id}:rate`, row.rate, 'farm-plan-aden')}</td>${hoursCell}`;
    }).join('');
    return `<tr><td class="farm-plan-label">${spot.label}</td>${cells}</tr>`;
  }).join('');
  const costRow = (field, label) => {
    const cells = chars.map((id) => {
      const char = farm.chars[id];
      const cost = AppState.calcFarmConsumableCost(char, field);
      const shotsType = field === 'shots' ? `
        <select class="farm-plan-shots-type" data-farm-char="${id}" data-farm-field="shotsType" aria-label="Тип сосок (${labels[id]})">
          <option value="physical">Физ ${AppState.FARM_SHOTS_UNIT_COSTS.physical}</option>
          <option value="magic">Маг ${AppState.FARM_SHOTS_UNIT_COSTS.magic}</option>
        </select>` : '';
      return `<td colspan="2" class="farm-plan-td farm-plan-td--${id} farm-plan-td-cost-wide">
        <div class="farm-plan-cost-line">
          ${shotsType}
          ${farmPlanInput(id, field, char[field], 'farm-plan-cost')}<span class="farm-plan-cost-unit">шт/ч</span>
          <span class="farm-plan-cost-out" data-farm-cost-out="${id}:${field}">${formatFarmCostOut(cost)}</span>
        </div>
      </td>`;
    }).join('');
    return `<tr class="farm-plan-cost-row"><td class="farm-plan-label">${label}</td>${cells}</tr>`;
  };
  return `
    <table class="farm-plan-table">
      <colgroup>
        <col class="farm-plan-col-label" />
        <col span="2" class="farm-plan-col-main" />
        <col span="2" class="farm-plan-col-twin" />
        <col span="2" class="farm-plan-col-lowTwin" />
      </colgroup>
      <thead>
        <tr><th class="farm-plan-corner"></th>${charHeads}</tr>
        <tr><th class="farm-plan-corner"></th>${subHeads}</tr>
      </thead>
      <tbody>
        ${spotRows}
        ${costRow('shots', 'Соски')}
        ${costRow('ore', 'Руда')}
      </tbody>
    </table>
  `;
}

function updateFarmPlanComputed(state) {
  AppState.PROFILE_IDS.forEach((id) => {
    const char = state.farm.chars[id];
    const fieldHours = AppState.calcFieldHours(char);
    const hoursEl = document.querySelector(`[data-farm-field-hours="${id}"]`);
    if (hoursEl) hoursEl.textContent = fieldHours > 0 ? String(fieldHours) : '—';

    ['shots', 'ore'].forEach((field) => {
      const cost = AppState.calcFarmConsumableCost(char, field);
      const out = document.querySelector(`[data-farm-cost-out="${id}:${field}"]`);
      if (out) out.textContent = formatFarmCostOut(cost);
    });
  });
}

function bindFarmPanel(state) {
  state.farm = AppState.normalizeFarm(state.farm);
  const wrap = document.querySelector('[data-farm-plan]');
  if (wrap && wrap.dataset.farmPlanVersion !== FARM_PLAN_VERSION) {
    wrap.dataset.farmPlanVersion = FARM_PLAN_VERSION;
    wrap.innerHTML = renderFarmPlanHtml(state.farm);
  }

  const rateInput = document.querySelector('[data-farm-rate]');
  if (rateInput) {
    rateInput.value = state.farm.rate ?? '';
    if (!rateInput.dataset.farmBound) {
      rateInput.dataset.farmBound = '1';
      rateInput.addEventListener('input', () => {
        state.farm.rate = rateInput.value;
        saveState(state);
        updateFarmPlanComputed(state);
        updateFarmSum(state);
      });
    }
  }

  document.querySelectorAll('[data-farm-plan] [data-farm-field]').forEach((input) => {
    const charId = input.dataset.farmChar;
    const field = input.dataset.farmField;
    const ch = state.farm.chars[charId];
    if (field.startsWith('spot:')) {
      const [, spotId, kind] = field.split(':');
      input.value = ch.spots[spotId]?.[kind] ?? '';
    } else {
      input.value = ch[field] ?? '';
    }
    if (input.dataset.farmBound) return;
    input.dataset.farmBound = '1';
    input.addEventListener(field === 'shotsType' ? 'change' : 'input', () => {
      const current = state.farm.chars[charId];
      if (field.startsWith('spot:')) {
        const [, spotId, kind] = field.split(':');
        current.spots[spotId][kind] = input.value;
      } else {
        current[field] = input.value;
      }
      saveState(state);
      updateFarmPlanComputed(state);
      updateFarmSum(state);
    });
  });
  updateFarmPlanComputed(state);
  updateFarmSum(state);
}

async function bootstrap() {
  try {
    const state = await AppState.bootstrapState({
      expandFirstArtifactId: ARTIFACTS.length ? getGroupedArtifacts()[0].artifacts[0].id : null,
    });

    AppState.bindProfileSwitcher((s) => {
      activeCompareState = s;
      syncLudkaToggleUi(s);
      render(s);
    });
    bindFarmPanel(state);
    bindLudkaToggle(state);
    render(state);
  } catch (err) {
    console.error('bootstrap failed', err);
    const state = AppState.loadState();
    AppState.bindProfileSwitcher((s) => {
      activeCompareState = s;
      syncLudkaToggleUi(s);
      render(s);
    });
    bindFarmPanel(state);
    bindLudkaToggle(state);
    render(state);
  }
}

bootstrap();
