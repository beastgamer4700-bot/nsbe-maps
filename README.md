# NSBEMAPS

A three-dimensional map of the Rochester Institute of Technology campus that
knows about the tunnels.

**[nsbe-maps.vercel.app](https://nsbe-maps.vercel.app)**

Built by NSBE RIT Chapter #103 as a prototype for Imagine RIT. Not a
commercial project.

![The campus at night, routed through the tunnels](docs/map-night.jpg)

---
## current improvments for the webpage
-FMS building plans
-display floors from top view (flor 1,2,3)
-differentiate buildings using abreviations
-NSBE RIT logo
-Colors for buildings -based on majors


## Why it exists

RIT has about 2.4 km of heated tunnels under it. In February the difference
between the short way and the warm way is the difference between a pleasant
walk and a miserable one, and no campus map tells you which is which.

This one does. Ask it for the SHED from Kate Gleason Hall and it will offer
you 318 m fully exposed, or 579 m entirely under cover, and let you pick.

## What is in it

- **277 building records** from OpenStreetMap, rendered as extruded 3D
  buildings with campus labels.
- **A routing graph** joining the surveyed campus links with public-map
  reconstructions of the west academic, east academic, and residence tunnels.
  Map-derived steps are marked schematic in the route instructions.
- **Mapbox GL JS styling** with a day/night Mapbox Standard toggle, plus
  app-owned route and tunnel overlays. Native POI, transit, and landmark
  icons are enabled where Mapbox's map data provides them.
- **A searchable campus destination directory** built from named campus
  buildings and RIT housing in the OpenStreetMap footprint data, alongside the
  surveyed indoor graph destinations.
- **Two walking routes**: Balanced uses Mapbox walking directions; Inside uses
  the campus tunnel and indoor graph, with map-derived steps marked schematic.
- **Your position** as a green dot that snaps to the nearest graph node.
- **WITR 89.7**, the student station, streaming live.
- **What's on** loads public RIT CampusGroups events and offers a route action
  when an event location matches a campus destination, including known building
  abbreviations.
- **A mobile layout** with swipeable navigation, compact route controls, and a
  full-height events panel on narrow screens.
- **An arrival sequence** that falls through cloud onto the campus, and a
  tunnel reveal where a line of red, green and white shatters into the
  network.
- **The Konami code.** Find out yourself.

Day mode switches the Mapbox Standard basemap between its day and night
lighting presets:

![The same campus in daylight](docs/map-day.jpg)

Use **Satellite** in the 3D header to view Mapbox satellite imagery. Campus
labels, tunnel overlays, and routes remain visible; switching back restores
the 3D buildings and current day or night preset.

The arrival: a logo on black, then down through three decks of cloud onto the
campus.

![The arrival sequence, frame by frame](docs/arrival.jpg)

Turning the tunnels on: the mark folds into a line of red, green and white,
the line shatters, and the pieces fly out to exactly where the tunnels are.

![The tunnel reveal, frame by frame](docs/tunnel-reveal.jpg)

## Running it

The site is static. The web map and Capacitor app each require a Mapbox public
access token.

```bash
git clone https://github.com/<owner>/nsbe-maps.git
cd nsbe-maps
python3 -m http.server 8787
```

Before building, provide `MAPBOX_WEB_ACCESS_TOKEN` and
`MAPBOX_NATIVE_ACCESS_TOKEN` in the shell or hosting environment, then run
`npm run build`. Both values must be public `pk.*` tokens. The build writes
them into ignored `js/mapbox-config.generated.js`, which is public runtime
configuration and must not be committed.

Use a separate web token with URL restrictions for the production web domain
and local development origins. Use a separate minimal-scope public token for
the Capacitor WebView. Mapbox URL restrictions depend on HTTP referrer headers
and are not compatible with Mapbox native SDK requests; this app uses Mapbox
GL JS in a WebView, and Mapbox does not provide a bundle-ID restriction for
that GL JS token. Treat the native token as public and monitor/rotate it.
Never use a secret `sk.*` token in client code.

Then open <http://localhost:8787/mapa3d.html>.

Geolocation needs a secure context, so the green dot works on `localhost` and
on https, and nowhere else.

## How it is put together

```
mapa3d.html            the 3D map — markup, styles, nothing else
hub.html               the chapter hub: research, downloads, booking

js/map3d.js            Mapbox map, overlays, panels, and boot
js/mapbox-loader.js    shared Mapbox loader and token error handling
js/mapbox-config.js    safe empty token defaults
js/mapbox-config.generated.js  ignored build-time public token values
js/hub.js              article reader and hub interactions
js/routing.js          Dijkstra over the campus graph, with the profiles
js/locator.js          the GPS dot, and the tiger it becomes
js/campuslife.js       live events from RIT CampusGroups
js/clouds.js           the three cloud decks you fall through
js/tunnelreveal.js     logo → line → particles → tunnel network
js/ritchie.js          the parade balloons

data/                  the campus graph and building footprints
tools/                 fetch and validate the data
```

The map uses [Mapbox GL JS](https://docs.mapbox.com/mapbox-gl-js/), Mapbox
Standard, the [Mapbox Directions API](https://docs.mapbox.com/api/navigation/directions/)
for Balanced walking routes, custom GeoJSON building extrusions, and Mapbox
camera pitch and bearing controls. Balanced route requests send the selected
origin and destination coordinates to Mapbox.

## The data

Three origins, three licences, and one file that is entirely made up. **Read
[`data/README.md`](data/README.md) before trusting or redistributing any of
it.**

The short version: the building footprints are OpenStreetMap under ODbL and
the attribution must stay on the map; the routing graph is the chapter's own
work; and the What's on panel loads current public events directly from RIT
CampusGroups. Events matched by location name, building code, or known campus
abbreviation receive a GO action. The older `campus_life.json` sample data is
fictional and unused.

## Mobile app

### Run with Expo Go

The Expo Go project lives in [`expo-app/`](expo-app/). It bundles the current
campus map HTML, scripts, logos, and campus data into a native WebView, and
shows an app-branded loading and connection error screen. Map tiles and live
events still need network access. Start Metro with:

```sh
cd expo-app
npm start
```

Scan the terminal QR code with Expo Go on a phone, or press `i` to open the iOS
simulator when Expo Go is installed there. For live editing over Wi-Fi, start
the source preview server from the repository root in one terminal:

```sh
npm run dev:mobile
```

Copy the printed Mac Wi-Fi URL, then start Expo with that URL in another
terminal (replace the example address with the printed one):

```sh
cd expo-app
EXPO_PUBLIC_MAP_URL=http://192.168.1.42:4173 npm start -- --lan
```

Open the QR code in Expo Go. Changes to the source HTML, CSS, or JavaScript
reload the WebView automatically. Both preview paths use the same
`viewport-fit=cover` page and safe-area CSS; Expo's WebView disables automatic
content inset adjustment to keep its viewport aligned with Capacitor.

### Capacitor builds

The site is wrapped with Capacitor for iOS and Android. Install Node.js, then
run `npm install`. Set both Mapbox public token environment variables before
running the sync command; it generates the web config, refreshes bundled
website files, and removes any temporary dev server URL from Capacitor config:

```sh
npm run mobile:sync
```

Open the projects in Xcode or Android Studio with `npm run mobile:ios` or
`npm run mobile:android`. These commands require Xcode for iOS and Android
Studio with an installed Android SDK for Android. The app loads the 3D campus
map from `mapa3d.html`; `scripts/prepare-mobile.mjs` stages the site into the
Capacitor `www` directory. Set up signing and store metadata in the native IDE
before publishing.

For Capacitor live reload, run this at the repository root:

```sh
npm run mobile:live
```

It starts the LAN preview, sets Capacitor's temporary `server.url`, and syncs
the iOS project. Keep the terminal running, then open `ios/App/App.xcworkspace`
in Xcode and run the app on a phone connected to the same Wi-Fi. To return to a
standalone build, stop the preview and run `npm run mobile:sync`; this removes
the temporary URL and bundles the current static website into Capacitor.

## Contributing

Yes, please — especially if you know a tunnel we have not mapped. See
[CONTRIBUTING.md](CONTRIBUTING.md).

The most useful things anyone could add right now:

| | |
|---|---|
| **More tunnel** | 1.07 km of 2.4 km is digitised. The rest needs walking. |
| **Tiger Transit** | There is no public GTFS feed we could find. Bus routing is unbuilt because of it. |
| **Real club schedules** | Confirmed with the clubs, replacing the placeholders. |
| **Tunnel depth** | Tunnels are drawn on the surface. They are not on the surface. |
| **Building interiors** | RIT's floor plans need a login and the tunnel plans are restricted. This needs a conversation with Facilities Management, not a scraper. |

## Licence

Code is [MIT](LICENSE).

The data is not all MIT and the logos are not licensed at all — the building
footprints are OpenStreetMap under ODbL, and the NSBE and RIT marks are
trademarks. [NOTICE.md](NOTICE.md) sets out what applies to what, and
[`data/README.md`](data/README.md) goes file by file.
