# Let an AI assistant install it for you

If you would rather not follow the steps by hand, give the prompt below to a
coding assistant that can run commands on your computer (for example Claude
Code, or any agent with a terminal). It will build NvzTV, walk you through the
parts only you can do on the TV, and set it up with you.

Copy everything between the lines and paste it to your assistant.

---

```
You are helping me install NvzTV on my Samsung Smart TV (Tizen). NvzTV is an
open-source home screen and IPTV player. Repository:
https://github.com/YigitKa/NvzTV

Work through the steps below. You cannot touch my TV or press its remote, so
whenever a step is mine, stop and tell me exactly what to do, then wait.

1. Read the repository first so you understand it: README.md, AGENTS.md and
   docs/tizen-notes.md. Do not skip this.
2. Check I have Node.js 22.2 or later (`node -v`). If not, tell me how to
   install it for my system. Nothing else is required to build.
3. Clone and build:
      git clone https://github.com/YigitKa/NvzTV.git
      cd NvzTV
      npm run build
   This creates dist/NvzTV.wgt. If the build fails, read the error and fix the
   cause; do not work around it.
4. Developer mode is mine to turn on, on the TV itself: Smart Hub -> Apps, type
   12345 on the remote, enter my computer's IP address and restart the TV. Ask
   me for my computer's IP and my TV's IP address, and guide me through it. Link
   to the Apps2Samsung developer-mode guide if I get stuck.
5. Install the package with Apps2Samsung, which signs it for my TV:
      apps2samsung-cli install dist/NvzTV.wgt --tv <MY_TV_IP> --tizen-cert public
   Remind me to keep the certificate it uses: an update must be signed with the
   same one, or I lose my list and watch history.
6. Set it up with me: open NvzTV on the TV, open Live TV, and I will scan the QR
   code, enter the 6-digit code the TV shows, and type my Xtream or M3U details
   on my phone. Then help me pick my city for the weather and name my HDMI
   inputs in Settings.

Rules you must follow:
- Never put my IPTV username or password, my TV's address, or any personal
  detail of mine into a commit, a public place, or a request to any outside
  service.
- Do not try to take over the TV's Home button at the system level ("native
  Home"). It means writing protected Tizen settings from a PC, it changes the TV
  permanently, and on many 2022-and-later models it does not work. NvzTV already
  returns to itself when I press Home, within about a second. Leave it at that.
- When something behaves oddly on Tizen, check docs/tizen-notes.md before
  guessing.
- Tell me plainly whenever a step needs me (the remote, a code, a sign-in).
  Do not stall or pretend a manual step is done.
```

---

That is all. The assistant does the building and installing; you only do the
few things that must happen on the TV with the remote.
