// =============================================================
//  BAND CORP — logique du jeu (une seule page, écran partagé)
// =============================================================
(() => {
  "use strict";

  const MIN_PLAYERS = 3;
  const MAX_PLAYERS = 10;
  const CLAUDE_MODEL = "claude-opus-5-5";
  const AVATAR_COLORS = ["#ff3d7f", "#7c5cff", "#00e5ff", "#ffb800", "#33d17a", "#ff7a1a", "#4da3ff", "#c77dff", "#ff4d4d", "#00d4c8"];

  const app = document.getElementById("app");
  const progressEl = document.getElementById("progress");

  const settings = {
    get apiKey() { return localStorage.getItem("bc_api_key") || ""; },
    set apiKey(v) { v ? localStorage.setItem("bc_api_key", v) : localStorage.removeItem("bc_api_key"); },
    get secret() { return localStorage.getItem("bc_secret") !== "0"; },
    set secret(v) { localStorage.setItem("bc_secret", v ? "1" : "0"); },
    get twist() { return localStorage.getItem("bc_twist") !== "0"; },
    set twist(v) { localStorage.setItem("bc_twist", v ? "1" : "0"); },
    get elevenKey() { return localStorage.getItem("bc_eleven_key") || ""; },
    set elevenKey(v) { v ? localStorage.setItem("bc_eleven_key", v) : localStorage.removeItem("bc_eleven_key"); },
    get geminiKey() { return localStorage.getItem("bc_gemini_key") || ""; },
    set geminiKey(v) { v ? localStorage.setItem("bc_gemini_key", v) : localStorage.removeItem("bc_gemini_key"); },
    get songLength() { return localStorage.getItem("bc_song_length") || "short"; },
    set songLength(v) { localStorage.setItem("bc_song_length", v); },
    // Édition Noël : activée par défaut en décembre tant qu'on ne l'a pas réglée
    get xmas() { const v = localStorage.getItem("bc_xmas"); return v === null ? new Date().getMonth() === 11 : v === "1"; },
    set xmas(v) { localStorage.setItem("bc_xmas", v ? "1" : "0"); },
  };

  let state = freshState([]);
  let rerender = null; // écran à redessiner si la langue change en cours de partie

  function freshState(players) {
    return {
      players,            // [{ name, color }]
      cast: [],           // [{ player, role }]
      turn: 0,
      choices: {},        // roleId -> { option } | { custom: "texte" }
      drawn: {},          // roleId -> options tirées pour cette partie
      twist: null,
      twistAt: -1,
      twistShown: false,
      result: null,
      error: null,
      song: null,         // { status: "loading" | "ready" | "error", url, message, timeline }
      images: null,       // { cover: {status, url}, photo: {status, url} }
    };
  }

  // ---------- Utilitaires ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const initials = (name) => name.trim().slice(0, 2).toUpperCase();
  const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const unique = (arr) => [...new Set(arr.filter(Boolean))];

  function show(html, redo = null) {
    rerender = redo;
    app.innerHTML = `<section class="screen">${html}</section>`;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function avatar(player, cls = "") {
    return `<div class="avatar ${cls}" style="--c:${player.color}">${esc(initials(player.name))}</div>`;
  }

  function updateProgress() {
    if (!state.cast.length) {
      progressEl.classList.add("hidden");
      return;
    }
    progressEl.classList.remove("hidden");
    progressEl.innerHTML = state.cast.map((c, i) => {
      const cls = i < state.turn ? "done" : i === state.turn ? "current" : "";
      return `<div class="dot ${cls}" style="--c:${c.role.color}" title="${esc(c.player.name)}">${i < state.turn ? c.role.emoji : ""}</div>`;
    }).join("");
  }

  // ---------- 1. Écran titre ----------
  function renderTitle() {
    progressEl.classList.add("hidden");
    show(`
      <div class="hero">
        <div>
          <div class="kicker">${t("kickerTitle")}</div>
          <div class="logo-wrap">${settings.xmas ? `<span class="santa-hat" aria-hidden="true">🎅</span>` : ""}<div class="logo">BAND<br/>CORP</div></div><br>
          ${settings.xmas ? `<div class="xmas-badge">❄ Xmas Edition ❄</div>` : ""}
          <div class="eq">${Array.from({ length: 18 }, (_, i) => `<i style="animation-delay:${(i * 0.13) % 1}s;animation-duration:${0.6 + (i % 5) * 0.12}s"></i>`).join("")}</div>
          <p class="lead">${settings.xmas ? t("xmasLead") : ""}${t("lead")}</p>
          <div class="actions"><button class="btn" id="start">${t("start")}</button></div>
        </div>
      </div>`, renderTitle);
    document.getElementById("start").onclick = () => { BandMusic.start(settings.xmas); renderRegister(); };
  }

  // ---------- 2. Inscription ----------
  function renderRegister() {
    show(`
      <div class="reg-wrap center">
        <div class="kicker">${t("step1")}</div>
        <h1 class="title-xl">${t("whoJoins")}</h1>
        <form class="reg-input" id="reg-form" autocomplete="off">
          <input id="name" maxlength="18" placeholder="${esc(t("namePlaceholder"))}" autofocus />
          <button class="btn" type="submit">${t("add")}</button>
        </form>
        <div class="chips" id="chips"></div>
        <div class="counter" id="counter"></div>
        <div class="actions"><button class="btn" id="go" style="--b:var(--violet)">${t("deal")}</button></div>
      </div>`, renderRegister);

    const input = document.getElementById("name");
    const refresh = () => {
      document.getElementById("chips").innerHTML = state.players.map((p, i) => `
        <div class="chip">${avatar(p)}<span>${esc(p.name)}</span><button data-i="${i}" title="${esc(t("remove"))}">✕</button></div>`).join("");
      const n = state.players.length;
      document.getElementById("counter").innerHTML =
        t("playersCount", n, MAX_PLAYERS) + (n < MIN_PLAYERS ? t("atLeast", MIN_PLAYERS - n) : "");
      document.getElementById("go").disabled = n < MIN_PLAYERS;
      input.disabled = n >= MAX_PLAYERS;
      input.placeholder = n >= MAX_PLAYERS ? t("bandFull") : t("namePlaceholder");
      document.querySelectorAll(".chip button").forEach((b) => b.onclick = () => {
        state.players.splice(+b.dataset.i, 1);
        state.players.forEach((p, i) => p.color = AVATAR_COLORS[i % AVATAR_COLORS.length]);
        refresh();
      });
    };

    document.getElementById("reg-form").onsubmit = (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name || state.players.length >= MAX_PLAYERS) return;
      if (state.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
        input.value = ""; input.placeholder = t("alreadyIn", name); return;
      }
      state.players.push({ name, color: AVATAR_COLORS[state.players.length % AVATAR_COLORS.length] });
      input.value = "";
      refresh();
      input.focus();
    };
    document.getElementById("go").onclick = renderRoles;
    refresh();
  }

  // ---------- 3. Distribution des rôles ----------
  function renderRoles() {
    if (state.song?.url) URL.revokeObjectURL(state.song.url);
    const players = shuffle(state.players);
    const roles = pickRoles(players.length);
    const keep = state.players;
    state = freshState(keep);
    state.cast = players.map((player, i) => ({ player, role: roles[i] }));

    // Tirage des options dans la banque, en évitant celles des parties précédentes
    const seen = loadSeen();
    roles.forEach((role) => {
      const opts = drawFresh(role.id, role.options, 4, seen);
      const festiveBank = settings.xmas && XMAS_OPTIONS[role.id];
      if (festiveBank) {
        const [festive] = drawFresh(`xmas:${role.id}`, festiveBank, 1, seen);
        opts.splice(Math.floor(Math.random() * (opts.length + 1)), 0, { ...festive, xmas: true });
      }
      state.drawn[role.id] = opts;
    });
    if (settings.twist && state.cast.length >= 4) {
      // En édition Noël, deux chances sur trois d'avoir un coup de théâtre festif
      const festive = settings.xmas && Math.random() < 2 / 3;
      [state.twist] = festive ? drawFresh("twist:xmas", XMAS_TWISTS, 1, seen) : drawFresh("twist", TWISTS, 1, seen);
      state.twistAt = Math.floor(state.cast.length / 2); // révélé avant ce tour
    }
    saveSeen(seen);
    renderRolesView();
  }

  function renderRolesView() {
    show(`
      <div class="center">
        <div class="kicker">${t("step2")}</div>
        <h1 class="title-xl">${t("flipCards")}</h1>
        <p class="lead">${t("flipLead")}</p>
      </div>
      <div class="roles-grid">
        ${state.cast.map((c, i) => `
          <div class="flip" data-i="${i}" style="--c:${c.role.color}">
            <div class="flip-inner">
              <div class="face front">${avatar(c.player)}<div class="p-name">${esc(c.player.name)}</div><div class="q">?</div></div>
              <div class="face back"><div class="r-emoji">${c.role.emoji}</div><div class="r-name">${esc(L(c.role.name))}</div><div class="p-name">${esc(c.player.name)}</div></div>
            </div>
          </div>`).join("")}
      </div>
      <div class="actions">
        <button class="btn ghost" id="reveal-all">${t("revealAll")}</button>
        <button class="btn" id="begin" disabled>${t("begin")}</button>
      </div>`, renderRolesView);

    const cards = [...document.querySelectorAll(".flip")];
    const check = () => { document.getElementById("begin").disabled = !cards.every((c) => c.classList.contains("revealed")); };
    cards.forEach((card) => card.onclick = () => { card.classList.add("revealed"); check(); });
    document.getElementById("reveal-all").onclick = () => cards.forEach((c, i) => setTimeout(() => { c.classList.add("revealed"); check(); }, i * 140));
    document.getElementById("begin").onclick = () => { state.turn = 0; nextStep(); };
  }

  // ---------- Enchaînement des tours ----------
  function nextStep() {
    if (state.twist && !state.twistShown && state.turn === state.twistAt) return renderTwist();
    if (state.turn >= state.cast.length) return renderRecap();
    renderHandoff();
  }

  // ---------- 4a. Passage de l'écran ----------
  function renderHandoff() {
    const { player, role } = state.cast[state.turn];
    updateProgress();
    show(`
      <div class="handoff" style="--c:${role.color}">
        <div>
          <div class="kicker">${t("turnOf", state.turn + 1, state.cast.length)}${settings.secret ? t("lookAway") : ""}</div>
          ${avatar(player, "big-avatar")}
          <div class="lead" style="margin-top:0">${t("passTo")}</div>
          <div class="name">${esc(player.name)}</div>
          <div class="actions"><button class="btn" id="ready" style="--b:${role.color}">${t("imReady")}</button></div>
        </div>
      </div>`, renderHandoff);
    document.getElementById("ready").onclick = renderTurn;
  }

  // ---------- 4b. Le choix ----------
  function renderTurn() {
    const { player, role } = state.cast[state.turn];
    const options = optionsFor(role);
    let selected = null; // index dans options, ou "custom"
    show(`
      <div style="--c:${role.color}">
        <div class="turn-head">
          <div class="role-badge">${role.emoji}</div>
          <div>
            <div class="who">${t("youAre", esc(player.name), esc(L(role.name)))}</div>
            <h2>${esc(L(role.question))}</h2>
            <div class="pitch">${esc(L(role.pitch))}</div>
          </div>
        </div>
        <div class="options">
          ${options.map((o, i) => `
            <button class="opt${o.xmas ? " festive" : ""}" data-i="${i}">
              ${o.xmas ? `<span class="festive-tag">${t("festiveTag")}</span>` : ""}
              <div class="o-emoji">${o.emoji}</div>
              <div class="o-title">${esc(L(o.title))}</div>
              <div class="o-desc">${esc(L(o.desc))}</div>
            </button>`).join("")}
          <div class="opt wild" data-i="custom" role="button" tabindex="0">
            <div class="o-emoji">🃏</div>
            <div class="o-title">${t("wildTitle")}</div>
            <div class="o-desc">${t("wildDesc")}</div>
            <input class="custom-input" id="custom" maxlength="120" placeholder="${esc(t("wildPlaceholder"))}" />
          </div>
        </div>
        <div class="actions"><button class="btn" id="validate" style="--b:${role.color}" disabled>${t("validate")}</button></div>
      </div>`, renderTurn);

    const opts = [...document.querySelectorAll(".opt")];
    const custom = document.getElementById("custom");
    const validate = document.getElementById("validate");
    const refresh = () => {
      opts.forEach((o) => o.classList.toggle("selected", o.dataset.i === String(selected)));
      validate.disabled = selected === null || (selected === "custom" && !custom.value.trim());
    };
    opts.forEach((o) => o.onclick = () => {
      selected = o.dataset.i === "custom" ? "custom" : +o.dataset.i;
      if (selected === "custom") custom.focus();
      refresh();
    });
    custom.oninput = () => { selected = "custom"; refresh(); };
    custom.onkeydown = (e) => { if (e.key === "Enter" && !validate.disabled) validate.click(); };

    validate.onclick = () => {
      state.choices[role.id] = selected === "custom" ? { custom: custom.value.trim() } : { option: options[selected] };
      state.turn++;
      updateProgress();
      if (!settings.secret) {
        const f = fragmentsFor(role);
        flash(`${role.emoji} ${t("hasChosen", player.name, f.title)}`, role.color);
      }
      setTimeout(nextStep, settings.secret ? 0 : 1400);
    };
  }

  function flash(text, color) {
    show(`<div class="handoff" style="--c:${color}"><div><div class="name" style="font-size:clamp(28px,4.5vw,54px)">${esc(text)}</div></div></div>`);
  }

  // ---------- Coup de théâtre ----------
  function renderTwist() {
    state.twistShown = true;
    const tw = state.twist;
    progressEl.classList.add("hidden");
    show(`
      <div class="twist">
        <div>
          <div class="kicker">${t("everyoneLook")}</div>
          <div class="twist-card">
            <div class="t-emoji">${tw.emoji}</div>
            <div class="kicker" style="color:var(--gold);margin:6px 0 0">${t("twistLabel")}</div>
            <h2>${esc(L(tw.title))}</h2>
            <p>${esc(L(tw.text))}</p>
          </div>
          <div class="actions"><button class="btn" style="--b:var(--gold);color:#1a1200" id="cont">${t("showGoesOn")}</button></div>
        </div>
      </div>`, renderTwist);
    document.getElementById("cont").onclick = nextStep;
  }

  // ---------- Fragments & prompts ----------
  function optionsFor(role) {
    return state.drawn[role.id];
  }

  // ---------- Banque de choix : tirage avec mémoire entre les parties ----------
  // Les rôles « essentiels » sont toujours là ; les autres sont tirés au hasard.
  // L'ordre de jeu suit l'ordre de ROLES (le son d'abord, la rumeur à la fin).
  function pickRoles(n) {
    const core = ROLES.slice(0, Math.min(CORE_ROLES, n));
    const extras = shuffle(ROLES.slice(CORE_ROLES)).slice(0, Math.max(n - CORE_ROLES, 0));
    return [...core, ...extras].sort((a, b) => ROLES.indexOf(a) - ROLES.indexOf(b));
  }

  function loadSeen() {
    try { return JSON.parse(localStorage.getItem("bc_seen")) || {}; } catch { return {}; }
  }
  function saveSeen(seen) {
    localStorage.setItem("bc_seen", JSON.stringify(seen));
  }

  // Tire `count` éléments de `bank` : d'abord ceux jamais vus récemment,
  // puis, si besoin, les plus anciennement vus. On mémorise les derniers
  // tirages (bank.length - count) pour que les parties suivantes varient.
  const idOf = (x) => (Array.isArray(x.title) ? x.title[0] : x.title);

  function drawFresh(key, bank, count, seen) {
    const recent = seen[key] || [];
    const fresh = shuffle(bank.filter((x) => !recent.includes(idOf(x))));
    const stale = bank.filter((x) => recent.includes(idOf(x)))
      .sort((a, b) => recent.indexOf(idOf(a)) - recent.indexOf(idOf(b)));
    const picked = shuffle([...fresh, ...stale].slice(0, count));
    const memory = Math.max(bank.length - count, 0);
    const updated = [...recent.filter((id) => !picked.some((p) => idOf(p) === id)), ...picked.map(idOf)];
    seen[key] = memory ? updated.slice(-memory) : [];
    return picked;
  }

  function fragmentsFor(role) {
    const choice = state.choices[role.id];
    if (!choice) return null;
    if ("custom" in choice) {
      const c = choice.custom;
      return {
        title: t("quote", c),
        music: role.options.some((o) => o.music) ? c : "",
        visual: role.options.some((o) => o.visual) ? c : "",
        story: c,
        custom: true,
      };
    }
    const o = choice.option;
    return { title: L(o.title), music: o.music, visual: o.visual, story: L(o.story), emoji: o.emoji };
  }

  function collected() {
    return state.cast.map(({ player, role }) => ({ player, role, f: fragmentsFor(role) }));
  }

  function buildLocalPrompts() {
    const items = collected();
    const music = unique([...items.map((i) => i.f.music), state.twist?.music]);
    const visual = unique(items.map((i) => i.f.visual));
    const theme = items.find((i) => i.role.id === "parolier")?.f.story;

    const suno = [
      `Style: ${music.join(", ")}`,
      "",
      `Description: A catchy, emotional ${langName()}-language song${theme ? ` about ${theme}` : ""}. Lyrics in ${langName()}, memorable chorus.`,
    ].join("\n");

    const cover = `Album cover art, square 1:1 format. ${visual.join(", ")}. Striking composition, professional music album artwork, highly detailed, no text, no letters.`;

    const pick = (id, key) => items.find((i) => i.role.id === id)?.f[key] || "";
    const photo = [
      `A fictional ${pick("producteur", "music") || "rock"} band of 4 or 5 musicians performing live on stage`,
      pick("styliste", "visual") && `wearing ${pick("styliste", "visual").replace(/^band (in|dressed as)\s*/i, "")}`,
      pick("da", "visual") && `stage design inspired by ${pick("da", "visual")}`,
      pick("tournee", "story") && `(setting: ${pick("tournee", "story")})`,
      "crowd silhouettes in the foreground.",
    ].filter(Boolean).join(", ");

    return { suno, cover, photo };
  }

  // Langue des paroles et des voix générées
  const langName = () => (I18N.lang === "en" ? "English" : "French");

  function buildClaudeBrief() {
    if (I18N.lang === "en") {
      const lines = collected().map(({ player, role, f }) =>
        `- ${player.name} (${L(role.name)}) chose: ${f.story}${f.custom ? " [player's own idea]" : ""}`);
      return [
        `We are ${state.cast.length} friends and we just played BAND CORP${settings.xmas ? " (Christmas edition, during the holiday season)" : ""}: each of us got a role in the entourage of a fictional music band and made a choice.`,
        "",
        "The team's choices:",
        ...lines,
        state.twist ? `\nPlot twist that happened during the game: ${L(state.twist.story)}.` : "",
        "",
        "Reveal the band we created together: its name, its tagline, its biography, the legend of its origins, the full lyrics of the first single (in English), the album tracklist, the tour, and a tribute to each team member (naming them and their role). Add a Suno style prompt and an album cover prompt for an image AI, in English.",
      ].join("\n");
    }
    const lines = collected().map(({ player, role, f }) =>
      `- ${player.name} (${L(role.name)}) a choisi : ${f.story}${f.custom ? " [idée libre du joueur]" : ""}`);
    return [
      `Nous sommes ${state.cast.length} amis et nous venons de jouer à BAND CORP${settings.xmas ? " (édition Noël, pendant le temps des fêtes)" : ""} : chacun a reçu un rôle dans l'entourage d'un groupe de musique fictif et a fait un choix.`,
      "",
      "Les choix de l'équipe :",
      ...lines,
      state.twist ? `\nCoup de théâtre survenu pendant la partie : ${L(state.twist.story)}.` : "",
      "",
      "Révèle-nous le groupe que nous avons créé ensemble : son nom, son slogan, sa biographie, la légende de ses origines, les paroles complètes du premier single (en français), la liste des titres de l'album, la tournée, et un hommage à chaque membre de l'équipe (en citant son prénom et son rôle). Ajoute un prompt de style pour Suno et un prompt de pochette pour une IA d'images, en anglais.",
    ].join("\n");
  }

  // ---------- 5. Récapitulatif ----------
  function renderRecap() {
    progressEl.classList.add("hidden");
    const items = collected();
    show(`
      <div class="center">
        <div class="kicker">${t("finalStep")}</div>
        <h1 class="title-xl">${t("albumDone")}</h1>
        <p class="lead">${settings.secret ? t("sealed") : t("results")}</p>
      </div>
      <div class="recap">
        ${items.map(({ player, role, f }, i) => `
          <div class="recap-item" style="--c:${role.color};animation-delay:${i * 0.06}s">
            <div class="ri-emoji">${role.emoji}</div>
            <div><small>${esc(player.name)} · ${esc(L(role.name))}</small>
            ${settings.secret ? `<b class="mystery">• • •</b>` : `<b>${esc(f.title)}</b>`}</div>
          </div>`).join("")}
      </div>
      <div class="actions">
        <button class="btn" id="reveal" style="--b:var(--gold);color:#1a1200;font-size:22px;padding:20px 44px">${t("revealBand")}</button>
      </div>
      ${settings.apiKey ? "" : `<p class="note center">${t("noClaudeKey")}</p>`}`, renderRecap);
    document.getElementById("reveal").onclick = startReveal;
  }

  // ---------- 6. Génération ----------
  async function startReveal() {
    state.error = null;
    state.result = null;
    if (state.song?.url) URL.revokeObjectURL(state.song.url);
    state.song = null;
    state.images = null;
    if (!settings.apiKey) { await drumroll(); return renderReveal(); }

    show(`
      <div class="loading">
        <div>
          <div class="eq">${Array.from({ length: 24 }, (_, i) => `<i style="animation-delay:${(i * 0.09) % 1}s;animation-duration:${0.5 + (i % 6) * 0.1}s"></i>`).join("")}</div>
          <h2 class="title-xl" style="font-size:clamp(28px,4vw,46px);margin:20px 0 12px">${t("inStudio")}</h2>
          <div class="msg" id="msg">${t("loadingMsgs")[0]}</div>
        </div>
      </div>`);
    let k = 0;
    const timer = setInterval(() => {
      const msgs = settings.xmas ? [...t("loadingMsgs"), ...t("xmasLoadingMsgs")] : t("loadingMsgs");
      const el = document.getElementById("msg");
      if (el) el.textContent = msgs[++k % msgs.length];
    }, 2200);

    try {
      state.result = await callClaude(buildClaudeBrief());
    } catch (err) {
      console.error(err);
      state.error = describeError(err);
    } finally {
      clearInterval(timer);
    }
    await drumroll();
    renderReveal();
  }

  function describeError(err) {
    const status = err?.status;
    if (status === 401) return t("err401");
    if (status === 429) return t("err429");
    if (status >= 500) return t("err5xx");
    if (err?.name === "TypeError" && /import|fetch|module/i.test(err.message)) return t("errNetwork");
    return err?.message || String(err);
  }

  function drumroll() {
    // La musique d'ambiance s'efface pour laisser place au roulement de tambour
    BandMusic.stop(0.8);
    BandMusic.drumroll(2.4, settings.xmas);
    return new Promise((resolve) => {
      let n = 3;
      const tick = () => {
        if (n === 0) return resolve();
        show(`<div class="handoff"><div><div class="name" style="--c:var(--gold);font-size:clamp(120px,22vw,260px)">${n}</div></div></div>`);
        n--;
        setTimeout(tick, 800);
      };
      tick();
    });
  }

  // ---------- Appel à Claude (SDK officiel chargé depuis un CDN) ----------
  const RESULT_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["band_name", "tagline", "genre_label", "bio", "legend", "single", "tracklist", "tour", "members", "suno_style", "cover_prompt", "band_photo_prompt"],
    properties: {
      band_name: { type: "string" },
      tagline: { type: "string" },
      genre_label: { type: "string" },
      bio: { type: "string" },
      legend: { type: "string" },
      single: {
        type: "object", additionalProperties: false, required: ["title", "lyrics"],
        properties: { title: { type: "string" }, lyrics: { type: "string" } },
      },
      tracklist: { type: "array", items: { type: "string" } },
      tour: {
        type: "object", additionalProperties: false, required: ["name", "dates"],
        properties: {
          name: { type: "string" },
          dates: {
            type: "array",
            items: { type: "object", additionalProperties: false, required: ["city", "venue", "anecdote"], properties: { city: { type: "string" }, venue: { type: "string" }, anecdote: { type: "string" } } },
          },
        },
      },
      members: {
        type: "array",
        items: { type: "object", additionalProperties: false, required: ["player", "role", "tribute"], properties: { player: { type: "string" }, role: { type: "string" }, tribute: { type: "string" } } },
      },
      suno_style: { type: "string" },
      cover_prompt: { type: "string" },
      band_photo_prompt: { type: "string" },
    },
  };

  const SYSTEM_PROMPT = `Tu es le maître de cérémonie de BAND CORP, un jeu de soirée où un groupe d'amis invente ensemble un groupe de musique fictif. Tu transformes leurs choix en une révélation courte, percutante et drôle, lue ensemble sur un grand écran pendant une fête : chaque texte doit se lire en quelques secondes.

Règles :
- Tout le texte est en français, sauf "suno_style", "cover_prompt" et "band_photo_prompt" qui sont en anglais.
- Chaque choix des joueurs (y compris les idées libres et le coup de théâtre) doit être reconnaissable quelque part.
- Le groupe est fictif : aucun nom d'artiste, de groupe ou de personne réelle.
- "tagline" : 10 mots maximum.
- "bio" : 2 phrases maximum, pleines d'humour, qui racontent aussi l'origine du groupe.
- "legend" : la rumeur qui fait la une, en 1 phrase.
- "single.lyrics" : paroles courtes et chantables avec des balises de section sur leur propre ligne, exactement dans cet ordre : [Verse 1] (4 lignes), [Chorus] (4 lignes), [Verse 2] (4 lignes), [Chorus] (4 lignes, identiques), [Outro] (2 lignes). Lignes courtes, refrain très mémorable.
- "tracklist" : 5 titres d'album (juste les titres).
- "tour.dates" : 3 dates, dont le premier concert choisi par l'équipe en premier ; "anecdote" en 10 mots maximum.
- "members" : une entrée par joueur, avec son prénom exact, son rôle, et un hommage de 15 mots maximum sur l'impact de son choix.
- "suno_style" : 6 à 8 descripteurs séparés par des virgules (genre, instruments, ambiance, tempo, type de voix), moins de 200 caractères.
- "cover_prompt" : description visuelle riche d'une pochette d'album carrée qui reflète l'univers, le style graphique et l'ambiance choisis ; aucun texte, aucune lettre.
- "band_photo_prompt" : photo réaliste du groupe fictif (4 ou 5 musiciens inventés) en pleine prestation sur la scène du premier concert, portant le look choisi par le styliste, avec l'éclairage et l'ambiance de l'univers ; plan large, public en silhouette, aucun texte.`;

  const XMAS_PROMPT = `

Édition Noël : la partie se joue pendant un rassemblement du temps des fêtes. Ajoute une touche de magie de Noël chaleureuse (un clin d'œil festif dans le slogan ou une date de tournée enneigée), sans écraser les choix des joueurs. Si l'équipe a fait des choix festifs, assume-les à fond, y compris dans les visuels.`;

  const SYSTEM_PROMPT_EN = `You are the master of ceremonies of BAND CORP, a party game where a group of friends invents a fictional music band together. You turn their choices into a short, punchy and funny reveal, read together on a big screen during a party: every text must be readable in a few seconds.

Rules:
- All text is in English.
- Every player choice (including wild card ideas and the plot twist) must be recognizable somewhere.
- The band is fictional: no names of real artists, bands or people.
- "tagline": 10 words maximum.
- "bio": 2 sentences maximum, full of humor, that also tell how the band came to be.
- "legend": the rumor making the headlines, in 1 sentence.
- "single.lyrics": short, singable lyrics with section tags on their own line, exactly in this order: [Verse 1] (4 lines), [Chorus] (4 lines), [Verse 2] (4 lines), [Chorus] (4 lines, identical), [Outro] (2 lines). Short lines, a very memorable chorus.
- "tracklist": 5 album track titles (titles only).
- "tour.dates": 3 dates, the first being the first concert chosen by the team; "anecdote" in 10 words maximum.
- "members": one entry per player, with their exact first name, their role, and a tribute of 15 words maximum about the impact of their choice.
- "suno_style": 6 to 8 comma-separated descriptors (genre, instruments, mood, tempo, vocal type), under 200 characters.
- "cover_prompt": a rich visual description of a square album cover reflecting the chosen world, graphic style and mood; no text, no letters.
- "band_photo_prompt": a realistic photo of the fictional band (4 or 5 invented musicians) performing on the stage of the first concert, wearing the look chosen by the stylist, with the lighting and mood of the world; wide shot, crowd in silhouette, no text.`;

  const XMAS_PROMPT_EN = `

Christmas edition: the game is played during a holiday gathering. Add a warm touch of Christmas magic (a festive nod in the tagline or a snowy tour date), without overshadowing the players' choices. If the team made festive choices, go all in on them, including in the visuals.`;

  function systemPrompt() {
    const en = I18N.lang === "en";
    const base = en ? SYSTEM_PROMPT_EN : SYSTEM_PROMPT;
    return settings.xmas ? base + (en ? XMAS_PROMPT_EN : XMAS_PROMPT) : base;
  }

  async function callClaude(brief) {
    const { default: Anthropic } = await import("https://esm.sh/@anthropic-ai/sdk");
    const client = new Anthropic({ apiKey: settings.apiKey, dangerouslyAllowBrowser: true });

    const stream = client.beta.messages.stream({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: RESULT_SCHEMA } },
      system: systemPrompt(),
      messages: [{ role: "user", content: brief }],
    });
    const message = await stream.finalMessage();

    if (message.stop_reason === "refusal") throw new Error(t("errRefusal"));
    if (message.stop_reason === "max_tokens") throw new Error(t("errTruncated"));
    const text = message.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    return JSON.parse(text);
  }

  // ---------- Images : Gemini (Nano Banana) ----------
  const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
  const GEMINI_MODEL = "gemini-nano-banana-3";

  function imagePrompts() {
    const r = state.result;
    const local = buildLocalPrompts();
    const cover = (r ? r.cover_prompt : local.cover) + " Square album cover artwork. Absolutely no text, no letters, no logos.";
    const photo = (r ? r.band_photo_prompt : local.photo) +
      " Photorealistic live concert photograph, wide shot, dramatic stage lighting, 35mm, shallow depth of field. Invented fictional musicians, not real people. No text, no letters." +
      " Use the attached album cover only as a reference for the color palette and mood.";
    return { cover, photo };
  }

  async function callGemini(prompt, aspect, ref) {
    const headers = { "x-goog-api-key": settings.geminiKey, "Content-Type": "application/json" };
    // 1) API « Interactions » (documentation actuelle de Gemini)
    let res = await fetch(`${GEMINI_BASE}/interactions`, {
      method: "POST", headers,
      body: JSON.stringify({
        model: GEMINI_MODEL,
        input: [{ type: "text", text: prompt }, ...(ref ? [{ type: "image", mime_type: ref.mime, data: ref.data }] : [])],
        response_format: { type: "image", mime_type: "image/jpeg", aspect_ratio: aspect, image_size: "1K" },
      }),
    });
    // 2) Repli sur generateContent si l'API Interactions refuse le format
    if (!res.ok && [400, 404].includes(res.status)) {
      const first = await res.clone().json().catch(() => null);
      if (!/API key/i.test(JSON.stringify(first))) {
        res = await fetch(`${GEMINI_BASE}/models/${GEMINI_MODEL}:generateContent`, {
          method: "POST", headers,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }, ...(ref ? [{ inlineData: { mimeType: ref.mime, data: ref.data } }] : [])] }],
            generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: aspect } },
          }),
        });
      }
    }
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const e = Array.isArray(json) ? json[0]?.error : json?.error;
      if (/API key/i.test(e?.message || "")) throw new Error(t("geminiBadKey"));
      if (res.status === 429) {
        // Quota à zéro = facturation non activée (les images ne sont pas dans l'offre gratuite)
        const zero = /limit: ?0\b|free_tier/i.test(e?.message || "");
        throw new Error(zero ? t("geminiZeroQuota") : t("geminiQuota", e?.message));
      }
      throw new Error(e?.message || t("geminiError", res.status));
    }
    const img = findImage(json);
    if (!img) throw new Error(t("geminiNoImage"));
    return img;
  }

  // Cherche une image en base64 dans la réponse, quel que soit le format de l'API
  function findImage(node) {
    if (!node || typeof node !== "object") return null;
    if (node.type === "image" && typeof node.data === "string") return { mime: node.mime_type || node.mimeType || "image/jpeg", data: node.data };
    const inline = node.inlineData || node.inline_data;
    if (inline?.data) return { mime: inline.mimeType || inline.mime_type || "image/png", data: inline.data };
    for (const v of Object.values(node)) {
      const found = findImage(v);
      if (found) return found;
    }
    return null;
  }

  const toDataUrl = (img) => `data:${img.mime};base64,${img.data}`;

  async function generateImages() {
    const prompts = imagePrompts();
    state.images = { cover: { status: "loading" }, photo: { status: "loading" } };
    renderImages();
    let coverImg = null;
    try {
      coverImg = await callGemini(prompts.cover, "1:1");
      state.images.cover = { status: "ready", url: toDataUrl(coverImg) };
    } catch (err) {
      console.error(err);
      state.images.cover = { status: "error", message: err.message };
    }
    renderImages();
    renderSong();
    try {
      const photoImg = await callGemini(prompts.photo, "16:9", coverImg);
      state.images.photo = { status: "ready", url: toDataUrl(photoImg) };
    } catch (err) {
      console.error(err);
      state.images.photo = { status: "error", message: err.message };
    }
    renderImages();
    renderSong(); // la pochette devient l'étiquette du vinyle
  }

  // Pochette de secours, dessinée en CSS, quand il n'y a pas d'image générée
  function fallbackCover() {
    const name = state.result?.band_name || "???";
    return `<div class="css-cover"><span>${esc(name)}</span></div>`;
  }

  function renderImages() {
    const coverEl = document.getElementById("img-cover");
    const photoEl = document.getElementById("img-photo");
    const imgs = state.images;
    if (coverEl) {
      const c = imgs?.cover;
      coverEl.innerHTML = c?.status === "ready"
        ? `<img src="${c.url}" alt="${esc(t("coverAlt"))}" />`
        : c?.status === "loading"
          ? `<div class="img-loading"><div class="shimmer"></div><span>${t("paintingCover")}</span></div>`
          : fallbackCover() + (c?.status === "error" ? `<div class="img-error" title="${esc(c.message)}">⚠️ ${esc(c.message)}</div>` : "");
    }
    if (photoEl) {
      const ph = imgs?.photo;
      photoEl.classList.toggle("hidden", !ph);
      if (!ph) return;
      const venue = state.result?.tour.dates[0];
      const caption = venue ? t("liveAt", esc(venue.venue), esc(venue.city)) : t("live");
      photoEl.innerHTML = ph.status === "ready"
        ? `<img src="${ph.url}" alt="${esc(t("photoAlt"))}" /><figcaption>${caption}</figcaption>`
        : ph.status === "loading"
          ? `<div class="img-loading wide"><div class="shimmer"></div><span>${t("photographer")}</span></div>`
          : `<div class="img-loading wide"><span>${t("photoUnavailable", esc(ph.message))}</span></div>`;
    }
  }

  // ---------- 7. Révélation ----------
  function renderReveal(again = false) {
    progressEl.classList.add("hidden");
    const r = state.result;
    const local = buildLocalPrompts();
    const prompts = imagePrompts();
    const suno = r
      ? t("sunoText", r.suno_style, r.single.title, r.single.lyrics)
      : local.suno;
    const brief = buildClaudeBrief();
    const lineup = state.cast.map(({ player, role }) => `<span style="--c:${role.color}">${role.emoji} ${esc(player.name)}</span>`).join("");

    const tabs = r
      ? [["groupe", t("tabBand")], ["single", t("tabLyrics")], ["album", t("tabAlbum")], ["prompts", t("tabPrompts")]]
      : [["choix", t("tabChoices")], ["prompts", t("tabPrompts")]];

    show(`
      ${state.error ? `<div class="error-box"><b>${t("claudeFailed")}</b><br/>${esc(state.error)}<br/><br/><button class="btn small" id="retry">${t("retry")}</button> <span class="note">${t("promptsReady")}</span></div>` : ""}
      <div class="poster reveal-hero">
        <div class="cover-slot" id="img-cover"></div>
        <div class="hero-text">
          <div class="kicker">${r ? esc(r.genre_label) : t("bandBorn")}</div>
          <div class="band-name">${r ? esc(r.band_name) : "???"}</div>
          <div class="tagline">${r ? t("quote", esc(r.tagline)) : t("nameToReveal")}</div>
          <div class="lineup">${lineup}</div>
        </div>
      </div>
      <div id="song"></div>
      <figure class="photo-slot hidden" id="img-photo"></figure>
      <div class="tabs">${tabs.map(([id, label], i) => `<button class="tab ${i === 0 ? "active" : ""}" data-tab="${id}">${label}</button>`).join("")}</div>
      <div id="panel"></div>
      <div class="actions">
        <button class="btn ghost" id="again">${t("replaySame")}</button>
        <button class="btn ghost" id="new">${t("newGame")}</button>
      </div>`, () => renderReveal(true));

    const panels = {
      groupe: () => `
        <div class="bio-grid">
          <div><h3>${t("story")}</h3><p class="big-text">${esc(r.bio)}</p></div>
          <div class="headline"><div class="kicker" style="margin:0">${t("headline")}</div><p>📰 ${esc(r.legend)}</p></div>
        </div>
        <h4>${t("legendMakers")}</h4>
        <div class="members">${r.members.map((m) => {
          const c = state.cast.find((x) => x.player.name.toLowerCase() === m.player.toLowerCase());
          return `<div class="member" style="--c:${c ? c.role.color : "var(--pink)"}"><b>${c ? c.role.emoji + " " : ""}${esc(m.player)}</b><small>${esc(m.role)}</small>${esc(m.tribute)}</div>`;
        }).join("")}</div>`,
      single: () => `<h3>${esc(r.single.title)}</h3><div class="lyrics">${esc(r.single.lyrics)}</div>`,
      album: () => `
        <div class="album-grid">
          <div><h3>${t("album")}</h3><ol class="tracklist">${r.tracklist.map((t) => `<li><b>${esc(t)}</b></li>`).join("")}</ol></div>
          <div><h3>${esc(r.tour.name)}</h3>
            <div class="dates">${r.tour.dates.map((d) => `<div class="date"><b>${esc(d.city)}</b>${esc(d.venue)}<div class="note">${esc(d.anecdote)}</div></div>`).join("")}</div>
          </div>
        </div>`,
      choix: () => `
        <h3>${t("teamDecisions")}</h3>
        <div class="recap" style="margin-top:0">${collected().map(({ player, role, f }) => `
          <div class="recap-item" style="--c:${role.color}"><div class="ri-emoji">${role.emoji}</div><div><small>${esc(player.name)} · ${esc(L(role.name))}</small><b>${esc(f.title)}</b></div></div>`).join("")}
        </div>
        ${state.twist ? `<h4>${t("twistLabel")}</h4><p>${state.twist.emoji} ${esc(L(state.twist.title))} — ${esc(L(state.twist.text))}</p>` : ""}`,
      prompts: () => `
        <h3>${t("musicPrompt")}</h3>
        ${promptBox("suno", suno)}
        <p class="note links">${t("pasteIn")} <a href="https://suno.com/create" target="_blank" rel="noopener">Suno</a>${r ? t("sunoCustom") : "."}</p>
        <h4>${t("coverPrompt")}</h4>
        ${promptBox("cover", prompts.cover)}
        <h4>${t("photoPrompt")}</h4>
        ${promptBox("photo", prompts.photo)}
        <h4>${t("fullBrief")}</h4>
        ${promptBox("brief", brief)}
        <p class="note links">${r ? t("briefUsed") : t("briefPaste", `<a href="https://claude.ai/new" target="_blank" rel="noopener">claude.ai</a>`)}</p>`,
    };

    const panelEl = document.getElementById("panel");
    const open = (id) => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === id));
      panelEl.innerHTML = `<div class="panel">${panels[id]()}</div>`;
      panelEl.querySelectorAll(".copy").forEach((b) => b.onclick = () => copy(b));
    };
    document.querySelectorAll(".tab").forEach((t) => t.onclick = () => open(t.dataset.tab));
    open(tabs[0][0]);

    document.getElementById("again").onclick = () => { BandMusic.start(settings.xmas); renderRoles(); };
    document.getElementById("new").onclick = () => { state = freshState([]); BandMusic.start(settings.xmas); renderRegister(); };
    const retry = document.getElementById("retry");
    if (retry) retry.onclick = startReveal;

    if (r && !again) confetti();

    // Visuels (Gemini) et chanson (ElevenLabs) générés en parallèle
    if (settings.geminiKey && !state.images) generateImages();
    else renderImages();
    if (settings.elevenKey && !state.song) generateSong();
    else renderSong();
  }

  // ---------- Chanson : ElevenLabs Music API ----------
  const ELEVEN_URL = "https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128";
  const ELEVEN_MODEL = "music_v2_5";
  const SHORT_SONG_MS = 75000;

  // Découpe les paroles de Claude ([Verse 1], [Chorus]…) en sections pour le plan de composition
  function lyricsToChunks(lyrics, styles, short) {
    const sections = [];
    let cur = null;
    for (const raw of lyrics.split("\n")) {
      const line = raw.trim();
      const tag = line.match(/^\[(.+)\]$/);
      if (tag) { cur = { name: tag[1].slice(0, 100), lines: [] }; sections.push(cur); continue; }
      if (!line) continue;
      if (!cur) { cur = { name: "Verse", lines: [] }; sections.push(cur); }
      if (cur.lines.length < 30) cur.lines.push(line.slice(0, 200));
    }

    let chosen = sections;
    if (short) {
      // Extrait : on s'arrête après le premier refrain (ou ~75 s)
      chosen = [];
      let total = 0;
      for (const sec of sections) {
        chosen.push(sec);
        total += sectionDuration(sec);
        if (/chorus|refrain/i.test(sec.name) || total >= SHORT_SONG_MS) break;
      }
    }
    return chosen.map((sec, i) => {
      const chunk = {
        text: `[${sec.name}]` + (sec.lines.length ? "\n" + sec.lines.join("\n") : ""),
        duration_ms: sectionDuration(sec),
        positive_styles: i === 0 ? styles : styles.slice(0, 6),
      };
      return chunk;
    });
  }

  function sectionDuration(sec) {
    if (!sec.lines.length) return 8000; // intro / pont instrumental
    return Math.min(Math.max(sec.lines.length * 3800, 6000), 60000);
  }

  function songStyles() {
    const r = state.result;
    const fromClaude = r ? r.suno_style.split(/[,;]/) : [];
    const fromChoices = collected().flatMap((i) => (i.f.custom ? [] : i.f.music.split(",")));
    // Le style synthétisé par Claude est cohérent : on ne le complète avec les choix bruts
    // que s'il compte moins de 6 descripteurs (ElevenLabs en recommande 6 ou 7).
    const claude = unique(fromClaude.map((x) => x.trim()));
    const raw = unique([...fromChoices, state.twist?.music].map((x) => (x || "").trim()));
    const styles = claude.length >= 6 ? claude : unique([...claude, ...raw]).slice(0, Math.max(6, claude.length));
    return styles.slice(0, 11).concat(`${langName()}-language vocals`);
  }

  function buildSongRequest() {
    const r = state.result;
    const short = settings.songLength === "short";
    if (r) {
      return {
        model_id: ELEVEN_MODEL,
        composition_plan: { chunks: lyricsToChunks(r.single.lyrics, songStyles(), short) },
      };
    }
    // Sans Claude : simple prompt, ElevenLabs écrit ses propres paroles
    const theme = collected().find((i) => i.role.id === "parolier")?.f.story;
    return {
      model_id: ELEVEN_MODEL,
      prompt: `${songStyles().join(", ")}. A catchy song sung in ${langName()}${theme ? `, about ${theme}` : ""}, with a memorable chorus.`,
      music_length_ms: short ? 60000 : 150000,
    };
  }

  async function callEleven(body) {
    const res = await fetch(ELEVEN_URL, {
      method: "POST",
      headers: { "xi-api-key": settings.elevenKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return res.blob();
    let detail = null;
    try { detail = (await res.json()).detail; } catch { /* réponse non JSON */ }
    const err = new Error(elevenMessage(res.status, detail));
    err.status = res.status;
    err.detail = detail;
    throw err;
  }

  function elevenMessage(status, detail) {
    if (status === 401) return t("elevenBadKey");
    if (status === 402 || detail?.status === "quota_exceeded") return t("elevenCredits");
    if (status === 429) return t("eleven429");
    if (Array.isArray(detail)) return t("elevenRefused", detail.map((d) => d.msg).join(" ; "));
    return detail?.message || t("elevenError", status);
  }

  async function generateSong() {
    state.song = { status: "loading" };
    renderSong();
    let k = 0;
    const timer = setInterval(() => {
      const el = document.getElementById("studio-msg");
      const msgs = t("studioMsgs");
      if (el) el.textContent = msgs[++k % msgs.length];
    }, 4000);

    try {
      let body = buildSongRequest();
      let blob;
      try {
        blob = await callEleven(body);
      } catch (err) {
        // Style jugé trop proche d'un artiste réel : on réessaie une fois avec la suggestion d'ElevenLabs
        const data = err.detail?.data;
        if (data?.composition_plan_suggestion) body = { model_id: ELEVEN_MODEL, composition_plan: data.composition_plan_suggestion };
        else if (data?.prompt_suggestion) body = { ...body, prompt: data.prompt_suggestion };
        else throw err;
        blob = await callEleven(body);
      }
      state.song = { status: "ready", url: URL.createObjectURL(blob), timeline: timelineFrom(body.composition_plan) };
    } catch (err) {
      console.error(err);
      state.song = { status: "error", message: err.status ? err.message : t("elevenUnreachable", err.message) };
    } finally {
      clearInterval(timer);
    }
    renderSong();
  }

  // Minutage prévu de chaque section (sert à afficher les paroles pendant l'écoute)
  function timelineFrom(plan) {
    if (!Array.isArray(plan?.chunks)) return null;
    let t = 0;
    return plan.chunks.map((c) => {
      const [head = "", ...rest] = String(c.text || "").split("\n");
      const tag = head.match(/^\[(.+)\]$/);
      const sec = { start: t, end: t + (c.duration_ms || 0), name: tag ? tag[1] : "", lines: (tag ? rest : [head, ...rest]).filter(Boolean) };
      t = sec.end;
      return sec;
    });
  }

  const coverUrl = () => (state.images?.cover?.status === "ready" ? state.images.cover.url : null);
  const photoUrl = () => (state.images?.photo?.status === "ready" ? state.images.photo.url : null);

  function renderSong() {
    const box = document.getElementById("song");
    if (!box) return;
    const song = state.song;
    if (!song) {
      box.innerHTML = `<p class="note center">${t("addElevenKey")}</p>`;
      return;
    }
    const title = state.result?.single.title || t("firstSingle");
    const label = coverUrl() ? `style="--label:url(${coverUrl()})"` : "";
    if (song.status === "loading") {
      box.innerHTML = `
        <div class="song-card">
          <div class="vinyl spinning" ${label}></div>
          <div class="song-info">
            <div class="kicker" style="margin:0">${t("inStudioEleven")}</div>
            <h3>${esc(title)}</h3>
            <div class="note" id="studio-msg">${t("studioMsgs")[0]}</div>
            <div class="note">${t("recordingTakes")}</div>
          </div>
        </div>`;
    } else if (song.status === "ready") {
      const file = (state.result?.band_name || "band-corp").replace(/[^\p{L}\p{N}]+/gu, "-") + ".mp3";
      box.innerHTML = `
        <div class="song-card ready">
          <div class="vinyl" ${label}></div>
          <div class="song-info">
            <div class="kicker" style="margin:0">${t("singleReady")}</div>
            <h3>${esc(title)}</h3>
            <button class="btn session-btn" id="session-btn">${t("listenSession")}</button>
            <div class="song-actions">
              <a class="btn small ghost" href="${song.url}" download="${esc(file)}">${t("download")}</a>
              <button class="btn small ghost" id="regen">${t("anotherVersion")}</button>
            </div>
          </div>
        </div>`;
      document.getElementById("session-btn").onclick = openSession;
      document.getElementById("regen").onclick = () => { URL.revokeObjectURL(song.url); generateSong(); };
    } else {
      box.innerHTML = `
        <div class="song-card error">
          <div class="vinyl"></div>
          <div class="song-info">
            <h3>${t("songFailed")}</h3>
            <p class="note">${esc(song.message)}</p>
            <div class="song-actions"><button class="btn small" id="regen">${t("retry")}</button></div>
          </div>
        </div>`;
      document.getElementById("regen").onclick = generateSong;
    }
  }

  // ---------- Session d'écoute (plein écran) ----------
  let audioCtx = null;

  function openSession() {
    const song = state.song;
    if (song?.status !== "ready" || document.querySelector(".session")) return;
    const r = state.result;
    const cover = coverUrl();
    const bg = photoUrl() || cover;
    const title = r?.single.title || t("firstSingle");
    const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

    const overlay = document.createElement("div");
    overlay.className = "session";
    overlay.innerHTML = `
      <div class="session-bg" ${bg ? `style="background-image:url(${bg})"` : ""}></div>
      <div class="session-shade"></div>
      <button class="icon-btn session-close" title="${esc(t("closeEsc"))}">✕</button>
      <div class="session-main">
        <div class="deck">
          <div class="sleeve">${cover ? `<img src="${cover}" alt="" />` : fallbackCover()}</div>
          <div class="turntable">
            <div class="platter"></div>
            <div class="record" id="s-record"><div class="record-disc" id="s-disc"><div class="record-label" ${cover ? `style="background-image:url(${cover})"` : ""}></div></div></div>
            <div class="spindle"></div>
            <div class="tonearm" id="s-arm"><div class="arm-pivot"></div><div class="arm-rod"></div><div class="arm-head"></div></div>
          </div>
        </div>
        <div class="session-text">
          <div class="kicker">${t("listeningSession")} · ${esc(r?.band_name || "BAND CORP")}</div>
          <h2>${esc(title)}</h2>
          <div class="karaoke" id="s-lyrics">${r ? `<div class="k-line now">${t("quote", esc(r.tagline))}</div>` : ""}</div>
        </div>
      </div>
      <canvas class="viz" id="s-viz"></canvas>
      <div class="session-bar">
        <button class="btn small" id="s-play" disabled>⏸</button>
        <div class="s-progress" id="s-seek"><i id="s-prog"></i></div>
        <span id="s-time">0:00</span>
      </div>
      <div class="credits hidden" id="s-credits"><div class="credits-roll">
        <div class="kicker">${t("production")}</div>
        <h2>${esc(r?.band_name || t("yourBand"))}</h2>
        <div class="credit-grid">${state.cast.map(({ player, role }) => `<div class="credit"><small style="color:${role.color}">${role.emoji} ${esc(L(role.name))}</small><b>${esc(player.name)}</b></div>`).join("")}</div>
        <div class="credit"><small>${t("single")}</small><b>${esc(title)}</b></div>
        <div class="kicker" style="margin-top:40px">${t("thanks")}</div>
        <button class="btn" id="s-replay">${t("replay")}</button>
      </div></div>`;
    document.body.appendChild(overlay);
    document.querySelectorAll("audio").forEach((a) => a.pause());

    const $ = (id) => overlay.querySelector("#" + id);
    const audio = new Audio(song.url);
    const record = $("s-record"), disc = $("s-disc"), arm = $("s-arm"), playBtn = $("s-play");
    const canvas = $("s-viz"), ctx2d = canvas.getContext("2d");
    let raf = 0, closed = false, currentSec = -1;

    // Analyseur audio pour l'égaliseur visuel
    let analyser = null;
    try {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      const src = audioCtx.createMediaElementSource(audio);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      analyser.connect(audioCtx.destination);
    } catch (e) { console.warn("Égaliseur indisponible", e); }
    const bins = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

    const sync = () => {
      disc.classList.toggle("spin", !audio.paused);
      arm.classList.toggle("on", !audio.paused || audio.currentTime > 0 && !audio.ended);
      playBtn.textContent = audio.paused ? "▶" : "⏸";
    };
    audio.onplay = audio.onpause = sync;

    // Paroles synchronisées d'après le minutage prévu des sections
    const timeline = song.timeline;
    const plannedTotal = timeline?.length ? timeline[timeline.length - 1].end / 1000 : 0;
    const lyricsEl = $("s-lyrics");
    const updateLyrics = () => {
      if (!timeline?.length || !audio.duration) return;
      const t = audio.currentTime * (plannedTotal / audio.duration);
      const idx = timeline.findIndex((sec) => t * 1000 >= sec.start && t * 1000 < sec.end);
      if (idx === -1) return;
      const sec = timeline[idx];
      if (idx !== currentSec) {
        currentSec = idx;
        lyricsEl.innerHTML = `<div class="k-section">${esc(sec.name)}</div>` +
          (sec.lines.length ? sec.lines.map((l) => `<div class="k-line">${esc(l)}</div>`).join("") : `<div class="k-line now">🎶</div>`);
      }
      if (sec.lines.length) {
        const per = (sec.end - sec.start) / sec.lines.length;
        const li = Math.min(sec.lines.length - 1, Math.floor((t * 1000 - sec.start) / per));
        lyricsEl.querySelectorAll(".k-line").forEach((el, i) => {
          el.classList.toggle("now", i === li);
          el.classList.toggle("past", i < li);
        });
      }
    };

    const draw = () => {
      if (closed) return;
      const w = (canvas.width = canvas.clientWidth * devicePixelRatio);
      const h = (canvas.height = canvas.clientHeight * devicePixelRatio);
      ctx2d.clearRect(0, 0, w, h);
      if (analyser && !audio.paused) {
        analyser.getByteFrequencyData(bins);
        const n = Math.floor(bins.length * 0.7), bw = w / n; // les aigus extrêmes restent souvent vides
        const grad = ctx2d.createLinearGradient(0, h, 0, 0);
        const css = getComputedStyle(document.body);
        grad.addColorStop(0, css.getPropertyValue("--pink").trim() || "#ff3d7f");
        grad.addColorStop(1, css.getPropertyValue("--gold").trim() || "#ffb800");
        ctx2d.fillStyle = grad;
        for (let i = 0; i < n; i++) {
          const v = bins[i] / 255;
          ctx2d.globalAlpha = 0.35 + v * 0.5;
          ctx2d.fillRect(i * bw + 1, h - v * h, bw - 2, v * h);
        }
        ctx2d.globalAlpha = 1;
      }
      if (audio.duration) {
        $("s-prog").style.width = `${(audio.currentTime / audio.duration) * 100}%`;
        $("s-time").textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration)}`;
      }
      updateLyrics();
      raf = requestAnimationFrame(draw);
    };

    const start = () => {
      $("s-credits").classList.add("hidden");
      overlay.classList.remove("ended");
      audio.currentTime = 0;
      currentSec = -1;
      audioCtx?.resume();
      arm.classList.add("on");
      setTimeout(() => { if (!closed) audio.play().catch(sync); }, 1300); // le temps que le bras se pose
    };

    audio.onended = () => {
      sync();
      arm.classList.remove("on");
      overlay.classList.add("ended");
      $("s-credits").classList.remove("hidden");
    };

    const close = () => {
      closed = true;
      cancelAnimationFrame(raf);
      audio.pause();
      document.removeEventListener("keydown", onKey);
      overlay.classList.add("closing");
      setTimeout(() => overlay.remove(), 400);
    };
    const onKey = (e) => {
      if (e.key === "Escape") close();
      if (e.key === " ") { e.preventDefault(); playBtn.click(); }
    };
    document.addEventListener("keydown", onKey);
    overlay.querySelector(".session-close").onclick = close;
    playBtn.onclick = () => (audio.paused ? audio.play() : audio.pause());
    $("s-seek").onclick = (e) => {
      if (!audio.duration) return;
      const rect = e.currentTarget.getBoundingClientRect();
      audio.currentTime = ((e.clientX - rect.left) / rect.width) * audio.duration;
    };
    $("s-replay").onclick = start;

    // Mise en scène : le disque sort de sa pochette, se pose sur la platine, puis le bras descend
    requestAnimationFrame(() => overlay.classList.add("open"));
    setTimeout(() => record.classList.add("loaded"), 600);
    setTimeout(() => { playBtn.disabled = false; start(); }, 1900);
    raf = requestAnimationFrame(draw);
  }

  function promptBox(id, text) {
    return `<div class="prompt-box"><pre id="pb-${id}">${esc(text)}</pre><button class="btn small copy" data-target="pb-${id}">${t("copy")}</button></div>`;
  }

  async function copy(btn) {
    const text = document.getElementById(btn.dataset.target).textContent;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    btn.textContent = t("copied");
    setTimeout(() => (btn.textContent = t("copy")), 1600);
  }

  // ---------- Confettis ----------
  function confetti() {
    const canvas = document.getElementById("confetti");
    const ctx = canvas.getContext("2d");
    canvas.width = innerWidth; canvas.height = innerHeight;
    const colors = settings.xmas ? ["#e8173a", "#1fae5b", "#ffd24a", "#ffffff", "#e8173a"] : ["#ff3d7f", "#ffb800", "#00e5ff", "#7c5cff", "#33d17a"];
    const parts = Array.from({ length: 220 }, () => ({
      x: Math.random() * canvas.width, y: -20 - Math.random() * canvas.height * 0.5,
      vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 4,
      s: 6 + Math.random() * 8, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      c: colors[Math.floor(Math.random() * colors.length)],
    }));
    const t0 = performance.now();
    const frame = (t) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      parts.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.vy += 0.04; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
      });
      if (t - t0 < 6000) requestAnimationFrame(frame); else ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    requestAnimationFrame(frame);
  }

  // ---------- Réglages ----------
  const dlg = document.getElementById("settings");
  document.getElementById("btn-settings").onclick = () => {
    document.getElementById("lang").value = I18N.lang;
    document.getElementById("api-key").value = settings.apiKey;
    document.getElementById("eleven-key").value = settings.elevenKey;
    document.getElementById("gemini-key").value = settings.geminiKey;
    document.getElementById("song-length").value = settings.songLength;
    document.getElementById("opt-secret").checked = settings.secret;
    document.getElementById("opt-twist").checked = settings.twist;
    document.getElementById("opt-xmas").checked = settings.xmas;
    dlg.showModal();
  };
  dlg.addEventListener("close", () => {
    if (dlg.returnValue !== "save") return;
    settings.apiKey = document.getElementById("api-key").value.trim();
    settings.elevenKey = document.getElementById("eleven-key").value.trim();
    settings.geminiKey = document.getElementById("gemini-key").value.trim();
    settings.songLength = document.getElementById("song-length").value;
    settings.secret = document.getElementById("opt-secret").checked;
    settings.twist = document.getElementById("opt-twist").checked;
    const xmasChanged = settings.xmas !== document.getElementById("opt-xmas").checked;
    settings.xmas = document.getElementById("opt-xmas").checked;
    applyTheme();
    BandMusic.setXmas(settings.xmas);
    if (xmasChanged && app.querySelector(".hero")) renderTitle();
    setLang(document.getElementById("lang").value);
  });

  // ---------- Langue ----------
  const langBtn = document.getElementById("btn-lang");
  function setLang(lang) {
    const changed = lang !== I18N.lang;
    I18N.lang = lang;
    langBtn.textContent = I18N.lang === "fr" ? "EN" : "FR";
    langBtn.title = I18N.lang === "fr" ? "Switch to English" : "Passer en français";
    syncMusicBtn();
    if (changed && rerender) rerender();
  }
  langBtn.onclick = () => setLang(I18N.lang === "fr" ? "en" : "fr");

  // ---------- Thème Noël : neige + guirlande ----------
  function applyTheme() {
    document.body.classList.toggle("xmas", settings.xmas);
    document.querySelector(".snow")?.remove();
    document.querySelector(".garland")?.remove();
    if (!settings.xmas) return;

    const snow = document.createElement("div");
    snow.className = "snow";
    snow.setAttribute("aria-hidden", "true");
    snow.innerHTML = Array.from({ length: 60 }, () => {
      const size = 4 + Math.random() * 8;
      return `<i style="left:${Math.random() * 100}%;width:${size}px;height:${size}px;opacity:${0.4 + Math.random() * 0.6};animation-duration:${8 + Math.random() * 12}s,${3 + Math.random() * 3}s;animation-delay:-${Math.random() * 20}s,-${Math.random() * 3}s"></i>`;
    }).join("");
    document.body.appendChild(snow);

    const garland = document.createElement("div");
    garland.className = "garland";
    garland.setAttribute("aria-hidden", "true");
    const colors = ["#e8173a", "#1fae5b", "#ffd24a", "#3fa9ff"];
    garland.innerHTML = Array.from({ length: 34 }, (_, i) =>
      `<i style="--c:${colors[i % colors.length]};animation-delay:${(i % 4) * 0.35}s"></i>`).join("");
    document.body.appendChild(garland);
  }

  // ---------- Bouton musique ----------
  const musicBtn = document.getElementById("btn-music");
  const syncMusicBtn = () => {
    musicBtn.textContent = BandMusic.isMuted() ? "🔇" : "🔊";
    musicBtn.title = BandMusic.isMuted() ? t("musicOn") : t("musicOff");
  };
  musicBtn.onclick = () => { BandMusic.toggleMute(); syncMusicBtn(); };
  syncMusicBtn();

  I18N.applyStatic();
  setLang(I18N.lang);
  applyTheme();
  renderTitle();
})();
