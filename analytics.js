// Единая точка отправки событий. Персональные и карточные данные не собираются.
const Analytics = (() => {
  const C = window.CONFIG, queue = [];
  const configured = !!(C.amplitudeKey || C.ga4Id);
  let state = null;
  try { state = localStorage.getItem('wallet_consent'); } catch (e) {}
  const GA = {};
  let loaded = false;

  // Учебный индикатор: показывает только собственные события, без их параметров.
  let toastRoot;
  function eventToast(name) {
    if (!toastRoot) {
      const style=document.createElement('style');
      style.textContent='.amp-event-toasts{position:fixed;z-index:1000;left:50%;transform:translateX(-50%);bottom:calc(86px + env(safe-area-inset-bottom,0px));width:min(390px,calc(100% - 32px));display:flex;flex-direction:column;gap:6px;pointer-events:none}.amp-event-toast{background:#20282b;color:white;border-radius:13px;padding:10px 13px;box-shadow:0 4px 16px #0003;font:13px/1.35 system-ui,sans-serif;overflow-wrap:anywhere}.amp-event-toast strong{display:block;font:600 13px/1.4 ui-monospace,SFMono-Regular,monospace}.amp-event-toast small{display:block;color:#c9d0d3;font-size:11px;margin-top:3px}.amp-event-toast[data-status="ok"] small{color:#9ee9b9}.amp-event-toast[data-status="error"] small{color:#ffb5aa}';
      document.head.appendChild(style);
      toastRoot=document.createElement('div');toastRoot.className='amp-event-toasts';toastRoot.setAttribute('role','status');toastRoot.setAttribute('aria-live','polite');document.body.appendChild(toastRoot);
    }
    const el=document.createElement('div'), title=document.createElement('strong'), detail=document.createElement('small');
    el.className='amp-event-toast';title.textContent=name;el.appendChild(title);el.appendChild(detail);toastRoot.appendChild(el);
    while(toastRoot.children.length>5)toastRoot.firstElementChild.remove();
    let timer;
    const update=(status,label,ms=3500)=>{
      if(!el.isConnected)return;
      clearTimeout(timer);el.dataset.status=status;detail.textContent='Amplitude · '+label;
      timer=setTimeout(()=>el.remove(),ms);
    };
    update('pending','ожидает отправки',12000);
    return update;
  }
  let ampReady=false, ampFailed=false;
  function sendAmplitude(name,p,update) {
    if(ampFailed){update('error','SDK недоступен');return;}
    update('pending','отправляется…',12000);
    try {
      const result=window.amplitude.track(name,p);
      if(result&&result.promise&&typeof result.promise.then==='function'){
        result.promise.then(r=>{
          if(r&&r.code===200)update('ok','принято ✓');
          else update('error','не подтверждено'+(r&&typeof r.code==='number'?' ('+r.code+')':''));
        },()=>update('error','ошибка отправки'));
      }else update('pending','передано SDK; без подтверждения');
    }catch(e){update('error','ошибка отправки');}
  }
  function failAmplitude(){
    ampFailed=true;
    queue.splice(0).forEach(([n,p,update])=>update('error','SDK недоступен'));
  }

  function script(src, onload, onerror) {
    const s = document.createElement('script'); s.src = src; s.async = true; s.onload = onload; if(onerror)s.onerror=onerror; document.head.appendChild(s);
  }
  function send(name, p) {
    if (C.amplitudeKey) {
      const toast=eventToast(name);
      const inspect=window.PMLab?.record(name,p);
      const update=(status,label,ms)=>{toast(status,label,ms);if(inspect)inspect(status,label);};
      update('pending','ожидает отправки',12000);
      if(ampFailed)update('error','SDK недоступен');
      else if(ampReady)sendAmplitude(name,p,update);
      else queue.push([name,p,update]);
    }
    if (C.ga4Id && window.gtag) window.gtag('event', GA[name] || name, p);
  }
  function load() {
    if (loaded) return; loaded = true;
    if (C.ga4Id) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date()); window.gtag('config', C.ga4Id);
      script('https://www.googletagmanager.com/gtag/js?id=' + C.ga4Id);
    }
    if (C.amplitudeKey) {
      const host = C.amplitudeEU ? 'cdn.eu.amplitude.com' : 'cdn.amplitude.com';
      script('https://' + host + '/script/' + C.amplitudeKey + '.js', () => {
        try {
          if(!window.amplitude||typeof window.amplitude.track!=='function')throw Error('SDK missing');
          if (window.sessionReplay) window.amplitude.add(window.sessionReplay.plugin({ sampleRate: 1 }));
          const init=window.amplitude.init(C.amplitudeKey, { serverZone: C.amplitudeEU ? 'EU' : 'US', autocapture: { elementInteractions: false } });
          const ready=()=>{ampReady=true;queue.splice(0).forEach(([n,p,update])=>sendAmplitude(n,p,update));};
          if(init&&init.promise&&typeof init.promise.then==='function')init.promise.then(ready,failAmplitude);
          else ready();
        }catch(e){failAmplitude();}
      },failAmplitude);
    }
  }
  function track(name, props = {}) {
    if (location.search.includes('debug')) console.log('event', name, JSON.stringify(props));
    if (state !== 'yes') return;
    const lab=window.PMLab;
    const exposure=lab?.exposure(name,props);
    if(exposure)send('experiment_exposed',exposure);
    send(name, {...props,...(lab?.meta()||{})});
  }
  function banner(onAccept) {
    if (!configured) return;
    if (state === 'yes') return load();
    if (state === 'no') return;
    const el = document.getElementById('consent');
    el.innerHTML = '<p>Это учебный проект. Разрешить аналитику и запись действий на сайте? Данные уходят в Amplitude (серверы в США).</p><div><button data-a="no">Нет</button><button data-a="yes">Разрешить</button></div>';
    el.hidden = false;
    el.onclick = e => {
      const a = e.target.dataset.a; if (!a) return;
      state = a; try { localStorage.setItem('wallet_consent', a); } catch (x) {}
      el.hidden = true; if (a === 'yes') { load(); onAccept(); }
    };
  }
  return { track, banner };
})();
