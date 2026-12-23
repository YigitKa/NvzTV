# NvzTV

**A home screen and IPTV player for Samsung TVs, with a web page that turns your computer into the best remote in the house.**

[Türkçe](README.tr.md) &nbsp; [Web interface](#the-web-interface) &nbsp; [Install](#install) &nbsp; [Privacy](#privacy) &nbsp; [Build your own Tizen app](#building-your-own-tizen-tv-app)

[![Live demo](https://img.shields.io/badge/▶%20demo-live-2ea44f.svg)](https://yigitka.github.io/NvzTV/) ![License: MIT](https://img.shields.io/badge/license-MIT-green.svg) ![Platform: Samsung Tizen](https://img.shields.io/badge/platform-Samsung%20Tizen-1428A0.svg) ![Built with plain JavaScript](https://img.shields.io/badge/built%20with-plain%20JavaScript-f7df1e.svg) ![Runtime deps: none](https://img.shields.io/badge/runtime%20deps-none-brightgreen.svg)

![From the home screen to a film in a few presses](docs/tour.webp)

Your apps, your own IPTV list, the weather and your game console on one screen, made for the arrow keys of a remote. Open the TV's address on a computer and the same library is there with real filters and a mouse. On a phone it is a keyboard, a touchpad and a movie picker.

It is an ordinary app for **Samsung Smart TVs running Tizen**, written in plain JavaScript: no framework, no server, no account, no tracking. English and Turkish are included, and another language is one JSON file.

### [▶ Try the live demo](https://yigitka.github.io/NvzTV/)

The whole TV screen runs in your browser with sample apps, channels and films. Use the arrow keys, Enter and Esc. GitHub opens links in the same tab: hold Ctrl (⌘ on a Mac) while you click to keep this page open. The web interface below needs a real TV, so it is not part of the demo.

> **NvzTV contains no channels, movies or playlists and none are provided.** It only plays the list you add. You are responsible for having the right to watch it.

## The web interface

The TV serves a page to your home network. Open **`http://nevzat.local:8787`** on a computer, press "Show the code on the TV", type the six digits once, and you are in. There is nothing to install and no cloud in between.

![Filtering the movie list on a computer and starting a film on the TV](docs/web-filter.webp)

**Ask your list anything.** Genre, year, rating, length, quality, actor or director, a word from the story, when it was added, whether you have watched it: combine them all. Every genre shows how many titles are left, and the bars show where they are. Press a genre once to want it, twice to leave it out. Our test list has 25,000 entries, and a filter answers in about a fifth of a second.

**The remote never leaves.** It stays at the side with whatever is playing on top: skip, pause, subtitles, audio, volume. Click it and your keyboard becomes the remote: arrows, Enter for OK, Esc or Backspace for Back. Click the page and the keyboard is yours again.

**Throw things at it.** Start typing anywhere to search. Paste a link and it opens on the TV. Drop an `.srt` or `.vtt` file on the page and the film has subtitles.

| | |
|---|---|
| ![The home page on a computer](docs/web-home.jpg) | ![A series with its episodes](docs/web-series.jpg) |
| **Home:** your apps, the weather, what you were watching | **Series:** pick an episode, it starts on the TV |

If your network does not find `nevzat.local`, use the IP address on the TV's Phone page; each of the two addresses is paired once. The remote moves around inside NvzTV and changes the volume everywhere; inside other apps it works only if the TV allows it.

### On a phone

Scan the QR code on the TV, enter the code it shows, and the phone is a second remote.

| | | | |
|---|---|---|---|
| ![Send a link](docs/phone-send.jpg) | ![Pick a movie](docs/phone-watch.jpg) | ![Remote and keyboard](docs/phone-remote.jpg) | ![Add your list](docs/phone-settings.jpg) |
| **Send** a link or a search | **Watch:** pick a movie | **Remote,** touchpad, keyboard | **Settings:** add your list |

**Pairing** is done once per device. The code works for 3 minutes, and after five wrong tries pairing is locked for 10 minutes. Settings → Paired devices on the TV lists every device; one you remove loses access at once.

## Always something next

![The next episode counts down while the credits run](docs/next-episode.webp)

**The next episode starts by itself.** Ten seconds before the end a card counts down. Press OK to go now, or stay for the credits. The episode list opens beside the picture while it keeps playing. After seven episodes without touching the remote, NvzTV asks whether you are still there.

**A film ends with a suggestion, not a black screen.** Sequels come first, then titles from your own list that resemble what you just watched.

![Suggestions after a film](docs/suggestions.jpg)

**Everything picks up where you left it.** Films, episodes and whole series resume, new episodes are marked, and subtitles and audio start in the language you prefer. Subtitles stay off for productions from your own country.

## The rest of the screen

| | |
|---|---|
| ![Home screen](docs/home.jpg) | ![Live TV](docs/live-tv.jpg) |
| **Home.** Your apps with their own icons, the last used first. The sky follows the hour and the weather in your city. | **Live TV.** Full-screen picture with the guide on top, a channel panel while watching, logos and favourites. |

- **Apps:** The list and the icons come from your TV, so there is nothing to set up. Tiles show new episodes of the services you have installed.
- **Search:** Finds movies, series and channels while you type, also by the title in the other language.
- **Subtitles:** Those inside the video, also the MP4 kind that Samsung's player does not show, or a file you send from the phone or computer.
- **HDMI devices:** A console or box gets its own tile. Name it and its logo is looked up.
- **Home button:** Returns to NvzTV instead of Samsung's screen. Can be turned off.
- **Sleep timer, power and restart** from the couch, on TVs that let an app use their remote-control connection. The 2022 model we test on does not ([details](docs/tizen-notes.md#background-service)).

### Nevzat

![Nevzat, the screensaver](docs/screensaver.webp)

The cat next to the clock. He watches whatever you select, gets bored when you do nothing, and becomes the screensaver when you stay on him. At night he falls asleep.

<sub>The TV does not allow screenshots, so these pictures were made on a computer with the app icons of a real TV and a made-up list. The film *The North Light* and the series *The Last Carriage* are invented too, sadly. The other posters are loaded from [TVmaze](https://www.tvmaze.com).</sub>

## Is it for you?

| It fits if you want | Look elsewhere if you need |
|---|---|
| A cleaner home screen on a Samsung TV, with the last used app first | LG webOS, Android TV, Fire TV or Roku |
| An IPTV player on Tizen with a guide, series, resume and subtitles | An app from the Samsung store: this one is installed through developer mode |
| To choose, type and control from a computer or phone | A Plex, Jellyfin or Emby client: use [jellyfin-tizen](https://github.com/jellyfin/jellyfin-tizen) or their own apps |
| A working example to build your own Tizen TV app from | Changes to the TV's system software: NvzTV is an ordinary app |

**Tested on one TV so far: a 2022 QLED Q70B with Tizen 6.5.** The package accepts Tizen 5.0 and later, but other versions are untested. If you try another model, please write the result in [Issues](../../issues), whether it works or not.

## Install

NvzTV is not in Samsung's store. It is installed through the TV's developer mode.

1. **Turn on developer mode on the TV.** You enter your computer's network address on the TV and restart it. Steps: [Apps2Samsung help](https://github.com/Apps2Samsung/Apps2Samsung/wiki/FAQ#-how-to-enable-developer-mode-on-your-tv).
2. **Build the package.** You need [Node.js](https://nodejs.org) 22.2 or later and nothing else:

   ```
   git clone https://github.com/YigitKa/NvzTV.git
   cd NvzTV
   npm run build
   ```

   This creates `dist/NvzTV.wgt`.
3. **Install it.** [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung) signs the package for your TV and installs it. Choose the `.wgt` file in the program, or use the command line with your TV's own address:

   ```
   apps2samsung-cli install dist/NvzTV.wgt --tv 192.168.1.50 --tizen-cert public
   ```
4. **Add your list.** Open Live TV in NvzTV, scan the QR code, enter the code shown on the TV and type your details on the phone.

### Install with an AI assistant

Would rather not do it by hand? Hand your coding assistant the ready-made prompt in **[docs/ai-setup.md](docs/ai-setup.md)**. It reads the project, builds the package, installs it, and sets up your list, weather and HDMI inputs with you, and pauses for the few steps that need the TV remote.

**Keep your certificate.** An update must be signed with the same one. Without it you have to remove the app first, which deletes your IPTV details and watch history.

**Updating from 1.6 or earlier:** phones that were already connected switch over by themselves. The list then also has a row called Old QR link: anyone who knows that link can still connect without a code. Remove the row when all your phones have switched. It also closes when you remove any device.

## Privacy

Your IPTV details and watch history stay on the TV. There is no NvzTV server, account or usage tracking. The app talks to these services directly:

| Service | What for | What it receives |
|---|---|---|
| Your IPTV provider | Channels, movies, guide | Your account, as in any player |
| [Open-Meteo](https://open-meteo.com) | Weather, city search | City name and coordinates. Until you choose a city, the one in the TV's time zone |
| [TVmaze](https://www.tvmaze.com) | New episodes, country of a series | Names of series you open, the TV's country |
| [Wikipedia](https://www.wikipedia.org) | The title in the other language when you search | Your search text |
| Apple's store search (iTunes) | A logo for a platform folder, an HDMI device or an app without an icon | That name |
| [tv-logo/tv-logos](https://github.com/tv-logo/tv-logos) through GitHub and jsDelivr | Channel logos | Which logos are shown |
| YouTube | Title and picture of videos you sent | Video address |

On a computer the page itself asks Open-Meteo for the forecast and loads posters and logos from the addresses in your list, as the TV does. The TV never sends it your IPTV user name, password or stream addresses.

The TV announces the name `nevzat.local` on your home network only; no server outside is asked.

The web interface runs on port 8787 of the TV. It accepts commands only from devices paired with the code on the TV screen. Each device has its own key; the TV stores only a hash of it, and removing the device in Settings makes the key useless. The connection is plain HTTP: do not use it on a network you do not trust and do not open the port to the internet.

## Building your own Tizen TV app?

Samsung's documentation leaves a lot to trial and error. These parts work on a real TV and can be read, or reused under MIT, on their own:

| Problem | Where it is solved |
|---|---|
| List installed apps and tell real ones from hidden system parts | [`tv/js/apps.js`](tv/js/apps.js) |
| Come back when the Home button is pressed | [`tv/js/app.js`](tv/js/app.js), `HomeKey` in [`tv/service/index.js`](tv/service/index.js) |
| AVPlay: tracks, buffering, stalls, missing end-of-stream events | [`tv/js/player.js`](tv/js/player.js), `S.ending` in [`tv/js/util.js`](tv/js/util.js) |
| Read subtitles inside MP4 and track names inside MKV | [`tv/js/subs.js`](tv/js/subs.js) |
| Show an HDMI input inside the app without crashing | `V.Plug` in [`tv/js/views.js`](tv/js/views.js) |
| Remote control navigation and lists of thousands of rows | [`tv/js/nav.js`](tv/js/nav.js) |
| Read a large Xtream or M3U list in a worker | [`tv/js/source.js`](tv/js/source.js) |
| Serve a page to the phone from the TV, on Node 4 | [`tv/service/index.js`](tv/service/index.js) |
| Give the TV a name on the home network (mDNS), on Node 4 without packages | [`tv/service/mdns.js`](tv/service/mdns.js) |
| Remote keys from the phone or computer; turning the TV off | `/api/key` and `Remote` in [`tv/service/index.js`](tv/service/index.js) |
| Filtering tens of thousands of titles, with a count next to every choice | `query` in [`tv/js/source.js`](tv/js/source.js) |
| Build a `.wgt` without Tizen Studio | [`build.js`](build.js) |
| Develop without a TV | [`dev/server.js`](dev/server.js), [`dev/mock-tizen.js`](dev/mock-tizen.js) |

What we measured and what crashed the TV is written down in **[Tizen notes](docs/tizen-notes.md)**.

## Develop

It runs on a computer without a TV, with a fake TV and a made-up IPTV list:

```
npm run dev
npm test
```

- TV screen: http://localhost:8787/tv/ (arrow keys, Enter, Esc). Add `?dil=en` or `?dil=tr` to try a language.
- Web interface: http://localhost:8787/ (on a narrow window you get the phone page). Keep the TV screen open in another tab: it shows the pairing code.
- Test list: server `http://localhost:8787/fake`, user `test`, password `gizli&1`

| Folder | Contents |
|---|---|
| `tv/` | The TV app, loaded as it is |
| `tv/service/` | Background service on the TV. Must run on Node 4 |
| `phone/`, `tv/web/` | The web interface: the page itself, and its look on a computer |
| `lang/` | Languages |
| `dev/` | Test server, tools to install on and measure a real TV |
| `test/` | Tests, no packages needed |

Comments in the code are in Turkish. Issues and pull requests in English or Turkish are both welcome. [AGENTS.md](AGENTS.md) has the rules for coding assistants, and they hold for people too.

### Add a language

1. Copy `lang/tr.json` to `lang/xx.json`, where `xx` is the two-letter code. Change `name` and `locale`.
2. Translate the values in `texts`. Keep `{placeholders}` as they are. The part after `|` in a key only tells two meanings apart.
3. In `words`, write how providers in that language name genres and folders, as regular expressions in lower case without accents. In `lands`, add country spellings that differ from the official name.
4. Run `npm run build` and `npm test`. The tests report missing texts and changed placeholders.

The app follows the TV's menu language. It can also be chosen in Settings. Right-to-left layout is not supported yet.

## Similar projects

- [AeroTizen](https://github.com/helalaou/AeroTizen): a home screen for Samsung TVs with its own installer and a compatibility table for many models. Choose it if you only want a launcher; NvzTV also has the IPTV player and the web interface.
- [TizenBrew](https://github.com/reisxd/TizenBrew): runs modified websites and small modules on the TV.
- [jellyfin-tizen](https://github.com/jellyfin/jellyfin-tizen): the Jellyfin client for Samsung TVs.

## Questions

**Does it replace Samsung's home screen?**
Not in the system. While NvzTV is running, the Home button brings you back to it after Samsung's screen appears for about half a second. It does not ask the TV to start it at power-on.

**Why not take over the Home button completely (native Home)?**
That means writing protected Tizen system settings from a computer, the method tools like [AeroTizen](https://github.com/helalaou/AeroTizen) use. It changes the TV permanently, needs a backup to undo, and does not work on every set; on 2022 Q70B-class TVs with current firmware it fails. NvzTV stays an ordinary app that changes nothing on the TV, and the Home button returns to it within about a second. If you still want native Home, use a dedicated tool that keeps a backup and can restore it, at your own risk.

**Does it need root, TizenBrew or a paid certificate?**
No. Developer mode and a package signed for your own TV are enough.

**Can it play Netflix, Disney+ or YouTube?**
It opens their own apps. Links to YouTube videos sent from the phone open directly in the YouTube app.

**Which lists does it accept?**
Xtream accounts and M3U links. An M3U link that belongs to an Xtream account is recognised, so movies and series arrive sorted.

**An app is missing, or a system part is shown.**
Settings, Apps lists everything the TV reports with an icon. Press OK to show or hide it.

**Is the temperature shown in Fahrenheit?**
Not yet, only in Celsius.

## License

Code and the drawings of Nevzat: [MIT](LICENSE). Included: the [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) font (SIL OFL 1.1) and [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT). Place names come from [GeoNames](https://www.geonames.org) (CC BY 4.0). Series data comes from [TVmaze](https://www.tvmaze.com) (CC BY-SA 4.0); the posters in the pictures belong to their owners.

NvzTV is not connected with Samsung, Netflix, YouTube, Apple or any other company named here. Names and logos belong to their owners and only identify the app they stand for.
