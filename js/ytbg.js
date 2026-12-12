/* A muted YouTube excerpt behind a passage: it plays from `start` to `end`
   while the passage is on screen, loops back to `start`, and pauses when the
   reader scrolls away. Embedded with YouTube's own player. */
import { C, rgb } from './core.js?v=150';

let apiReady = null;
function api() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (!apiReady) apiReady = new Promise(res => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); res(); };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
      document.head.append(s);
    }
  });
  return apiReady;
}

export async function makeBgVideo(section, { id, start, end }) {
  if (!section) return;
  const box = section.querySelector('.bgv');
  // The two lines share one pinned screen and one grid cell, so the handover
  // between them is the only thing keeping them off each other. It is wired
  // before the player, because YouTube's API can be slow, blocked or absent
  // and the words have to read either way.
  let onCover = () => {};
  const fade = buildFade(section, box, o => onCover(o));
  addEventListener('scroll', fade, { passive: true });
  addEventListener('resize', fade);
  fade();

  await api();
  let ready = false, want = false;
  const player = new YT.Player(box.querySelector('.bgv-player'), {
    host: 'https://www.youtube-nocookie.com', videoId: id,
    playerVars: { autoplay: 0, mute: 1, controls: 0, playsinline: 1, rel: 0, start, end,
      modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0 },
    events: {
      onReady: () => { ready = true; player.mute(); if (want) go(); },
      // at the excerpt's end, back to its start
      onStateChange: e => {
        if (e.data === YT.PlayerState.ENDED || (e.data === YT.PlayerState.PLAYING && player.getCurrentTime() >= end)) {
          player.seekTo(start, true); player.playVideo();
        }
      },
    },
  });
  const go = () => { if (!ready) return; if (player.getCurrentTime() < start - 1 || player.getCurrentTime() > end) player.seekTo(start, true); player.playVideo(); };
  // the excerpt can run past `end` between state changes; keep it inside
  setInterval(() => { if (ready && want && player.getCurrentTime() > end) player.seekTo(start, true); }, 500);
  // it plays while any of it shows, and pauses only once it has faded out,
  // so YouTube's pause mark never appears on screen
  onCover = o => {
    const now = o > 0.01;
    if (now !== want) { want = now; if (want) go(); else if (ready) player.pauseVideo(); }
  };
  fade();
}

/**
 * The dark and the film come up as the section arrives and go as it leaves, so
 * the page passes from paper to film and back without an edge. The words turn
 * from ink to white with it, so they stay legible on whatever is behind them,
 * and across the one pinned screen the first line hands over to the second.
 */
function buildFade(section, box, onCover) {
  const lines = [...section.querySelectorAll('.film-lines p')];
  const ink = d3.interpolateRgb(C['content-primary'], C['content-on-film']);
  return () => {
    const r = section.getBoundingClientRect(), vh = window.innerHeight;
    const inn = Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.7)));
    const out = Math.max(0, Math.min(1, (r.bottom - vh * 0.25) / (vh * 0.85)));
    const o = Math.min(inn, out);
    box.style.opacity = o.toFixed(3);
    onCover(o);
    const span = r.height - vh;
    const t = span > 0 ? Math.max(0, Math.min(1, -r.top / span)) : 0;
    // the first is gone before the second comes, so they never overlap
    const ease = (a, b) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
    const gone = ease(0.32, 0.48), come = ease(0.52, 0.68);
    lines.forEach((p, i) => {
      p.style.color = ink(o);
      const [sr, sg, sb] = rgb('surface-video');
      p.style.textShadow = `0 2px 20px rgba(${sr},${sg},${sb},${(0.6 * o).toFixed(2)})`;
      if (lines.length === 2) {
        p.style.opacity = (i ? come : 1 - gone).toFixed(3);
        p.style.transform = `translateY(${((i ? 1 - come : -gone) * 14).toFixed(1)}px)`;
      }
    });
  };
}
