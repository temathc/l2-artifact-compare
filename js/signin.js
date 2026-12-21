export function signIn(unlock) {
  const gate = document.createElement('div');
  gate.className = 'gate';
  gate.innerHTML = `
    <form class="signin" method="post" aria-labelledby="gate-title">
      <svg class="signin-mark" width="82" height="66" viewBox="0 0 82 66" fill="none" stroke="currentColor" aria-hidden="true">
        <path opacity=".5" d="M1 33h15m50 0h15M41 1v10m0 44v10M11 33 41 3l30 30-30 30Z"/>
        <path stroke-width="1.6" d="m41 10 20 23-20 23-20-23Z"/>
        <path fill="#efc580" fill-opacity=".08" d="m41 17 10 16-10 16-10-16Zm0 0v32M31 33h20"/>
        <path fill="currentColor" d="m41 23 5 10-5 10-5-10Z"/>
      </svg>
      <h1 id="gate-title">Артефакты L2</h1>
      <label for="login">Логин</label>
      <input id="login" name="username" type="text" required autocapitalize="none" autocomplete="username" spellcheck="false">
      <label for="password">Пароль</label>
      <div class="signin-password">
        <input id="password" type="password" name="password" required autocomplete="current-password">
        <button class="reveal" type="button" aria-pressed="false" aria-label="Показать пароль">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
            <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.3"/><line x1="3" y1="3" x2="21" y2="21"/>
          </svg>
        </button>
      </div>
      <button type="submit" class="enter">Войти</button>
      <p role="alert"></p>
    </form>`;
  document.body.prepend(gate);
  const form = gate.querySelector('form');
  const login = form.elements.username;
  const password = form.elements.password;
  const reveal = form.querySelector('.reveal');
  const submit = form.querySelector('.enter');
  const error = form.querySelector('[role=alert]');
  reveal.onclick = () => {
    const visible = password.type === 'password';
    password.type = visible ? 'text' : 'password';
    reveal.setAttribute('aria-pressed', String(visible));
    reveal.setAttribute('aria-label', visible ? 'Скрыть пароль' : 'Показать пароль');
  };
  return new Promise(resolve => {
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      error.textContent = '';
      submit.disabled = true;
      submit.textContent = 'Входим…';
      try {
        const session = await unlock(login.value.trim().toLowerCase(), password.value);
        if (!session) {
          error.textContent = 'Неверный логин или пароль';
          password.select();
          return;
        }
        password.value = '';
        gate.remove();
        resolve(session);
      } catch (err) {
        error.textContent = err.message || 'Не удалось войти. Обнови страницу.';
      } finally {
        submit.disabled = false;
        submit.textContent = 'Войти';
      }
    };
  });
}
