const saveState = (state) => AppState.saveState(state);

const BOX_ITEM_GROUPS = [
  {
    title: 'Внутрянка',
    ids: ['hero-crown', 'phantom-mask', 'dragon-belt', 'protection-cloak', 'einhasad-pendant'],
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

const BOX_ITEM_CUSTOM = {
  'regular-agathions': {
    name: 'Обычные агатионы',
    shortName: 'Обычные агатионы',
    icon: 'assets/ignis-agathion.png',
  },
};

const LEGACY_AGATHION_IDS = ['ignis-agathion', 'nebula-agathion', 'procella-agathion', 'petram-agathion', 'joy-agathion'];

const AGATHION_ENCHANT_RATES = [1, 1, 1, 0.65, 0.5, 0.35, 0.24, 0.18, 0.14, 0.08];
const ADEN_TALISMAN_ENCHANT_RATES = [1, 0.8, 0.7, 0.6, 0.4, 0.3, 0.24, 0.16, 0.1, 0.1];
const AUTHORITY_TALISMAN_ENCHANT_RATES = [0.6, 0.5, 0.4, 0.35, 0.3, 0.28, 0.26, 0.24, 0.22, 0.2];
const SPEED_TALISMAN_ENCHANT_RATES = [0.6, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25, 0.2, 0.1, 0.05];
const BELT_CROWN_PHANTOM_ENCHANT_RATES = [0.6, 0.5, 0.4, 0.35, 0.3, 0.28, 0.26, 0.24, 0.22, 0.2];
const CLOAK_ENCHANT_RATES = [0.85, 0.8, 0.75, 0.6, 0.5, 0.4, 0.3, 0.2, 0.15, 0.07];
const PENDANT_COMBINE_RATES = [0.2, 0.18, 0.12, 0.09];
const JEWEL_COMBINE_RATES = [0.65, 0.4, 0.35, 0.3, 0.25, 0.2, 0.15];

const JEWEL_IDS = [
  'opal-jewel', 'amber-jewel', 'emerald-jewel',
  'aquamarine-jewel', 'ruby-jewel', 'sapphire-jewel',
];

const BOX_ENCHANT_CONFIG = {
  'hero-crown': { type: 'linear', rates: BELT_CROWN_PHANTOM_ENCHANT_RATES },
  'phantom-mask': { type: 'linear', rates: BELT_CROWN_PHANTOM_ENCHANT_RATES },
  'protection-cloak': { type: 'linear', rates: CLOAK_ENCHANT_RATES },
  'dragon-belt': { type: 'linear', rates: BELT_CROWN_PHANTOM_ENCHANT_RATES },
  'einhasad-pendant': { type: 'combine', rates: PENDANT_COMBINE_RATES, maxLevel: 5 },
  'aden-talisman': { type: 'linear', rates: ADEN_TALISMAN_ENCHANT_RATES },
  'authority-talisman': { type: 'linear', rates: AUTHORITY_TALISMAN_ENCHANT_RATES },
  'speed-talisman': { type: 'linear', rates: SPEED_TALISMAN_ENCHANT_RATES },
  'heavenly-talisman': { type: 'linear', rates: AUTHORITY_TALISMAN_ENCHANT_RATES },
  'dragon-egg-agathion': { type: 'linear', rates: AGATHION_ENCHANT_RATES },
  'regular-agathions': { type: 'linear', rates: AGATHION_ENCHANT_RATES },
};

JEWEL_IDS.forEach((id) => {
  BOX_ENCHANT_CONFIG[id] = { type: 'combine', rates: JEWEL_COMBINE_RATES, maxLevel: 8 };
});

function findArtifact(id) {
  return ARTIFACTS.find((a) => a.id === id);
}

function resolveBoxItem(id) {
  const art = findArtifact(id);
  if (art) {
    return {
      id,
      name: art.name,
      shortName: art.shortName || art.name,
      icon: art.icon,
    };
  }
  const custom = BOX_ITEM_CUSTOM[id];
  if (custom) return { id, ...custom };
  return null;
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

function parseNum(raw) {
  if (raw == null || raw === '') return 0;
  const n = Number(String(raw).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

function formatExpect(n) {
  if (n == null || !Number.isFinite(n)) return '—';
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r)
    ? r.toLocaleString('ru-RU')
    : r.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function getItemMaxLevel(id) {
  const config = BOX_ENCHANT_CONFIG[id];
  if (!config) return 10;
  if (config.type === 'combine') return config.maxLevel;
  return 10;
}

function calcEnchantExpectation(startCount, rates, startLevel = 0) {
  if (startLevel === 0) {
    const levels = [startCount];
    rates.forEach((rate) => {
      levels.push(levels[levels.length - 1] * rate);
    });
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

// Последовательный синтез: 1-я попытка 2 шт, дальше carry + 1 новая → (n−1) попыток
function combineSequentialExpected(n, p) {
  if (n < 2) return 0;
  return (n - 1) * p;
}

function calcCombineExpectation(startCount, rates, maxLevel, startLevel = 0) {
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
    const promoted = combineSequentialExpected(current, rates[i]);
    display[col] = promoted;
    current = promoted;
  }

  return display;
}

function calcItemEnchantLevels(startCount, config, startLevel = 0) {
  if (config.type === 'combine') {
    return calcCombineExpectation(startCount, config.rates, config.maxLevel, startLevel);
  }
  return calcEnchantExpectation(startCount, config.rates, startLevel);
}

function findLastLevelAtLeastOne(levels) {
  let last = -1;
  levels.forEach((n, i) => {
    if (n >= 1) last = i;
  });
  return last;
}

function parseItemLevel(raw, maxLevel) {
  const n = parseInt(String(raw ?? '0'), 10);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, maxLevel);
}

function renderLevelOptions(id, selected) {
  const max = getItemMaxLevel(id);
  const sel = parseItemLevel(selected, max);
  return Array.from({ length: max + 1 }, (_, i) => (
    `<option value="${i}"${i === sel ? ' selected' : ''}>+${i}</option>`
  )).join('');
}

function parseItemCount(raw) {
  const n = parseNum(raw);
  return n > 0 ? n : null;
}

function formatRate(rate) {
  if (rate == null) return '—';
  const pct = rate * 100;
  if (Number.isInteger(pct)) return `${pct}%`;
  return `${pct.toLocaleString('ru-RU', { maximumFractionDigits: 1 })}%`;
}

function getColumnRate(config, col) {
  if (!config) return null;
  if (config.type === 'combine') {
    if (col < 2 || col > config.maxLevel) return null;
    return config.rates[col - 2] ?? null;
  }
  if (col === 0) return null;
  return config.rates[col - 1] ?? null;
}

function rateSignature(config) {
  if (!config) return '';
  return `${config.type}:${config.maxLevel ?? 10}:${config.rates.join(',')}`;
}

function renderRatesHeadRow(config, rowClass = 'boxes-items-rates-head') {
  const levels = Array.from({ length: 11 }, (_, i) => {
    const rate = getColumnRate(config, i);
    return `<th class="boxes-items-head-rate boxes-col-lv">${formatRate(rate)}</th>`;
  }).join('');
  return `
    <tr class="${rowClass}">
      <th colspan="2" class="boxes-items-head-item boxes-rates-label">шанс</th>
      <th class="boxes-col-count"></th>
      ${levels}
    </tr>
  `;
}

function renderBoxItemsHeadRow(tag = 'th', rowClass = '') {
  const levels = Array.from({ length: 11 }, (_, i) => (
    `<${tag} class="boxes-items-head-lv boxes-col-lv">${i}</${tag}>`
  )).join('');
  const classAttr = rowClass ? ` class="${rowClass}"` : '';
  return `
    <tr${classAttr}>
      <${tag} colspan="2" class="boxes-items-head-item"></${tag}>
      <${tag} class="boxes-items-head-count boxes-col-count">шт · +</${tag}>
      ${levels}
    </tr>
  `;
}

function renderEnchantCells(id) {
  return Array.from({ length: 11 }, (_, lv) => (
    `<td class="boxes-item-enchant boxes-col-lv" data-enchant-cell="${id}:${lv}">—</td>`
  )).join('');
}

function renderGroupSection(group, boxItems, boxItemLevels) {
  const sigs = group.ids.map((id) => rateSignature(BOX_ENCHANT_CONFIG[id]));
  const allSame = sigs.length > 0 && sigs.every((s) => s === sigs[0]);

  let lastSig = null;
  let html = `
    <tr class="boxes-items-group-row">
      <td colspan="14" class="boxes-items-group-title">${group.title}</td>
    </tr>
  `;

  if (allSame) {
    html += renderRatesHeadRow(BOX_ENCHANT_CONFIG[group.ids[0]]);
    lastSig = sigs[0];
  }

  group.ids.forEach((id) => {
    const item = resolveBoxItem(id);
    if (!item) return;
    const config = BOX_ENCHANT_CONFIG[id];
    const sig = rateSignature(config);
    if (!allSame && sig !== lastSig) {
      html += renderRatesHeadRow(config);
    }
    lastSig = sig;

    const val = boxItems[id] ?? '';
    const level = boxItemLevels[id] ?? 0;
    const label = item.shortName || item.name;
    html += `
      <tr class="boxes-item-row" data-box-item-row="${id}">
        <td class="boxes-item-icon-cell"><img src="${item.icon}" alt="" class="boxes-item-icon" /></td>
        <td class="boxes-item-name" title="${item.name}">${label}</td>
        <td class="boxes-item-count-cell boxes-col-count">
          <div class="boxes-item-start-controls">
            <label class="boxes-item-count-input">
              <input type="text" data-box-item="${id}" inputmode="decimal" placeholder="—" value="${AppState.escapeValue(val)}" />
            </label>
            <select class="boxes-item-level-select" data-box-item-level="${id}" title="Текущий уровень заточки">
              ${renderLevelOptions(id, level)}
            </select>
          </div>
        </td>
        ${renderEnchantCells(id)}
      </tr>
    `;
  });

  return html;
}

function renderBoxItemsHtml(state) {
  const boxItems = state.boxItems || {};
  const boxItemLevels = state.boxItemLevels || {};
  const groupsHtml = BOX_ITEM_GROUPS.map((group) => renderGroupSection(group, boxItems, boxItemLevels)).join('');

  return `
    <div class="boxes-items-wrap">
      <table class="boxes-items-table">
        <thead>
          ${renderBoxItemsHeadRow('th')}
        </thead>
        <tbody>${groupsHtml}</tbody>
        <tfoot>
          ${renderBoxItemsHeadRow('th')}
        </tfoot>
      </table>
    </div>
  `;
}

function renderBoxesPage(state, container) {
  container.innerHTML = `
    <section class="boxes-items-panel">
      <p class="boxes-note">Кол-во предметов и мат. ожидание заточки по уровням.</p>
      ${renderBoxItemsHtml(state)}
    </section>
  `;

  const updateAll = () => {
    Object.keys(BOX_ENCHANT_CONFIG).forEach((id) => {
      const startCount = parseItemCount(state.boxItems?.[id]);
      const maxLevel = getItemMaxLevel(id);
      const startLevel = parseItemLevel(state.boxItemLevels?.[id], maxLevel);
      const config = BOX_ENCHANT_CONFIG[id];
      const levels = startCount != null ? calcItemEnchantLevels(startCount, config, startLevel) : null;
      const lastLv = levels ? findLastLevelAtLeastOne(levels) : -1;
      for (let lv = 0; lv <= 10; lv++) {
        const cell = container.querySelector(`[data-enchant-cell="${id}:${lv}"]`);
        if (!cell) continue;
        cell.classList.remove('boxes-item-enchant-active', 'boxes-item-milestone', 'boxes-item-enchant-start');
        const overMax = config.type === 'combine' && lv > config.maxLevel;
        if (levels == null || overMax) {
          cell.textContent = '—';
        } else {
          cell.textContent = formatExpect(levels[lv]);
          if (lv === startLevel && startCount != null) {
            cell.classList.add('boxes-item-enchant-start');
          }
          if (lv === lastLv) {
            cell.classList.add('boxes-item-milestone');
          } else if (levels[lv] > 0) {
            cell.classList.add('boxes-item-enchant-active');
          }
        }
      }
    });
  };

  container.querySelectorAll('input[data-box-item]').forEach((input) => {
    input.addEventListener('input', () => {
      const id = input.dataset.boxItem;
      if (!state.boxItems) state.boxItems = {};
      state.boxItems[id] = input.value;
      saveState(state);
      updateAll();
    });
  });

  container.querySelectorAll('select[data-box-item-level]').forEach((select) => {
    select.addEventListener('change', () => {
      const id = select.dataset.boxItemLevel;
      if (!state.boxItemLevels) state.boxItemLevels = {};
      state.boxItemLevels[id] = select.value;
      saveState(state);
      updateAll();
    });
  });

  updateAll();
}

async function initBoxes() {
  const container = document.getElementById('boxes-root');
  if (!container) return;

  const state = await AppState.bootstrapState();
  renderBoxesPage(state, container);
}

initBoxes();
