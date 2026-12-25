'use strict';
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const path = location.pathname;

async function api(url, body) {
  let r, d;
  try {
    r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    d = await r.json();
  } catch { throw new Error('No connection. Try again in a moment.'); }
  if (!r.ok) throw new Error(d.error || 'That did not work.');
  return d;
}

// the link from the mail: the token leaves the address bar at once
const token = path === '/password' ? location.hash.slice(1) : '';
if (token) history.replaceState(null, '', path);

// "Sign in" and "Choose a password" are two halves of one page
function half() {
  if (!$('#new')) return;
  const isNew = location.hash === '#new';
  $('#new').hidden = !isNew; $('#login').hidden = isNew;
  if (isNew) robot();
}
addEventListener('hashchange', half);

// Turnstile only where it is needed
let sitekey = null, widget = null, loading = false;
function robot() {
  const box = $('[data-human]');
  if (!box || !sitekey || loading) return;
  loading = true;
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  s.onload = () => { widget = window.turnstile.render(box, { sitekey, appearance: 'interaction-only' }); };
  s.onerror = () => { loading = false; say(box.closest('form'), 'The bot check does not load. Turn off ad blockers for this page.', true); };
  document.head.append(s);
}
function say(form, text, bad) { const m = form.querySelector('.msg'); m.textContent = text; m.classList.toggle('bad', !!bad); }

const DO = {
  async login(f) {
    const d = await api('/api/auth/login', { email: f.email.value, password: f.password.value });
    if (d.mail) return 'There were too many attempts on this account. If the password is right, we have sent you a link to sign in.';
    location.href = '/account';
  },
  async link(f) {
    try { await api('/api/auth/link', { email: f.email.value, human: widget === null ? '' : window.turnstile.getResponse(widget) }); }
    finally { if (widget !== null) window.turnstile.reset(widget); }
    return 'If the address is right, the mail is on its way. Check your spam folder too.';
  },
  async password(f) {
    if (!token) throw new Error('Open this page through the link in the mail.');
    await api('/api/auth/password', { token, password: f.password.value });
    location.href = '/account';
  },
  async delete(f) { await api('/api/account/delete', { password: f.password.value }); location.href = '/'; },
};
for (const f of $$('form[data-form]')) f.addEventListener('submit', async (e) => {
  e.preventDefault();
  const b = f.querySelector('button');
  b.disabled = true; say(f, '');
  try { say(f, (await DO[f.dataset.form](f)) || ''); } catch (x) { say(f, x.message, true); }
  b.disabled = false;
});
for (const b of $$('[data-do]')) b.addEventListener('click', async () => {
  b.disabled = true;
  try { await api('/api/auth/logout', { all: b.dataset.do === 'logout-all' }); location.href = '/'; } catch (x) { b.disabled = false; alert(x.message); }
});

api('/api/me').then(({ user, sitekey: k }) => {
  sitekey = k;
  for (const x of $$('[data-in]')) x.hidden = !user;
  for (const x of $$('[data-out]')) x.hidden = !!user;
  if (path === '/account') { if (!user) location.replace('/login'); else $('[data-email]').textContent = user.email; }
}).catch(() => {}).finally(half);
