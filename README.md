# Air2 Revival V1.1

A small, dark YouTube player PWA built with vanilla HTML, CSS, and JavaScript. It is designed with the iPad Air 2 and iPadOS 15 Safari in mind. Playback uses Google's official YouTube IFrame Player API; the app does not download or cache video streams.

## Run locally

Node and npm are not required to run the app. From the project directory, start Python's built-in static server if Python is already available:

```powershell
py -m http.server 8000
```

Then open `http://localhost:8000` in a browser. Stop the server with `Ctrl+C`. If `py` is unavailable, use any existing static HTTP server; no project dependencies are needed. Service worker and install features require HTTP or HTTPS, so opening `index.html` directly as a file will not enable them.

To try it on an iPad on the same Wi-Fi network, serve the project on the Windows PC and open that PC's local network address on the iPad. The PC firewall or network may need to permit the local connection; no Windows settings are changed by this project.

## Use

1. Paste a YouTube video URL or an 11-character video ID into the input and choose **Play video**.
2. Use the large **Play** and **Pause** controls below the player.
3. Tap **Favorite** to save or remove the current video. Favorites and the 20 most recently played videos are stored in this browser's local storage.
4. Tap a saved row to play it. Thumbnails load lazily from YouTube's image host.

Supported link forms include `youtube.com/watch?v=…`, `youtu.be/…`, and YouTube `/shorts/`, `/embed/`, and `/live/` links. Availability, age restrictions, regional restrictions, and playback policy are handled by YouTube and may prevent individual videos from playing.

## Project files

- `index.html` — page structure and accessible controls
- `styles.css` — responsive dark interface and touch-sized controls
- `app.js` — URL validation, YouTube API integration, favorites, and history
- `manifest.json` — install metadata
- `sw.js` — same-origin app shell caching only
- `assets/icon.svg` — app icon

## Deploy to GitHub Pages

1. After the project files are in the GitHub repository, note that a project site includes the repository name in its URL, for example `https://<username>.github.io/Air2-Revival/`.
2. On GitHub, open the repository's **Settings → Pages** page.
3. Under **Build and deployment**, choose **Deploy from a branch**, then select the branch and folder containing `index.html` (usually the repository root or `/ (root)`). Save the setting.
4. Wait for GitHub Pages to finish its deployment, then open the URL shown on the Pages settings page. Use the project URL including the repository subpath.
5. Test the deployed page, video playback, favorites/history, and service worker in Safari. YouTube playback needs an internet connection.

This project uses relative file references, so it supports the repository subpath used by a GitHub Pages project site. The manifest `start_url` and `scope`, app assets, and service worker registration and cache entries are relative to the deployed project directory. No repository URL or GitHub username needs to be added to the source. These instructions do not publish the project or push commits.

## Storage and network

Only the app shell is cached by the service worker. YouTube API, iframe, and thumbnail requests remain network requests and are not stored by the app's service worker. Favorites and history remain in the browser's local storage until cleared from the app or browser. YouTube playback needs an internet connection.

## V1.1 changes

- YouTube requests submitted before the IFrame API is ready are retained and started when the API becomes available.
- Favorites and history keep valid YouTube IDs, bounded titles, and a limited number of records. History rows can be removed individually.
- The service worker caches only the application shell on the same origin and keeps YouTube requests on the network.
- Apple web app metadata and PNG Home Screen icons support Add to Home Screen on older iPadOS versions.
## Verification

V1.1 source and static assets are checked locally. YouTube playback and Home Screen installation must be verified in Safari with network access; successful playback or installation on the target iPad has not been claimed or tested.
