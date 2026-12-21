const AC = () => window.AnalyticsConfig;
const saveState = (state) => AppState.saveState(state);

const PERCENT_STAT_KEYS = new Set([
  'normalCritAtkPower', 'infectionChance', 'infectionResist', 'imprisonmentChance',
  'skillPower', 'pSkillPower', 'mSkillPower', 'soulshotDamage', 'pveDamageBonus', 'pvpDamageBonus',
  'weaponDamageBonus', 'expSpBonus', 'pvpDamageReceived', 'debuffResist', 'critDamageReduction',
  'damageDealt', 'pDefPct', 'mDefPct', 'pAtkPct', 'mAtkPct', 'damageReceived', 'critDamageReceived',
  'critSkillPower', 'procChance', 'paralysisResist', 'imprisonmentResist', 'sleepResist', 'holdResist',
  'shockResist', 'silenceResist', 'fearResist', 'pullResist', 'knockbackResist', 'suppressionResist',
  'pveDamageReceived', 'maxHpPct', 'maxMpPct', 'bowResist', 'weaponResist', 'critDamageChance',
  'fixedDamageReceived', 'disarmResist', 'skillCooldown', 'mpCost', 'critAtkPower', 'critSkillAtkPower',
  'mSkillCritAtkPower', 'pSkillCritAtkPower', 'healingReceived', 'critRate', 'mCritRate',
  'atkSpdPct', 'castSpdPct', 'sayhaExpBonus', 'sayhaConsumption', 'lampExpBonus', 'fortifiedBodyPct',
  'damageReflect', 'hpRecoveryBonus', 'mpRecoveryRate', 'vampiricChance', 'vampiricHeal',
]);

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

function findArtifact(id) {
  return ARTIFACTS.find((a) => a.id === id) || OTHER_UPGRADES.find((a) => a.id === id);
}

function isPointsUpgrade(artifact) {
  return artifact?.kind === 'points';
}

function isRateLevelCost(artifact) {
  return !!artifact?.levelRateMultipliers;
}

function parseFarmValue(raw) {
  if (raw == null || raw === '') return 0;
  const n = Number(String(raw).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

const FARM_ROWS = [
  { key: 'main', extraDiscount: false },
  { key: 'twin', extraDiscount: true },
  { key: 'lowTwin', extraDiscount: true },
];

function convertFarmToCoins(amount, rate) {
  if (!rate) return 0;
  return (amount / 10) * rate * 0.95;
}

function calcFarmRow(hour, rate, extraDiscount) {
  const day = hour * 24;
  let coins = convertFarmToCoins(day, rate);
  if (extraDiscount) coins *= 0.95;
  return { coins };
}

function calcDailyCoinsTotal(state) {
  return AppState.calcDailyCoinsTotal(state);
}

function formatCostDaysLabel(cost, dailyCoins) {
  if (!cost || !dailyCoins) return '—';
  return `${Math.ceil(cost / dailyCoins)} дн.`;
}

function parseCost(raw) {
  const n = Number(String(raw).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function supportsResaleCost(artifactId) {
  return RESALE_COST_ARTIFACT_IDS.has(artifactId);
}

function getArtifactLevels(artifact, variant) {
  if (artifact?.variants) return artifact.variants[variant]?.levels ?? {};
  return artifact?.levels ?? {};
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

function parseCostKey(key) {
  const variantMatch = key.match(/^([^:]+):(\d+)-([^:]+):(\d+)$/);
  if (variantMatch) {
    return {
      from: +variantMatch[2],
      to: +variantMatch[4],
      fromVariant: variantMatch[1],
      toVariant: variantMatch[3],
    };
  }
  const [from, to] = key.split('-').map(Number);
  return { from, to, fromVariant: 'normal', toVariant: 'normal' };
}

function artifactVariantLabel(variant) {
  const labels = {
    normal: 'обычн.',
    blessed: 'благ.',
    heavenly: 'небесн.',
    incredible: 'невер.',
    physical: 'физ.',
    magic: 'маг.',
  };
  return labels[variant] ?? variant;
}

function formatLevelLabel(artifact, level, variant) {
  if (isPointsUpgrade(artifact)) return `${level} ур.`;
  if (artifact?.levelLabels?.[level]) return artifact.levelLabels[level];
  if (variant && variant !== 'normal') {
    return `${artifactVariantLabel(variant)} ${level}`;
  }
  return artifact.minLevel === 0 ? `+${level}` : String(level);
}

function formatVariantSuffix(fromVariant, toVariant) {
  if (fromVariant === toVariant && fromVariant === 'normal') return '';
  if (fromVariant === toVariant) return ` (${artifactVariantLabel(fromVariant)})`;
  return ` (${artifactVariantLabel(fromVariant)}→${artifactVariantLabel(toVariant)})`;
}

const REDUCTION_STATS = new Set(['skillCooldown', 'mpCost', 'damageReceived']);

function statEffectiveDelta(key, fromVal, toVal) {
  if (REDUCTION_STATS.has(key)) return fromVal - toVal;
  return toVal - fromVal;
}

function statSortKey(key) {
  const tierIdx = ANALYTICS_STAT_TIERS.findIndex((t) => t.keys.includes(key));
  return tierIdx >= 0 ? tierIdx : 999;
}

function computeWeightedDeltas(artifact, from, to, fromVariant, toVariant, statConfig, character) {
  const [fromStats, toStats] = comparableStats(
    getArtifactLevels(artifact, fromVariant)[from] ?? {},
    getArtifactLevels(artifact, toVariant)[to] ?? {},
  );
  const displayDeltas = [];
  const deltas = [];
  let weightedScore = 0;

  const buildType = AC().getBuildType(character);
  const deltaByKey = new Map();
  const metaByKey = new Map();

  const allKeys = new Set([...Object.keys(fromStats), ...Object.keys(toStats)]);
  if (artifact.baseMDef) allKeys.add('mDef');
  for (const key of allKeys) {
    const base = key === 'mDef' ? artifact.baseMDef : null;
    const fromVal = (fromStats[key] ?? 0) + (base?.[from] ?? 0);
    const toVal = (toStats[key] ?? 0) + (base?.[to] ?? 0);
    const rawDelta = statEffectiveDelta(key, fromVal, toVal);
    if (Math.abs(rawDelta) < 1e-9) continue;
    deltaByKey.set(key, rawDelta);
    metaByKey.set(key, { fromVal, toVal });
  }

  const resolved = AC().resolveStatsForBuild(deltaByKey, buildType);
  for (const [key, rawDelta] of resolved) {
    const meta = metaByKey.get(key) ?? { fromVal: 0, toVal: 0 };
    const enabled = AC().isAnalyticsStatEnabled(statConfig, key);
    const weight = AC().getAnalyticsStatWeight(statConfig, key, character);
    displayDeltas.push({ key, delta: rawDelta, weight, fromVal: meta.fromVal, toVal: meta.toVal, enabled });
    if (!enabled) continue;
    if (!weight) continue;
    const contrib = rawDelta * weight;
    weightedScore += contrib;
    deltas.push({ key, delta: rawDelta, weight, contrib });
  }

  const sortFn = (a, b) => {
    const ta = statSortKey(a.key);
    const tb = statSortKey(b.key);
    if (ta !== tb) return ta - tb;
    return (STAT_LABELS[a.key] ?? a.key).localeCompare(STAT_LABELS[b.key] ?? b.key, 'ru');
  };
  displayDeltas.sort(sortFn);
  deltas.sort((a, b) => sortFn(a, b));

  return { deltas, displayDeltas, weightedScore };
}

function getLudkaUpgradeCost(id, aState, state) {
  if (typeof LudkaCalc === 'undefined') return 0;
  if (!LudkaCalc.ludkaCanShowOnCompareState(state)) return 0;
  if (!LudkaCalc.LUDKA_BOX_ITEM_IDS.includes(id)) return 0;
  if (!LudkaCalc.ludkaItemConfigured(state.ludka, id)) return 0;
  const to = aState.targetLevel;
  const toVariant = aState.targetVariant ?? 'normal';
  const plan = LudkaCalc.ludkaCalcUpgrade(id, to, state.ludka, 0, { targetVariant: toVariant });
  return plan?.costL > 0 ? plan.costL : 0;
}

function collectUpgradeEntries(id, aState, state) {
  const artifact = findArtifact(id);
  if (!artifact) return [];

  const entries = [];
  const seen = new Set();

  const push = (entry) => {
    const sig = `${entry.from}:${entry.to}:${entry.fromVariant}:${entry.toVariant}`;
    if (seen.has(sig)) return;
    seen.add(sig);
    entries.push(entry);
  };

  const from = aState.level;
  const to = aState.targetLevel;
  const fromVariant = aState.variant ?? 'normal';
  const toVariant = aState.targetVariant ?? 'normal';
  const hasUpgrade = to > from || fromVariant !== toVariant;

  const ludkaCost = getLudkaUpgradeCost(id, aState, state);
  if (hasUpgrade && ludkaCost > 0) {
    push({ from, to, fromVariant, toVariant, cost: ludkaCost, costKey: null, auto: true, ludka: true });
  }

  if (!ludkaCost) {
    for (const [costKey, costRaw] of Object.entries(aState.costs ?? {})) {
      const baseCost = parseCost(costRaw);
      const resaleCost = supportsResaleCost(id) ? parseCost(aState.resaleCosts?.[costKey]) : 0;
      const cost = Math.max(baseCost - resaleCost, 0);
      if (!cost) continue;
      const parsed = parseCostKey(costKey);
      push({ ...parsed, cost, costKey, auto: false });
    }

    if (to > from) {
      if (isPointsUpgrade(artifact)) {
        const points = calcPointsNeeded(artifact, from, to);
        const tries = calcExpectedTries(points, artifact);
        const cost = calcClickPackCost(tries, artifact);
        if (cost > 0) {
          push({ from, to, fromVariant: 'normal', toVariant: 'normal', cost, costKey: null, auto: true });
        }
      } else if (isRateLevelCost(artifact)) {
        const cost = calcRateLevelCost(artifact, from, to, state);
        if (cost > 0) {
          push({ from, to, fromVariant: 'normal', toVariant: 'normal', cost, costKey: null, auto: true });
        }
      }
    }
  }

  return entries;
}

function formatStatDelta(key, delta) {
  if (key === 'critRateCap') return delta > 0 ? 'Повышен предел шанса крита' : 'Снижен предел шанса крита';
  if (REDUCTION_STATS.has(key)) delta = -delta;
  const label = STAT_LABELS[key] ?? key;
  const sign = delta > 0 ? '+' : '';
  const rounded = Math.round(delta * 10) / 10;
  const value = PERCENT_STAT_KEYS.has(key) ? `${sign}${rounded}%` : `${sign}${rounded}`;
  return `${label}: ${value}`;
}

function buildEfficiencyReport(state) {
  const statConfig = state.analytics.stats;
  const character = state.analytics.character;
  const rows = [];

  for (const [id, aState] of Object.entries(state.artifacts ?? {})) {
    if (!AppState.isEquipped(state, id)) continue;
    const artifact = findArtifact(id);
    if (!artifact) continue;

    for (const entry of collectUpgradeEntries(id, aState, state)) {
      const { deltas, displayDeltas, weightedScore } = computeWeightedDeltas(
        artifact,
        entry.from,
        entry.to,
        entry.fromVariant,
        entry.toVariant,
        statConfig,
        character,
      );

      const fromLabel = formatLevelLabel(artifact, entry.from, entry.fromVariant);
      const toLabel = formatLevelLabel(artifact, entry.to, entry.toVariant);
      const variantSuffix = formatVariantSuffix(entry.fromVariant, entry.toVariant);

      rows.push({
        id,
        name: artifact.name,
        category: artifact.category,
        path: `${fromLabel}→${toLabel}${variantSuffix}`,
        cost: entry.cost,
        auto: entry.auto,
        ludka: entry.ludka,
        deltas,
        displayDeltas,
        weightedScore,
        efficiency: weightedScore / entry.cost,
        per10k: weightedScore / entry.cost * 10000,
      });
    }
  }

  rows.sort((a, b) => b.efficiency - a.efficiency);

  const seen = new Set();
  return rows.filter((row) => {
    if (seen.has(row.id)) return false;
    seen.add(row.id);
    return true;
  });
}

function formatCost(n) {
  return `${Math.round(n).toLocaleString('ru-RU')} L`;
}

function renderStatWeightInput(key, statConfig, state) {
  const row = statConfig[key] ?? { enabled: false, weight: '1' };
  const character = state.analytics.character;
  const buildType = AC().getBuildType(character);
  const auto = AC().isAutoWeights(character);
  const manualOnly = AC().isManualWeightStat(key);
  const irrelevant = !AC().isStatRelevantForBuild(key, buildType);
  const weight = AC().getAnalyticsStatWeight(statConfig, key, character);
  const display = manualOnly ? row.weight : AC().formatAnalyticsWeight(weight);
  const editable = !auto || manualOnly;
  const skipHint = irrelevant
    ? (buildType === 'magic' ? 'не для маг. билда' : 'не для физ. билда')
    : (manualOnly ? 'вес только вручную' : '');
  return `
    <label class="analytics-stat-weight-row${row.enabled ? '' : ' analytics-stat-weight-row--off'}${auto && !manualOnly ? ' analytics-stat-weight-row--auto' : ''}${irrelevant ? ' analytics-stat-weight-row--irrelevant' : ''}${manualOnly ? ' analytics-stat-weight-row--manual' : ''}"${skipHint ? ` title="${skipHint}"` : ''}>
      <span class="analytics-stat-weight-label" title="${STAT_LABELS[key] ?? key}">${STAT_LABELS[key] ?? key}</span>
      <span class="analytics-stat-weight-input-wrap">
        <span class="analytics-stat-weight-mul">×</span>
        <input type="text" data-analytics-weight="${key}" inputmode="decimal" value="${AppState.escapeValue(display)}"${editable ? '' : ' disabled'} />
      </span>
    </label>
  `;
}

function renderCharacterValuesHtml(state) {
  const character = state.analytics.character;
  if (!AC().isAutoWeights(character)) return '';

  const buildType = AC().getBuildType(character);
  const rows = AC().characterPresetsForBuild(buildType).map((key) => {
    const val = character.values?.[key] ?? '';
    return `
      <label class="analytics-char-row">
        <span class="analytics-char-label" title="${STAT_LABELS[key] ?? key}">${STAT_LABELS[key] ?? key}</span>
        <span class="analytics-char-leader" aria-hidden="true"></span>
        <input type="text" class="analytics-char-val" data-char-value="${key}" inputmode="decimal" placeholder="—" value="${AppState.escapeValue(val)}" />
      </label>
    `;
  }).join('');

  return `
    <div class="analytics-char-grid" data-char-panel>
      <div class="analytics-char-head">
        <span>Характеристика</span>
        <span class="analytics-char-head-val">%</span>
      </div>
      ${rows}
    </div>
  `;
}

function renderBuildToggleHtml(character) {
  const build = AC().getBuildType(character);
  return `
    <div class="analytics-build-toggle" role="group" aria-label="Тип билда">
      <label class="analytics-build-option${build === 'physical' ? ' is-active' : ''}">
        <input type="radio" name="analytics-build" value="physical" data-char-build${build === 'physical' ? ' checked' : ''} />
        Физ
      </label>
      <label class="analytics-build-option${build === 'magic' ? ' is-active' : ''}">
        <input type="radio" name="analytics-build" value="magic" data-char-build${build === 'magic' ? ' checked' : ''} />
        Маг
      </label>
    </div>
    <p class="analytics-build-note">Мощь, криты, атк/скор — физ или маг; «все умения» / «все криты» считаются в любом билде.</p>
  `;
}

function statWeightSortValue(statConfig, key, character) {
  return AC().getAnalyticsStatWeight(statConfig, key, character);
}

function sortStatKeysByWeight(keys, statConfig, character) {
  return [...keys].sort((a, b) => {
    const diff = statWeightSortValue(statConfig, b, character) - statWeightSortValue(statConfig, a, character);
    if (diff !== 0) return diff;
    return (STAT_LABELS[a] ?? a).localeCompare(STAT_LABELS[b] ?? b, 'ru');
  });
}

function tierTopWeight(tier, statConfig, character) {
  if (!tier.keys.length) return 0;
  return Math.max(...tier.keys.map((k) => statWeightSortValue(statConfig, k, character)));
}

function renderPrioritiesHtml(state) {
  const statConfig = state.analytics.stats;
  const character = state.analytics.character;
  const auto = AC().isAutoWeights(character);
  const tierKeys = new Set(ANALYTICS_STAT_TIERS.flatMap((t) => t.keys));
  const sortedTiers = [...ANALYTICS_STAT_TIERS]
    .map((tier) => ({
      ...tier,
      keys: sortStatKeysByWeight(tier.keys, statConfig, character),
    }))
    .sort((a, b) => tierTopWeight(b, statConfig, character) - tierTopWeight(a, statConfig, character));

  const tiers = sortedTiers.map((tier, i) => {
    const weightRows = tier.keys.map((key) => renderStatWeightInput(key, statConfig, state)).join('');
    return `
      <li class="analytics-tier-item">
        <span class="analytics-tier-rank">${i + 1}</span>
        <div class="analytics-tier-body">
          <div class="analytics-tier-title">${tier.label}</div>
          <div class="analytics-stat-weights">${weightRows}</div>
          ${tier.note ? `<p class="equipment-note">${tier.note}</p>` : ''}
        </div>
      </li>
    `;
  }).join('');

  const otherKeys = sortStatKeysByWeight(
    AC().sortedStatKeys().filter((key) => !tierKeys.has(key) && statConfig[key]?.enabled),
    statConfig,
    character,
  );
  const otherBlock = otherKeys.length
    ? `
      <div class="analytics-other-weights">
        <div class="analytics-other-weights-title">Прочие (включены)</div>
        ${otherKeys.map((key) => renderStatWeightInput(key, statConfig, state)).join('')}
      </div>
    `
    : '';

  const note = auto
    ? 'Для мощности умений, критов в процентах и PvE вес равен 1 + %/100. Веса перезарядки, СИЛ, ИНТ, атаки, защиты и группы «Благословение оружия» задаются вручную.'
    : 'Множитель для расчёта балла — вводишь руками. Включение статов — галочками ниже.';

  return `
    <section class="analytics-priorities" data-analytics-weights>
      <h2 class="analytics-priorities-title">Веса характеристик</h2>
      ${renderBuildToggleHtml(character)}
      <label class="analytics-char-toggle">
        <input type="checkbox" data-char-auto-weights${auto ? ' checked' : ''} />
        Считать веса с персонажа
      </label>
      ${renderCharacterValuesHtml(state)}
      <p class="analytics-priorities-note">${note}</p>
      <ol class="analytics-tier-list">${tiers}</ol>
      ${otherBlock}
      <p class="analytics-hint">КПД = сумма (прирост × вес) на 10&nbsp;000&nbsp;L ÷ цена.</p>
    </section>
  `;
}

function renderCalcExampleHtml(state) {
  const statConfig = state.analytics.stats;
  const character = state.analytics.character;
  const skillDelta = 2;
  const w0 = AC().getAnalyticsStatWeight(statConfig, 'skillPower', character) || 1;
  const cost = 65000;
  const score = skillDelta * w0;
  const kpd = score / cost * 10000;

  return `
    <section class="analytics-example">
      <h2 class="analytics-priorities-title">Пример расчёта</h2>
      <p class="analytics-example-item"><strong>Перчатки Безмолвия</strong> +6→+7 · 65&nbsp;000&nbsp;L</p>
      <ol class="analytics-example-steps">
        <li>Мощность <span class="analytics-example-val">+2%</span> → ×${w0} = <span class="analytics-example-val">${(Math.round(score * 10) / 10).toLocaleString('ru-RU')}</span></li>
        <li>Балл = <span class="analytics-example-val">${score}</span></li>
        <li>КПД = ${score} ÷ ${cost.toLocaleString('ru-RU')} × 10&nbsp;000 = <span class="analytics-example-result">${kpd.toFixed(3)}</span></li>
      </ol>
    </section>
  `;
}

function renderAllStatsHtml(statConfig) {
  const items = AC().sortedStatKeys().map((key) => {
    const checked = statConfig[key]?.enabled ? ' checked' : '';
    return `
      <label class="analytics-stat-pick">
        <input type="checkbox" data-analytics-enabled="${key}"${checked} />
        <span>${STAT_LABELS[key] ?? key}</span>
      </label>
    `;
  }).join('');

  return `
    <section class="analytics-stat-picks">
      <h2 class="analytics-priorities-title">Приоритетные характеристики</h2>
      <p class="analytics-priorities-note">Отмеченные участвуют в КПД. Остальные — в «Без приоритетных статов».</p>
      <div class="analytics-stat-picks-list">${items}</div>
    </section>
  `;
}

function wrapAnalyticsLayout(contentHtml, state) {
  return `
    <div class="analytics-layout">
      <div class="analytics-content">${contentHtml}</div>
      <aside class="analytics-sidebar">
        ${renderPrioritiesHtml(state)}
        ${renderCalcExampleHtml(state)}
        ${renderAllStatsHtml(state.analytics.stats)}
      </aside>
    </div>
  `;
}

function renderEfficiencyTable(rows, container, state) {
  const statConfig = state.analytics.stats;

  if (!rows.length) {
    container.innerHTML = wrapAnalyticsLayout('<p class="analytics-empty">Нет апгрейдов с ценой.</p>', state);
    bindAnalyticsSidebar(state, container);
    return;
  }

  const dailyCoins = calcDailyCoinsTotal(state);
  const withGain = rows.filter((r) => r.weightedScore > 0);
  const noGain = rows.filter((r) => r.weightedScore <= 0);

  const renderRow = (row, rank) => {
    const gainText = row.displayDeltas
      .filter((d) => d.enabled)
      .map((d) => formatStatDelta(d.key, d.delta))
      .join(', ');
    const rankClass = rank <= 3 ? ` analytics-rank-${rank}` : '';
    const autoTag = row.ludka ? ' · лудка' : row.auto ? ' · автоцена' : '';
    const daysText = formatCostDaysLabel(row.cost, dailyCoins);
    return `
      <tr class="${rankClass}">
        <td class="analytics-rank">${rank}</td>
        <td class="analytics-item">
          <div class="analytics-name">${row.name}</div>
          <div class="analytics-meta">${row.category} · ${row.path}${autoTag}</div>
        </td>
        <td class="analytics-cost">${formatCost(row.cost)}<span class="analytics-cost-days">${daysText}</span></td>
        <td class="analytics-gain">${gainText || '—'}</td>
        <td class="analytics-kpd" title="взвешенный прирост на 10 000 L">${row.per10k.toFixed(3)}</td>
      </tr>
    `;
  };

  let contentHtml = `
    <table class="analytics-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Предмет</th>
          <th>Цена</th>
          <th>Прирост</th>
          <th>КПД</th>
        </tr>
      </thead>
      <tbody>
        ${withGain.map((r, i) => renderRow(r, i + 1)).join('')}
      </tbody>
    </table>
  `;

  if (noGain.length) {
    contentHtml += `
      <h2 class="analytics-subtitle">Без приоритетных статов</h2>
      <table class="analytics-table analytics-table-muted">
        <tbody>
          ${noGain.map((r) => renderRow(r, '—')).join('')}
        </tbody>
      </table>
    `;
  }

  container.innerHTML = wrapAnalyticsLayout(contentHtml, state);
  bindAnalyticsSidebar(state, container);
}

let analyticsRefreshTimer = null;

function scheduleAnalyticsRefresh(state, container, delay = 450) {
  clearTimeout(analyticsRefreshTimer);
  analyticsRefreshTimer = setTimeout(() => refreshAnalytics(state, container), delay);
}

function updateAutoWeightLabels(container, state) {
  const character = state.analytics.character;
  if (!AC().isAutoWeights(character)) return;
  const statConfig = state.analytics.stats;
  container.querySelectorAll('input[data-analytics-weight]').forEach((input) => {
    const key = input.dataset.analyticsWeight;
    if (AC().isManualWeightStat(key) || !input.disabled) return;
    const w = AC().getAnalyticsStatWeight(statConfig, key, character);
    input.value = AC().formatAnalyticsWeight(w);
  });

  const w0 = AC().getAnalyticsStatWeight(statConfig, 'skillPower', character) || 1;
  const score = 2 * w0;
  const kpd = score / 65000 * 10000;
  const vals = container.querySelectorAll('.analytics-example-steps .analytics-example-val');
  if (vals[1]) vals[1].textContent = (Math.round(score * 10) / 10).toLocaleString('ru-RU');
  const kpdEl = container.querySelector('.analytics-example-result');
  if (kpdEl) kpdEl.textContent = kpd.toFixed(3);
}

function refreshAnalytics(state, container) {
  renderEfficiencyTable(buildEfficiencyReport(state), container, state);
}

function bindAnalyticsSidebar(state, container) {
  const char = state.analytics.character;

  container.querySelectorAll('[data-char-build]').forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      char.buildType = input.value;
      saveState(state);
      refreshAnalytics(state, container);
    });
  });

  const autoCb = container.querySelector('[data-char-auto-weights]');
  if (autoCb) {
    autoCb.addEventListener('change', () => {
      if (!autoCb.checked && char.weightMode === 'auto') {
        char.weightMode = 'manual';
        AC().restoreManualWeights(state.analytics.stats, char);
      } else if (autoCb.checked && char.weightMode !== 'auto') {
        AC().snapshotManualWeights(state.analytics.stats, char);
        char.weightMode = 'auto';
      }
      saveState(state);
      refreshAnalytics(state, container);
    });
  }

  container.querySelectorAll('[data-char-value]').forEach((input) => {
    input.addEventListener('input', () => {
      const key = input.dataset.charValue;
      if (!char.values) char.values = {};
      char.values[key] = input.value;
      updateAutoWeightLabels(container, state);
      saveState(state);
      scheduleAnalyticsRefresh(state, container);
    });
  });

  container.querySelectorAll('input[data-analytics-weight]').forEach((input) => {
    input.addEventListener('input', () => {
      const key = input.dataset.analyticsWeight;
      if (!state.analytics.stats[key]) state.analytics.stats[key] = { enabled: false, weight: '1' };
      AC().setManualWeight(state.analytics.stats, char, key, input.value);
      saveState(state);
      scheduleAnalyticsRefresh(state, container);
    });
  });

  container.querySelectorAll('input[data-analytics-enabled]').forEach((input) => {
    input.addEventListener('change', () => {
      const key = input.dataset.analyticsEnabled;
      if (!state.analytics.stats[key]) state.analytics.stats[key] = { enabled: false, weight: '1' };
      state.analytics.stats[key].enabled = input.checked;
      saveState(state);
      refreshAnalytics(state, container);
    });
  });
}

async function initAnalytics() {
  const container = document.getElementById('analytics-root');
  if (!container) return;

  const state = await AppState.bootstrapState();
  AppState.bindProfileSwitcher((s) => {
    AC().normalizeAnalyticsState(s);
    if (typeof LudkaCalc !== 'undefined' && s.ludka) {
      s.ludka = LudkaCalc.ludkaNormalize(s.ludka);
    }
    renderEfficiencyTable(buildEfficiencyReport(s), container, s);
  });

  AC().normalizeAnalyticsState(state);
  if (typeof LudkaCalc !== 'undefined' && state.ludka) {
    state.ludka = LudkaCalc.ludkaNormalize(state.ludka);
  }
  renderEfficiencyTable(buildEfficiencyReport(state), container, state);
}

initAnalytics();
