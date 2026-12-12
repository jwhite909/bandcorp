// =============================================================
//  BAND CORP — traductions de l'interface (français / anglais)
//
//  t("clé", ...args) : renvoie le texte dans la langue active
//                      (les entrées peuvent être des fonctions).
//  L(["fr", "en"])   : choisit la bonne version d'un texte bilingue
//                      de data.js (une simple chaîne est renvoyée telle quelle).
// =============================================================
(() => {
  "use strict";

  const LANGS = ["fr", "en"];

  const STRINGS = {
    fr: {
      // Page & en-tête
      pageTitle: "BAND CORP — Créez un groupe légendaire",
      musicTitle: "Musique d'ambiance",
      settingsBtnTitle: "Réglages (langue, clés API)",
      musicOn: "Activer la musique d'ambiance",
      musicOff: "Couper la musique d'ambiance",

      // Réglages
      settingsTitle: "Réglages",
      langLabel: "Langue / Language",
      apiKeyLabel: "Clé API Claude (facultative)",
      apiKeyHint: "Avec une clé, Claude génère la révélation complète du groupe : nom, bio, paroles, tournée… La clé reste dans ce navigateur (localStorage) et n'est envoyée qu'à l'API d'Anthropic. Sans clé, le jeu affiche quand même les prompts prêts à copier.",
      elevenKeyLabel: "Clé API ElevenLabs (facultative) : la chanson est générée dans le jeu",
      elevenKeyHint: "Nécessite un abonnement payant ElevenLabs (Music API). Créez de préférence une clé limitée à la musique, avec un plafond de crédits, sur elevenlabs.io → Developers → API Keys.",
      geminiKeyLabel: "Clé API Google Gemini (facultative) : pochette et photo du groupe générées",
      geminiKeyHint: "À créer sur aistudio.google.com → Get API key. La génération d'images nécessite la facturation activée (environ 0,03 $ US par image, 2 images par partie).",
      songLengthLabel: "Durée de la chanson générée",
      songShort: "Extrait d'environ 1 minute (moins de crédits)",
      songFull: "Chanson complète (2 à 3 minutes)",
      optSecret: "Mode secret : les choix restent cachés jusqu'à la révélation",
      optTwist: "Coup de théâtre à mi-partie",
      optXmas: "🎄 Édition Noël : décor festif et une option « magie de Noël » à chaque choix",
      cancel: "Annuler",
      save: "Enregistrer",

      // Titre
      kickerTitle: "Un jeu de création collective · 3 à 10 joueurs",
      xmasLead: "Sortez les pulls moches et les chocolats chauds ! ",
      lead: "Chacun reçoit un rôle dans l'entourage d'un groupe de musique. Vos choix secrets façonnent le son, le look et la légende… et l'IA révèle le groupe que vous venez de créer.",
      start: "Monter sur scène 🎤",

      // Inscription
      step1: "Étape 1 · Le casting",
      whoJoins: "Qui fait partie<br/>de l'aventure ?",
      namePlaceholder: "Prénom du joueur…",
      add: "Ajouter",
      deal: "Distribuer les rôles 🎲",
      remove: "Retirer",
      playersCount: (n, max) => `<b>${n}</b> / ${max} joueurs`,
      atLeast: (k) => ` · encore ${k} au minimum`,
      bandFull: "Le groupe est complet !",
      alreadyIn: (name) => `${name} est déjà inscrit·e !`,

      // Rôles
      step2: "Étape 2 · Les rôles",
      flipCards: "Retournez vos cartes",
      flipLead: "Cliquez sur chaque carte pour découvrir qui fait quoi dans l'entourage du groupe.",
      revealAll: "Tout retourner",
      begin: "Que le spectacle commence ▶",

      // Tours
      turnOf: (i, n) => `Tour ${i} sur ${n}`,
      lookAway: " · les autres, détournez les yeux 🙈",
      passTo: "Passez l'écran à",
      imReady: "C'est moi, je suis prêt·e !",
      youAre: (name, role) => `<b>${name}</b>, tu es ${role}`,
      festiveTag: "✨ Magie de Noël",
      wildTitle: "Carte blanche",
      wildDesc: "Aucune option ne te plaît ? Impose ta propre idée.",
      wildPlaceholder: "Ton idée…",
      validate: "Valider mon choix",
      hasChosen: (name, title) => `${name} a choisi : ${title}`,
      quote: (s) => `« ${s} »`,

      // Coup de théâtre
      everyoneLook: "Tout le monde regarde !",
      twistLabel: "Coup de théâtre",
      showGoesOn: "Le spectacle continue",

      // Récap
      finalStep: "Étape finale",
      albumDone: "L'album est en boîte !",
      sealed: "Les choix sont scellés… Prêts à découvrir ce que vous avez créé ?",
      results: "Voici le résultat de vos décisions.",
      revealBand: "🥁 Révéler le groupe",
      noClaudeKey: "Aucune clé API Claude configurée (⚙️) : vous obtiendrez les prompts à copier dans Suno, une IA d'images et Claude.",

      // Chargement
      inStudio: "En studio…",
      loadingMsgs: [
        "Accordage des guitares…", "Le batteur cherche ses baguettes…", "Négociation avec la maison de disques…",
        "Écriture du refrain qui tue…", "Repassage des costumes de scène…", "Réservation du tourbus…",
        "Le parolier a une illumination…", "Mixage des voix…", "Impression des affiches…",
      ],
      xmasLoadingMsgs: [
        "Les lutins emballent les vinyles…", "Le renne au nez rouge règle les projecteurs…",
        "Accrochage des guirlandes sur les amplis…", "Le Père Noël vérifie la liste des invités…",
      ],

      // Erreurs Claude
      err401: "La clé API semble invalide (401). Vérifiez-la dans les réglages ⚙️.",
      err429: "Trop de requêtes pour le moment (429). Réessayez dans un instant.",
      err5xx: "Le service Claude est momentanément indisponible. Réessayez dans un instant.",
      errNetwork: "Impossible de joindre Internet ou de charger le SDK Anthropic.",
      errRefusal: "Claude a décliné la demande. Essayez de reformuler les idées libres.",
      errTruncated: "La réponse a été tronquée. Relancez la génération.",

      // Erreurs Gemini
      geminiBadKey: "Clé Gemini invalide. Vérifiez-la dans ⚙️.",
      geminiZeroQuota: "Quota d'images Gemini à zéro : activez la facturation du projet Google lié à cette clé (aistudio.google.com → Billing).",
      geminiQuota: (m) => `Quota Gemini atteint (429) : ${m || "trop de requêtes, réessayez dans une minute."}`,
      geminiError: (s) => `Erreur Gemini (${s}).`,
      geminiNoImage: "Gemini n'a pas renvoyé d'image (contenu peut-être filtré).",

      // Images
      coverAlt: "Pochette de l'album",
      photoAlt: "Le groupe en concert",
      paintingCover: "🎨 Le graphiste peint la pochette…",
      liveAt: (venue, city) => `📸 En concert · ${venue}, ${city}`,
      live: "📸 En concert",
      photographer: "📸 Le photographe se faufile au premier rang…",
      photoUnavailable: (m) => `⚠️ Photo indisponible : ${m}`,

      // Révélation
      sunoText: (style, title, lyrics) => `STYLE (champ « Style of Music ») :\n${style}\n\nTITRE :\n${title}\n\nPAROLES (champ « Lyrics », mode Custom) :\n${lyrics}`,
      tabBand: "🎤 Le groupe",
      tabLyrics: "🎵 Paroles",
      tabAlbum: "💿 Album & tournée",
      tabPrompts: "🤖 Prompts IA",
      tabChoices: "🎛️ Vos choix",
      claudeFailed: "Oups, Claude n'a pas pu générer la révélation.",
      retry: "Réessayer",
      promptsReady: "En attendant, les prompts sont prêts ci-dessous.",
      bandBorn: "Votre groupe est né",
      nameToReveal: "Son nom reste à révéler… copiez le brief Claude ci-dessous !",
      replaySame: "🔁 Rejouer avec les mêmes joueurs",
      newGame: "✨ Nouvelle partie",
      story: "L'histoire",
      headline: "À la une",
      legendMakers: "Ceux qui ont fait la légende",
      album: "L'album",
      teamDecisions: "Les décisions de l'équipe",
      musicPrompt: "🎵 Prompt musique (Suno, Udio…)",
      pasteIn: "À coller dans",
      sunoCustom: " en mode « Custom » : style d'un côté, paroles de l'autre.",
      coverPrompt: "🖼️ Prompt pochette",
      photoPrompt: "📸 Prompt photo du groupe en concert",
      fullBrief: "✍️ Brief complet pour Claude",
      briefUsed: "Le brief qui a servi à générer cette révélation.",
      briefPaste: (link) => `À coller dans ${link} pour découvrir le nom et l'histoire du groupe, ou ajoutez une clé API dans ⚙️.`,
      copy: "Copier",
      copied: "Copié ✓",

      // Chanson
      studioMsgs: [
        "Les musiciens prennent place en studio…", "Prise de voix numéro 7…", "Le refrain monte en puissance…",
        "Mixage en cours…", "Mastering : on pousse les potards…", "Gravure du vinyle…",
      ],
      addElevenKey: "🎧 Ajoutez une clé ElevenLabs dans ⚙️ pour entendre la chanson directement ici.",
      firstSingle: "Le premier single",
      inStudioEleven: "En studio · ElevenLabs Music",
      recordingTakes: "L'enregistrement prend en général une à deux minutes…",
      singleReady: "Le single est prêt !",
      listenSession: "🎧 Lancer la session d'écoute",
      download: "⬇️ Télécharger",
      anotherVersion: "🔁 Une autre version",
      songFailed: "La chanson n'a pas pu être enregistrée",
      elevenBadKey: "Clé ElevenLabs invalide ou sans permission « Music ». Vérifiez-la dans ⚙️.",
      elevenCredits: "Crédits ElevenLabs insuffisants pour générer la chanson.",
      eleven429: "ElevenLabs est très sollicité (429). Réessayez dans un instant.",
      elevenRefused: (d) => "Requête refusée : " + d,
      elevenError: (s) => `Erreur ElevenLabs (${s}).`,
      elevenUnreachable: (m) => "Impossible de joindre ElevenLabs : " + m,

      // Session d'écoute
      closeEsc: "Fermer (Échap)",
      listeningSession: "Session d'écoute",
      production: "Une production BAND CORP",
      yourBand: "Votre groupe",
      single: "Single",
      thanks: "Merci d'avoir joué !",
      replay: "🔁 Réécouter",
    },

    en: {
      pageTitle: "BAND CORP — Create a legendary band",
      musicTitle: "Background music",
      settingsBtnTitle: "Settings (language, API keys)",
      musicOn: "Turn background music on",
      musicOff: "Turn background music off",

      settingsTitle: "Settings",
      langLabel: "Langue / Language",
      apiKeyLabel: "Claude API key (optional)",
      apiKeyHint: "With a key, Claude generates the full band reveal: name, bio, lyrics, tour… The key stays in this browser (localStorage) and is only sent to the Anthropic API. Without a key, the game still shows ready-to-copy prompts.",
      elevenKeyLabel: "ElevenLabs API key (optional): the song is generated in the game",
      elevenKeyHint: "Requires a paid ElevenLabs subscription (Music API). Ideally create a music-only key with a credit cap at elevenlabs.io → Developers → API Keys.",
      geminiKeyLabel: "Google Gemini API key (optional): generated album cover and band photo",
      geminiKeyHint: "Create one at aistudio.google.com → Get API key. Image generation requires billing to be enabled (about US$0.03 per image, 2 images per game).",
      songLengthLabel: "Generated song length",
      songShort: "Clip of about 1 minute (fewer credits)",
      songFull: "Full song (2 to 3 minutes)",
      optSecret: "Secret mode: choices stay hidden until the reveal",
      optTwist: "Plot twist halfway through",
      optXmas: "🎄 Christmas Edition: festive decor and a \"Christmas magic\" option for every choice",
      cancel: "Cancel",
      save: "Save",

      kickerTitle: "A collaborative creation game · 3 to 10 players",
      xmasLead: "Break out the ugly sweaters and hot cocoa! ",
      lead: "Everyone gets a role in a music band's entourage. Your secret choices shape the sound, the look and the legend… and AI reveals the band you just created.",
      start: "Take the stage 🎤",

      step1: "Step 1 · Casting",
      whoJoins: "Who's joining<br/>the adventure?",
      namePlaceholder: "Player's first name…",
      add: "Add",
      deal: "Deal the roles 🎲",
      remove: "Remove",
      playersCount: (n, max) => `<b>${n}</b> / ${max} players`,
      atLeast: (k) => ` · ${k} more needed`,
      bandFull: "The band is full!",
      alreadyIn: (name) => `${name} is already in!`,

      step2: "Step 2 · Roles",
      flipCards: "Flip your cards",
      flipLead: "Click each card to find out who does what in the band's entourage.",
      revealAll: "Flip them all",
      begin: "Let the show begin ▶",

      turnOf: (i, n) => `Turn ${i} of ${n}`,
      lookAway: " · everyone else, look away 🙈",
      passTo: "Pass the screen to",
      imReady: "It's me, I'm ready!",
      youAre: (name, role) => `<b>${name}</b>, you are the ${role}`,
      festiveTag: "✨ Christmas magic",
      wildTitle: "Wild card",
      wildDesc: "Don't like any option? Bring your own idea.",
      wildPlaceholder: "Your idea…",
      validate: "Lock in my choice",
      hasChosen: (name, title) => `${name} chose: ${title}`,
      quote: (s) => `“${s}”`,

      everyoneLook: "Everybody look!",
      twistLabel: "Plot twist",
      showGoesOn: "The show must go on",

      finalStep: "Final step",
      albumDone: "The album is in the can!",
      sealed: "The choices are sealed… Ready to discover what you created?",
      results: "Here's the result of your decisions.",
      revealBand: "🥁 Reveal the band",
      noClaudeKey: "No Claude API key set (⚙️): you'll get prompts to copy into Suno, an image AI and Claude.",

      inStudio: "In the studio…",
      loadingMsgs: [
        "Tuning the guitars…", "The drummer is looking for their sticks…", "Negotiating with the record label…",
        "Writing a killer chorus…", "Ironing the stage costumes…", "Booking the tour bus…",
        "The lyricist just had an epiphany…", "Mixing the vocals…", "Printing the posters…",
      ],
      xmasLoadingMsgs: [
        "The elves are wrapping the vinyls…", "The red-nosed reindeer is adjusting the spotlights…",
        "Hanging garlands on the amps…", "Santa is checking the guest list…",
      ],

      err401: "The API key seems invalid (401). Check it in settings ⚙️.",
      err429: "Too many requests right now (429). Try again in a moment.",
      err5xx: "The Claude service is temporarily unavailable. Try again in a moment.",
      errNetwork: "Couldn't reach the Internet or load the Anthropic SDK.",
      errRefusal: "Claude declined the request. Try rewording the wild card ideas.",
      errTruncated: "The response was cut off. Run the generation again.",

      geminiBadKey: "Invalid Gemini key. Check it in ⚙️.",
      geminiZeroQuota: "Gemini image quota is zero: enable billing on the Google project linked to this key (aistudio.google.com → Billing).",
      geminiQuota: (m) => `Gemini quota reached (429): ${m || "too many requests, try again in a minute."}`,
      geminiError: (s) => `Gemini error (${s}).`,
      geminiNoImage: "Gemini didn't return an image (content may have been filtered).",

      coverAlt: "Album cover",
      photoAlt: "The band live in concert",
      paintingCover: "🎨 The cover artist is painting…",
      liveAt: (venue, city) => `📸 Live · ${venue}, ${city}`,
      live: "📸 Live",
      photographer: "📸 The photographer is sneaking into the front row…",
      photoUnavailable: (m) => `⚠️ Photo unavailable: ${m}`,

      sunoText: (style, title, lyrics) => `STYLE ("Style of Music" field):\n${style}\n\nTITLE:\n${title}\n\nLYRICS ("Lyrics" field, Custom mode):\n${lyrics}`,
      tabBand: "🎤 The band",
      tabLyrics: "🎵 Lyrics",
      tabAlbum: "💿 Album & tour",
      tabPrompts: "🤖 AI prompts",
      tabChoices: "🎛️ Your choices",
      claudeFailed: "Oops, Claude couldn't generate the reveal.",
      retry: "Try again",
      promptsReady: "Meanwhile, the prompts are ready below.",
      bandBorn: "Your band is born",
      nameToReveal: "Its name is still a secret… copy the Claude brief below!",
      replaySame: "🔁 Play again with the same players",
      newGame: "✨ New game",
      story: "The story",
      headline: "Headline",
      legendMakers: "The people behind the legend",
      album: "The album",
      teamDecisions: "The team's decisions",
      musicPrompt: "🎵 Music prompt (Suno, Udio…)",
      pasteIn: "Paste into",
      sunoCustom: " in \"Custom\" mode: style on one side, lyrics on the other.",
      coverPrompt: "🖼️ Cover prompt",
      photoPrompt: "📸 Live band photo prompt",
      fullBrief: "✍️ Full brief for Claude",
      briefUsed: "The brief used to generate this reveal.",
      briefPaste: (link) => `Paste into ${link} to discover the band's name and story, or add an API key in ⚙️.`,
      copy: "Copy",
      copied: "Copied ✓",

      studioMsgs: [
        "The musicians are taking their places…", "Vocal take number 7…", "The chorus is building up…",
        "Mixing in progress…", "Mastering: cranking the knobs…", "Pressing the vinyl…",
      ],
      addElevenKey: "🎧 Add an ElevenLabs key in ⚙️ to hear the song right here.",
      firstSingle: "The first single",
      inStudioEleven: "In the studio · ElevenLabs Music",
      recordingTakes: "Recording usually takes one to two minutes…",
      singleReady: "The single is ready!",
      listenSession: "🎧 Start the listening session",
      download: "⬇️ Download",
      anotherVersion: "🔁 Another version",
      songFailed: "The song couldn't be recorded",
      elevenBadKey: "Invalid ElevenLabs key or missing \"Music\" permission. Check it in ⚙️.",
      elevenCredits: "Not enough ElevenLabs credits to generate the song.",
      eleven429: "ElevenLabs is very busy (429). Try again in a moment.",
      elevenRefused: (d) => "Request refused: " + d,
      elevenError: (s) => `ElevenLabs error (${s}).`,
      elevenUnreachable: (m) => "Couldn't reach ElevenLabs: " + m,

      closeEsc: "Close (Esc)",
      listeningSession: "Listening session",
      production: "A BAND CORP production",
      yourBand: "Your band",
      single: "Single",
      thanks: "Thanks for playing!",
      replay: "🔁 Listen again",
    },
  };

  function detect() {
    const saved = localStorage.getItem("bc_lang");
    if (LANGS.includes(saved)) return saved;
    return /^fr\b/i.test(navigator.language || "") ? "fr" : "en";
  }

  let lang = detect();

  const I18N = {
    LANGS,
    get lang() { return lang; },
    set lang(v) {
      if (!LANGS.includes(v)) return;
      lang = v;
      localStorage.setItem("bc_lang", v);
      I18N.applyStatic();
    },
    // Traduit les éléments statiques de index.html (attributs data-i18n*)
    applyStatic() {
      document.documentElement.lang = lang;
      document.title = t("pageTitle");
      document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
      document.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = t(el.dataset.i18nTitle); });
    },
  };

  function t(key, ...args) {
    const v = STRINGS[lang][key] ?? STRINGS.fr[key];
    if (v === undefined) { console.warn("i18n : clé manquante", key); return key; }
    return typeof v === "function" ? v(...args) : v;
  }

  // Texte bilingue de data.js : ["français", "English"]
  function L(v) {
    if (!Array.isArray(v)) return v;
    return lang === "en" ? (v[1] ?? v[0]) : v[0];
  }

  window.I18N = I18N;
  window.t = t;
  window.L = L;
})();
