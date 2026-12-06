/**
 * Roar & Snore — Web Audio API: Microphone Capture, 1.6s Anti-Feedback Guard,
 * Dedicated Decoupled Attention Bell Synth & Classroom/Battle SFX
 */
(function (global) {
  'use strict';

  let audioCtx = null;
  let analyser = null;
  let micStream = null;
  let timeData = null;
  let freqData = null;
  let micActive = false;
  let micGuardUntil = 0;

  function ensureAudioCtx() {
    if (!audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function triggerMicGuard(durationMs = 1600) {
    const ms = Math.max(0, Number(durationMs) || 0);
    micGuardUntil = Math.max(micGuardUntil, performance.now() + ms);
  }

  function isMicGuarded(now = performance.now()) {
    return now < micGuardUntil;
  }

  function getMicGuardUntil() {
    return micGuardUntil;
  }

  function isMicActive() {
    return micActive;
  }

  async function populateMicDevices(selectEl, selectedDeviceId = '') {
    if (!selectEl || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices.filter((d) => d.kind === 'audioinput');
      selectEl.innerHTML = '<option value="">Default Microphone</option>';
      inputs.forEach((d, idx) => {
        const opt = document.createElement('option');
        opt.value = d.deviceId;
        opt.textContent = d.label || `Microphone ${idx + 1}`;
        if (d.deviceId === selectedDeviceId) opt.selected = true;
        selectEl.appendChild(opt);
      });
    } catch (e) {
      // Enumerate permission unavailable before mic grant; keep default option.
    }
  }

  async function startMic(deviceId = '') {
    try {
      const ctx = ensureAudioCtx();
      if (!ctx || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return { ok: false, error: new Error('Web Audio / getUserMedia unavailable') };
      }

      let fallbackToDefault = false;

      const audioConstraints = deviceId
        ? {
            deviceId: { exact: deviceId },
            echoCancellation: true,
            noiseSuppression: false,
            autoGainControl: false
          }
        : {
            echoCancellation: true,
            noiseSuppression: false,
            autoGainControl: false
          };

      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints, video: false });
      } catch (constraintErr) {
        if (constraintErr?.name !== 'OverconstrainedError' && constraintErr?.name !== 'NotFoundError') {
          throw constraintErr;
        }
        fallbackToDefault = true;
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }

      const source = ctx.createMediaStreamSource(micStream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.7;
      source.connect(analyser);
      timeData = new Uint8Array(analyser.fftSize);
      freqData = new Uint8Array(analyser.frequencyBinCount);
      micActive = true;

      return { ok: true, deviceId: fallbackToDefault ? '' : (deviceId || '') };
    } catch (err) {
      if (micStream) {
        try {
          micStream.getTracks().forEach((track) => track.stop());
        } catch (e) {}
      }
      micActive = false;
      analyser = null;
      timeData = null;
      freqData = null;
      micStream = null;
      return { ok: false, error: err };
    }
  }

  function stopMic() {
    if (micStream) {
      try {
        micStream.getTracks().forEach((t) => t.stop());
      } catch (e) {}
      micStream = null;
    }
    analyser = null;
    timeData = null;
    freqData = null;
    micActive = false;
  }

  function readMicVolume(micGain = 1.2) {
    if (!micActive || !analyser || !timeData) return 0;
    if (isMicGuarded(performance.now())) return 0;

    analyser.getByteTimeDomainData(timeData);
    let sum = 0;
    for (let i = 0; i < timeData.length; i++) {
      const norm = (timeData[i] - 128) / 128;
      sum += norm * norm;
    }
    const rms = Math.sqrt(sum / timeData.length);
    return Math.min(100, rms * 265 * micGain);
  }

  function readFrequencyBands(bandCount = 24, micGain = 1.2) {
    if (!micActive || !analyser || !freqData || typeof analyser.getByteFrequencyData !== 'function') {
      return null;
    }
    if (isMicGuarded(performance.now())) return null;

    analyser.getByteFrequencyData(freqData);
    const usableBins = Math.max(bandCount, Math.floor(freqData.length * 0.65));
    const gainScale = Math.max(0.5, Number(micGain) || 1.2);
    const bands = new Array(bandCount);

    for (let b = 0; b < bandCount; b++) {
      const start = Math.floor((b / bandCount) * usableBins);
      const end = Math.max(start + 1, Math.floor(((b + 1) / bandCount) * usableBins));
      let acc = 0;
      for (let i = start; i < end; i++) {
        acc += freqData[i];
      }
      const avg = acc / Math.max(1, end - start);
      bands[b] = Math.max(0, Math.min(1, (avg / 255) * gainScale));
    }
    return bands;
  }

  function scheduleStrike(ctx, startAt, baseFreq, gainScale, decaySec) {
    // Crisp metallic striker transient
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(baseFreq * 2.45, startAt);
    clickOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.15, startAt + 0.045);
    clickGain.gain.setValueAtTime(0.001, startAt);
    clickGain.gain.linearRampToValueAtTime(0.18 * gainScale, startAt + 0.006);
    clickGain.gain.exponentialRampToValueAtTime(0.0008, startAt + 0.06);
    clickOsc.connect(clickGain).connect(ctx.destination);
    clickOsc.start(startAt);
    clickOsc.stop(startAt + 0.07);

    // Rich bell harmonic partials
    [1, 2, 3].forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * mult, startAt);
      const peak = (0.26 / (idx + 1)) * gainScale;
      g.gain.setValueAtTime(0.001, startAt);
      g.gain.linearRampToValueAtTime(peak, startAt + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, startAt + decaySec / (1 + idx * 0.18));
      osc.connect(g).connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + decaySec + 0.06);
    });
  }

  /**
   * Dedicated Attention Bell Synth — completely independent of general `sfxEnabled`.
   */
  function playBell(tone = 'classic', volume = 0.9) {
    try {
      const ctx = ensureAudioCtx();
      if (!ctx) return false;
      const now = ctx.currentTime;
      const vol = Math.max(0.05, Math.min(1.0, Number(volume) || 0.9));

      if (tone === 'double') {
        triggerMicGuard(1850);
        scheduleStrike(ctx, now, 1174.66, vol, 1.0);
        scheduleStrike(ctx, now + 0.23, 1174.66, vol * 1.05, 1.25);
      } else if (tone === 'chime') {
        triggerMicGuard(1750);
        const triad = [1046.5, 1318.5, 1567.98];
        triad.forEach((freq, idx) => {
          const t = now + idx * 0.075;
          const osc = ctx.createOscillator();
          const shimmer = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t);
          shimmer.type = 'sine';
          shimmer.frequency.setValueAtTime(freq * 2, t);

          const shimmerGain = ctx.createGain();
          shimmerGain.gain.setValueAtTime(0.28, t);

          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.19 * vol, t + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 1.45);

          osc.connect(g);
          shimmer.connect(shimmerGain).connect(g);
          g.connect(ctx.destination);

          osc.start(t);
          shimmer.start(t);
          osc.stop(t + 1.5);
          shimmer.stop(t + 1.5);
        });
      } else {
        triggerMicGuard(1600);
        scheduleStrike(ctx, now, 1046.5, vol, 1.45);
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * General Beast, Battle & Classroom Feedback SFX.
   */
  function playSfx(type, sfxEnabled = true, sfxVolume = 0.8, opts = {}) {
    if (!sfxEnabled || !type || type === 'none') return false;
    if (type === 'bell') {
      return playBell(opts.tone || 'classic', sfxVolume);
    }

    try {
      const ctx = ensureAudioCtx();
      if (!ctx) return false;
      const now = ctx.currentTime;
      const vol = Math.max(0.05, Math.min(1.0, Number(sfxVolume) || 0.8));

      if (type === 'battleHit') {
        // Gentle punchy sonic pulse — intentionally NO micGuard so continuous roaring keeps registering!
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const pitchShift = opts.isCrit ? 340 : 240;
        osc.frequency.setValueAtTime(pitchShift, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime((opts.isCrit ? 0.14 : 0.09) * vol, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        osc.connect(g).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.09);
        return true;
      }

      if (type === 'bossKo') {
        triggerMicGuard(2000);
        // Sub bass power-down drop
        const boom = ctx.createOscillator();
        const boomGain = ctx.createGain();
        boom.type = 'sawtooth';
        boom.frequency.setValueAtTime(190, now);
        boom.frequency.exponentialRampToValueAtTime(42, now + 0.48);
        boomGain.gain.setValueAtTime(0.22 * vol, now);
        boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
        boom.connect(boomGain).connect(ctx.destination);
        boom.start(now);
        boom.stop(now + 0.55);

        // Victorious fanfare triad after drop
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          const t = now + 0.14 + idx * 0.09;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.18 * vol, t + 0.012);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
          osc.connect(g).connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.48);
        });
        return true;
      }

      if (type === 'shhh') {
        triggerMicGuard(1600);
        const len = Math.floor(ctx.sampleRate * 0.65);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const flt = ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(2800, now);
        flt.Q.setValueAtTime(2.5, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.22 * vol, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        src.connect(flt).connect(g).connect(ctx.destination);
        src.start(now);
        return true;
      }

      if (type === 'chime' || type === 'beep') {
        triggerMicGuard(1600);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(type === 'beep' ? 660 : 587.33, now);
        osc.frequency.exponentialRampToValueAtTime(type === 'beep' ? 520 : 880, now + 0.25);
        g.gain.setValueAtTime(0.18 * vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.connect(g).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.42);
        return true;
      }

      if (type === 'roar') {
        triggerMicGuard(1600);
        const basePitch = opts.character === 'dragon' ? 135 : 175;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(basePitch, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.9);
        g.gain.setValueAtTime(0.26 * vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
        osc.connect(g).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.0);

        const len = Math.floor(ctx.sampleRate * 0.85);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const flt = ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(750, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.2 * vol, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        src.connect(flt).connect(ng).connect(ctx.destination);
        src.start(now);
        return true;
      }

      if (type === 'applause') {
        triggerMicGuard(1600);
        for (let c = 0; c < 14; c++) {
          const t = now + c * 0.08 + Math.random() * 0.04;
          const len = Math.floor(ctx.sampleRate * 0.06);
          const buf = ctx.createBuffer(1, len, ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.3));
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const flt = ctx.createBiquadFilter();
          flt.type = 'bandpass';
          flt.frequency.setValueAtTime(1100 + Math.random() * 700, t);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.18 * vol, t);
          src.connect(flt).connect(g).connect(ctx.destination);
          src.start(t);
        }
        return true;
      }

      if (type === 'starBreak') {
        triggerMicGuard(900);
        const notes = [520, 330, 210];
        notes.forEach((f, idx) => {
          const t = now + idx * 0.085;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(f, t);
          osc.frequency.exponentialRampToValueAtTime(f * 0.85, t + 0.14);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.16 * vol, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
          osc.connect(g).connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.18);
        });
        return true;
      }

      if (type === 'levelup' || type === 'victory' || type === 'star') {
        triggerMicGuard(1600);
        const notes = type === 'star' ? [523.25, 659.25, 783.99] : [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, now + idx * 0.1);
          g.gain.setValueAtTime(0.2 * vol, now + idx * 0.1);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.38);
          osc.connect(g).connect(ctx.destination);
          osc.start(now + idx * 0.1);
          osc.stop(now + idx * 0.1 + 0.4);
        });
        return true;
      }

      return false;
    } catch (e) {
      return false;
    }
  }

  global.RoarAudio = {
    ensureAudioCtx,
    triggerMicGuard,
    isMicGuarded,
    getMicGuardUntil,
    isMicActive,
    populateMicDevices,
    startMic,
    stopMic,
    readMicVolume,
    readFrequencyBands,
    playBell,
    playSfx
  };
})(window);
