import { connect, logout } from './storage.js';

function addMenu(session) {
  const menu = document.createElement('details');
  menu.className = 'account';
  menu.innerHTML = `
    <summary></summary>
    <div class="account-menu">
      <p>Изменения хранятся в этом браузере. Для переноса на другое устройство скачай файл.</p>
      <button type="button" data-export>Скачать сохранение</button>
      <button type="button" data-import>Загрузить сохранение</button>
      <input type="file" accept=".l2save" hidden>
      <button type="button" data-logout>Выйти</button>
    </div>`;
  const summary = menu.querySelector('summary');
  summary.textContent = session.login;
  document.querySelector('[data-site-nav]').append(menu);
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  menu.onkeydown = event => {
    if (event.key === 'Escape') {
      menu.open = false;
      summary.focus();
    }
  };

  menu.querySelector('[data-export]').onclick = async () => {
    const data = await session.exportData();
    const url = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'l2-' + session.login + '-' + new Date().toISOString().slice(0, 10) + '.l2save';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    menu.open = false;
  };
  const upload = menu.querySelector('input');
  menu.querySelector('[data-import]').onclick = () => upload.click();
  upload.onchange = async () => {
    const file = upload.files[0];
    upload.value = '';
    if (!file) return;
    try {
      await session.importData(file);
    } catch (error) {
      alert(error.message);
    }
  };
  menu.querySelector('[data-logout]').onclick = async () => {
    if (await session.flush()) logout();
  };
}

window.addEventListener('pagehide', () => document.documentElement.setAttribute('data-locked', ''));
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});

async function start() {
  const session = await connect();
  AppState.start(session.initial, session.persist);
  initSiteNav();
  addMenu(session);
  const entry = document.querySelector('script[data-entry]').dataset.entry;
  const script = document.createElement('script');
  script.src = 'js/' + entry + '.js' + new URL(import.meta.url).search;
  await new Promise((resolve, reject) => {
    script.onload = resolve;
    script.onerror = () => reject(Error('Не удалось загрузить калькулятор.'));
    document.body.append(script);
  });
  document.documentElement.removeAttribute('data-locked');
}

start().catch(error => {
  const gate = document.createElement('div');
  gate.className = 'gate';
  gate.textContent = error.name === 'SecurityError'
    ? 'Разреши сайту сохранять данные в браузере и обнови страницу.'
    : 'Ошибка загрузки. Обнови страницу. ' + error.message;
  document.body.prepend(gate);
});
