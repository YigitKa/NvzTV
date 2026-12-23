# NvzTV: a home screen and IPTV player for Samsung Tizen TVs

[Türkçe](README.tr.md)

[![Live demo](https://img.shields.io/badge/▶%20demo-live-2ea44f.svg)](https://yigitka.github.io/NvzTV/) ![License: MIT](https://img.shields.io/badge/license-MIT-green.svg) ![Platform: Samsung Tizen](https://img.shields.io/badge/platform-Samsung%20Tizen-1428A0.svg) ![Built with plain JavaScript](https://img.shields.io/badge/built%20with-plain%20JavaScript-f7df1e.svg) ![Runtime deps: none](https://img.shields.io/badge/runtime%20deps-none-brightgreen.svg)

NvzTV is an open-source home screen (launcher) for **Samsung Smart TVs running Tizen**. It puts your installed apps, your own IPTV list (Xtream account or M3U link), the weather and your HDMI devices on one screen made for the remote control. Your phone can act as a keyboard, remote and movie picker by scanning a QR code, with nothing to install on it.

It is a plain JavaScript web app with a small background service: no framework, no bundler, no server, no account, no tracking. English and Turkish are included, and a language is one JSON file.

**[▶ Try the live demo](https://yigitka.github.io/NvzTV/)** — the whole TV screen runs in your browser with sample apps, channels and films. No TV, account or setup needed. (The phone link needs a real TV, so it is inactive there.)

![Home screen](docs/home.jpg)

> **NvzTV contains no channels, movies or playlists and none are provided.** It only plays the list you add. You are responsible for having the right to watch it.

## Is it for you?

| It fits if you want | Look elsewhere if you need |
|---|---|
| A cleaner home screen on a Samsung TV, with the last used app first | LG webOS, Android TV, Fire TV or Roku |
| An IPTV player on Tizen with a guide, series, resume and subtitles | An app from the Samsung store: this one is installed through developer mode |
| A phone page to type, send links and control the TV | A Plex, Jellyfin or Emby client: use [jellyfin-tizen](https://github.com/jellyfin/jellyfin-tizen) or their own apps |
| A working example to build your own Tizen TV app from | Changes to the TV's system software: NvzTV is an ordinary app |

## Features

- **Apps:** The list and the icons come from your TV, so nothing has to be configured. Choose in Settings which ones appear. Tiles show new episodes of the services you have installed.
- **Live TV:** Full-screen picture with the guide on top, a channel panel while watching, channel logos, favourites.
- **Movies and series:** Posters, genres, search in two languages, resume, next episode with a countdown, new-episode marks, subtitles and audio in the language you prefer. Subtitles stay off for productions from your own country.
- **Subtitles:** Those inside the video (also the MP4 kind that Samsung's player does not show), or an `.srt`/`.vtt` file sent from the phone.
- **Phone and computer page:** Served by the TV on your home network. Send a link, pick a movie, use the remote, touchpad and keyboard, enter IPTV details. Each device is paired once with a code from the TV.
- **HDMI devices:** A console or box gets its own tile. Name it and its logo is looked up.
- **Home button:** Returns to NvzTV instead of Samsung's screen. Can be turned off.
- **Weather:** For the city you choose. The sky in the background follows the hour and the weather there.
- **Sleep timer, power and restart** from the couch.
- **Nevzat:** A cat who sits next to the clock and looks at whatever you select. Stay on him and he becomes the screensaver.

| | |
|---|---|
| ![Live TV](docs/live-tv.jpg) | ![Screensaver](docs/screensaver.jpg) |

The pictures were made on a computer with the app icons of a real TV, because the TV does not allow screenshots. The channels are made up.

## From your phone or computer

Scan the QR code on the TV, enter the 6-digit code it shows, and your phone turns into a second remote — with nothing to install on it. Send a link, pick a movie, type, use the touchpad and d-pad, and add your IPTV list, all from the browser.

| | | | |
|---|---|---|---|
| ![Send a link](docs/phone-send.jpg) | ![Pick a movie](docs/phone-watch.jpg) | ![Remote and keyboard](docs/phone-remote.jpg) | ![Add your list](docs/phone-settings.jpg) |
| **Send** a link or search | **Watch** — pick a movie | **Remote**, touchpad, keyboard | **Settings** — add your list |

These are live screenshots of the phone page, taken in a browser.

**On a computer,** open `http://nevzat.local:8787` while it is on the same network as the TV. If your network does not find that name, use the IP address written on the TV's Phone page; each of the two addresses is paired once. No QR code is needed: press "Show the code on the TV" and type the six digits. On a wide screen the page looks like the TV: movies, series, channels and your apps in shelves, and what you click opens on the TV. Type anywhere to search, paste a link or drop a subtitle file on the page to send it. The remote and the settings open at the side; while the remote is open the keyboard works as one: arrows, Enter for OK, Esc or Backspace for Back.

**Pairing** is done once per device. The code works for 3 minutes, and after five wrong tries pairing is locked for 10 minutes. The Phone page on the TV shows the paired devices, and Settings → Paired devices lists them all; a device you remove loses access at once.

**Updating from 1.6 or earlier:** phones that were already connected switch over by themselves. The list then also has a row called Old QR link: anyone who knows that link can still connect without a code. Remove the row when all your phones have switched. It also closes when you remove any device.

## Compatibility

Tested on **one TV so far: a 2022 QLED Q70B with Tizen 6.5**. The package accepts Tizen 5.0 and later, but other versions are untested. If you try another model, please write the result in [Issues](../../issues), whether it works or not.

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

Would rather not do it by hand? Hand your coding assistant the ready-made prompt in **[docs/ai-setup.md](docs/ai-setup.md)**. It reads the project, builds the package, installs it, and sets up your list, weather and HDMI inputs with you — pausing for the few steps that need the TV remote.

**Keep your certificate.** An update must be signed with the same one. Without it you have to remove the app first, which deletes your IPTV details and watch history.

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

The phone page runs on port 8787 of the TV. It accepts commands only from devices paired with the code on the TV screen. Each device has its own key; the TV stores only a hash of it, and removing the device in Settings makes the key useless. The connection is plain HTTP: do not use it on a network you do not trust and do not open the port to the internet.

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
| Send remote keys to the TV and turn it off | `Remote` in [`tv/service/index.js`](tv/service/index.js) |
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
- Phone page: http://localhost:8787/. Keep the TV screen open in another tab: it shows the pairing code
- Test list: server `http://localhost:8787/fake`, user `test`, password `gizli&1`

| Folder | Contents |
|---|---|
| `tv/` | The TV app, loaded as it is |
| `tv/service/` | Background service on the TV. Must run on Node 4 |
| `phone/` | The phone page |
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

- [AeroTizen](https://github.com/helalaou/AeroTizen): a home screen for Samsung TVs with its own installer and a compatibility table for many models. Choose it if you only want a launcher; NvzTV also has the IPTV player and the phone page.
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

Code and the drawings of Nevzat: [MIT](LICENSE). Included: the [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) font (SIL OFL 1.1) and [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT). Place names come from [GeoNames](https://www.geonames.org) (CC BY 4.0).

NvzTV is not connected with Samsung, Netflix, YouTube, Apple or any other company named here. Names and logos belong to their owners and only identify the app they stand for.
