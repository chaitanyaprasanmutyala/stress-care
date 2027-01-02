# STRESSCARE

A browser-only wellness sketchbook built in React and TypeScript with Vite. Serve the contents of `dist/` at the root of a static HTTP site. Navigation uses URL fragments. No backend, API keys or accounts are needed.

[Open STRESSCARE](https://chaitanyaprasanmutyala.github.io/stress-care/)

## Android app

[Android preview and APK](https://github.com/chaitanyaprasanmutyala/stress-care/releases/tag/android-preview-1) · [Installation and permissions](android/INSTALL.md)

Android 8+ with a current System WebView. The native shell bundles the built React interface, fonts and images, and requests no network permission. Each countdown registers a distinct Android alarm. Exact alarm access lets Android deliver the end time even in Doze. The receiver verifies the current deadline, launches a short foreground audio service, and provides a lock-screen Stop action. Pending deadlines are stored privately and rescheduled after a reboot. Live audio and reminder ticks are separate from native completion alarms.

Run `npm ci` and `npm run build` in the repository root before opening `android/` in Android Studio. With JDK 17, Android platform 36 and Gradle 8.14.3, use `gradle -p android assembleDebug`. The release APK is unsigned until the release job runs. The device check workflow uses an Android 15 emulator and tests timer controls and delivery with the screen asleep and the app process terminated.

The preview workflow publishes a signed APK on changes to `android/preview-version.txt` on main. The one-time preview signing key is discarded. Set up a stable, privately managed Android signing key or Play App Signing before production distribution. Do not commit a keystore. Website deployment continues independently. Installed APKs bundle a snapshot of the UI, so a website change does not silently replace the app.

## GitHub Pages

Every push to `main` triggers [Deploy STRESSCARE to GitHub Pages](https://github.com/chaitanyaprasanmutyala/stress-care/actions/workflows/pages.yml). The workflow builds the site, updates the generated `gh-pages` branch, requests a Pages build and checks the live `version.txt` against the source commit. A failed app build leaves the live site unchanged.

Keep Pages configured to deploy from the root of `gh-pages`. Make changes on `main` since the workflow replaces the published files. To retry, select **Run workflow** on `main` in Actions.

Run `npm ci` and `npm run build:pages` to prepare the static `dist/` directory for a project site at `/stress-care/`. Use `npm run build` for the root of a domain. Each origin keeps its own browser data.

## Local development

Use Node 22.12+ or Node 24 and npm. Run `npm ci`, then `npm run dev`. For a production build, run `npm run build` followed by `npm run preview -- --port 3000 --strictPort`.

Run `npm test`, `npm run test:layout`, `node tests/durations.mjs`, `node tests/mobile-timers.mjs` and `node tests/background.mjs` against the running preview. Set CHROME to your Chromium executable if it is outside /usr/bin/chromium. Set URL for another local preview URL. The tests use isolated browser contexts, simulated clock advances and temporary sample data. Output goes into test-results. The background test also plays a real one-minute timer with the UI ticks suppressed and requires a secure context such as localhost.

## Using the sketchbook

Home → Choose Your Break → Mood Check-in → Your Break → Daily Mood Journal → Focus Mode → My Calm Kit. The nine-dot menu at the top left opens every page. Quick tools in the desktop header or the center of the mobile navigation bar lets you start a reset or music, find ambient sounds, breathing and Worry Note, and control active timers. On a phone, switch between Timer and Session settings, Write and History, or Saved and Add & export without scrolling past the other view. Use arrow keys or swipe on empty page space to turn pages. The journal is independent of the optional check-in.

Select any number of the twelve activities, or choose Surprise me to skip picking preferences. Use Edit duration below any clock to choose 1–60 whole minutes. Setting a new duration clears the current countdown. Reset restores the chosen duration. Use the bell next to Edit duration to preview or change the finish sound for all timers. It defaults to Soft chime. Focus reminders have a separate sound setting. Both offer Soft chime, Warm bell, Birdsong, and Silent. The speaker button previews the sound. Playing music starts the break timer. Ambient sounds have a separate adjustable timer that continues when switching soundscapes. Pausing playback pauses its timer. Stopping playback or resetting the timer stops both. At zero the loop stops, the finish sound plays unless set to Silent, and a message appears. Keep the tab open and allow sound.

### Background and lock-screen alerts

The bell menu includes **Background bell**, on by default. An audio track created in the browser contains the countdown followed by your chosen tone, so playback can finish even when page callbacks slow down. Starting the track can interrupt other audio. Pausing, resetting, or changing the timer cancels the previous track. If playback stalls, the page attempts the usual Web Audio chime when the countdown catches up.

On supported browsers, enable **Timer notifications** in the bell menu to request permission for a silent notification while the page is hidden. The service worker displays a generic message without session details. No push subscription, external server, or third-party service is used. On iPhone, notification support may require adding the site to the Home Screen and opening it there.

A sleeping phone can suspend the tab or media player, and closing the tab or reloading ends the timers. Use the device's Clock app for time-critical alarms.

Focus Summary counts explicitly completed or fully elapsed sessions. Time spent paused is excluded. Starting a timed break during a running focus session pauses focus and counts one break. Resume it from Focus Mode. Reminders are in-page only and default to off. The weekly view covers today and the six preceding local calendar days.

Preferences, Calm Kit, journal and completed focus records stay in this browser profile, on this origin. They are not encrypted or synced. Clear them in Privacy & data. Browser storage may be unavailable or temporary in private mode. Running timers survive in-app navigation but end on reload. Worry Notes are held in memory only until cleared, reloaded or closed.

## Assets

The illustrations were generated for STRESSCARE. The lotus and decorative marks are SVG. Audio loops are synthesized on demand with Web Audio. Caveat and Nunito Sans are bundled locally under the SIL Open Font License. jsPDF is loaded on demand for the Calm Kit export.

## Standalone preview

After npm ci, run `node scripts/standalone.mjs STRESSCARE.html` to bundle the site and its assets into one file. Open it in a browser that allows local HTML. Local file storage is browser-dependent and separate from the hosted preview.
