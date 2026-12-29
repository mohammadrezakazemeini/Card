// ── Audio ──
// Howler is loaded as a classic <script> before this module, so `Howl` is global.
const makeSound = (src, volume) =>
  (typeof Howl === 'undefined') ? null : new Howl({ src: [src], volume, preload: true });

const sounds = {
  slide:  makeSound('swipe.mp3', 0.5),
  click:  makeSound('click.mp3', 0.4),
  reveal: makeSound('whoosh.mp3', 0.3)
};
const play = (name) => { try { sounds[name]?.play(); } catch (_) {} };

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// ── Sticky nav: measure its height so anchors never hide under it ──
const nav = document.querySelector('nav');
if (nav) {
  const measureNav = () =>
    document.documentElement.style.setProperty('--nav-height', nav.offsetHeight + 'px');
  measureNav();
  new ResizeObserver(measureNav).observe(nav);
  nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => play('click')));
}

// ── Generic slider (used by Experience + What I Post) ──
function setupSlider({ slides, dotsHost, previous, next, dotClass, track, video = false, onUser }) {
  if (!slides.length || !dotsHost || !previous || !next) return null;
  let active = 0;

  const dots = slides.map((_, index) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = dotClass;
    dot.setAttribute('aria-label', 'Go to slide ' + (index + 1));
    dot.addEventListener('click', () => { play('click'); show(index); onUser?.(); });
    dotsHost.append(dot);
    return dot;
  });

  function show(index) {
    active = (index + slides.length) % slides.length;
    if (track) track.style.transform = 'translateX(-' + active * 100 + '%)';
    slides.forEach((slide, i) => {
      const selected = i === active;
      slide.classList.toggle('active', selected);
      slide.setAttribute('aria-hidden', String(!selected));
      slide.inert = !selected;
      dots[i].classList.toggle('active', selected);
      dots[i].setAttribute('aria-pressed', String(selected));
      if (video) {
        const clip = slide.querySelector('video');
        if (!clip) return;
        if (selected && !reducedMotion.matches) clip.play().catch(() => {});
        else clip.pause();
      }
    });
  }

  previous.addEventListener('click', () => { play('slide'); show(active - 1); onUser?.(); });
  next.addEventListener('click',     () => { play('slide'); show(active + 1); onUser?.(); });
  reducedMotion.addEventListener('change', () => show(active));
  show(0);

  return { show, step: (d) => show(active + d) };
}

// ── Experience slides (auto-advances every 6s, silently) ──
const experienceTrack = document.getElementById('slidesTrack');
let autoTimer = null;
const experience = setupSlider({
  slides: Array.from(experienceTrack?.querySelectorAll('.slide') || []),
  dotsHost: document.getElementById('slideDots'),
  previous: document.getElementById('prevBtn'),
  next: document.getElementById('nextBtn'),
  dotClass: 'dot',
  track: experienceTrack,
  onUser: restartAuto
});
function restartAuto() {
  clearInterval(autoTimer);
  if (experience && !reducedMotion.matches) {
    autoTimer = setInterval(() => experience.step(1), 6000);
  }
}
restartAuto();

// ── What I Post (video slider) ──
setupSlider({
  slides: Array.from(document.querySelectorAll('.content-slide')),
  dotsHost: document.getElementById('contentSlideDots'),
  previous: document.getElementById('contentPrevious'),
  next: document.getElementById('contentNext'),
  dotClass: 'content-dot',
  video: true
});

// ── Skill bars fill when the section scrolls into view ──
const bars = document.querySelectorAll('.skill-bar-fill');
const barWidths = Array.from(bars).map((b) => b.style.width);
bars.forEach((b) => { b.style.width = '0'; });

const skillsSection = document.getElementById('skills');
if (skillsSection && bars.length) {
  const barObserver = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      play('reveal');
      bars.forEach((b, i) => { b.style.width = barWidths[i]; });
      barObserver.disconnect();
    }
  }, { threshold: 0.3 });
  barObserver.observe(skillsSection);
}

// ── Background music: the 7s loop ──
// Browsers block audio until the visitor interacts, so it starts on the first tap, click or key press.
// ── Background music: the 7s loop ──
const BGM_VOLUME = 0.35;
const BGM_GAP_MS = 100;   // ← space between loops (1000 = 1 second)
const BGM_FADE_MS = 1500;  // ← length of the fade out (1000 = 1 second)

const muteBtn = document.getElementById('muteBtn');

if (typeof Howl !== 'undefined') {
  let userMuted = false;
  let started = false;

  // loop is off so we can wait between repeats
  const music = new Howl({ src: ['bgm.webm', 'bgm.mp3'], volume: BGM_VOLUME });
  music.on('end', () => setTimeout(() => music.play(), BGM_GAP_MS));
  music.on('play', (id) => {
  music.volume(BGM_VOLUME, id);              // reset after the last fade
  const fadeStart = music.duration() * 1000 - BGM_FADE_MS;
  setTimeout(() => music.fade(BGM_VOLUME, 0, BGM_FADE_MS, id), Math.max(0, fadeStart));
});

  // Browsers block audio until the first tap, click or key press
  const events = ['pointerdown', 'pointerup', 'keydown'];
  function start() {
    if (!started && !music.playing()) music.play();
  }
  events.forEach((e) => document.addEventListener(e, start));
  music.on('play', () => {
    started = true;
    events.forEach((e) => document.removeEventListener(e, start));
  });

  // Mute if the visitor chose to, or if the tab is hidden
  const applyMute = () => music.mute(userMuted || document.hidden);
  document.addEventListener('visibilitychange', applyMute);

  muteBtn?.addEventListener('click', () => {
    userMuted = !userMuted;
    applyMute();
    muteBtn.setAttribute('aria-pressed', String(userMuted));
    muteBtn.querySelector('i').className =
      userMuted ? 'fa fa-volume-xmark' : 'fa fa-volume-high';
  });
}