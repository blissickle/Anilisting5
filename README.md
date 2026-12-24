# Yoru — mobile-first anime web app

Yoru is a responsive, installable PWA. Its visual direction is a cinematic streaming-service layout inspired by familiar streaming-app patterns; it is not an exact copy of Netflix branding or proprietary interface assets.

## Features

- Mobile-first layout with bottom navigation for Home, Discover, My List and Watch History.
- AniList-powered trending/popular shelves, search, title details and artwork.
- Save/remove anime from My List (stored locally on the device/browser).
- Continue Watching shelf and Watch History with latest episode, total episode count when available, per-episode progress and last-watched date.
- Episode and audio-track selection (sub, hard-sub, dub).
- ZokoAnime iframe playback using the MAL ID first when available, with AniList ID fallback, progress/completion/error event listener, episode navigation, audio-track selection, auto-next and fullscreen.
- PWA manifest, service worker and Android install prompt.

## Playback integration limits

Playback is provided by a cross-origin ZokoAnime iframe. Its published embed documentation describes progress/completion/error events via `postMessage`, but does not document parent-page play/pause, seeking, or volume commands. A parent website cannot directly control the media element inside a cross-origin iframe unless the provider exposes a command API. For that reason:

- Playback itself and its native controls remain inside the ZokoAnime player.
- The Yoru controller underneath provides a Play/restart action, episode navigation, audio-track selection, fullscreen and a progress display when the provider sends progress values. The fullscreen action expands the whole player shell so the Yoru controller remains visible.
- The iframe is not covered by a transparent gesture layer, so taps reach the provider player, including its native play/pause/seek controls. Autoplay is requested; browsers may still require a tap or start muted.
- The custom pause button cannot pause the cross-origin stream: it directs the viewer to use the pause control inside ZokoAnime. The published API does not document outbound pause commands.
- Progress history updates only when the embed sends compatible progress/completion messages. If the provider changes its message payload, the parser may need updating.

See the provider's current documentation: https://zokoanime.video/docs

## Run locally

Serve this folder over HTTP (service-worker/PWA installation requires HTTPS or localhost):

```bash
python -m http.server 8000
```

Open `http://localhost:8000`.

## Publish and install

Deploy the contents of this folder to an HTTPS static host (Netlify Drop, Cloudflare Pages or GitHub Pages). Open the resulting HTTPS URL in Chrome on Android and use **Install app** or Chrome's **Add to Home screen** option.

## Data and privacy

My List and Watch History are stored in localStorage on the current browser/device. They do not sync between devices and clearing browser storage removes them. AniList catalogue requests and ZokoAnime playback requests require internet access.

## Rights

Embedding a hosted player does not itself establish that every title is licensed for every territory or distribution method. Confirm the relevant rights and the embed provider's permitted use before public or commercial launch.


## Navigation update
Anime cards now open a dedicated full-screen title details page (not a popup). Selecting Watch opens a separate watch page with the embedded player and a full episode list underneath. Detail and watch routes use URL hashes, so browser back navigation works.


## Playback and performance update

- Playback embeds use the documented ZokoAnime `/stream/{source}/{id}/{episode}/{track}` route. Yoru prefers the MAL ID when available (the failing AniList 207329 title maps to MAL 63431) and falls back to AniList if the embed reports an error or no playback progress arrives.
- A Play episode button below the video reloads the current embed with `autoplay=1`, invoking playback from a direct user click. A restart option is shown once playback progress is received.
- The video iframe is not covered by a transparent click layer or decorative overlay. Use the controls provided inside the ZokoAnime player for playback, seeking, volume, and playback speed.
- Controls below the video include previous/next episode, episode selection, audio-track selection, reload, fullscreen, autoplay-next, and copy episode link.
- Watch history updates from ZokoAnime progress/completion messages when those events are emitted.
- The catalogue is cached locally so repeat visits can render cached anime immediately while AniList refreshes in the background. Static assets use a versioned service-worker cache with network-first updates for HTML, CSS, and JavaScript.

**Cross-origin limitation:** ZokoAnime is hosted on a different origin. Its published embed documentation describes playback events, but does not publish a parent-page command API for play/pause, seeking, volume, or speed. Yoru therefore does not display fake custom controls for those functions; the provider's own controls remain accessible inside the unobstructed player.



## Updated controller layout

- Removed the custom volume button and placed fullscreen beside the timeline.
- Fullscreen now targets the complete player shell, not only the iframe, so the custom controller stays visible.
- The custom pause button no longer removes/reloads the iframe and falsely reports that playback is paused. It explains that pause must be used inside the ZokoAnime player until the provider exposes a parent-page pause command.


Seek bar behaviour: playback progress events provide the current time and duration. Dragging the custom seek bar previews the target time; releasing it reloads the ZokoAnime iframe at that exact timestamp using the documented `time` parameter and `resume=0`. This is a timestamp-based seek (the embed reloads), not a live in-place seek command. The bar is enabled once the provider reports a valid duration.


Latest controller update: the custom Pause action stops the ZokoAnime iframe by reloading it with autoplay=0 at the latest reported playback timestamp; Play resumes by reloading at that timestamp. Seeking reloads the embed at the selected timestamp using ZokoAnime time/resume URL parameters. ZokoAnime does not document live postMessage commands for pause or seek, so these are reload-based controls, not frame-perfect in-place commands. Fullscreen shows only the video and the custom play/pause, timeline, and fullscreen controls.
