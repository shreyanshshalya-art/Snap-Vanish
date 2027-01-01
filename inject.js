// Snap Vanish — page-world hook. Wraps getUserMedia so the camera feed passes through a local canvas
// (processed by content.js) and the mic can be muted. Nothing here touches the network.
(() => {
  'use strict';
  if (window.__snapVanishHooked || !window.MediaDevices || !navigator.mediaDevices) return;
  window.__snapVanishHooked = true;

  const TO_ISO = 'sv-to-iso', TO_MAIN = 'sv-to-main';
  const send = (o) => document.dispatchEvent(new CustomEvent(TO_ISO, { detail: JSON.stringify(o) }));
  const origGUM = MediaDevices.prototype.getUserMedia;
  const enabledDesc = Object.getOwnPropertyDescriptor(MediaStreamTrack.prototype, 'enabled');
  const hide = (el) => { el.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1;'; el.setAttribute('aria-hidden', 'true'); };
  const mount = (...els) => (document.body || document.documentElement).append(...els);

  // ---------- mic mute (keeps the app's own mute state intact) ----------
  let snapMuted = false;
  const audioTracks = new Set();
  function wrapAudio(track) {
    let want = track.enabled;
    Object.defineProperty(track, 'enabled', {
      configurable: true,
      get() { return want; },
      set(v) { want = !!v; enabledDesc.set.call(track, want && !snapMuted); },
    });
    audioTracks.add(track);
    const drop = () => audioTracks.delete(track);
    track.addEventListener('ended', drop);
    const stop = track.stop.bind(track);
    track.stop = () => { drop(); stop(); };
    if (snapMuted) enabledDesc.set.call(track, false);
  }
  function applyMute(m) {
    snapMuted = m;
    audioTracks.forEach((t) => enabledDesc.set.call(t, t.enabled && !m));
  }

  // ---------- snap click detector (raw mic, local analysis only) ----------
  let clickRatio = 7.5, detStarted = false;
  async function startClickDetector(deviceId) {
    if (detStarted) return; detStarted = true;
    try {
      const s = await origGUM.call(navigator.mediaDevices, {
        audio: { deviceId: deviceId ? { ideal: deviceId } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      await ctx.resume().catch(() => {});
      if (ctx.state !== 'running') { send({ type: 'audio', ok: false }); return; }
      const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0;
      ctx.createMediaStreamSource(s).connect(an);
      const buf = new Float32Array(an.fftSize);
      let base = 0.002, last = 0;
      send({ type: 'audio', ok: true });
      setInterval(() => {
        an.getFloatTimeDomainData(buf);
        let hf = 0, pk = 0;
        for (let i = 1; i < buf.length; i++) { const d = buf[i] - buf[i - 1]; hf += d * d; const a = Math.abs(buf[i]); if (a > pk) pk = a; }
        hf = Math.sqrt(hf / buf.length);
        const now = performance.now();
        const ratio = hf / (base + 1e-5);
        if (ratio > clickRatio && hf > 0.004 && pk > 0.02 && now - last > 160) { last = now; send({ type: 'click', t: now, ratio }); }
        else base += (Math.min(hf, base * 3 + 0.001) - base) * 0.03; // adapt slowly, ignore spikes
      }, 10);
    } catch (e) { send({ type: 'audio', ok: false }); }
  }

  // ---------- camera ----------
  let seq = 0;
  function wrapVideo(real) {
    const id = ++seq, st = real.getSettings();
    const sw = st.width || 1280, sh = st.height || 720, k = Math.min(1, 960 / sw);
    const W = Math.max(2, Math.round((sw * k) / 2) * 2), H = Math.max(2, Math.round((sh * k) / 2) * 2);
    const v = document.createElement('video');
    v.id = 'sv-src-' + id; v.muted = true; v.playsInline = true; v.autoplay = true; v.srcObject = new MediaStream([real]);
    const c = document.createElement('canvas'); c.id = 'sv-out-' + id; c.width = W; c.height = H;
    hide(v); hide(c); mount(v, c); v.play().catch(() => {});
    const out = c.captureStream(30).getVideoTracks()[0];

    // Safety net: until content.js takes over, just mirror the camera so the picture never goes black.
    const g = c.getContext('2d');
    const fb = setInterval(() => {
      if (c.dataset.svOwned === '1') { clearInterval(fb); return; }
      if (v.readyState >= 2) g.drawImage(v, 0, 0, W, H);
    }, 33);

    Object.defineProperty(out, 'label', { get: () => real.label });
    out.getSettings = () => ({ ...real.getSettings(), width: c.width, height: c.height, frameRate: 30 });
    out.getCapabilities = () => (real.getCapabilities ? real.getCapabilities() : {});
    out.applyConstraints = () => Promise.resolve();
    const stop = out.stop.bind(out);
    let done = false;
    const cleanup = () => { if (done) return; done = true; clearInterval(fb); send({ type: 'detach', id }); try { real.stop(); } catch (e) {} v.srcObject = null; v.remove(); c.remove(); };
    out.stop = () => { stop(); cleanup(); };
    real.addEventListener('ended', () => { cleanup(); out.dispatchEvent(new Event('ended')); });
    send({ type: 'attach', id });
    return out;
  }

  const hooked = {
    async getUserMedia(constraints) {
      const stream = await origGUM.call(this, constraints);
      try {
        const out = new MediaStream();
        stream.getAudioTracks().forEach((t) => { wrapAudio(t); out.addTrack(t); });
        stream.getVideoTracks().forEach((t) => out.addTrack(wrapVideo(t)));
        if (stream.getVideoTracks().length || stream.getAudioTracks().length) {
          const at = stream.getAudioTracks()[0];
          startClickDetector(at && at.getSettings().deviceId);
        }
        return out;
      } catch (e) { console.warn('[Snap Vanish] hook failed, passing camera through untouched', e); return stream; }
    },
  };
  MediaDevices.prototype.getUserMedia = hooked.getUserMedia;

  document.addEventListener(TO_MAIN, (e) => {
    let m; try { m = JSON.parse(e.detail); } catch (_) { return; }
    if (m.type === 'mute') applyMute(!!m.muted);
    else if (m.type === 'cfg' && m.clickRatio) clickRatio = m.clickRatio;
  });
})();
