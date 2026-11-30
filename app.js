(() => {
// Учебный прототип: все банки и карты вымышленные, реальные данные не вводятся и платежей нет.
const BANKS = {
  north: { name: 'Банк Север', last: '1204', color: '#596bf5', touch: true },
  riviera: { name: 'Ривьера Банк', last: '5530', color: '#ffdb36', touch: true },
  cedar: { name: 'Кедр', last: '8817', color: '#ed3c37', touch: false }
};
const FRESH = { registered: false, cards: {}, active: null, nfc: false, isDefault: false, hasNfc: true };
const otpStates = new Map();
const otpState = id => { let st=otpStates.get(id); if(!st||st.until&&Date.now()>=st.until){st={attempts:0,until:0};otpStates.set(id,st)} return st; };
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
const icons = {
  user: '<circle cx="12" cy="7" r="3"/><path d="M4 21v-2a8 8 0 0 1 16 0v2z"/>',
  cards: '<rect x="3" y="7" width="16" height="12" rx="2"/><path d="M7 7V5a2 2 0 0 1 2-2h12v12h-2M3 11h16"/>',
  back: '<path d="m14 5-7 7 7 7M7 12h14"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  nfc: '<path d="M5 9a5 5 0 0 1 0 6M9 6a9 9 0 0 1 0 12M13 3a13 13 0 0 1 0 18"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>'
};
const icon = (n) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n] || icons.cards}</svg>`;
const screenHeader = (t, back='#home', right='') => `<header class="top"><a class="icon-btn" href="${back}" aria-label="${back==='#about'?'О проекте':'Назад'}">${icon(back==='#about'?'user':'back')}</a><h1>${t}</h1>${right || '<span class="icon-btn ghost"></span>'}</header>`;
const fab = () => `<a class="fab" href="#add" aria-label="Добавить карту">${icon('plus')}</a>`;
const bankLogo = id => `<span class="bank-logo" aria-hidden="true">${id==='north'?'◉':id==='riviera'?'R':'К'}</span>`;
const cardFace = (id, interactive=false) => {
  const bank=BANKS[id], tag=interactive?'button':'div';
  return `<${tag} class="card bank-${id} ${id===S.active?'on':''}" ${interactive?`data-do="pick" data-id="${id}" aria-label="Выбрать ${bank.name}"`:''}><span class="card-brand">${bankLogo(id)}<span>${bank.name}</span>${BANKS[id].touch?icon('nfc'):''}</span><span class="card-bottom"><span><strong>${bank.name}</strong><small>•••• ${bank.last}</small></span><span class="card-network">${id==='riviera'?'VISA':'МИР'}</span></span></${tag}>`;
};
const head = (t, sub) => `<header><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</header>`;
const nav = on => `<div class="grow"></div><nav>${[['#home', 'Кошелёк'], ['#cards', 'Карты'], ['#about', 'О проекте']].map(([h, t]) => `<a href="${h}" class="${h === on ? 'on' : ''}">${t}</a>`).join('')}</nav>`;
const row = (a, b, ok) => `<div class="row"><span>${a}</span><b class="${ok ? '' : 'bad'}">${b}</b></div>`;
const item = id => { const b = BANKS[id]; return `<a class="item" href="#card/${id}"><i class="mini-bank bank-${id}">${bankLogo(id)}</i><div>${b.name}<small>${id==='riviera'?'Visa':'МИР'} •••• ${b.last}${status(id) === 'revoked' ? ' · отозвана банком' : ''}</small></div><span class="more">⋮</span></a>`; };

const screens = {
  welcome: () => head('Касание', 'Платите телефоном вместо карты') + `<div class="circle">))</div><div class="grow"></div><section><p class="mut center">Учебная регистрация: номер телефона не нужен.</p><button class="pm-entry" data-pm-lab>PM Lab</button><button class="btn" data-do="register">${window.PMLab?.directAdd()?'Добавить первую карту':'Начать'}</button></section>`,
  home() {
    const b=blocker(), all=ids(), active=S.active, online=!S.hasNfc;
    const cards=all.map(id=>cardFace(id,true)).join('');
    const topRight=`<a href="#cards" class="icon-btn" aria-label="Список карт">${icon('cards')}</a>`;
    const state=online?'Только для оплаты в Интернете':b?(b.reason==='no_card'?'':b.text):'Бесконтактная оплата готова';
    const statusBadge=`<div class="status-area"><button class="status-icon ${online?'green':b?'soft':'blue'}" data-do="info" aria-label="Сведения об оплате">${icon(online?'globe':'nfc')}</button>${state?`<p>${state}</p>`:''}<button type="button" class="pm-entry" style="min-height:32px;padding:5px 12px;font-size:12px" data-pm-lab>PM Lab</button></div>`;
    const cardArea=!all.length?`<section class="empty-area"><a class="empty-card" href="#add"><span class="plus-ring">${icon('plus')}</span><span>Добавить<br>банковскую карту</span></a></section>`:online?`<section><a class="empty-card summary-card" href="#cards"><span class="summary-arrow">${icon('arrow')}</span><span>${all.length} ${all.length===1?'карта':'карты'}<small>только для оплаты в Интернете</small></span></a></section>`:`<div class="carousel">${cards}</div><div class="dots" aria-label="Выбранная карта">${all.map(id=>`<span class="${id===active?'active':''}"></span>`).join('')}</div>`;
    const tiles=all.length&&!online?`<section class="tile-grid"><a class="tile lavender" href="#card/${active}"><span class="tile-icon">${icon('cards')}</span><strong>Сведения о карте</strong><small>Управлять картой</small></a><a class="tile peach" href="#add"><span class="tile-icon">${icon('plus')}</span><strong>Добавить карту</strong><small>Для покупок</small></a></section>`:'';
    return screenHeader('Мои карты','#about',topRight)+statusBadge+cardArea+tiles+
      (all.length&&!online?`<section class="payment-actions"><button class="btn ${b?'alt':'primary-blue'}" data-do="pay">${icon('nfc')} Приложить к терминалу</button>${b&&b.fix?b.fix:''}</section>`:'')+
      (!all.length||online?`<div class="grow"></div><section><div class="promo"><span class="promo-art"></span><div><b>Карты в одном месте</b><small>Добавляйте учебные карты в кошелёк</small></div></div><button class="btn alt" data-do="pay">Проверить оплату касанием</button></section>`:'')+
      `<div class="grow"></div>${fab()}<div class="bottom-space"></div>`;
  },
  cards() {
    const sec=(t,list)=>list.length?`<h2>${t}</h2>${list.map(item).join('')}`:'';
    const all=ids(), body=S.hasNfc?sec('Платят касанием',all.filter(i=>status(i)==='token'))+sec('Можно подключить',all.filter(i=>status(i)!=='token'&&BANKS[i].touch))+sec('Только для оплаты в Интернете',all.filter(i=>!BANKS[i].touch)):sec('Только для оплаты в Интернете',all);
    return screenHeader('Список карт')+`<section class="list-area">${body||'<p class="mut center">Пока нет карт</p>'}</section><div class="grow"></div>${fab()}<div class="bottom-space"></div>`;
  },
  add() {
    const free=Object.keys(BANKS).filter(i=>!S.cards[i]);
    return screenHeader('Добавить карту')+`<section class="list-area"><p class="mut">Выберите учебную карту. Реальные реквизиты не нужны.</p>${free.map(i=>`<button class="item add-item" data-do="add" data-id="${i}"><i class="mini-bank bank-${i}">${bankLogo(i)}</i><div>${BANKS[i].name}<small>•••• ${BANKS[i].last}</small></div>${icon('plus')}</button>`).join('')||'<p class="mut">Все карты уже добавлены.</p>'}</section>`;
  },
  connect: id => {const st=otpState(id);return screenHeader('Подключение оплаты')+`<div class="grow"></div><section class="center connect-intro"><span class="feature-circle">${icon('nfc')}</span><h3>Подключите<br>бесконтактную оплату</h3><p class="mut">После подключения можно имитировать оплату картой на кассах и терминалах.</p><label class="otp-label" for="otp">Введите учебный код 0000</label><input id="otp" class="code ${st.attempts?'invalid':''}" type="text" maxlength="4" inputmode="numeric" autocomplete="off" value="" placeholder="0000" aria-describedby="otp-error"><p id="otp-error" class="otp-error" role="status">${st.until?'Подключение заблокировано':st.attempts?`Неверный код. Осталось попыток: ${5-st.attempts}/5`:''}</p></section><div class="grow"></div><section class="bottom-actions"><p class="mut center">Это симуляция. СМС не отправляются.</p><button class="btn" data-do="verifyCode" data-id="${id}">Продолжить</button><a class="btn plain" href="#home">Пропустить</a></section>`;},
  card: id => screenHeader('Сведения о карте','#cards')+`<section class="details">${cardFace(id)}<div class="status-pill ${status(id)==='token'?'ok':''}">${icon(status(id)==='token'?'check':'nfc')}${status(id)==='token'?'Бесконтактная оплата подключена':BANKS[id].touch?'Не подключена бесконтактная оплата':'Только для оплаты в Интернете'}</div>${BANKS[id].touch&&status(id)!=='token'&&S.hasNfc?`<a class="btn primary-blue" href="#connect/${id}">${icon('nfc')} Подключить бесконтактную оплату</a>`:''}<div class="detail-field"><small>Название карты</small><span>${BANKS[id].name}</span></div><div class="detail-field"><small>Номер карты</small><span>${id==='riviera'?'Visa':'МИР'} •••• ${BANKS[id].last}</span></div><div class="panel">${row('Выбранная для оплаты',S.active===id?'Да':'Нет',S.active===id)}</div>${S.active!==id?`<button class="btn alt" data-do="pick" data-id="${id}">Выбрать карту</button>`:''}<button class="btn danger" data-do="delete" data-id="${id}">Удалить карту из сервиса</button></section>`,
  paying: () => head('Подносим к терминалу', 'Тестовая покупка, 349 ₽') + '<div class="circle wait">))</div>',
  done: () => head('Оплачено', 'Тестовая покупка, 349 ₽. Деньги не списывались.') + '<div class="circle">✓</div><div class="grow"></div><section><a class="btn" href="#home">Готово</a></section>',
  about: () => head('О проекте', 'Учебный прототип. Банки и карты вымышленные, платежей нет.') + `<section><button class="pm-entry" data-pm-lab>PM Lab · Аналитика и эксперименты</button><h2>ПРОВЕРИТЬ КРАЕВЫЕ СЛУЧАИ</h2><button class="btn alt" data-do="s_nfc">Выключить NFC</button><button class="btn alt" data-do="s_default">Сменить приложение для оплаты</button><button class="btn alt" data-do="s_revoke">Банк отзывает подключение</button><button class="btn alt" data-do="s_module">${S.hasNfc ? 'Телефон без NFC' : 'Вернуть NFC в телефон'}</button><button class="btn alt" data-do="reset">Начать заново</button></section>` + nav('#about')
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
  const cards = [...el.children], on = el.querySelector('.card.on'); if (!cards.length) return;
  if (on) el.scrollLeft = on.offsetLeft - cards[0].offsetLeft;
  let timer;
  el.addEventListener('scroll', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!el.isConnected) return;
      const box = el.getBoundingClientRect();
      const dist = c => Math.abs(c.getBoundingClientRect().left - box.left - 16);
      const id = cards.reduce((a, b) => dist(b) < dist(a) ? b : a).dataset.id;
      if (id !== S.active) { actions.pick(id, 'swipe'); save(); }
    }, 150);
  }, { passive: true });
}

const actions = {
  register() { S.registered = true; track('wallet_registered'); go(window.PMLab?.directAdd()?'#add':'#home'); },
  pick(id, source = 'tap') { if (id === S.active) return; S.active = id; track('wallet_card_selected', { card_type: type(id), source }); render(); },
  add(id) {
    S.cards[id] = 'added'; S.active = id; track('wallet_card_added', { card_type: type(id) });
    go(BANKS[id].touch && S.hasNfc ? `#connect/${id}` : '#home');
  },
  verifyCode(id) {
    const st=otpState(id), input=app.querySelector('#otp');
    const code=input?.value.trim()||'';
    if(!st.until&&code==='0000'){otpStates.delete(id);actions.token(id);return;}
    if(!st.until&&!/^\d{4}$/.test(code)){const error=app.querySelector('#otp-error');if(error)error.textContent='Введите 4 цифры';input?.focus();return;}
    if(!st.until&&++st.attempts>=5)st.until=Date.now()+15*60*1000;
    render();
    if(st.until){
      const overlay=document.createElement('div');overlay.className='overlay';
      overlay.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-label="Подключение заблокировано"><div class="handle"></div><span class="feature-circle red">${icon('lock')}</span><h3 class="center">Подключение бесконтактной оплаты заблокировано</h3><p class="mut center">Учебный код введён неверно 5 раз. Повторите попытку через 15 минут.</p><button class="btn" data-do="closeSheet">Понятно</button></section>`;app.appendChild(overlay);overlay.querySelector('button').focus();
    }else app.querySelector('#otp')?.focus();
  },
  token(id) { S.cards[id] = 'token'; S.active = id; track('wallet_card_tokenized'); go('#home'); },
  nfc() { S.nfc = true; track('wallet_nfc_enabled'); render(); },
  default() { S.isDefault = true; track('wallet_default_set'); render(); },
  info() {
    const b=blocker(), online=!S.hasNfc;
    const title=online?'Вам доступна оплата только в Интернете':b?'Подключите бесконтактную оплату':'Бесконтактная оплата готова';
    const copy=online?'В этой учебной модели телефона нет NFC. Карты можно использовать только для онлайн-покупок.':b?b.text:'Вы можете имитировать оплату на терминале.';
    const overlay=document.createElement('div');overlay.className='overlay';overlay.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-label="${title}"><div class="handle"></div><button class="sheet-close icon-btn" data-do="closeSheet" aria-label="Закрыть">${icon('close')}</button><h3>${title}</h3><span class="feature-circle ${online?'green':''}">${icon(online?'globe':'nfc')}</span><p class="mut center">${copy}</p>${b&&b.fix?b.fix:''}<button class="btn" data-do="closeSheet">Понятно</button></section>`; app.appendChild(overlay);overlay.querySelector('.sheet-close').focus();
  },
  closeSheet() { app.querySelector('.overlay')?.remove(); },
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
  reset() { otpStates.clear(); S = { ...FRESH, cards: {} }; track('wallet_reset'); go('#welcome'); }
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
  if (typeof actions[el.dataset.do] === 'function') { actions[el.dataset.do](el.dataset.id); save(); }
});
addEventListener('hashchange', render);
render();
Analytics.banner(() => { track('wallet_opened'); if(!S.registered)track('wallet_screen_viewed',{screen:'welcome'}); });
try { if (localStorage.getItem('wallet_consent') === 'yes') track('wallet_opened'); } catch (e) {}

})();
