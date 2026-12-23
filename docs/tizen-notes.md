# Tizen TV notes

Things we learned while building NvzTV that Samsung's documentation does not say, or that only show up on a real TV. All of it was seen on **one TV: a 2022 Q70B, Tizen 6.5 (Chromium 85)**. Treat it as a starting point and measure on your own model.

## Installed apps

- `tizen.application.getAppsInfo()` returns about two hundred entries, and most of them are hidden system parts even though `show` is true. It can take more than 3.5 seconds, so draw the last known list first.
- These signs separate real apps without a list of names. A part has no icon, or an icon that belongs to another package. Samsung and Tizen packages that are real apps are stored under `/opt`, parts under `/usr`. Parts have names meant for developers and share the same placeholder icon file. The rule is `isApp` in [`tv/js/apps.js`](../tv/js/apps.js). The browser, `org.tizen.browser`, is the exception: it is an app stored under `/usr`.
- An app that supplies no icon gets Tizen's blank one. Compare the picture itself to notice it.
- Icons are square files on the TV. A packaged app can read them with `XMLHttpRequest` and a `file://` address.
- Samsung's home screen keeps an app's icon in a cache. To change yours, change both the file name and the version.
- If a `tizen:service` has no icon of its own, the TV shows Tizen's pinwheel for the whole package.

## Home button

- `tizen.tvinputdevice.registerKey('Home')` is refused. Samsung's home screen always opens.
- What works: the page stays alive in the background (`background-support="enable"`), asks `webapis.appcommon.getForegroundAppId()` and launches itself when Samsung's home screen, `com.samsung.tv.csfs`, comes to the front. Samsung's screen is visible for about half a second.
- Timers of a page in the background slow down to once a second. A timer inside a Worker does not.
- Without `reload="disable"` in the `app-control` part of `config.xml`, the page loads from the beginning every time it comes back.
- `getForegroundAppId()` can return an empty answer during the first moments. Ask again. Each call blocks the page for about 5 ms, so do not ask often while the page is visible.
- `webapis` does not exist in a background service.
- `http://<tv>:8001/api/v2/applications/<id>` tells whether an app is visible, but it does not know every id `getAppsInfo()` returns. Samsung's own packages such as `org.tizen.netflix-app` answer 404. YouTube answers `visible: false` even while it is on screen, because the TV runs it under another id. Do not read "nothing is visible" as "the home screen is open".
- `tizen.application.getCurrentApplication().hide()` also brings Samsung's home screen to the front. If you watch for it, tell your own exit apart from the Home button.

## AVPlay

- `setDisplayRect` rejects negative values with `InvalidValuesError`, and `setVideoRoi` is for signage screens only. So there is no way to zoom in and crop the picture; `PLAYER_DISPLAY_MODE_FULL_SCREEN` fills the screen, and black bars that are part of the video stay.
- `seekTo` during playback throws the buffer away. On a 4K HEVC MP4 the call itself blocked the page for 5 to 7 seconds, then 1 more second of buffering, although the server answered a range request in 0.25 seconds. `jumpForward` and `jumpBackward` block just as long. `PLAYER_BUFFER_FOR_RESUME` at 4 seconds only shortens the last part, by about 1 second.
- `seekTo` lands on the first key frame *after* the target, and the page stays blocked until it gets there. With key frames 10.2 seconds apart, +10 moved 17 seconds, -10 moved less than 2, and the call blocked the page for 37 to 45 seconds on a slow evening. Asking for a point 150 ms before a key frame blocked it for about 1 second. The exact key frame time is not safe: rounding can push it to the next one. We read the key frame times from the MP4 index (`stss`, `stts`), which takes 0.2 to 0.7 seconds on the TV, and do the same before resuming a film: 40 seconds became 7. A plain `<video>` element had no such block in the same file.
- Calling `setSelectTrack` while the buffer is filling locked the TV for 34 seconds. Wait until playback has started.
- `stop()` and `close()` block the page for 100 to 400 ms, and rarely for 5 seconds. Do not call them in the key handler. `pause()` takes 2 ms.
- `onstreamcompleted` does not arrive for some MP4 files: the state stays `PLAYING` on the last frame. Work out the end from the duration as well.
- Text tracks inside MP4 (`tx3g`) have no language and their text never arrives. We read them from the file with range requests. Keep one request at 4 MB or less: larger ones dropped the connection.
- Text tracks inside MKV play, but without their language names. Those can be read from the start of the file.
- For live channels, open the `.m3u8` address before the `.ts` one. On our list `.ts` froze for 32 of 75 seconds and `.m3u8` for none, at the cost of starting 1.3 seconds later.
- Some providers answer a dead channel with status 200 and an empty `text/html` body. AVPlay reports that as an unsupported format.
- Many accounts allow one connection. Checking other channels while one plays stops the picture.

## HDMI inside an app

- `tizen.tvwindow` shows an input inside the app. The app crashes if you call `setSource` while the picture is visible, or `show` immediately after `setSource`. Select the source while hidden, wait 0.7 seconds, then show.
- Pass the source object the TV gave you, not one you made with the same values.
- Just after the app starts, the `VIDEOSOURCE` list can take up to 6 seconds.
- Selecting an input can wake the console.
- Stop drawing the page while the input is on screen.

## Drawing speed

The page is painted by a slow processor. What a computer does in 1 ms can take 100 ms.

- Slow: large CSS radial gradients, decoding 4K pictures, animating `width`, boxes that grow without a layer of their own.
- A box whose `gradient(...)` contains `var(--x)` is repainted at every style change. Put the changing colour in a separate declaration.
- Every full-screen transparent layer costs frames, even at `opacity: 0`. Use `visibility: hidden`. Going from five layers to fewer took us from 29 to 55 frames a second.
- A full-screen `drop-shadow` doubled the time on the graphics chip.
- `overflow: hidden` with `border-radius` does not clip a `canvas`. Round the corners in the drawing.
- WebGL is fast: 1,400 triangles on the full screen ran at 50 frames a second.
- The same version measured 54 frames a second one night and 29 the next day. Do not trust one measurement.
- Chromium 85 has no `inset`, `aspect-ratio`, `:focus-visible` or `:has()`.

## Background service

- It runs on Node 4.4.3: no `async`, no spread in objects, no default parameters. [`dev/node4-check.js`](../dev/node4-check.js) runs the service on Node 4.
- It can open an HTTP port, which is how the phone page works without a server elsewhere.
- UDP multicast works too: the service can join 224.0.0.251:5353 next to the TV's own responder and answer for a `.local` name. Port 80 is refused with `EACCES`, so the address keeps its port number.
- YouTube's cast interface (DIAL) answers 401 to requests from inside the TV. Launch the app with the video address instead.
- Turning the TV off from an app with `webapis.remotepower` is not allowed. The TV's own remote-control connection (`wss://…:8002`) can send `KEY_POWER`, but only if the TV accepts the connection. On our 2022 model it refuses every connection that comes from the TV itself, within 0.3 seconds and without asking (`ms.channel.timeOut`), whatever the name, the address or the token. The same connection from a computer on the network does ask. There is no menu setting that changes this.
- So the remote on the phone and computer page does not use that connection while NvzTV is on the screen: the service hands the key to the page, which acts as if the button was pressed. Volume goes through `tizen.tvaudiocontrol` (privilege `tv.audio`) and works over other apps too. Moving around inside another app is only possible on TVs that accept the connection.

## Installing and looking inside

- A `.wgt` is a signed zip file. [`build.js`](../build.js) makes it without Tizen Studio.
- An update must have the same certificate, or the TV refuses it.
- The page can be inspected through developer mode with Chrome's protocol: [`dev/tv-inspect.js`](../dev/tv-inspect.js), then [`dev/tv-cdp.js`](../dev/tv-cdp.js). Asking for a screenshot gave no answer on our TV.
- [`dev/tv/titre.js`](../dev/tv/titre.js) measures frames while a script presses keys.
