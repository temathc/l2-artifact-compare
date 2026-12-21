const LC = () => window.LudkaCalc;
const saveState = (state) => AppState.saveState(state);

function resolveLudkaItem(id) {
  const art = typeof ARTIFACTS !== 'undefined' ? ARTIFACTS.find((a) => a.id === id) : null;
  if (art) {
    return { id, name: art.name, shortName: art.shortName || art.name, icon: art.icon };
  }
  if (id === 'regular-agathions') {
    return { id, name: 'Обычные агатионы', shortName: 'Обычные агатионы', icon: 'assets/ignis-agathion.png' };
  }
  return { id, name: id, shortName: id, icon: '' };
}

function formatTargetLabel(id, targetLevel, targetVariant) {
  if (targetLevel == null) return '—';
  const art = typeof ARTIFACTS !== 'undefined' ? ARTIFACTS.find((a) => a.id === id) : null;
  const star = targetVariant && targetVariant !== 'normal' ? '★' : '';
  if (art?.variants?.[targetVariant]) {
    const min = art.variants[targetVariant].minLevel ?? 0;
    const lv = min === 0 ? `+${targetLevel}` : `${targetLevel}`;
    return `${lv}${star}`;
  }
  return `+${targetLevel}${star}`;
}

function ludkaItemLevelOptions(id, selected) {
  const config = LC().LUDKA_BOX_ENCHANT_CONFIG[id];
  const max = config?.type === 'combine' ? config.maxLevel : 10;
  const sel = parseInt(selected ?? '0', 10) || 0;
  return Array.from({ length: max + 1 }, (_, i) => (
    `<option value="${i}"${i === sel ? ' selected' : ''}>+${i}</option>`
  )).join('');
}

function renderItemPlan(state, id) {
  const ludka = state.ludka;
  if (!LC().ludkaItemConfigured(ludka, id) || !LC().ludkaBoxConfigured(ludka)) {
    return { result: '—', detail: '' };
  }
  const { targetLevel, targetVariant } = LC().ludkaGetArtifactTarget(state, id);
  if (targetLevel == null) {
    return { result: '—', detail: '<span class="ludka-detail-muted">Цель — на вкладке «Сравнение»</span>' };
  }
  const daily = AppState.calcDailyCoinsForActiveProfile(state);
  const plan = LC().ludkaCalcUpgrade(id, targetLevel, ludka, daily, { targetVariant });
  if (!plan) {
    return { result: '—', detail: '<span class="ludka-detail-muted">Цель ниже уровня обмена</span>' };
  }
  const days = plan.days != null ? `${plan.days} дн.` : '—';
  return {
    result: `<span class="tile-cost">${LC().ludkaFormatL(plan.costL)}</span><span class="tile-cost-dot">·</span><span class="tile-days">${days}</span>`,
    detail: `
      <div class="ludka-detail-head">Цель: ${formatTargetLabel(id, targetLevel, targetVariant)} · ${LC().ludkaPlanLabel(plan)}</div>
      ${LC().ludkaPlanDetailLines(plan).map((t) => `<div class="ludka-detail-line">${t}</div>`).join('')}
    `,
  };
}

function renderItemsTable(state) {
  const ludka = state.ludka;
  const items = ludka.items || {};
  return LC().LUDKA_BOX_ITEM_GROUPS.map((group) => {
    const rows = group.ids.map((id) => {
      const item = resolveLudkaItem(id);
      const row = items[id] || {};
      const level = row.level ?? '';
      const coupons = row.coupons ?? '';
      const plan = renderItemPlan(state, id);
      const hasDetail = !!plan.detail;
      return `
        <tr class="ludka-item-row" data-ludka-item-row="${id}">
          <td class="ludka-item-icon-cell">${item.icon ? `<img src="${item.icon}" alt="" class="ludka-item-icon" />` : ''}</td>
          <td class="ludka-item-name" title="${item.name}">${item.shortName || item.name}</td>
          <td class="ludka-item-lv-cell">
            <select data-ludka-item-level="${id}">${ludkaItemLevelOptions(id, level)}</select>
          </td>
          <td class="ludka-item-coupons-cell">
            <input type="text" data-ludka-item-coupons="${id}" inputmode="decimal" placeholder="—" value="${AppState.escapeValue(coupons)}" />
          </td>
          <td class="ludka-item-target-cell" data-ludka-target="${id}">${formatTargetLabel(id, LC().ludkaGetArtifactTarget(state, id).targetLevel, LC().ludkaGetArtifactTarget(state, id).targetVariant)}</td>
          <td class="ludka-item-result-cell" data-ludka-result="${id}">${plan.result}</td>
        </tr>
        <tr class="ludka-item-detail-row${hasDetail ? '' : ' ludka-item-detail-row--empty'}" data-ludka-detail-row="${id}">
          <td colspan="6" data-ludka-detail="${id}">${plan.detail}</td>
        </tr>
      `;
    }).join('');
    return `
      <tr class="ludka-items-group-row"><td colspan="6" class="ludka-items-group-title">${group.title}</td></tr>
      ${rows}
    `;
  }).join('');
}

function updateItemPlans(state, container) {
  LC().LUDKA_BOX_ITEM_IDS.forEach((id) => {
    const plan = renderItemPlan(state, id);
    const targetEl = container.querySelector(`[data-ludka-target="${id}"]`);
    const resultEl = container.querySelector(`[data-ludka-result="${id}"]`);
    const detailEl = container.querySelector(`[data-ludka-detail="${id}"]`);
    const detailRow = container.querySelector(`[data-ludka-detail-row="${id}"]`);
    const { targetLevel, targetVariant } = LC().ludkaGetArtifactTarget(state, id);
    if (targetEl) targetEl.textContent = formatTargetLabel(id, targetLevel, targetVariant);
    if (resultEl) resultEl.innerHTML = plan.result;
    if (detailEl) detailEl.innerHTML = plan.detail;
    if (detailRow) detailRow.classList.toggle('ludka-item-detail-row--empty', !plan.detail);
  });
}

function renderPlan(state, container) {
  const ludka = state.ludka;
  const batch = LC().LUDKA_BOX_BATCH;

  container.innerHTML = `
    <div class="giant-layout">
      <section class="giant-panel">
        <p class="giant-note">Настройки для расчёта на странице «Сравнение» (если включена галочка «Лудка»). Цель берётся с вкладки сравнения.</p>

        <h2 class="giant-section-title">Бокс</h2>
        <label class="giant-field">
          <span>Цена бокса</span>
          <span class="giant-input-wrap">
            <input type="text" data-ludka-field="boxPrice" inputmode="decimal" placeholder="100" value="${AppState.escapeValue(ludka.boxPrice)}" />
            <span class="giant-unit">L</span>
          </span>
        </label>
        <label class="giant-field">
          <span>Печатей за ${batch} бокс.</span>
          <span class="giant-input-wrap">
            <input type="text" data-ludka-field="sealsPerBox" inputmode="decimal" placeholder="150" value="${AppState.escapeValue(ludka.sealsPerBox)}" />
            <span class="giant-unit">шт</span>
          </span>
        </label>
        <label class="giant-field">
          <span>Купонов за ${batch} бокс.</span>
          <span class="giant-input-wrap">
            <input type="text" data-ludka-field="couponsPerBox" inputmode="decimal" placeholder="20" value="${AppState.escapeValue(ludka.couponsPerBox)}" />
            <span class="giant-unit">шт</span>
          </span>
        </label>
        <label class="giant-field">
          <span>Печатей за 1 купон</span>
          <span class="giant-input-wrap">
            <input type="text" data-ludka-field="sealsPerCoupon" inputmode="decimal" placeholder="10" value="${AppState.escapeValue(ludka.sealsPerCoupon)}" />
            <span class="giant-unit">шт</span>
          </span>
        </label>

        <div class="giant-summary" data-ludka-yield></div>
      </section>

      <div class="giant-content">
        <section class="giant-block">
          <h2 class="giant-section-title">Обмен купонов на предметы</h2>
          <div class="ludka-items-wrap">
            <table class="ludka-items-table">
              <thead>
                <tr>
                  <th colspan="2">Предмет</th>
                  <th>Обмен</th>
                  <th>Купонов</th>
                  <th>Цель</th>
                  <th>L / дн.</th>
                </tr>
              </thead>
              <tbody>${renderItemsTable(state)}</tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  `;

  const updateYield = () => {
    const yieldEl = container.querySelector('[data-ludka-yield]');
    const y = LC().ludkaBoxYield(state.ludka);
    if (!LC().ludkaBoxConfigured(state.ludka)) {
      yieldEl.innerHTML = '<p class="giant-empty">Укажи цену бокса и купоны за 80 боксов.</p>';
      return;
    }
    const sealsBatchLine = y.sealsBatch > 0
      ? `<div class="giant-summary-row giant-summary-muted"><span>За ${batch} бокс.</span><span>${LC().ludkaFormatNum(y.sealsBatch)} печ. · ${LC().ludkaFormatNum(y.couponsBatch)} куп.</span></div>`
      : '';
    const sealsLine = y.seals > 0 ? `<div class="giant-summary-row"><span>Печатей / бокс</span><strong>${LC().ludkaFormatNum(y.seals)}</strong></div>` : '';
    const sealCouponLine = y.couponsFromSeals > 0
      ? `<div class="giant-summary-row giant-summary-muted"><span>+ купонов с печатей / бокс</span><span>${LC().ludkaFormatNum(y.couponsFromSeals)}</span></div>`
      : '';
    yieldEl.innerHTML = `
      ${sealsBatchLine}
      <div class="giant-summary-row"><span>Купонов / бокс</span><strong>${LC().ludkaFormatNum(y.coupons)}</strong></div>
      ${sealsLine}
      ${sealCouponLine}
      <div class="giant-summary-row"><span>Купонов всего / бокс</span><strong>${LC().ludkaFormatNum(y.totalCoupons)}</strong></div>
    `;
  };

  const refresh = () => {
    updateYield();
    updateItemPlans(state, container);
  };

  container.querySelectorAll('input[data-ludka-field]').forEach((input) => {
    input.addEventListener('input', () => {
      if (!state.ludka) state.ludka = LC().ludkaDefault();
      state.ludka[input.dataset.ludkaField] = input.value;
      saveState(state);
      refresh();
    });
  });

  container.querySelectorAll('input[data-ludka-item-coupons]').forEach((input) => {
    input.addEventListener('input', () => {
      const id = input.dataset.ludkaItemCoupons;
      if (!state.ludka.items) state.ludka.items = {};
      if (!state.ludka.items[id]) state.ludka.items[id] = { level: '0', coupons: '' };
      state.ludka.items[id].coupons = input.value;
      saveState(state);
      refresh();
    });
  });

  container.querySelectorAll('select[data-ludka-item-level]').forEach((select) => {
    select.addEventListener('change', () => {
      const id = select.dataset.ludkaItemLevel;
      if (!state.ludka.items) state.ludka.items = {};
      if (!state.ludka.items[id]) state.ludka.items[id] = { level: '0', coupons: '' };
      state.ludka.items[id].level = select.value;
      saveState(state);
      refresh();
    });
  });

  refresh();
}

async function initLudka() {
  const container = document.getElementById('giant-root');
  if (!container) return;

  const state = await AppState.bootstrapState();
  if (!state.ludka) state.ludka = LC().ludkaDefault();
  AppState.bindProfileSwitcher((s) => {
    if (!s.ludka) s.ludka = LC().ludkaDefault();
    renderPlan(s, container);
  });
  renderPlan(state, container);
}

initLudka();
