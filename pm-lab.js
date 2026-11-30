(() => {
  'use strict';
  const product="wallet";
  const food=product==='food';
  const key='pm_lab_experiment_v1', historyKey='pm_lab_events_v1';
  const storage={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v);return true}catch{return false}},remove(k){try{localStorage.removeItem(k);return true}catch{return false}}};
  let run=null, entries=[], panel=null, tab='events', selected=null;
  try{const r=JSON.parse(storage.get(key)||'null');if(r&&typeof r.id==='string'&&['A','B'].includes(r.variant)&&['assigned','preview'].includes(r.mode)&&Number.isInteger(r.split)&&r.split>=1&&r.split<=99&&Number.isFinite(r.value)&&r.value>=0&&r.value<=20)run=r;}catch{}
  try{const h=JSON.parse(sessionStorage.getItem(historyKey)||'[]');if(Array.isArray(h))entries=h.slice(-200).map(e=>e.status==='pending'?{...e,status:'unknown',label:'Страница обновлена; подтверждение потеряно'}:e);}catch{}
  const saveHistory=()=>{try{sessionStorage.setItem(historyKey,JSON.stringify(entries))}catch{}};
  const experimentName=food?'delivery_fee':'wallet_onboarding';
  const assignKey=id=>'pm_lab_assignment_'+id;
  function assign(id,split){let v=storage.get(assignKey(id));if(v!=='A'&&v!=='B'){v=Math.random()*100<split?'B':'A';storage.set(assignKey(id),v)}return v}
  try{
    const url=new URL(location.href), raw=url.searchParams.get('experiment');
    if(raw){
      const shared=JSON.parse(raw);
      if(shared.product===product&&typeof shared.id==='string'&&new RegExp('^'+experimentName+'_[a-z0-9]+_[a-z0-9]+$').test(shared.id)&&Number.isInteger(shared.split)&&shared.split>=1&&shared.split<=99&&Number.isFinite(shared.value)&&shared.value>=0&&shared.value<=20){
        run={id:shared.id,split:shared.split,value:shared.value,variant:assign(shared.id,shared.split),mode:'assigned'};
        storage.set(key,JSON.stringify(run));
      }
      url.searchParams.delete('experiment');history.replaceState(null,'',url.href);
    }
  }catch{}
  const exposureKey=run?'pm_lab_exposure_'+run.id+'_'+run.mode+'_'+run.variant:null;
  let exposed=false;try{exposed=!!(exposureKey&&sessionStorage.getItem(exposureKey));}catch{}
  const meta=()=>run?{experiment_id:run.id,experiment_name:experimentName,experiment_variant:run.variant,experiment_mode:run.mode}:{};
  function exposure(name,p){
    if(!run||exposed)return null;
    const match=food?['restaurant_list_viewed','restaurant_opened','cart_viewed','checkout_started'].includes(name):name==='wallet_screen_viewed'&&p.screen==='welcome';
    if(!match)return null;
    exposed=true;try{sessionStorage.setItem(exposureKey,'1')}catch{}
    return {...meta(),exposure_event:name,...(food?{delivery_fee:fee(2)}:{screen:'welcome'})};
  }
  function fee(base){return food&&run&&run.variant==='B'?run.value:base}
  function directAdd(){return !food&&!!run&&run.variant==='B'}
  function record(name,props){
    let copy;try{copy=JSON.parse(JSON.stringify(props))}catch{copy={}}
    const entry={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9),time:new Date().toISOString(),name,props:copy,status:'pending',label:'Ожидает отправки'};
    entries.push(entry);if(entries.length>200)entries.shift();saveHistory();refreshEvents();
    return (status,label)=>{entry.status=status;entry.label=label;saveHistory();refreshEvents()};
  }
  function node(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
  function btn(txt,handler,cls=''){const e=node('button',cls,txt);e.type='button';e.onclick=handler;return e}
  function refreshEvents(){
    if(!panel||tab!=='events')return;
    const list=panel.querySelector('.pm-list'),detail=panel.querySelector('.pm-detail'),counter=panel.querySelector('.pm-counter');if(!list||!detail||!counter)return;
    const filter=panel.querySelector('.pm-filter').value.trim().toLowerCase();
    const atBottom=list.scrollHeight-list.scrollTop-list.clientHeight<35;
    const pos=list.scrollTop;list.replaceChildren();counter.textContent=entries.length+' событий · последние 200';
    const filtered=entries.filter(e=>e.name.toLowerCase().includes(filter));
    if(!filtered.length)list.append(node('p','pm-muted','Пока нет событий. Разрешите аналитику и выполните действие.'));
    for(const e of filtered){
      const item=btn('',()=>{selected=e.id;refreshEvents()},'pm-event'+(selected===e.id?' selected':''));
      const status=node('span','pm-status '+e.status,e.status==='ok'?'✓':e.status==='error'?'!':e.status==='unknown'?'?':'…');
      item.append(node('span','pm-time',new Date(e.time).toLocaleTimeString('ru-RU')),node('span','pm-name',e.name),status);list.append(item);
    }
    list.scrollTop=atBottom?list.scrollHeight:pos;
    detail.replaceChildren();const e=entries.find(x=>x.id===selected);
    if(e){detail.append(node('strong','',e.name),node('p','pm-muted',e.label),node('pre','',JSON.stringify(e.props,null,2)));}
    else detail.append(node('p','pm-muted','Нажмите на событие, чтобы увидеть параметры.'));
  }
  function eventView(){
    const content=panel.querySelector('.pm-content');content.replaceChildren();
    const controls=node('div','pm-row');const search=node('input','pm-filter');search.type='search';search.placeholder='Поиск события';search.setAttribute('aria-label','Поиск события');search.oninput=refreshEvents;
    controls.append(search,btn('Очистить',()=>{entries=[];selected=null;saveHistory();refreshEvents()}));
    content.append(controls,node('p','pm-counter'),node('div','pm-list'),node('div','pm-detail'));refreshEvents();
  }
  function experimentView(){
    const content=panel.querySelector('.pm-content');content.replaceChildren();
    const state=node('div','pm-info');state.append(node('strong','',run?'Активный запуск':'Эксперимент выключен'));
    if(run)state.append(node('p','', 'Группа '+run.variant+' · '+(run.mode==='preview'?'ручное тестирование':'случайное назначение')+' · B: '+run.split+'%'),node('code','',run.id));
    const desc=node('p','pm-muted',food?'A: доставка €2. B: заданная ниже цена. Старый A/B-тест оформления остаётся независимым.':'A: обычная регистрация с переходом на главную. B: кнопка «Добавить первую карту» и переход сразу к добавлению карты. Для повторной проверки используйте «Начать заново» в разделе «О проекте».');
    const form=node('form','pm-form');
    const field=(label,el)=>{const wrap=node('label','');wrap.append(node('span','',label),el);form.append(wrap);return el};
    const price=node('input','');price.type='number';price.min='0';price.max='20';price.step='0.5';price.value=String(run?.value??1);
    if(food){price.required=true;field('Цена доставки B, €',price);}
    const split=node('input','');split.type='number';split.min='1';split.max='99';split.step='1';split.required=true;split.value=String(run?.split??50);field('Доля группы B, %',split);
    const mode=node('select','');for(const [value,label] of [['auto','Автоматическое назначение A/B'],['A','Проверить A вручную'],['B','Проверить B вручную']]){const opt=node('option','',label);opt.value=value;mode.append(opt);}
    field('Назначение группы этому браузеру',mode);
    const launch=node('button','pm-primary','Начать новый запуск');launch.type='submit';form.append(launch);
    const notice=node('p','pm-muted','Настройки локальные. Ссылка позволяет другим браузерам присоединиться к тому же запуску, но централизованного управления нет. Новый запуск создаёт новый ID. Ручные проверки помечаются preview и должны исключаться из оценки эффекта.');
    const error=node('p','pm-error');form.append(error);
    form.onsubmit=e=>{e.preventDefault();const b=Number(split.value),v=food?Number(price.value):1;if(!Number.isInteger(b)||b<1||b>99||!Number.isFinite(v)||v<0||v>20){error.textContent='Проверьте значения';return}const id=experimentName+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);const next={id,split:b,value:v,variant:mode.value==='auto'?assign(id,b):mode.value,mode:mode.value==='auto'?'assigned':'preview'};if(!storage.set(key,JSON.stringify(next))){error.textContent='Браузер не разрешил сохранить настройки';return}location.reload()};
    content.append(state,desc,form,notice);
    const simulator=node('a','pm-entry','Business Simulator ↗');simulator.href='https://anleokiselev.github.io/food-delivery/simulator/';simulator.target='_blank';simulator.rel='noopener';simulator.style.textDecoration='none';content.append(simulator);
    if(run){
      const share=new URL(location.href);share.hash='';share.searchParams.delete('lab');share.searchParams.delete('variant');share.searchParams.set('experiment',JSON.stringify({product,id:run.id,split:run.split,value:run.value}));
      const link=node('input');link.type='url';link.readOnly=true;link.value=share.href;link.setAttribute('aria-label','Ссылка на эксперимент');link.onclick=()=>link.select();
      content.append(node('strong','','Ссылка для участников'),link,btn('Копировать ссылку',async()=>{try{await navigator.clipboard.writeText(link.value);error.textContent='Ссылка скопирована'}catch{link.focus();link.select();error.textContent='Выделите и скопируйте ссылку вручную'}}));
      const preview=node('div','pm-row');
      for(const v of ['A','B'])preview.append(btn('Проверить '+v,()=>{if(storage.set(key,JSON.stringify({...run,variant:v,mode:'preview'})))location.reload();else error.textContent='Не удалось сохранить настройки'}));
      preview.append(btn('Авто',()=>{if(storage.set(key,JSON.stringify({...run,variant:assign(run.id,run.split),mode:'assigned'})))location.reload();else error.textContent='Не удалось сохранить настройки'}));content.append(preview);
      content.append(btn('Остановить в этом браузере',()=>{if(storage.remove(key))location.reload();else error.textContent='Не удалось удалить настройки'}));
    }
  }
  function switchTab(next){tab=next;for(const b of panel.querySelectorAll('[data-tab]'))b.classList.toggle('on',b.dataset.tab===tab);if(tab==='events')eventView();else experimentView()}
  function close(){panel?.remove();panel=null;}
  function open(next='events'){
    if(panel){switchTab(next);return}
    panel=node('div','pm-overlay');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','PM Lab');panel.classList.add('amp-mask');
    const box=node('div','pm-panel'),header=node('div','pm-row pm-head');header.append(node('strong','','PM Lab'),btn('Закрыть ×',close));const tabs=node('div','pm-tabs');for(const [id,label] of [['events','Event Inspector'],['experiments','Experiments']]){const b=btn(label,()=>switchTab(id));b.dataset.tab=id;tabs.append(b)}
    box.append(header,tabs,node('div','pm-content'));panel.append(box);panel.onclick=e=>{if(e.target===panel)close()};document.body.append(panel);switchTab(next);header.querySelector('button').focus();
  }
  document.addEventListener('click',e=>{const b=e.target.closest('[data-pm-lab]');if(b){e.preventDefault();open(b.dataset.pmLab==='experiments'?'experiments':'events')}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel)close()});
  const css=node('style');css.textContent='.pm-overlay{position:fixed;inset:0;background:#0007;z-index:1500;display:flex;align-items:flex-end;justify-content:center}.pm-panel{width:min(100%,460px);height:min(85dvh,760px);background:#fff;color:#24292f;border-radius:22px 22px 0 0;display:flex;flex-direction:column;padding:16px 15px calc(16px + env(safe-area-inset-bottom,0px));font:14px/1.4 system-ui,sans-serif;box-shadow:0 -8px 40px #0003}.pm-row,.pm-tabs{display:flex;align-items:center;gap:8px}.pm-head{justify-content:space-between;font-size:19px}.pm-panel button{background:#f0f2f4;color:#24292f;border:0;border-radius:10px;padding:9px 12px;min-height:38px;font:inherit;cursor:pointer}.pm-tabs{margin:12px 0}.pm-tabs button{flex:1}.pm-tabs button.on,.pm-panel .pm-primary{background:#263d36;color:#fff}.pm-content{display:flex;flex-direction:column;min-height:0;gap:10px;flex:1;overflow:auto}.pm-panel input,.pm-panel select{min-width:0;width:100%;border:1px solid #d6dce0;border-radius:10px;min-height:42px;padding:8px;font:inherit;background:white;color:#24292f}.pm-filter{flex:1}.pm-counter,.pm-muted{font-size:12px;color:#687078;margin:0}.pm-list{flex:1;min-height:100px;overflow:auto;border:1px solid #e4e8eb;border-radius:12px}.pm-panel .pm-event{width:100%;display:flex;align-items:center;text-align:left;gap:8px;background:#fff;border-bottom:1px solid #e9ebed;border-radius:0;padding:10px 8px}.pm-panel .pm-event.selected{background:#e8f2ec}.pm-time{font-size:11px;color:#717982;flex:none}.pm-name{font:12px ui-monospace,SFMono-Regular,monospace;overflow-wrap:anywhere;flex:1}.pm-status{font-weight:bold;color:#777}.pm-status.ok{color:#168545}.pm-status.error,.pm-error{color:#bc3d30}.pm-detail{max-height:36%;overflow:auto;background:#f3f5f6;border-radius:12px;padding:10px;flex:none}.pm-detail pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.4 ui-monospace,monospace;margin:6px 0}.pm-info{background:#eef4f0;padding:12px;border-radius:12px;overflow-wrap:anywhere}.pm-info p{margin:6px 0}.pm-form{display:flex;flex-direction:column;gap:12px}.pm-form label{display:flex;flex-direction:column;gap:5px}.pm-error{margin:0;font-size:12px}.pm-entry{border:0;border-radius:14px;background:#263d36;color:white;min-height:46px;padding:10px 16px;font:inherit;text-align:center;cursor:pointer}';
  document.head.append(css);
  window.PMLab={record,meta,exposure,fee,directAdd,open};
  if(new URLSearchParams(location.search).get('lab')==='1')setTimeout(()=>open(),0);
})();
