// Учебный прототип: все банки и карты вымышленные, реальные данные не вводятся и платежей нет.
const BANKS = {
  north: { name: 'Банк Север', last: '1204', color: '#0e6b4f', touch: true },
  riviera: { name: 'Ривьера Банк', last: '5530', color: '#23395b', touch: true },
  cedar: { name: 'Кедр', last: '8817', color: '#6b3f2a', touch: false }
};
const FRESH = { registered: false, cards: {}, active: null, nfc: false, isDefault: false, hasNfc: true };
let S;
try { S = { ...FRESH, ...JSON.parse(localStorage.getItem('wallet') || '{}') }; } catch (e) { S = { ...FRESH }; }
const save = () => { try { localStorage.setItem('wallet', JSON.stringify(S)); } catch (e) {} };
const track = (n, p = {}) => Analytics.track(n, p);
const app = document.getElementById('app');
const ids = () => Object.keys(S.cards);
const status = id => S.cards[id];            // 'added' | 'token' | 'revoked'
const go = h => { if (location.hash === h) render(); else location.hash = h; };
const type = id => BANKS[id].touch ? 'touch' : 'online_only';

function blocker() {
  if (!S.hasNfc) return { reason: 'no_nfc_module', text: 'В телефоне нет NFC', fix: '' };
  if (!ids().length) return { reason: 'no_card', text: 'Нет ни одной карты', fix: '<a class="btn" href="#add">Добавить карту</a>' };
  const a = S.active;
  if (!a || status(a) !== 'token') return a && status(a) === 'revoked'
    ? { reason: 'token_revoked', text: 'Банк отозвал подключение карты', fix: `<a class="btn" href="#connect/${a}">Подключить заново</a>` }
    : { reason: 'not_tokenized', text: a && !BANKS[a].touch ? 'Эта карта только для интернета' : 'Карта не подключена к оплате', fix: a && BANKS[a].touch ? `<a class="btn" href="#connect/${a}">Подключить оплату</a>` : '' };
  if (!S.nfc) return { reason: 'nfc_off', text: 'NFC выключен', fix: '<button class="btn" data-do="nfc">Включить NFC</button>' };
  if (!S.isDefault) return { reason: 'not_default', text: 'Другое приложение для оплаты', fix: '<button class="btn" data-do="default">Сделать основным</button>' };
  return null;
}
const head = (t, sub) => `<header><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</header>`;
const nav = on => `<div class="grow"></div><nav>${[['#home', 'Кошелёк'], ['#cards', 'Карты'], ['#about', 'О проекте']].map(([h, t]) => `<a href="${h}" class="${h === on ? 'on' : ''}">${t}</a>`).join('')}</nav>`;
const row = (a, b, ok) => `<div class="row"><span>${a}</span><b class="${ok ? '' : 'bad'}">${b}</b></div>`;
const item = id => { const b = BANKS[id]; return `<a class="item" href="#card/${id}"><i style="background:${b.color}"></i><div>${b.name}<small>•• ${b.last}${status(id) === 'revoked' ? ' · отозвана банком' : ''}</small></div><span>›</span></a>`; };

const screens = {
  welcome: () => head('Касание', 'Платите телефоном вместо карты') + `<div class="circle">))</div><div class="grow"></div><section><p class="mut center">Учебная регистрация: номер телефона не нужен.</p><button class="btn" data-do="register">Начать</button></section>`,
  home() {
    const b = blocker();
    const cards = ids().map(id => `<button class="card ${id === S.active ? 'on' : ''}" style="background:${BANKS[id].color}" data-do="pick" data-id="${id}"><b>${BANKS[id].name}</b><span><span>•• ${BANKS[id].last}</span><span>${id === S.active ? 'Выбрана' : 'Выбрать'}</span></span></button>`).join('');
    return head('Кошелёк', ids().length ? 'Выбранная карта' : 'Добавьте первую карту') + (cards ? `<div class="carousel">${cards}</div>` : '') +
      `<section><div class="panel">${row('Оплата касанием', b ? b.text : 'Готова', !b)}${row('NFC', !S.hasNfc ? 'Нет в телефоне' : S.nfc ? 'Включён' : 'Выключен', S.hasNfc && S.nfc)}${row('Приложение для оплаты', S.isDefault ? 'Касание' : 'Другое', S.isDefault)}</div></section><div class="grow"></div>
      <section><button class="btn ${b ? 'alt' : ''}" data-do="pay">Приложить к терминалу</button>${b && b.fix ? b.fix : ''}${ids().length && !(b && b.reason === 'no_card') ? '<a class="btn alt" href="#add">Добавить карту</a>' : ''}</section>` + nav('#home');
  },
  cards() {
    const sec = (t, list) => list.length ? `<h2>${t}</h2>${list.map(item).join('')}` : '';
    const all = ids();
    const body = S.hasNfc
      ? sec('Платят касанием', all.filter(i => status(i) === 'token')) + sec('Можно подключить', all.filter(i => status(i) !== 'token' && BANKS[i].touch)) + sec('Только для оплаты в интернете', all.filter(i => !BANKS[i].touch))
      : sec('Только для оплаты в интернете', all);
    return head('Мои карты') + `<section>${body || '<p class="mut">Пока пусто.</p>'}<a class="btn alt" href="#add">Добавить карту</a></section>` + nav('#cards');
  },
  add() {
    const free = Object.keys(BANKS).filter(i => !S.cards[i]);
    return head('Добавить карту', 'Выберите вымышленную карту. Номер вводить не нужно.') + `<section>${free.map(i => `<button class="btn alt" data-do="add" data-id="${i}">${BANKS[i].name} •• ${BANKS[i].last}</button>`).join('') || '<p class="mut">Все карты уже добавлены.</p>'}<a class="btn alt" href="#home">Назад</a></section>`;
  },
  connect: id => head('Оплата касанием', `${BANKS[id].name} •• ${BANKS[id].last}`) + `<section><p class="mut">Банк проверяет, что карта ваша. Это имитация: код уже перед вами.</p><div class="code">0000</div><button class="btn" data-do="token" data-id="${id}">Подтвердить</button><a class="btn alt" href="#home">Позже</a></section>`,
  card: id => head(BANKS[id].name, `•• ${BANKS[id].last}`) + `<section><div class="panel">${row('Оплата касанием', status(id) === 'token' ? 'Подключена' : BANKS[id].touch ? 'Не подключена' : 'Не поддерживается', status(id) === 'token')}</div>${BANKS[id].touch && status(id) !== 'token' ? `<a class="btn" href="#connect/${id}">Подключить оплату</a>` : ''}<button class="btn alt" data-do="delete" data-id="${id}">Удалить карту</button><a class="btn alt" href="#cards">Назад</a></section>`,
  paying: () => head('Подносим к терминалу', 'Тестовая покупка, 349 ₽') + '<div class="circle wait">))</div>',
  done: () => head('Оплачено', 'Тестовая покупка, 349 ₽. Деньги не списывались.') + '<div class="circle">✓</div><div class="grow"></div><section><a class="btn" href="#home">Готово</a></section>',
  about: () => head('О проекте', 'Учебный прототип. Банки и карты вымышленные, платежей нет.') + `<section><h2>ПРОВЕРИТЬ КРАЕВЫЕ СЛУЧАИ</h2><button class="btn alt" data-do="s_nfc">Выключить NFC</button><button class="btn alt" data-do="s_default">Сменить приложение для оплаты</button><button class="btn alt" data-do="s_revoke">Банк отзывает подключение</button><button class="btn alt" data-do="s_module">${S.hasNfc ? 'Телефон без NFC' : 'Вернуть NFC в телефон'}</button><button class="btn alt" data-do="reset">Начать заново</button></section>` + nav('#about')
};

let seen = '';
function render() {
  let [name, id] = location.hash.slice(1).split('/');
  if (!screens[name]) name = 'home';
  if (!S.registered && name !== 'about') name = 'welcome';
  else if (name === 'welcome') name = 'home';
  if ((name === 'card' && !S.cards[id]) || (name === 'connect' && !(S.cards[id] && BANKS[id].touch && S.hasNfc))) name = 'home';
  app.innerHTML = screens[name](id);
  bindCarousel();
  const key = name + (id || '');
  if (key !== seen) {
    seen = key; window.scrollTo(0, 0);
    track('wallet_screen_viewed', { screen: name });
    if (name === 'add') track('wallet_add_card_started');
    if (name === 'connect') track('wallet_tokenize_started', { card_type: type(id) });
  }
}

// Выбранная карта остаётся на виду; свайп по карусели тоже выбирает карту.
function bindCarousel() {
  const el = app.querySelector('.carousel'); if (!el) return;
  const cards = [...el.children], on = el.querySelector('.card.on');
  if (on) el.scrollLeft = on.offsetLeft - cards[0].offsetLeft;
  let timer;
  el.addEventListener('scroll', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!el.isConnected) return;
      const box = el.getBoundingClientRect(), mid = box.left + box.width / 2;
      const dist = c => { const r = c.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - mid); };
      const id = cards.reduce((a, b) => dist(b) < dist(a) ? b : a).dataset.id;
      if (id !== S.active) { actions.pick(id, 'swipe'); save(); }
    }, 150);
  }, { passive: true });
}

const actions = {
  register() { S.registered = true; track('wallet_registered'); go('#home'); },
  pick(id, source = 'tap') { if (id === S.active) return; S.active = id; track('wallet_card_selected', { card_type: type(id), source }); render(); },
  add(id) {
    S.cards[id] = 'added'; S.active = id; track('wallet_card_added', { card_type: type(id) });
    go(BANKS[id].touch && S.hasNfc ? `#connect/${id}` : '#home');
  },
  token(id) { S.cards[id] = 'token'; S.active = id; track('wallet_card_tokenized'); go('#home'); },
  nfc() { S.nfc = true; track('wallet_nfc_enabled'); render(); },
  default() { S.isDefault = true; track('wallet_default_set'); render(); },
  pay() {
    const b = blocker();
    track('wallet_payment_attempted', { ready: !b });
    if (b) { track('wallet_payment_blocked', { reason: b.reason }); alertBox(b.text); return; }
    go('#paying');
    setTimeout(() => { if (location.hash === '#paying') { track('wallet_payment_success'); location.replace('#done'); } }, 1500);
  },
  delete(id) {
    delete S.cards[id]; if (S.active === id) S.active = ids()[0] || null;
    track('wallet_card_deleted', { card_type: type(id) }); go('#cards');
  },
  s_nfc() { S.nfc = false; scenario('nfc_off'); },
  s_default() { S.isDefault = false; scenario('not_default'); },
  s_revoke() {
    const id = S.cards[S.active] === 'token' ? S.active : ids().find(i => status(i) === 'token');
    if (!id) return alertBox('Сначала подключите оплату касанием');
    S.cards[id] = 'revoked'; S.active = id; scenario('token_revoked');
  },
  s_module() { S.hasNfc = !S.hasNfc; scenario(S.hasNfc ? 'nfc_restored' : 'no_nfc_module'); },
  reset() { S = { ...FRESH, cards: {} }; track('wallet_reset'); go('#welcome'); }
};
// Сценарии включает проверяющий, а не пользователь: отдельное событие, чтобы не смешивать с воронкой.
function scenario(name) { track('wallet_test_scenario', { scenario: name }); go('#home'); }
function alertBox(text) {
  let el = app.querySelector('.note');
  if (!el) { el = document.createElement('div'); el.className = 'note'; el.setAttribute('role', 'status'); const s = document.createElement('section'); s.appendChild(el); app.querySelector('header').after(s); }
  el.textContent = text; window.scrollTo(0, 0);
}
app.addEventListener('click', e => {
  const el = e.target.closest('[data-do]'); if (!el) return;
  actions[el.dataset.do](el.dataset.id); save();
});
addEventListener('hashchange', render);
render();
Analytics.banner(() => { track('wallet_opened'); });
try { if (localStorage.getItem('wallet_consent') === 'yes') track('wallet_opened'); } catch (e) {}
