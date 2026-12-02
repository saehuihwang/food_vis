/* A muted YouTube excerpt behind a passage: it plays from `start` to `end`
   while the passage is on screen, loops back to `start`, and pauses when the
   reader scrolls away. Embedded with YouTube's own player. */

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
  // the dark and the film come up as the section arrives and go as it leaves,
  // so the page passes from paper to film and back without an edge
  // The last line fades as it scrolls away, and the words turn from white to
  // ink with it, so they stay legible on whatever is behind them
  const lines = [...section.querySelectorAll('.statement p')];
  const ink = d3.interpolateRgb('#17150F', '#fbf7ee');
  const fade = () => {
    const r = section.getBoundingClientRect(), vh = window.innerHeight;
    const inn = Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.7)));
    const out = Math.max(0, Math.min(1, (r.bottom - vh * 0.25) / (vh * 0.85)));
    const o = Math.min(inn, out);
    box.style.opacity = o.toFixed(3);
    // it plays while any of it shows, and pauses only once it has faded out,
    // so YouTube's pause mark never appears on screen
    const now = o > 0.01;
    if (now !== want) { want = now; if (want) go(); else if (ready) player.pauseVideo(); }
    for (const p of lines) {
      p.style.color = ink(o);
      p.style.textShadow = `0 2px 20px rgba(0,0,0,${(0.6 * o).toFixed(2)})`;
    }
  };
  addEventListener('scroll', fade, { passive: true }); addEventListener('resize', fade); fade();
}
