const SITE_NAV = [
  { id: 'compare', href: 'index.html', label: 'Сравнение' },
  { id: 'analytics', href: 'analytics.html', label: 'КПД' },
  { id: 'boxes', href: 'boxes.html', label: 'Мат. ожидание заточки' },
  { id: 'giant', href: 'giant.html', label: 'Лудка' },
];

function getActiveNavId() {
  const file = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0];
  if (!file || file === 'index.html') return 'compare';
  if (file === 'analytics.html') return 'analytics';
  if (file === 'boxes.html') return 'boxes';
  if (file === 'giant.html') return 'giant';
  return 'compare';
}

function initSiteNav() {
  document.querySelectorAll('[data-site-nav]').forEach((el) => {
    const active = getActiveNavId();
    const links = SITE_NAV.map(({ id, href, label }) => (
      id === active
        ? `<span class="site-nav-active">${label}</span>`
        : `<a href="${href}">${label}</a>`
    )).join('');
    const profileSwitch = (active === 'compare' || active === 'analytics' || active === 'giant')
      ? '<label class="profile-switch"><span class="profile-switch-label">Персонаж</span><select data-profile-switch></select></label>'
      : '';
    el.innerHTML = `${links}${profileSwitch}`;
  });
  if (window.AppState) AppState.initProfileSelectOptions();
}
