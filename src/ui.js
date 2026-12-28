// 정원의 화면 글자와 가는 조작줄. 평소엔 아무것도 보이지 않는다.

const TIMES = [
  { id: 'now', label: '지금' },
  { id: 'morning', label: '아침' },
  { id: 'noon', label: '낮' },
  { id: 'dusk', label: '해질녘' },
  { id: 'night', label: '밤' },
];
const SEASONS = [
  { id: 'auto', label: '제철', icon: 'season' },
  { id: 'spring', label: '봄' },
  { id: 'summer', label: '여름' },
  { id: 'autumn', label: '가을' },
  { id: 'winter', label: '겨울' },
];
const WEATHERS = [
  { id: 'auto', label: '자연' },
  { id: 'rain', label: '비' },
  { id: 'clear', label: '맑음' },
];
const CAMERAS = [
  { id: 'follow', label: '따라가기' },
  { id: 'stay', label: '머물기' },
  { id: 'orbit', label: '천천히 돌기' },
];
const QUALITIES = [
  { id: 'high', label: '높은 화질' },
  { id: 'mid', label: '중간 화질' },
  { id: 'low', label: '보통 화질' }, // 폰의 처음 화질
  { id: 'min', label: '가벼운 화질' },
];
const SLEEPS = [0, 15, 30, 60];

const ICON = {
  now: '<circle cx="12" cy="12" r="7.5"/><path d="M12 8v4l2.8 1.8"/>',
  morning: '<path d="M4 16h16M7 16a5 5 0 0 1 10 0M12 6v2.5M6.8 9.2l1.6 1.6M17.2 9.2l-1.6 1.6"/>',
  noon: '<circle cx="12" cy="12" r="4"/><path d="M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M17.7 6.3l-1.4 1.4M7.7 16.3l-1.4 1.4"/>',
  dusk: '<path d="M4 16.5h16M7.5 16.5a4.5 4.5 0 0 1 9 0M12 8.5v2M5 19.5h14"/>',
  night: '<path d="M17.5 14.5A6.5 6.5 0 0 1 9.5 6.5a6.5 6.5 0 1 0 8 8Z"/>',
  season: '<path d="M12 20V9M12 13c-4 0-6-2.2-6-6 4 0 6 2.2 6 6ZM12 11c0-3.4 1.9-5.4 5.6-5.6 0 3.600-1.900 5.600-5.600 5.600Z"/>',
  spring: '<circle cx="12" cy="12" r="1.7"/><path d="M12 10.300c-2.600-2.200-1.900-5.300 0-5.800 1.900.5 2.600 3.600 0 5.800M13.600 11.500c1.300-3.200 4.400-3.500 5.500-1.800.1 2-2.600 3.500-5.500 1.800M13 13.400c3.400.2 4.700 3.100 3.400 4.700-1.900.7-4.200-1.400-3.400-4.700M11 13.400c.8 3.300-1.500 5.400-3.400 4.700-1.300-1.600 0-4.500 3.400-4.700M10.400 11.500c-2.900 1.700-5.600.2-5.500-1.800 1.100-1.700 4.200-1.400 5.500 1.800"/>',
  summer: '<path d="M6 18C5 10 9.500 5.500 18.500 5.500 18.500 14.500 14 19 6 18ZM6 18l7-7"/>',
  autumn: '<path d="M12 20v-5M12 15l-4.500 1 .8-2.600L4.500 11l2.600-.8L6.500 7l3 1.500L12 4l2.500 4.500 3-1.500-.6 3.200 2.600.8-3.800 2.400.8 2.600Z"/>',
  winter: '<path d="M12 4v16M5.100 8l13.800 8M18.900 8 5.100 16M10 5.500l2 2 2-2M10 18.500l2-2 2 2"/>',
  auto: '<path d="M4 10.5c3-2 6-2 9 0s5 2 7 0M4 14.5c3-1.8 6-1.8 9 0s5 1.8 7 0"/>',
  rain: '<path d="M6.5 12.5a4 4 0 0 1 .8-7.9A5 5 0 0 1 17 6.5a3.2 3.2 0 0 1 .5 6.3H6.5Z"/><path d="M9 15.5l-1 3M13 15.5l-1 3M16.5 15.5l-1 3"/>',
  clear: '<circle cx="12" cy="12" r="4.2"/><path d="M12 4.5v2M12 17.5v2M4.5 12h2M17.5 12h2"/>',
  follow: '<circle cx="12" cy="12" r="2.2"/><path d="M5 12c2.2-3.6 4.6-5.2 7-5.2s4.8 1.6 7 5.2c-2.2 3.6-4.6 5.2-7 5.2S7.2 15.6 5 12Z"/>',
  stay: '<rect x="5" y="6.5" width="14" height="11" rx="1.2"/><circle cx="12" cy="12" r="1.4"/>',
  orbit: '<path d="M18.5 10.5A7 7 0 1 0 17 16.5"/><path d="M16 9.5h3v3"/>',
  volOn: '<path d="M5 9.5h3.2L12.5 6v12l-4.3-3.5H5Z"/><path d="M15.8 9.2a4 4 0 0 1 0 5.6M18.2 7a7 7 0 0 1 0 10"/>',
  volOff: '<path d="M5 9.5h3.2L12.5 6v12l-4.3-3.5H5Z"/><path d="M15.5 9.5l4.5 5M20 9.5l-4.5 5"/>',
  book: '<path d="M12 7c-2-1.5-4.5-2-7-1.8v12c2.5-.2 5 .3 7 1.8 2-1.5 4.5-2 7-1.8v-12C16.5 5 14 5.5 12 7ZM12 7v12"/>',
  quality: '<path d="M5 7.5h8M17 7.5h2M5 12h2M11 12h8M5 16.500h6M15 16.500h4"/><circle cx="15" cy="7.500" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="13" cy="16.500" r="2"/>',
  photo: '<path d="M4.5 8.5h3l1.3-2h6.4l1.3 2h3v10h-15Z"/><circle cx="12" cy="13.2" r="3"/>',
  sleep: '<path d="M16.8 14.8A5.8 5.8 0 0 1 9.2 7.2a5.8 5.8 0 1 0 7.6 7.6Z"/><path d="M15.5 6.5h3l-3 3h3"/>',
  fsEnter: '<path d="M5 9.5V5h4.5M14.5 5H19v4.5M19 14.5V19h-4.5M9.5 19H5v-4.5"/>',
  fsExit: '<path d="M9.5 5v4.5H5M19 9.5h-4.5V5M14.5 19v-4.5H19M5 14.5h4.5V19"/>',
};

const svg = key => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[key] || ''}</svg>`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export async function create(ctx = {}) {
  const root = document.getElementById('ui') || (() => {
    const d = document.createElement('div');
    d.id = 'ui';
    document.body.appendChild(d);
    return d;
  })();
  root.innerHTML = '';

  const on = {
    start: null,
    time: null,
    season: null,
    weather: null,
    camera: null,
    quality: null,
    volume: null,
    photo: null,
    sleep: null,
    fullscreen: null,
  };

  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  const canFullscreen = Boolean(
    (document.fullscreenEnabled || document.webkitFullscreenEnabled) &&
    (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)
  );

  const st = {
    time: 'now',
    season: 'auto',
    weather: 'auto',
    camera: 'follow',
    quality: 'high',
    volume: 0.85,
    muted: false,
    sleep: 0,
    fullscreen: Boolean(document.fullscreenElement || document.webkitFullscreenElement),
  };

  let titleShown = false;
  let barTimer = 0;
  let barVisible = false;
  let barHover = false;
  let volDragging = false;
  let hintTimer = 0;
  let lastVolume = 0.85;

  // 1) 취침 어둠 막 & 사진 셔터 잔광
  const fadeEl = document.createElement('div');
  fadeEl.className = 'ss-fade';
  const flashEl = document.createElement('div');
  flashEl.className = 'ss-flash';

  // 2) 첫 화면 (사진집 표지)
  const titleEl = document.createElement('section');
  titleEl.className = 'ss-title';
  titleEl.setAttribute('aria-label', '담벼락 밑 우주 시작 화면');
  titleEl.innerHTML = `
    <div class="ss-title-inner">
      <h1>담벼락 밑 우주</h1>
      <div class="ss-title-rule" aria-hidden="true"></div>
      <p>시선을 낮추면 보이는 작은 우주</p>
      <button type="button" class="ss-enter" aria-label="정원 들어가기">들어가기</button>
    </div>`;
  const enterBtn = titleEl.querySelector('.ss-enter');

  // 3) 아래 가운데 한 줄 힌트
  const hintEl = document.createElement('div');
  hintEl.className = 'ss-hint';
  hintEl.setAttribute('role', 'status');
  hintEl.setAttribute('aria-live', 'polite');

  // 4) 하단 가는 조작줄
  const barEl = document.createElement('nav');
  barEl.className = 'ss-bar';
  barEl.setAttribute('aria-label', '정원 조작줄');
  barEl.innerHTML = `
    <div class="ss-bar-inner">
      <button type="button" class="ss-btn" data-act="time"></button>
      <button type="button" class="ss-btn" data-act="season"></button>
      <button type="button" class="ss-btn" data-act="weather"></button>
      <button type="button" class="ss-btn" data-act="camera"></button>
      <button type="button" class="ss-btn" data-act="quality"></button>
      <span class="ss-sep" aria-hidden="true"></span>
      <div class="ss-vol">
        <button type="button" class="ss-btn" data-act="mute"></button>
        <input type="range" min="0" max="1" step="0.02" value="0.85" aria-label="소리 크기">
      </div>
      <span class="ss-sep" aria-hidden="true"></span>
      <button type="button" class="ss-btn" data-act="book" aria-label="도감 열기" aria-haspopup="dialog">${svg('book')}<span>도감</span></button>
      <button type="button" class="ss-btn" data-act="photo" aria-label="사진 찍기">${svg('photo')}</button>
      <button type="button" class="ss-btn" data-act="sleep"></button>
      <button type="button" class="ss-btn" data-act="fullscreen"></button>
    </div>`;

  const barInner = barEl.querySelector('.ss-bar-inner');
  const btnTime = barEl.querySelector('[data-act="time"]');
  const btnSeason = barEl.querySelector('[data-act="season"]');
  const btnWeather = barEl.querySelector('[data-act="weather"]');
  const btnCamera = barEl.querySelector('[data-act="camera"]');
  const btnQuality = barEl.querySelector('[data-act="quality"]');
  const btnMute = barEl.querySelector('[data-act="mute"]');
  const volInput = barEl.querySelector('input[type="range"]');
  const btnPhoto = barEl.querySelector('[data-act="photo"]');
  const btnSleep = barEl.querySelector('[data-act="sleep"]');
  const btnFs = barEl.querySelector('[data-act="fullscreen"]');

  // 전체 화면을 지원하지 않는 기기(아이폰 등)에서는 단추 숨김
  if (!canFullscreen) btnFs.hidden = true;

  // 5) 도감: 짓는 것, 만난 이웃
  const bookEl = document.createElement('dialog');
  bookEl.className = 'ss-book';
  bookEl.setAttribute('aria-label', '도감');
  bookEl.addEventListener('click', e => { if (e.target === bookEl || e.target.closest('.ss-close')) bookEl.close(); });
  bookEl.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'KeyB') bookEl.close(); });
  function book(b) {
    const row = (on, name, text) => `<li${on ? '' : ' class="off"'}><b>${name}</b><span>${text}</span></li>`, turn = b.sites.find(s => !s.done);
    bookEl.innerHTML = `<div class="ss-book-in"><header><h2>도감</h2><button type="button" class="ss-close">닫기</button></header>
      <h3>정원 가꾸기</h3>
      <p>${b.next ? `${b.next.name}까지 이슬 ${b.need - b.have}방울` : '모두 지었어요'}</p>
      ${b.next ? `<progress max="${b.need}" value="${b.have}" aria-label="모은 이슬"></progress>` : ''}
      <ul>${b.sites.map(s => row(s.done, s.name, s.done ? `${s.guest}의 자리` : `이슬 ${s.cost}방울${s === turn ? '' : ', 앞의 것을 지은 다음'}`)).join('')}</ul>
      <h3>만난 이웃 ${b.met} / ${b.book.length}</h3>
      <ul>${b.book.map(q => row(q.met, q.met ? q.id : '아직 못 만났어요', q.met ? q.text : q.clue)).join('')}</ul></div>`;
  }
  const openBook = () => { if (!titleShown && !bookEl.open) { hideBar(); bookEl.showModal(); } };
  barEl.querySelector('[data-act="book"]').addEventListener('click', openBook);

  root.append(titleEl, hintEl, barEl, bookEl, flashEl, fadeEl);

  function renderControls() {
    const tObj = TIMES.find(x => x.id === st.time) || TIMES[0];
    btnTime.innerHTML = `${svg(tObj.id)}<span>${tObj.label}</span>`;
    btnTime.setAttribute('aria-label', `시간: ${tObj.label}`);
    btnTime.dataset.active = String(tObj.id !== 'now');

    const sObj = SEASONS.find(x => x.id === st.season) || SEASONS[0];
    btnSeason.innerHTML = `${svg(sObj.icon ?? sObj.id)}<span>${sObj.label}</span>`;
    btnSeason.setAttribute('aria-label', `계절: ${sObj.label}`);
    btnSeason.dataset.active = String(sObj.id !== 'auto');

    const wObj = WEATHERS.find(x => x.id === st.weather) || WEATHERS[0];
    btnWeather.innerHTML = `${svg(wObj.id)}<span>${wObj.label}</span>`;
    btnWeather.setAttribute('aria-label', `날씨: ${wObj.label}`);
    btnWeather.dataset.active = String(wObj.id !== 'auto');

    const cObj = CAMERAS.find(x => x.id === st.camera) || CAMERAS[0];
    btnCamera.innerHTML = `${svg(cObj.id)}<span>${cObj.label}</span>`;
    btnCamera.setAttribute('aria-label', `시점: ${cObj.label}`);
    btnCamera.dataset.active = String(cObj.id !== 'follow');

    const qObj = QUALITIES.find(x => x.id === st.quality) || QUALITIES[0];
    btnQuality.innerHTML = `${svg('quality')}<span>${qObj.label}</span>`;
    btnQuality.setAttribute('aria-label', `${qObj.label}`);
    btnQuality.dataset.active = String(qObj.id !== 'high' && qObj.id !== 'low');

    const effVol = st.muted ? 0 : st.volume;
    btnMute.innerHTML = svg(effVol <= 0.005 ? 'volOff' : 'volOn');
    btnMute.setAttribute('aria-label', effVol <= 0.005 ? '소리 켜기' : '소리 끄기');
    volInput.value = String(effVol);

    const sleepLabel = st.sleep > 0 ? `${st.sleep}분` : '취침';
    btnSleep.innerHTML = `${svg('sleep')}<span>${sleepLabel}</span>`;
    btnSleep.setAttribute('aria-label', st.sleep > 0 ? `잠들기 예약 ${st.sleep}분` : '잠들기 예약 꺼짐');
    btnSleep.dataset.active = String(st.sleep > 0);

    btnFs.innerHTML = svg(st.fullscreen ? 'fsExit' : 'fsEnter');
    btnFs.setAttribute('aria-label', st.fullscreen ? '전체 화면 나가기' : '전체 화면');
    btnFs.dataset.active = String(st.fullscreen);
  }

  function showBar(sec = 4.0) {
    if (titleShown) return;
    barTimer = Math.max(barTimer, sec);
    if (!barVisible) {
      barVisible = true;
      barEl.classList.add('show');
      hintEl.classList.add('lifted');
    }
  }

  function hideBar() {
    closeMenu();
    barTimer = 0;
    if (barVisible) {
      barVisible = false;
      barEl.classList.remove('show');
      hintEl.classList.remove('lifted');
      if (barEl.contains(document.activeElement) && !document.activeElement.matches(':focus-visible')) {
        document.activeElement.blur();
      }
    }
  }

  // 첫 화면 들어가기
  enterBtn.addEventListener('click', () => {
    title(false);
    on.start?.();
  });

  // 조작 버튼 동작
  // 단추를 누르면 고를 수 있는 것이 모두 펼쳐진다. 지금 고른 것에는 표시가 있다
  const MENUS = {
    time: ['시간', TIMES], season: ['계절', SEASONS], weather: ['날씨', WEATHERS], camera: ['시점', CAMERAS],
    quality: ['화질', QUALITIES.filter(q => (coarse ? ['low', 'min'] : ['high', 'mid', 'min']).includes(q.id)), '바꾸면 정원을 다시 열어요'],
    sleep: ['잠들기', SLEEPS.map(id => ({ id, label: id ? `${id}분 뒤` : '끄기' }))],
  };
  const menuEl = document.createElement('div'); menuEl.className = 'ss-menu'; menuEl.hidden = true; menuEl.setAttribute('role', 'menu'); barEl.append(menuEl);
  let menuOf = null;
  const menuBtn = key => barEl.querySelector(`[data-act="${key}"]`);
  function closeMenu(back) {
    if (!menuOf) return; const btn = menuBtn(menuOf); menuOf = null; menuEl.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (back) btn.focus({ preventScroll: true }); showBar(4.0);
  }
  function openMenu(key) {
    closeMenu(); menuOf = key; const [name, list, note] = MENUS[key], btn = menuBtn(key);
    menuEl.setAttribute('aria-label', name);
    menuEl.innerHTML = `${list.map(o => `<button type="button" role="menuitemradio" class="ss-opt" data-id="${o.id}" aria-checked="${o.id === st[key]}">${key === 'quality' || key === 'sleep' ? '' : svg(o.icon ?? o.id)}<span>${o.label}</span></button>`).join('')}${note ? `<p>${note}</p>` : ''}`;
    menuEl.hidden = false; btn.setAttribute('aria-expanded', 'true');
    const a = btn.getBoundingClientRect(), w = menuEl.offsetWidth; menuEl.style.left = `${clamp(a.left + a.width / 2 - w / 2, 8, innerWidth - w - 8)}px`; menuEl.style.bottom = `${innerHeight - a.top + 4}px`; menuEl.style.maxHeight = `${a.top - 12}px`;
    menuEl.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true }); showBar(4.0);
  }
  for (const key in MENUS) { const btn = menuBtn(key); btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false'); btn.addEventListener('click', () => menuOf === key ? closeMenu() : openMenu(key)); }
  menuEl.addEventListener('click', e => {
    const opt = e.target.closest('.ss-opt'); if (!opt) return; const key = menuOf, id = key === 'sleep' ? +opt.dataset.id : opt.dataset.id, same = id === st[key]; closeMenu(true); if (same) return;
    st[key] = id; renderControls(); on[key]?.(id);
  });
  menuEl.addEventListener('keydown', e => {
    const all = [...menuEl.querySelectorAll('.ss-opt')], i = all.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); } else if (e.key === 'Tab') closeMenu(true); else if (to !== undefined) { e.preventDefault(); all[(to + all.length) % all.length].focus(); }
  });
  addEventListener('pointerdown', e => { if (menuOf && !menuEl.contains(e.target) && !menuBtn(menuOf).contains(e.target)) closeMenu(); }, true);

  btnMute.addEventListener('click', () => {
    if (!st.muted && st.volume > 0.005) {
      lastVolume = st.volume;
      st.muted = true;
    } else {
      st.muted = false;
      if (st.volume <= 0.005) st.volume = lastVolume || 0.7;
    }
    renderControls();
    showBar(4.0);
    on.volume?.(st.muted ? 0 : st.volume);
  });

  volInput.addEventListener('input', () => {
    const v = clamp(Number(volInput.value), 0, 1);
    st.volume = v;
    st.muted = v <= 0.005;
    if (v > 0.005) lastVolume = v;
    btnMute.innerHTML = svg(st.muted ? 'volOff' : 'volOn');
    btnMute.setAttribute('aria-label', st.muted ? '소리 켜기' : '소리 끄기');
    showBar(4.0);
    on.volume?.(v);
  });
  volInput.addEventListener('pointerdown', () => { volDragging = true; showBar(4.0); });
  addEventListener('pointerup', () => { volDragging = false; });
  addEventListener('pointercancel', () => { volDragging = false; });

  btnPhoto.addEventListener('click', () => {
    showBar(4.0);
    flashEl.classList.add('on');
    setTimeout(() => flashEl.classList.remove('on'), 90);
    on.photo?.();
  });

  btnFs.addEventListener('click', () => {
    if (!canFullscreen) return;
    showBar(4.0);
    if (on.fullscreen) {
      on.fullscreen();
    } else if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
    } else {
      (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)?.call(document.documentElement)?.catch?.(() => {});
    }
  });

  const onFsChange = () => {
    st.fullscreen = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    renderControls();
  };
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  // 마우스 하단 16% / 화면 터치 / 키보드 초점으로 조작줄 표시
  addEventListener('mousemove', e => {
    if (titleShown) return;
    if (e.clientY >= innerHeight * 0.84) showBar(4.0);
  }, { passive: true });

  addEventListener('pointerdown', e => {
    if (titleShown) return;
    if (e.pointerType === 'touch') showBar(4.0);
  }, { passive: true });

  barEl.addEventListener('pointerenter', e => {
    if (e.pointerType !== 'mouse') return;
    barHover = true;
    showBar(4.0);
  });
  barEl.addEventListener('pointerleave', e => {
    if (e.pointerType !== 'mouse') return;
    barHover = false;
  });
  barEl.addEventListener('focusin', e => {
    if (e.target?.matches?.(':focus-visible')) showBar(4.0);
  });

  // 터치 기기: 길게 눌러 메뉴/선택, 튕김, 핀치 확대 방해 막기
  if (coarse) {
    root.addEventListener('contextmenu', e => e.preventDefault());
    root.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
    titleEl.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    barEl.addEventListener('touchmove', e => {
      if (e.target !== volInput && barInner.scrollWidth <= barInner.clientWidth + 1) e.preventDefault();
    }, { passive: false });
  }

  addEventListener('keydown', e => {
    if (e.key === 'Escape' && barVisible) {
      if (barEl.contains(document.activeElement)) document.activeElement.blur();
      hideBar();
    }
  });

  function title(show) {
    titleShown = Boolean(show);
    titleEl.classList.toggle('show', titleShown);
    if (titleShown) {
      hideBar();
    }
  }

  function hint(text) {
    if (!text) {
      hintTimer = 0;
      hintEl.classList.remove('show');
      return;
    }
    hintEl.textContent = String(text);
    hintEl.classList.add('show');
    hintTimer = 5.5;
  }

  function set(next = {}) {
    if (!next || typeof next !== 'object') return;
    if (next.time !== undefined) st.time = next.time;
    if (next.season !== undefined) st.season = next.season;
    if (next.weather !== undefined) st.weather = next.weather;
    if (next.camera !== undefined) st.camera = next.camera;
    if (next.quality !== undefined) st.quality = next.quality;
    if (next.volume !== undefined) {
      st.volume = clamp(Number(next.volume) || 0, 0, 1);
      if (st.volume > 0.005) lastVolume = st.volume;
    }
    if (next.muted !== undefined) st.muted = Boolean(next.muted);
    if (next.sleep !== undefined) st.sleep = Number(next.sleep) || 0;
    if (next.fullscreen !== undefined) st.fullscreen = Boolean(next.fullscreen);
    renderControls();
  }

  function fade(v) {
    fadeEl.style.opacity = String(clamp(Number(v) || 0, 0, 1));
  }

  function update(dt = 0.016) {
    const d = clamp(dt, 0, 0.2);
    const kbFocus = Boolean(barEl.querySelector(':focus-visible'));
    if (barVisible && !menuOf && !barHover && !kbFocus && !volDragging) {
      barTimer -= d;
      if (barTimer <= 0) hideBar();
    }
    if (hintTimer > 0) {
      hintTimer -= d;
      if (hintTimer <= 0) hintEl.classList.remove('show');
    }
  }

  renderControls();

  return { update, title, hint, on, set, fade, book, openBook };
}
