// =============================================================
//  BAND CORP — musique d'ambiance générative (Web Audio API)
//
//  Aucune fichier audio : tout est synthétisé en direct.
//  - La musique est composée au hasard, section par section (8 mesures) :
//    progression d'accords, motif mélodique, couches actives, tonalité, tempo.
//  - Après quelques sections, fondu de sortie, courte pause, puis un nouveau
//    morceau démarre en fondu d'entrée : jamais deux fois la même boucle.
//  - Édition Noël : grelots, glockenspiel, swing et tonalité majeure.
//
//  API : BandMusic.start(xmas), .stop(), .setXmas(bool), .toggleMute(),
//        .isMuted(), .drumroll(seconds)
// =============================================================
(() => {
  "use strict";

  const VOLUME = 0.6;
  const LOOKAHEAD = 0.15;   // secondes planifiées à l'avance
  const FADE_IN = 3;
  const FADE_OUT = 4;

  let ctx = null, master = null, musicBus = null, sfxBus = null, reverb = null, noise = null;
  let timer = null, pauseTimer = null;
  let running = false, xmas = false, pendingXmas = null;
  let muted = localStorage.getItem("bc_music") === "0";
  let song = null;          // morceau en cours (tonalité, tempo, sections…)
  let step = 0, nextTime = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // ---------- Initialisation audio ----------
  function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    const makeup = ctx.createGain();
    makeup.gain.value = 2.4; // compense la compression : la musique doit s'entendre en soirée
    master.connect(comp).connect(makeup).connect(ctx.destination);

    musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(master);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 1.4;
    sfxBus.connect(master);

    // Réverbération : réponse impulsionnelle générée (bruit qui décroît)
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.4;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.28;
    reverb.connect(wet).connect(musicBus);

    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }

  // Envoie un son vers la sortie musique (+ un peu de réverbération)
  function out(node, send = 0.5, bus = musicBus) {
    node.connect(bus);
    if (send > 0 && bus === musicBus) {
      const s = ctx.createGain();
      s.gain.value = send;
      node.connect(s).connect(reverb);
    }
  }

  function env(gainNode, t, peak, attack, decay) {
    const g = gainNode.gain;
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(peak, t + attack);
    g.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  // ---------- Instruments synthétisés ----------
  function osc(type, freq, t, dur, peak, attack, decay, dest, detune = 0) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    o.detune.value = detune;
    env(g, t, peak, attack, decay);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
    return o;
  }

  function pad(notes, t, dur) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = xmas ? 1400 : 1100;
    f.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(xmas ? 0.035 : 0.045, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    f.connect(g);
    out(g, 0.9);
    notes.forEach((m) => {
      [-7, 7].forEach((det) => {
        const o = ctx.createOscillator();
        o.type = xmas ? "triangle" : "sawtooth";
        o.frequency.value = mtof(m);
        o.detune.value = det;
        o.connect(f);
        o.start(t);
        o.stop(t + dur + 0.1);
      });
    });
  }

  function bass(m, t, len) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 420;
    const g = ctx.createGain();
    env(g, t, 0.16, 0.01, len);
    f.connect(g);
    out(g, 0.05);
    const o = ctx.createOscillator();
    o.type = xmas ? "triangle" : "sawtooth";
    o.frequency.value = mtof(m);
    o.connect(f);
    o.start(t);
    o.stop(t + len + 0.1);
  }

  function pluck(m, t, vel = 1) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(3200, t);
    f.frequency.exponentialRampToValueAtTime(500, t + 0.25);
    const g = ctx.createGain();
    env(g, t, 0.05 * vel, 0.005, 0.3);
    f.connect(g);
    out(g, 0.6);
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.value = mtof(m);
    o.connect(f);
    o.start(t);
    o.stop(t + 0.4);
  }

  // Glockenspiel / célesta : partiels inharmoniques et décroissance rapide
  function bell(m, t, vel = 1) {
    const g = ctx.createGain();
    g.gain.value = 1;
    out(g, 0.8);
    const f0 = mtof(m);
    osc("sine", f0, t, 0, 0.07 * vel, 0.002, 1.4, g);
    osc("sine", f0 * 2.76, t, 0, 0.025 * vel, 0.002, 0.5, g);
    osc("sine", f0 * 5.4, t, 0, 0.012 * vel, 0.002, 0.25, g);
  }

  function lead(m, t, len) {
    const g = ctx.createGain();
    env(g, t, 0.045, 0.02, len);
    out(g, 0.7);
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = mtof(m);
    // léger vibrato
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = 5.5;
    lg.gain.value = 4;
    lfo.connect(lg).connect(o.detune);
    o.connect(g);
    o.start(t); lfo.start(t);
    o.stop(t + len + 0.1); lfo.stop(t + len + 0.1);
  }

  function noiseHit(t, type, freq, q, peak, decay, send = 0.2, bus = musicBus) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    env(g, t, peak, 0.002, decay);
    src.connect(f).connect(g);
    out(g, send, bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + decay + 0.05);
  }

  function kick(t, bus = musicBus, peak = 0.5) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    env(g, t, peak, 0.003, 0.32);
    o.connect(g);
    out(g, 0, bus);
    o.start(t);
    o.stop(t + 0.4);
  }

  const hat = (t, vel = 1) => noiseHit(t, "highpass", 7500, 0.7, 0.05 * vel, 0.045, 0.05);
  const snare = (t, vel = 1, bus = musicBus) => noiseHit(t, "bandpass", 1800, 0.8, 0.13 * vel, 0.16, 0.35, bus);
  // Grelots : bruit très aigu et résonant, en petites grappes
  function sleigh(t, vel = 1, bus = musicBus) {
    for (let i = 0; i < 3; i++) noiseHit(t + i * 0.012, "bandpass", rand(8500, 11000), 6, 0.07 * vel, 0.07, 0.3, bus);
  }

  // ---------- Harmonie ----------
  const MAJOR = { I: [0, 4, 7], ii: [2, 5, 9], iii: [4, 7, 11], IV: [5, 9, 12], V: [7, 11, 14], vi: [9, 12, 16] };
  const MINOR = { i: [0, 3, 7], III: [3, 7, 10], iv: [5, 8, 12], v: [7, 10, 14], VI: [8, 12, 15], VII: [10, 14, 17] };
  const PROGS_XMAS = [["I", "vi", "IV", "V"], ["I", "IV", "ii", "V"], ["I", "iii", "IV", "V"], ["IV", "V", "iii", "vi"], ["I", "V", "vi", "IV"]];
  const PROGS_MAJOR = [["vi", "IV", "I", "V"], ["I", "V", "vi", "IV"], ["IV", "I", "V", "vi"]];
  const PROGS_MINOR = [["i", "VI", "III", "VII"], ["i", "iv", "VI", "v"], ["i", "VII", "VI", "VII"], ["VI", "VII", "i", "i"]];

  const SECTION_PLANS = [
    ["intro", "groove", "full", "break", "full"],
    ["intro", "full", "groove", "full"],
    ["intro", "groove", "break", "full", "full"],
  ];
  const LAYERS = {
    intro:  { drums: false, hats: true,  bass: false, pad: true,  arp: true,  melody: false, bells: true },
    groove: { drums: true,  hats: true,  bass: true,  pad: true,  arp: true,  melody: false, bells: true },
    full:   { drums: true,  hats: true,  bass: true,  pad: true,  arp: true,  melody: true,  bells: true },
    break:  { drums: false, hats: false, bass: true,  pad: true,  arp: false, melody: true,  bells: false },
  };

  // Motif rythmique et mélodique sur 2 mesures (32 doubles-croches)
  function makeMotif() {
    const rhythm = [];
    const contour = [];
    let deg = Math.floor(rand(0, 5));
    for (let i = 0; i < 32; i++) {
      const strong = i % 4 === 0;
      const on = Math.random() < (strong ? 0.6 : i % 2 === 0 ? 0.3 : 0.08);
      rhythm.push(on);
      if (on) {
        deg = Math.max(0, Math.min(7, deg + pick([-2, -1, -1, 0, 1, 1, 2])));
        contour.push(deg);
      } else contour.push(null);
    }
    // le dernier temps de la phrase reste calme pour « respirer »
    for (let i = 28; i < 32; i++) rhythm[i] = false;
    return { rhythm, contour };
  }

  function newSong() {
    const isXmas = xmas;
    const minor = !isXmas && Math.random() < 0.6;
    const progs = isXmas ? PROGS_XMAS : minor ? PROGS_MINOR : PROGS_MAJOR;
    song = {
      xmas: isXmas,
      chords: minor ? MINOR : MAJOR,
      root: 48 + pick([0, 2, 3, 5, 7, 9]),   // do, ré, mi♭, fa, sol, la
      bpm: (isXmas ? 108 : 94) + Math.round(rand(-6, 6)),
      swing: isXmas ? 0.16 : Math.random() < 0.3 ? 0.1 : 0,
      plan: pick(SECTION_PLANS),
      section: 0,
      progs,
      prog: pick(progs),
      motif: makeMotif(),
      kickPattern: pick([[0, 8], [0, 8, 10], [0, 6, 8], [0, 7, 10]]),
      arpPattern: pick([[0, 1, 2, 1], [0, 1, 2, 3], [2, 1, 0, 1], [0, 2, 1, 2]]),
    };
    step = 0;
  }

  // Nouvelle section : on varie la progression ou le motif de temps en temps
  function nextSection() {
    song.section++;
    if (song.section >= song.plan.length) return false;
    if (Math.random() < 0.5) song.prog = pick(song.progs);
    if (Math.random() < 0.6) song.motif = makeMotif();
    if (Math.random() < 0.3) song.arpPattern = pick([[0, 1, 2, 1], [0, 1, 2, 3], [2, 1, 0, 1], [0, 2, 1, 2]]);
    return true;
  }

  function scheduleStep(s, t) {
    const pos = s % 16;
    const bar = Math.floor(s / 16);
    const barInSection = bar % 8;
    if (pos === 0 && barInSection === 0 && bar > 0 && !nextSection()) {
      endCycle(t);
      return false;
    }
    const layer = LAYERS[song.plan[song.section]];
    const chordName = song.prog[bar % song.prog.length];
    const chord = song.chords[chordName].map((n) => n + song.root);
    const stepDur = 60 / song.bpm / 4;
    const lastBar = song.section === song.plan.length - 1 && barInSection === 7;

    // Petit fill de batterie à la fin de chaque section
    const fill = barInSection === 7 && pos >= 12 && layer.drums;

    if (layer.pad && pos === 0) pad(chord.map((n) => n + 12), t, stepDur * 16);
    if (layer.bass) {
      if (pos === 0) bass(chord[0] - 12, t, stepDur * 5);
      if (pos === 8 || (pos === 14 && Math.random() < 0.5)) bass(chord[Math.random() < 0.7 ? 0 : 2] - 12, t, stepDur * 3);
    }
    if (layer.drums && !fill) {
      if (song.kickPattern.includes(pos)) kick(t);
      if (pos === 4 || pos === 12) snare(t, song.xmas ? 0.6 : 1);
    }
    if (fill) snare(t, 0.4 + (pos - 12) * 0.15);
    if (layer.hats && pos % 2 === 0 && !song.xmas) hat(t, pos % 4 === 2 ? 1 : 0.5);

    // Arpège (synthwave) ou célesta (Noël)
    if (layer.arp && pos % 2 === 0) {
      const idx = song.arpPattern[(pos / 2) % 4];
      const note = chord[idx % 3] + 24 + (idx === 3 ? 12 : 0);
      if (song.xmas) { if (pos % 4 === 0) bell(note, t, 0.6); }
      else pluck(note, t, pos % 4 === 0 ? 1 : 0.6);
    }

    // Grelots : sur les croches, avec des « secousses » aléatoires
    if (song.xmas && layer.bells) {
      if (pos % 2 === 0) sleigh(t, pos % 4 === 0 ? 0.9 : 0.55);
      else if (Math.random() < 0.15) sleigh(t, 0.35);
    }

    // Mélodie : le motif de 2 mesures est réharmonisé sur l'accord en cours
    if (layer.melody) {
      const i = (barInSection % 2) * 16 + pos;
      if (song.motif.rhythm[i]) {
        const scale = song.chords === MINOR ? [0, 3, 5, 7, 10, 12, 15, 17] : [0, 2, 4, 7, 9, 12, 14, 16];
        // on « aimante » les temps forts sur les notes de l'accord
        let note = song.root + 24 + scale[song.motif.contour[i]];
        if (pos % 4 === 0) {
          const tones = chord.flatMap((n) => [n + 24, n + 36]);
          note = tones.reduce((a, b) => (Math.abs(b - note) < Math.abs(a - note) ? b : a));
        }
        let len = 1;
        while (len < 4 && !song.motif.rhythm[i + len] && i + len < 32) len++;
        if (song.xmas) bell(note + 12, t, 1);
        else lead(note, t, stepDur * len * 0.9);
      }
    }
    if (lastBar && pos === 0 && layer.drums) noiseHit(t, "highpass", 5000, 0.5, 0.06, 1.6, 0.5); // cymbale
    return true;
  }

  // ---------- Ordonnanceur ----------
  function tick() {
    if (!running || !song) return;
    while (nextTime < ctx.currentTime + LOOKAHEAD) {
      if (!scheduleStep(step, nextTime)) return;
      const stepDur = 60 / song.bpm / 4;
      const swing = song.swing * stepDur;
      nextTime += step % 2 === 0 ? stepDur + swing : stepDur - swing;
      step++;
    }
  }

  function beginSong() {
    if (pendingXmas !== null) { xmas = pendingXmas; pendingXmas = null; }
    newSong();
    nextTime = ctx.currentTime + 0.1;
    const g = musicBus.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(0, ctx.currentTime);
    g.linearRampToValueAtTime(VOLUME, ctx.currentTime + FADE_IN);
    clearInterval(timer);
    timer = setInterval(tick, 25);
    tick();
  }

  // Fin d'un morceau : fondu de sortie, pause, puis un nouveau morceau
  function endCycle(t) {
    clearInterval(timer);
    timer = null;
    const g = musicBus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + FADE_OUT);
    const pauseMs = (FADE_OUT + rand(5, 11)) * 1000 + (t - ctx.currentTime) * 1000;
    clearTimeout(pauseTimer);
    pauseTimer = setTimeout(() => { if (running) beginSong(); }, pauseMs);
  }

  // ---------- API publique ----------
  window.BandMusic = {
    start(isXmas) {
      init();
      ctx.resume();
      if (running) { this.setXmas(isXmas); return; }
      xmas = !!isXmas;
      pendingXmas = null;
      running = true;
      clearTimeout(pauseTimer);
      beginSong();
    },
    stop(fade = 1.5) {
      if (!ctx || !running) return;
      running = false;
      clearInterval(timer);
      clearTimeout(pauseTimer);
      const g = musicBus.gain;
      const now = ctx.currentTime;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + fade);
    },
    // Le changement de thème prend effet au prochain morceau (en fondu)
    setXmas(isXmas) {
      if (!running || !!isXmas === xmas) { pendingXmas = null; return; }
      pendingXmas = !!isXmas;
      if (song) endCycle(ctx.currentTime);
    },
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      localStorage.setItem("bc_music", muted ? "0" : "1");
      if (master) {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(muted ? 0 : 1, now + 0.4);
      }
      return muted;
    },
    // Roulement de tambour qui s'accélère + cymbale finale (compte à rebours)
    drumroll(seconds = 2.4, festive = xmas) {
      init();
      ctx.resume();
      const t0 = ctx.currentTime + 0.05;
      let t = t0, gap = 0.11;
      while (t < t0 + seconds) {
        const p = (t - t0) / seconds;
        snare(t, 0.25 + p * 0.9, sfxBus);
        gap = Math.max(0.035, gap * 0.96);
        t += gap;
      }
      const end = t0 + seconds;
      kick(end, sfxBus, 0.9);
      noiseHit(end, "highpass", 4000, 0.4, 0.35, 2.4, 0, sfxBus);
      if (festive) for (let i = 0; i < 6; i++) sleigh(end + i * 0.07, 1.4, sfxBus);
    },
  };
})();
