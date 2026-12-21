const LUDKA_BOX_ITEM_GROUPS = [
  {
    title: 'Внутрянка',
    ids: ['hero-crown', 'phantom-mask', 'protection-cloak', 'dragon-belt', 'einhasad-pendant'],
  },
  {
    title: 'Талисманы',
    ids: ['aden-talisman', 'speed-talisman', 'authority-talisman', 'heavenly-talisman'],
  },
  {
    title: 'Агатионы',
    ids: ['dragon-egg-agathion', 'regular-agathions'],
  },
  {
    title: 'Камни в брошь',
    ids: ['opal-jewel', 'amber-jewel', 'emerald-jewel', 'aquamarine-jewel', 'ruby-jewel', 'sapphire-jewel'],
  },
];

const LUDKA_BOX_ITEM_IDS = LUDKA_BOX_ITEM_GROUPS.flatMap((g) => g.ids);

const LUDKA_AGATHION_ENCHANT_RATES = [1, 1, 1, 0.65, 0.5, 0.35, 0.24, 0.18, 0.14, 0.08];
const LUDKA_ADEN_TALISMAN_ENCHANT_RATES = [1, 0.8, 0.7, 0.6, 0.4, 0.3, 0.24, 0.16, 0.1, 0.1];
const LUDKA_AUTHORITY_TALISMAN_ENCHANT_RATES = [0.6, 0.5, 0.4, 0.35, 0.3, 0.28, 0.26, 0.24, 0.22, 0.2];
const LUDKA_SPEED_TALISMAN_ENCHANT_RATES = [0.6, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25, 0.2, 0.1, 0.05];
const LUDKA_BELT_CROWN_PHANTOM_ENCHANT_RATES = [0.6, 0.5, 0.4, 0.35, 0.3, 0.28, 0.26, 0.24, 0.22, 0.2];
const LUDKA_CLOAK_ENCHANT_RATES = [0.85, 0.8, 0.75, 0.6, 0.5, 0.4, 0.3, 0.2, 0.15, 0.07];
const LUDKA_PENDANT_COMBINE_RATES = [0.2, 0.18, 0.12, 0.09];
const LUDKA_JEWEL_COMBINE_RATES = [0.65, 0.4, 0.35, 0.3, 0.25, 0.2, 0.15];

const LUDKA_BOX_ENCHANT_CONFIG = {
  'hero-crown': { type: 'linear', rates: LUDKA_BELT_CROWN_PHANTOM_ENCHANT_RATES },
  'phantom-mask': { type: 'linear', rates: LUDKA_BELT_CROWN_PHANTOM_ENCHANT_RATES },
  'protection-cloak': { type: 'linear', rates: LUDKA_CLOAK_ENCHANT_RATES },
  'dragon-belt': { type: 'linear', rates: LUDKA_BELT_CROWN_PHANTOM_ENCHANT_RATES },
  'einhasad-pendant': { type: 'combine', rates: LUDKA_PENDANT_COMBINE_RATES, maxLevel: 5 },
  'aden-talisman': { type: 'linear', rates: LUDKA_ADEN_TALISMAN_ENCHANT_RATES },
  'authority-talisman': { type: 'linear', rates: LUDKA_AUTHORITY_TALISMAN_ENCHANT_RATES },
  'speed-talisman': { type: 'linear', rates: LUDKA_SPEED_TALISMAN_ENCHANT_RATES },
  'heavenly-talisman': { type: 'linear', rates: LUDKA_AUTHORITY_TALISMAN_ENCHANT_RATES },
  'dragon-egg-agathion': { type: 'linear', rates: LUDKA_AGATHION_ENCHANT_RATES },
  'regular-agathions': { type: 'linear', rates: LUDKA_AGATHION_ENCHANT_RATES },
};

LUDKA_BOX_ITEM_IDS.filter((id) => id.includes('-jewel')).forEach((id) => {
  LUDKA_BOX_ENCHANT_CONFIG[id] = { type: 'combine', rates: LUDKA_JEWEL_COMBINE_RATES, maxLevel: 8 };
});

const LUDKA_BOX_BATCH = 80;

function ludkaTargetQty(targetVariant) {
  return targetVariant && targetVariant !== 'normal' ? 2 : 1;
}

function ludkaPerBox(rawBatchValue) {
  return ludkaParseNum(rawBatchValue) / LUDKA_BOX_BATCH;
}

function ludkaParseNum(raw) {
  if (raw == null || raw === '') return 0;
  const n = Number(String(raw).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

function ludkaDefault() {
  return {
    enabled: false,
    boxPrice: '',
    sealsPerBox: '',
    couponsPerBox: '',
    sealsPerCoupon: '',
    items: {},
  };
}

function ludkaNormalize(raw) {
  if (!raw || typeof raw !== 'object') return ludkaDefault();
  const items = { ...(raw.items ?? {}) };
  if (raw.heroCrownCoupons && !items['hero-crown']?.coupons) {
    items['hero-crown'] = { level: items['hero-crown']?.level ?? '7', coupons: raw.heroCrownCoupons };
  }
  return {
    enabled: !!raw.enabled,
    boxPrice: raw.boxPrice ?? '',
    sealsPerBox: raw.sealsPerBox ?? '',
    couponsPerBox: raw.couponsPerBox ?? '',
    sealsPerCoupon: raw.sealsPerCoupon ?? '',
    items,
  };
}

function ludkaBoxConfigured(ludka) {
  return ludkaParseNum(ludka?.boxPrice) > 0 && ludkaParseNum(ludka?.couponsPerBox) > 0;
}

function ludkaItemConfigured(ludka, itemId) {
  const row = ludka?.items?.[itemId];
  return !!(row && ludkaParseNum(row.coupons) > 0);
}

function ludkaCouponsPerBox(ludka) {
  let total = ludkaPerBox(ludka.couponsPerBox);
  const sealsPerCoupon = ludkaParseNum(ludka.sealsPerCoupon);
  if (sealsPerCoupon > 0) {
    total += ludkaPerBox(ludka.sealsPerBox) / sealsPerCoupon;
  }
  return total;
}

function ludkaCombineSequential(n, p) {
  if (n < 2) return 0;
  return (n - 1) * p;
}

function ludkaCalcCombineExpectation(startCount, rates, maxLevel, startLevel = 0) {
  const display = new Array(11).fill(0);
  if (startLevel === 0) {
    display[0] = startCount;
    display[1] = startCount;
  } else {
    display[startLevel] = startCount;
  }
  let current = startCount;
  const firstRateIdx = Math.max(0, startLevel - 1);
  for (let i = firstRateIdx; i < rates.length; i++) {
    const col = i + 2;
    if (col > maxLevel) break;
    const promoted = ludkaCombineSequential(current, rates[i]);
    display[col] = promoted;
    current = promoted;
  }
  return display;
}

function ludkaCalcLinearExpectation(startCount, rates, startLevel = 0) {
  if (startLevel === 0) {
    const levels = [startCount];
    rates.forEach((rate) => levels.push(levels[levels.length - 1] * rate));
    return levels;
  }
  const levels = new Array(11).fill(0);
  levels[startLevel] = startCount;
  let current = startCount;
  for (let lv = startLevel; lv < 10; lv++) {
    current *= rates[lv];
    levels[lv + 1] = current;
  }
  return levels;
}

function ludkaExpectedAtLevel(config, startCount, startLevel, targetLevel) {
  if (config.type === 'combine') {
    return ludkaCalcCombineExpectation(startCount, config.rates, config.maxLevel, startLevel)[targetLevel] ?? 0;
  }
  return ludkaCalcLinearExpectation(startCount, config.rates, startLevel)[targetLevel] ?? 0;
}

function ludkaItemsNeeded(config, fromLevel, toLevel, wantQty = 1) {
  if (toLevel <= fromLevel) return wantQty;
  if (config.type === 'linear') {
    let prob = 1;
    for (let lv = fromLevel; lv < toLevel; lv++) prob *= config.rates[lv];
    if (prob <= 0) return Infinity;
    return wantQty / prob;
  }
  let lo = 1;
  let hi = 1;
  while (ludkaExpectedAtLevel(config, hi, fromLevel, toLevel) < wantQty) {
    hi *= 2;
    if (hi > 1e9) return Infinity;
  }
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (ludkaExpectedAtLevel(config, mid, fromLevel, toLevel) >= wantQty) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

function ludkaCalcDailyFarmCoins(farm) {
  const rate = ludkaParseNum(farm?.rate);
  if (!rate) return 0;
  const rows = [
    { key: 'main', extra: false },
    { key: 'twin', extra: true },
    { key: 'lowTwin', extra: true },
  ];
  return rows.reduce((sum, { key, extra }) => {
    const hour = ludkaParseNum(farm?.[key]);
    const day = hour * 24;
    let coins = (day / 10) * rate * 0.95;
    if (extra) coins *= 0.95;
    return sum + coins;
  }, 0);
}

function ludkaEnchantFactor(config, fromLevel, toLevel) {
  if (toLevel <= fromLevel) return 1;
  if (config.type === 'linear') {
    let prob = 1;
    for (let lv = fromLevel; lv < toLevel; lv++) prob *= config.rates[lv];
    return prob;
  }
  const one = ludkaItemsNeeded(config, fromLevel, toLevel, 1);
  return one > 0 && Number.isFinite(one) ? 1 / one : 0;
}

function ludkaCalcUpgrade(itemId, targetLevel, ludka, dailyL, options = {}) {
  if (!ludkaBoxConfigured(ludka) || !ludkaItemConfigured(ludka, itemId)) return null;
  const config = LUDKA_BOX_ENCHANT_CONFIG[itemId];
  if (!config) return null;

  const exchangeLevel = parseInt(ludka.items[itemId].level ?? '0', 10) || 0;
  const couponsPerItem = ludkaParseNum(ludka.items[itemId].coupons);
  const tgt = parseInt(targetLevel, 10) || 0;
  if (tgt < exchangeLevel) return null;

  const targetVariant = options.targetVariant ?? 'normal';
  const targetQty = ludkaTargetQty(targetVariant);
  const itemsPerTarget = ludkaItemsNeeded(config, exchangeLevel, tgt, 1);
  const itemsNeeded = ludkaItemsNeeded(config, exchangeLevel, tgt, targetQty);
  const couponsNeeded = itemsNeeded * couponsPerItem;
  const couponsPerBox = ludkaCouponsPerBox(ludka);
  if (couponsPerBox <= 0) return null;

  const boxesNeeded = couponsNeeded / couponsPerBox;
  const costL = boxesNeeded * ludkaParseNum(ludka.boxPrice);
  const days = dailyL > 0 ? Math.ceil(costL / dailyL) : null;
  const enchantFactor = ludkaEnchantFactor(config, exchangeLevel, tgt);

  return {
    exchangeLevel,
    targetLevel: tgt,
    targetVariant,
    targetQty,
    itemsPerTarget,
    itemsNeeded,
    couponsNeeded,
    boxesNeeded,
    costL,
    days,
    enchantFactor,
    couponsPerItem,
    couponsPerBox,
  };
}

function ludkaCanShowOnCompare(ludka) {
  return !!ludka?.enabled && ludkaBoxConfigured(ludka);
}

function ludkaCanShowOnCompareState(state) {
  const enabled = state?.ludkaCompareEnabled ?? state?.ludka?.enabled;
  return !!enabled && ludkaBoxConfigured(state?.ludka);
}

function ludkaFormatNum(n) {
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r)
    ? r.toLocaleString('ru-RU')
    : r.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function ludkaFormatL(n) {
  return `${Math.round(n).toLocaleString('ru-RU')} L`;
}

function ludkaBoxYield(ludka) {
  const seals = ludkaPerBox(ludka.sealsPerBox);
  const coupons = ludkaPerBox(ludka.couponsPerBox);
  const sealsPerCoupon = ludkaParseNum(ludka.sealsPerCoupon);
  const couponsFromSeals = sealsPerCoupon > 0 ? seals / sealsPerCoupon : 0;
  const sealsBatch = ludkaParseNum(ludka.sealsPerBox);
  const couponsBatch = ludkaParseNum(ludka.couponsPerBox);
  return {
    seals,
    coupons,
    couponsFromSeals,
    totalCoupons: coupons + couponsFromSeals,
    sealsBatch,
    couponsBatch,
  };
}

function ludkaPlanLabel(plan) {
  const star = plan.targetVariant && plan.targetVariant !== 'normal' ? '★' : '';
  const lv = `+${plan.exchangeLevel}→+${plan.targetLevel}${star}`;
  return plan.targetQty > 1 ? `${lv} (×${plan.targetQty})` : lv;
}

function ludkaPlanDetailLines(plan) {
  const lines = [];
  if (plan.exchangeLevel < plan.targetLevel) {
    const factor = plan.enchantFactor;
    const factorStr = factor > 0 && factor < 1
      ? `~${ludkaFormatNum(1 / factor)} шт на 1× +${plan.targetLevel}`
      : null;
    lines.push(factorStr
      ? `Заточка +${plan.exchangeLevel}→+${plan.targetLevel}: ${factorStr}`
      : `Заточка +${plan.exchangeLevel}→+${plan.targetLevel}`);
  } else {
    lines.push(`Обмен +${plan.exchangeLevel} без заточки`);
  }
  if (plan.targetQty > 1) {
    lines.push(`Благословенный: ${ludkaFormatNum(plan.itemsPerTarget)} × ${plan.targetQty} = ${ludkaFormatNum(plan.itemsNeeded)} шт`);
  }
  lines.push(`${ludkaFormatNum(plan.itemsNeeded)} шт × ${ludkaFormatNum(plan.couponsPerItem)} куп. = ${ludkaFormatNum(plan.couponsNeeded)} куп.`);
  lines.push(`${ludkaFormatNum(plan.couponsNeeded)} куп. ÷ ${ludkaFormatNum(plan.couponsPerBox)} куп./бокс ≈ ${ludkaFormatNum(plan.boxesNeeded)} бокс.`);
  return lines;
}

function ludkaGetArtifactTarget(state, itemId) {
  const a = state?.artifacts?.[itemId];
  return {
    targetLevel: a?.targetLevel ?? null,
    targetVariant: a?.targetVariant ?? 'normal',
  };
}

window.LudkaCalc = {
  LUDKA_BOX_BATCH,
  LUDKA_BOX_ITEM_GROUPS,
  LUDKA_BOX_ITEM_IDS,
  LUDKA_BOX_ENCHANT_CONFIG,
  ludkaDefault,
  ludkaNormalize,
  ludkaParseNum,
  ludkaPerBox,
  ludkaTargetQty,
  ludkaBoxConfigured,
  ludkaItemConfigured,
  ludkaCouponsPerBox,
  ludkaCalcUpgrade,
  ludkaCalcDailyFarmCoins,
  ludkaCanShowOnCompare,
  ludkaCanShowOnCompareState,
  ludkaFormatNum,
  ludkaFormatL,
  ludkaBoxYield,
  ludkaItemsNeeded,
  ludkaExpectedAtLevel,
  ludkaEnchantFactor,
  ludkaPlanLabel,
  ludkaPlanDetailLines,
  ludkaGetArtifactTarget,
};
