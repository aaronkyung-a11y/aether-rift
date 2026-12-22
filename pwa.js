// Loaded before the game modules so an early Chromium install offer isn't lost.
(() => {
  'use strict';
  const display = matchMedia('(display-mode: standalone)');
  const minimal = matchMedia('(display-mode: minimal-ui)');
  const fullscreen = matchMedia('(display-mode: fullscreen)');
  const standalone = () => display.matches || minimal.matches || navigator.standalone === true;
  const inApp = () => standalone() || fullscreen.matches;
  const base = new URL('./', location.href);
  const reminderKey = 'rift-install-remind-after';
  const installedKey = 'rift-install-confirmed';
  const week = 7 * 24 * 60 * 60 * 1000;
  let offer, installing = false, installed = false, quiet = false, update = () => {};
  // Storage can be unavailable in private browsing or embedded previews.
  let previouslyInstalled = false;
  try {
    quiet = Number(localStorage.getItem(reminderKey)) > Date.now();
    previouslyInstalled = localStorage.getItem(installedKey) === '1';
  } catch {}
  // We cannot observe every uninstall. Only suppress automatic invitations
  // across sessions, keeping the toolbar button available in the browser.
  function rememberInstall(value) {
    previouslyInstalled = value;
    try {
      if (value) localStorage.setItem(installedKey, '1');
      else localStorage.removeItem(installedKey);
    } catch {}
  }
  // Browser fullscreen can be temporary. Don't record it as an installation.
  if (standalone()) rememberInstall(true);
  function postpone() {
    quiet = true;
    try { localStorage.setItem(reminderKey, String(Date.now() + week)); } catch {}
  }
  window.addEventListener('beforeinstallprompt', event => {
    if (standalone() || (fullscreen.matches && !document.fullscreenElement)) return;
    event.preventDefault();
    installed = false;
    if (previouslyInstalled) rememberInstall(false);
    offer = event;
    update();
  });
  window.addEventListener('appinstalled', () => {
    offer = null;
    installed = true;
    rememberInstall(true);
    update();
  });
  display.addEventListener?.('change', () => update());
  minimal.addEventListener?.('change', () => update());
  fullscreen.addEventListener?.('change', () => update());

  // Let the browser finish fetching the boot video and the initial view first.
  if (isSecureContext && 'serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
      try {
        const registration = await navigator.serviceWorker.register(new URL('sw.js', base), {
          scope: base.href, updateViaCache: 'none'
        });
        // A full cache may be waiting on another game window or a live match.
        // Never interrupt a sortie or replace the assets underneath it.
        const ready = () => {
          if (!registration.waiting || !navigator.serviceWorker.controller) return;
          const tag = document.getElementById('releaseTag');
          const notice = document.getElementById('updateReady');
          const help = document.getElementById('help');
          tag.textContent = 'NEW';
          notice.hidden = false;
          help.title = '새 버전 적용 방법 · 조작법';
          help.setAttribute('aria-label', help.title);
        };
        const watch = () => registration.installing?.addEventListener('statechange', ready);
        registration.addEventListener('updatefound', watch);
        watch();
        ready();
      } catch (err) {
        console.warn('오프라인 저장을 시작하지 못했습니다.', err);
      }
    }, {once: true});
  }

  function instructions() {
    const ua = navigator.userAgent;
    const ios = /iP(hone|ad|od)/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!isSecureContext) return '앱을 설치하려면 HTTPS로 배포된 게임 주소를 브라우저에서 열어 주세요.';
    if (self !== top || /; wv\)|FBAN|FBAV|Instagram|KAKAOTALK|NAVER\(|Line\//i.test(ua)) {
      const browser = ios ? 'Safari' : 'Chrome';
      return '게임 주소를 복사해 ' + browser + '에서 직접 열고 타이틀의 ‘앱으로 설치’를 다시 누르세요.';
    }
    if (ios) return 'Safari에서 공유 버튼을 누르고 ‘홈 화면에 추가’를 선택하세요. ‘웹 앱으로 열기’가 보이면 켠 뒤 ‘추가’를 누르세요.';
    if (/SamsungBrowser/i.test(ua)) return '삼성 인터넷 메뉴에서 ‘현재 페이지 추가’와 ‘홈 화면’을 차례로 선택하세요. ‘앱 설치’가 보이면 눌러 주세요.';
    if (/Android/i.test(ua)) return 'Chrome의 ⋮ 메뉴에서 ‘홈 화면에 추가’를 누르세요. ‘설치’가 보이면 선택한 뒤 안내를 따르세요.';
    if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome\//.test(ua)) return 'Safari의 파일 메뉴에서 ‘Dock에 추가’를 선택하세요. 메뉴가 없으면 Chrome에서 게임 주소를 열어 주세요.';
    return 'Chrome이나 Edge에서 주소창 오른쪽의 설치 아이콘을 누르세요. 아이콘이 없으면 브라우저 메뉴에서 ‘앱’ 또는 ‘설치’를 찾아보세요.';
  }

  function bind() {
    const game = document.getElementById('game');
    const menu = document.getElementById('menu');
    const install = document.getElementById('installApp');
    const share = document.getElementById('shareApp');
    if (!game || !menu || !install) return;
    // A non-modal invitation in the existing toolbar. It follows the same
    // landscape transform as the title and cannot outlive the menu.
    const banner = document.createElement('aside');
    banner.id = 'installBanner';
    banner.hidden = true;
    banner.setAttribute('aria-label', '앱 설치 안내');
    banner.innerHTML = `
      <img width="40" height="40" src="icon-192.png" alt="">
      <div aria-live="polite"><strong>앱으로 설치할까요?</strong><span>아이콘을 눌러 바로 시작하세요.</span></div>
      <button type="button" id="installLater" title="7일 동안 안내 숨기기">나중에</button>
      <button type="button" id="installAccept" aria-haspopup="dialog">앱 설치</button>`;
    install.parentElement.append(banner);
    const accept = banner.querySelector('#installAccept');
    const later = banner.querySelector('#installLater');
    const panel = document.createElement('section');
    panel.className = 'overlay';
    panel.id = 'installPanel';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'installTitle');
    panel.setAttribute('aria-describedby', 'installSteps');
    panel.innerHTML = `
      <div class="installCard">
        <header>
          <img width="54" height="54" src="icon-192.png" alt="">
          <div><small>AETHER RIFT</small><h2 id="installTitle">앱으로 설치</h2></div>
          <button type="button" id="installClose" aria-label="닫기">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>
          </button>
        </header>
        <p id="installSteps"></p>
        <input id="installUrl" aria-label="게임 주소" readonly hidden>
        <footer>
          <button type="button" id="installCopy" aria-live="polite">게임 주소 복사</button>
          <button type="button" id="installNow">설치 시작</button>
        </footer>
      </div>`;
    game.append(panel);
    const close = panel.querySelector('#installClose');
    const copy = panel.querySelector('#installCopy');
    const url = panel.querySelector('#installUrl');
    const now = panel.querySelector('#installNow');
    const title = panel.querySelector('#installTitle');
    const steps = panel.querySelector('#installSteps');
    let shareGuide = false, sharing = false;
    url.value = base.href;
    install.setAttribute('aria-haspopup', 'dialog');

    function hide() {
      if (panel.hidden) return;
      const button = shareGuide ? share : install;
      shareGuide = false;
      panel.hidden = true;
      menu.inert = false;
      if (menu.hidden || game.classList.contains('playing')) return;
      (button.hidden ? document.getElementById('start') : button)?.focus({preventScroll: true});
    }
    function onTitle() {
      return !menu.hidden && !game.classList.contains('playing') &&
        !game.classList.contains('booting') && !document.getElementById('intro');
    }
    function syncBanner() {
      // Once a sortie begins, returning home should not trigger a second
      // invitation. Opening a title overlay only hides it temporarily.
      if (menu.hidden || game.classList.contains('playing')) quiet = true;
      banner.hidden = quiet || previouslyInstalled || install.hidden || installing || !onTitle() || menu.inert || !panel.hidden;
    }
    const observer = new MutationObserver(syncBanner);
    observer.observe(game, {childList: true, attributes: true, attributeFilter: ['class']});
    observer.observe(menu, {attributes: true, attributeFilter: ['inert', 'hidden']});
    update = () => {
      install.hidden = installed || inApp();
      install.disabled = installing;
      // An installed app still needs the link dialog, even if an install
      // event or display-mode change arrives while the link is selected.
      if (shareGuide) return;
      if (install.hidden) hide();
      syncBanner();
      now.hidden = !offer;
      steps.textContent = offer ? '‘설치 시작’을 누르고 브라우저의 설치 창에서 확인하세요.' : instructions();
    };
    update();
    function guide(forShare = false) {
      if (!onTitle() || menu.inert) return;
      shareGuide = forShare;
      if (forShare) {
        title.textContent = '친구에게 공유';
        steps.textContent = '아래 게임 링크를 친구에게 보내세요.';
        now.hidden = true;
      } else {
        update();
        if (install.hidden) return;
        title.textContent = '앱으로 설치';
      }
      menu.inert = true;
      url.hidden = !forShare;
      copy.textContent = '게임 주소 복사';
      panel.hidden = false;
      syncBanner();
      close.focus({preventScroll: true});
    }
    async function requestShare() {
      if (sharing || installing || !onTitle() || menu.inert) return;
      sharing = true;
      try {
        if (navigator.share) {
          try {
            // Share only the game root. Never include a duel code or demo route.
            await navigator.share({
              title: 'AETHER RIFT — 에테르 리프트',
              text: '에테르 리프트에서 같이 출격하자!',
              url: base.href
            });
            return;
          } catch (error) {
            if (error?.name === 'AbortError') return;
          }
        }
        if (!onTitle() || menu.inert) return;
        guide(true);
        await copyLink();
      } finally {
        sharing = false;
      }
    }
    async function requestInstall() {
      if (installing || install.hidden || !onTitle() || (menu.inert && panel.hidden)) return;
      quiet = true;
      syncBanner();
      if (!offer) return guide();
      const available = offer;
      offer = null;
      installing = true;
      hide();
      install.disabled = true;
      try {
        // prompt() must run within the original button gesture.
        const result = await available.prompt();
        const choice = await available.userChoice || result;
        if (choice?.outcome === 'dismissed') postpone();
      } catch {
        guide();
      } finally {
        installing = false;
        update();
      }
    }
    later.addEventListener('click', () => {
      postpone();
      syncBanner();
      install.focus({preventScroll: true});
    });
    accept.addEventListener('click', requestInstall);
    install.addEventListener('click', requestInstall);
    share?.addEventListener('click', requestShare);
    now.addEventListener('click', requestInstall);
    close.addEventListener('click', hide);
    panel.addEventListener('click', event => { if (event.target === panel) hide(); });
    async function copyLink() {
      const forShare = shareGuide;
      try {
        await navigator.clipboard.writeText(base.href);
        if (panel.hidden || shareGuide !== forShare) return;
        copy.textContent = '주소 복사 완료';
        if (forShare) steps.textContent = '게임 링크를 복사했어요. 친구에게 보낼 메시지에 붙여넣으세요.';
      } catch {
        if (panel.hidden || shareGuide !== forShare) return;
        url.hidden = false;
        url.focus();
        url.select();
        copy.textContent = '선택한 주소를 복사하세요';
      }
    }
    copy.addEventListener('click', copyLink);
    // The game handles keyboard shortcuts on window, including Enter and arrows.
    window.addEventListener('keydown', event => {
      if (panel.hidden) return;
      event.stopImmediatePropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        hide();
      } else if (event.key === 'Tab') {
        const focusables = [...panel.querySelectorAll('button:not([hidden]),input:not([hidden])')];
        const i = focusables.indexOf(document.activeElement);
        event.preventDefault();
        focusables[(i + (event.shiftKey ? -1 : 1) + focusables.length) % focusables.length].focus();
      }
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind, {once: true});
  else bind();
})();
