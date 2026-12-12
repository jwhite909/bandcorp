# 🎤 BAND CORP

**Français** · [English](#english)

Un jeu de soirée de création collective, de 3 à 10 joueurs, sur un seul écran partagé.
Chacun reçoit un rôle dans l'entourage d'un groupe de musique fictif : producteur·rice, directeur·rice
artistique, parolier·ère, styliste… À tour de rôle, en secret, chacun fait un choix. À la fin, l'IA révèle
le groupe que vous venez d'inventer : son nom, sa légende, les paroles de son premier single, sa pochette,
et même la chanson.

> 🌐 **Pas envie de gérer des clés d'API ?** La version en ligne, clé en main, arrive bientôt sur
> **[bandcorp.fun](https://bandcorp.fun)**.

## Fonctionnalités

- 10 rôles, 100 options tirées au hasard à chaque partie (en évitant celles des dernières parties)
- Carte blanche pour imposer sa propre idée
- Coups de théâtre à mi-partie
- Mode secret : les choix restent cachés jusqu'à la révélation
- 🎄 Édition Noël (activée automatiquement en décembre)
- Musique d'ambiance générée en direct dans le navigateur
- Bilingue français / anglais

## Jouer

Aucune installation : c'est une simple page web (HTML, CSS, JavaScript).

1. Téléchargez ou clonez ce dépôt.
2. Lancez un petit serveur local dans le dossier du jeu, par exemple :
   ```bash
   python3 -m http.server 8000
   ```
3. Ouvrez <http://localhost:8000> dans votre navigateur, idéalement sur un grand écran.

Vous pouvez aussi publier le jeu gratuitement avec GitHub Pages (Settings → Pages → branche `main`).

## Clés d'API (facultatives)

Sans aucune clé, le jeu fonctionne entièrement et affiche à la fin des **prompts prêts à copier** dans
Claude, Suno et une IA d'images.

Pour que tout soit généré directement dans le jeu, ajoutez vos propres clés dans les réglages ⚙️ :

| Service | Ce qu'il génère | Où obtenir une clé |
|---|---|---|
| Claude (Anthropic) | Nom, bio, légende, paroles, tournée | [console.anthropic.com](https://console.anthropic.com) |
| Google Gemini | Pochette d'album et photo du groupe (facturation requise) | [aistudio.google.com](https://aistudio.google.com) |
| ElevenLabs | La chanson (abonnement payant, Music API) | [elevenlabs.io](https://elevenlabs.io) |

⚠️ Les clés sont conservées dans le `localStorage` de votre navigateur et envoyées directement aux
services concernés. Utilisez ce jeu sur un appareil de confiance, et créez de préférence des clés avec
un plafond de dépenses. Chaque appel est facturé sur **votre** compte.

## Personnaliser

- `data.js` : rôles, options et coups de théâtre. Chaque texte s'écrit `["français", "English"]`.
- `i18n.js` : textes de l'interface.
- `styles.css` : apparence ; `music.js` : musique d'ambiance.

## Licence

[PolyForm Noncommercial 1.0.0](LICENSE.md) : vous pouvez utiliser, modifier et partager ce jeu
gratuitement pour un **usage non commercial** (entre amis, en famille, à l'école…).
Toute utilisation commerciale (revente, service payant, hébergement d'une version payante) est interdite
sans autorisation.

© 2026 Jason White

---

<a id="english"></a>

# 🎤 BAND CORP — English

A collaborative party game for 3 to 10 players on a single shared screen. Everyone gets a role in the
entourage of a fictional music band: producer, art director, lyricist, stylist… Taking turns, in secret,
each player makes a choice. At the end, AI reveals the band you just invented: its name, its legend, the
lyrics of its first single, its album cover, and even the song.

> 🌐 **Don't want to deal with API keys?** The ready-to-play online version is coming soon at
> **[bandcorp.fun](https://bandcorp.fun)**.

## Features

- 10 roles, 100 options drawn at random each game (avoiding the ones seen in recent games)
- Wild card to bring your own idea
- Mid-game plot twists
- Secret mode: choices stay hidden until the reveal
- 🎄 Christmas Edition (automatically on in December)
- Background music generated live in the browser
- Bilingual French / English

## Playing

No installation: it's a plain web page (HTML, CSS, JavaScript).

1. Download or clone this repository.
2. Start a small local server in the game folder, for example:
   ```bash
   python3 -m http.server 8000
   ```
3. Open <http://localhost:8000> in your browser, ideally on a big screen.

You can also publish the game for free with GitHub Pages (Settings → Pages → `main` branch).

## API keys (optional)

With no keys at all, the game is fully playable and ends with **ready-to-copy prompts** for Claude,
Suno and an image AI.

To have everything generated right in the game, add your own keys in the settings ⚙️:

| Service | What it generates | Where to get a key |
|---|---|---|
| Claude (Anthropic) | Name, bio, legend, lyrics, tour | [console.anthropic.com](https://console.anthropic.com) |
| Google Gemini | Album cover and band photo (billing required) | [aistudio.google.com](https://aistudio.google.com) |
| ElevenLabs | The song (paid plan, Music API) | [elevenlabs.io](https://elevenlabs.io) |

⚠️ Keys are stored in your browser's `localStorage` and sent directly to the services involved. Use the
game on a trusted device, and ideally create keys with a spending cap. Every call is billed to **your**
account.

## Customizing

- `data.js`: roles, options and plot twists. Each text is written `["français", "English"]`.
- `i18n.js`: interface text.
- `styles.css`: look and feel; `music.js`: background music.

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md): you may use, modify and share this game for free for
**noncommercial purposes** (with friends, family, at school…). Any commercial use (resale, paid service,
hosting a paid version) is prohibited without permission.

© 2026 Jason White
