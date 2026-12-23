# For coding assistants (and people)

NvzTV is a home screen and IPTV player for Samsung Tizen TVs: plain JavaScript loaded by script tags, no framework, no bundler. Read [README.md](README.md) for what it does and [docs/tizen-notes.md](docs/tizen-notes.md) before touching the player, HDMI, the Home button or anything that draws.

## Commands

```
npm run dev      # TV screen at http://localhost:8787/tv/, phone page at http://localhost:8787/ (the TV screen shows the code)
npm test         # all tests, no packages or TV needed
npm run build    # dist/NvzTV.wgt, also rewrites the generated files
npx -y node@4 dev/node4-check.js   # the service on the TV's old Node
```

Run all of them except `dev` before calling a change finished.

## Map

| File | Job |
|---|---|
| `tv/js/util.js` | Helpers, languages (`S.t`, `S.n`), genre and country words, when a video ends |
| `tv/js/nav.js` | Remote control navigation, long lists |
| `tv/js/app.js` | Start, menu, connection to the service, Home button |
| `tv/js/apps.js` | Installed apps, icons, HDMI devices, logos, new episodes |
| `tv/js/views.js` | Pages other than IPTV: apps, phone, settings, city, HDMI |
| `tv/js/iptv.js`, `chans.js`, `after.js` | Live TV, movies, series, channel panel, what comes after an episode |
| `tv/js/source.js` | Reads Xtream and M3U lists in a worker |
| `tv/js/player.js`, `subs.js` | Samsung AVPlay, subtitles |
| `tv/js/weather.js`, `sky.js` | Weather and the background |
| `tv/js/splash.js`, `cat.js` | Nevzat, the cat |
| `tv/service/index.js` | Background service: phone page, pairing, links, remote, sleep timer |
| `tv/service/mdns.js` | Answers to `nevzat.local` on the home network |
| `phone/index.html` | The phone page |
| `tv/web/` | The same page on a computer screen (900 px and wider), in the TV's design. Loaded only there, never by the TV or a phone |
| `lang/*.json` | Translations and the words providers use |
| `dev/mock-tizen.js`, `dev/fakes.js` | A pretend TV and IPTV server for the computer |

Generated, do not edit: `tv/js/lang.js`, `tv/service/lang.js`, `tv/service/phone-page.js` (by `build.js`) and `tv/js/nevzat.js` (by `dev/nevzat/acilis.py`).

## Rules

1. **No lists in the code.** Installed apps, icons and HDMI devices come from the TV. Channel logos, brand logos, cities and new episodes come from open services. Never add an app name, app id, city, country or channel to the code. The exceptions are Samsung's home screen and browser, which have the same id on every TV. Tests check this.
2. **Every text on screen goes through a language.** Write the English text in `S.t('Text with {name}', { name })`, `S.n(...)` for counts, `[[Text]]` in the phone page's HTML and `T('...')` in its script. Add the translation to every file in `lang/` except `en.json`. Words that recognise a provider's folders belong in `lang/*.json` too.
3. **`tv/js` and `tv/css` must run on Chromium 85.** No `inset`, `aspect-ratio`, `:focus-visible`, `:has()`.
4. **`tv/service` must run on Node 4.4.3.** `var`, `function`, callbacks. No packages.
5. **Everything works with arrows, OK and Back.** A page has `show()`, `hide()`, `key(k)`. Focus must never disappear.
6. **Drawing is expensive on the TV.** No new full-screen layers, no animated sizes, no large gradients. A visual change is finished only after it has been measured on a TV. If you have none, say so in the pull request.
7. **Keep people's data at home.** IPTV details never go to the phone page, a log or an outside service. If you add an outside request, add it to the Privacy table in both READMEs.
8. **Never commit** the TV's address or pairing key (`dev/tv/.ip`, `dev/tv/.k`), certificates, playlists or other companies' logos. `.gitignore` covers them.
9. No new dependencies without a good reason: the app loads with none.

Comments are in Turkish and short: they say why, not what. English comments are fine in new code.
