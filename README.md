# कhood — Kahood

A live quiz game for friends and family. The host shows questions on a big screen (laptop/TV); everyone answers on their phone with a 6-digit game PIN.

## Run locally (no Firebase account needed)

```bash
npm install
npm run dev:local
```

The emulator needs **Java 21 or newer**. This Mac has Homebrew's Java 23, which isn't on the PATH by default — run this once per terminal (or add it to `~/.zshrc`):

```bash
export PATH="/usr/local/opt/openjdk/bin:$PATH"
```

This starts Firebase's local emulator plus the app. Open the **Network** URL that Vite prints (e.g. `http://192.168.1.121:5173`) on the host computer — not `localhost` — so the join QR code works for phones on the same Wi-Fi.

`npm run dev` runs the app against your real Firebase project instead (needs `.env.local`, see below).

## Firebase setup (one time, free)

1. Go to <https://console.firebase.google.com> → **Add project** → name it `kahood` → you can turn Google Analytics off.
2. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable.**
3. **Build → Realtime Database → Create database** → pick the location closest to you → start in **locked mode**.
4. On the Realtime Database page open the **Rules** tab, paste the contents of `database.rules.json`, and **Publish**.
5. **Project settings (⚙️) → General → Your apps → Web (`</>`)** → register an app called `kahood` (no Hosting). Copy the config values.
6. Copy `.env.example` to `.env.local` and fill in the values from step 5 (`databaseURL` is shown on the Realtime Database page).
7. Restart `npm run dev`.

These keys are safe to ship in the website — access is controlled by the database rules and anonymous sign-in.

## Deploy to GitHub Pages (free)

1. Create a GitHub repo and push this folder.
2. Repo **Settings → Pages → Source: GitHub Actions**.
3. Repo **Settings → Secrets and variables → Actions → Variables** → add the five `VITE_FIREBASE_*` values from `.env.local`.
4. In Firebase **Authentication → Settings → Authorized domains**, add `<your-username>.github.io`.
5. Push to `main`. The site appears at `https://<your-username>.github.io/<repo>/`.

## How a game works

Host: **Host or create a quiz → Host** on a quiz → share the PIN / QR → **Start**. The host's browser runs the game (timer and scoring), so keep that tab open.

Players: open the site, enter the PIN and a nickname, and tap answers on their phone.

Video clips: in the quiz editor, paste a YouTube link into a question and choose which part to play. The clip plays on the host screen, straight from YouTube, so the host needs internet. Clips are loaded ahead, and the answers only open once the clip is playing (or after about 20 seconds, or a minute if YouTube shows an ad first). When an ad shows up, press Skip on it as soon as you can. If a clip doesn't start by itself, click the video once.

Move a quiz to another device: **🔗 Share** on the quiz gives a 6-letter code → on the other device **Get by code**.

After a game: **⤓ Results (CSV)** on the podium downloads everyone's answers (opens in Excel / Google Sheets).

Scoring: a correct answer earns 500–1000 points depending on speed, plus +100 per answer in a streak (up to +500).

## Stack

- React + TypeScript + Vite, Tailwind CSS v4, HashRouter (works on GitHub Pages)
- Firebase Realtime Database + Anonymous Auth (free Spark plan)
- Security rules: `database.rules.json`

## Build phases

0. Scaffold & brand ✅
1. Quiz builder (saved in browser, JSON import/export) ✅
2. Live game: PIN, lobby, timer, scoring, host & player screens ✅
3. Polish: sounds, animations, podium reveal + confetti, phone vibration, results CSV, share quizzes by code ✅
