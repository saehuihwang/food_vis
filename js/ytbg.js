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
  new IntersectionObserver(([e]) => {
    want = e.isIntersecting;
    box.classList.toggle('on', want);
    if (want) go(); else if (ready) player.pauseVideo();
  }, { rootMargin: '-20% 0px -20% 0px' }).observe(section);
}
