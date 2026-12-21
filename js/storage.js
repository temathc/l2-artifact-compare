import { deriveSecret, openVault } from './vault.mjs';
import { signIn } from './signin.js';

const prefix = 'l2-artifacts:v1:';
const sessionKey = prefix + 'session';

export function logout() {
  document.documentElement.setAttribute('data-locked', '');
  sessionStorage.removeItem(sessionKey);
  location.reload();
}

export async function connect() {
  if (!crypto.subtle) throw Error('Для входа открой сайт по HTTPS.');
  const response = await fetch('./accounts.json', { cache: 'no-cache' });
  if (!response.ok) throw Error('Не удалось загрузить учётные записи.');
  const accounts = await response.json();

  async function unlock(login, secret) {
    if (!Object.hasOwn(accounts, login)) return null;
    const vault = await openVault(login, secret);
    let initial;
    try {
      initial = await vault.read(accounts[login].initial);
    } catch {
      return null;
    }
    const key = prefix + login;
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      try {
        initial = await vault.read(JSON.parse(raw));
      } catch {
        throw Error('Не удалось прочитать сохранение. Данные в браузере оставлены без изменений.');
      }
    }
    sessionStorage.setItem(sessionKey, JSON.stringify({ login, secret }));
    return { login, initial, ...createStore(key, raw, vault, accounts[login].initial) };
  }

  const saved = sessionStorage.getItem(sessionKey);
  if (saved) {
    try {
      const { login, secret } = JSON.parse(saved);
      const session = await unlock(login, secret);
      if (session) return session;
    } catch {
      // A stale tab must return to the login form without replacing saved progress.
    }
    sessionStorage.removeItem(sessionKey);
  }
  return signIn(async (login, password) => {
    if (!Object.hasOwn(accounts, login)) return null;
    return unlock(login, await deriveSecret(password, accounts[login].salt));
  });
}

function createStore(key, raw, vault, seed) {
  let latest = Promise.resolve();
  let pending = false;
  let backup = raw ?? JSON.stringify(seed);
  const alert = document.createElement('div');
  alert.className = 'save-alert';
  alert.hidden = true;
  alert.setAttribute('role', 'alert');
  document.body.prepend(alert);

  function warn(message) {
    alert.hidden = false;
    alert.textContent = message;
  }

  function persist(state) {
    // Snapshot synchronously before the next edit, and only commit the newest result.
    pending = true;
    const operation = vault.seal(state).then(sealed => {
      if (latest !== operation) return;
      backup = JSON.stringify(sealed);
      if (localStorage.getItem(key) !== raw) {
        warn('Данные изменились в другой вкладке. Скачай свои правки и обнови страницу.');
        return;
      }
      localStorage.setItem(key, backup);
      raw = backup;
      alert.hidden = true;
      pending = false;
    }).catch(() => {
      if (latest === operation) warn('Не удалось сохранить правки в браузере. Скачай сохранение перед выходом.');
    });
    latest = operation;
  }

  window.addEventListener('beforeunload', event => {
    if (!pending) return;
    event.preventDefault();
    event.returnValue = true;
  });
  window.addEventListener('storage', event => {
    if (event.storageArea !== localStorage || (event.key !== key && event.key !== null)) return;
    if (localStorage.getItem(key) === raw) return;
    warn('Сохранение изменилось в другой вкладке. Обнови страницу перед редактированием.');
  });

  async function exportData() {
    await latest;
    return backup;
  }

  async function importData(file) {
    if (file.size > 5000000) throw Error('Слишком большой файл.');
    let content;
    try {
      content = await file.text();
      const state = await vault.read(JSON.parse(content));
      if (!state || typeof state !== 'object' || Array.isArray(state)) throw Error();
    } catch {
      throw Error('Не удалось открыть файл. Выбери сохранение этой учётной записи.');
    }
    await latest;
    if (!confirm('Заменить текущие данные этой учётной записи данными из файла?')) return;
    localStorage.setItem(key, content);
    pending = false;
    location.reload();
  }
  async function flush() {
    await latest;
    if (pending && !confirm('Не все изменения сохранены. Выйти без сохранения?')) return false;
    pending = false;
    return true;
  }
  return { persist, exportData, importData, flush };
}
