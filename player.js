'use strict';
(function () {
  const box = document.getElementById('video');
  const args = new URLSearchParams(location.search);
  const channel = args.get('channel'), vod = args.get('video'), clip = args.get('clip');
  const parent = location.hostname;
  if (!location.search) {
    box.textContent = 'StreamLite TV · Player pronto. Scegli un canale dalla Fire TV.';
    return;
  }
  if (location.protocol !== 'https:' || !parent ||
      [channel, vod, clip].filter(Boolean).length !== 1 ||
      !(vod ? /^\d+$/.test(vod) : clip ? /^[\w-]+$/.test(clip) : channel && /^\w+$/.test(channel))) {
    box.textContent = 'Apri questa pagina HTTPS con un canale, un video o una clip.';
    return;
  }
  if (clip) {
    const frame = document.createElement('iframe');
    frame.src = 'https://clips.twitch.tv/embed?clip=' + encodeURIComponent(clip) + '&parent=' + parent + '&autoplay=true';
    frame.allow = 'autoplay; fullscreen';
    frame.width = '100%';
    box.appendChild(frame);
    return;
  }
  if (!window.Twitch) {
    box.textContent = 'Player Twitch non disponibile.';
    return;
  }
  const P = Twitch.Player;
  const start = /^\d{1,7}$/.test(args.get('start')) ? Number(args.get('start')) : 0;
  const player = new P('video', {
    width:'100%', height:'100%', parent:[parent], autoplay:true, muted:false,
    ...(vod ? {video:'v' + vod, time:start + 's'} : {channel})
  });
  let ready = false, event = 'START', chat = false;
  function showChat(on) {
    if (vod) return;
    if (!on && chat) document.getElementById('chat').remove();
    if (on && !chat && innerWidth >= 720) {
      const frame = document.createElement('iframe');
      frame.id = 'chat';
      frame.src = 'https://www.twitch.tv/embed/' + channel + '/chat?darkpopout&parent=' + parent;
      document.body.appendChild(frame);
    }
    chat = !!document.getElementById('chat');
  }
  for (const name of ['READY','PLAY','PLAYING','PAUSE','OFFLINE','ONLINE','ENDED','PLAYBACK_BLOCKED']) {
    player.addEventListener(P[name], () => {
      if (name === 'READY') ready = true;
      if (name !== 'READY' || event === 'START') event = name;
    });
  }
  window.streamLite = {
    read() {
      if (!ready) return { event };
      // Alcuni browser non forniscono statistiche finché il primo fotogramma non è pronto.
      let stats = {}, q = [];
      try { stats = player.getPlaybackStats() || {}; } catch (_) {}
      try { q = player.getQualities() || []; } catch (_) {}
      return {
        event, chat, paused:player.isPaused(), ended:player.getEnded(),
        quality:player.getQuality(), time:vod ? player.getCurrentTime() : null,
        duration:vod ? player.getDuration() : null,
        levels:q.map(x => typeof x === 'string' ? {id:x,label:x} :
          {id:x.group || x.name, label:x.name || x.group}),
        stats
      };
    },
    play() { if (ready) { player.setMuted(false); player.play(); } },
    pause() { if (ready) player.pause(); },
    seek(seconds) {
      if (!ready || !vod || !Number.isFinite(seconds)) return false;
      const duration = player.getDuration();
      if (!(duration > 0)) return false;
      player.seek(Math.max(0, Math.min(duration - 1, seconds)));
      return true;
    },
    quality(id) {
      if (ready && this.read().levels.some(x => x.id === id)) player.setQuality(id);
    },
    chat:showChat
  };
  if (args.get('chat') === '1') showChat(true);
})();
