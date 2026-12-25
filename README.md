# Snapweb

![Snapweb on three phones](doc/img/hero.jpg)

Web client for [Snapcast](https://github.com/snapcast/snapcast), for phones and
desktops, in English and German, light and dark.

## Features

- Rooms with source, title, playback and volume, for one speaker or the whole group
- Groups with a name of their own
- Latency in small steps, audible right away
- Listen in the browser, on request with autoplay (off by default)
- Rename and delete devices, with undo
- Readable source names and a link to the player of a source
- Login for servers with `[authorization]`

## User interface

[Guide](doc/ui.md) · [Anleitung auf Deutsch](doc/ui.de.md)

| Rooms | Groups and latency | Listening and login |
|---|---|---|
| [![Every room at a glance](doc/img/rooms.jpg)](doc/ui.md#rooms) | [![Group, name, fine-tune](doc/img/groups.jpg)](doc/ui.md#groups-and-latency) | [![Listen and lock](doc/img/login.jpg)](doc/ui.md#password) |

## Develop

1. Add your snapserver host as a local environment var
    ```bash
    echo 'VITE_APP_SNAPSERVER_HOST = localhost:1780' > .env.local
    ```
1. Install dependencies
    ```bash
    npm ci
    ```
1. Run local web server and watcher
    ```bash
    npm run dev
    ```

To work without a snapserver, run the simulated one with sample data:
`node dev/mock-server.mjs`, or with a login `node dev/mock-server.mjs --auth`.

The pictures in `doc/img` show the real page with this sample data. To render
them again, run the simulated server twice (`PORT=1781` with `--auth`) and
`npm run dev -- --host 127.0.0.1 --port 5199`, then
`node dev/pictures.mjs <path to Chrome or Edge>`.

## Build for production

1. Install dependencies: `npm ci`
1. Build: `npm run build`
1. Copy the created `dist` directory to some path on your snapserver host and
   let the `[http] doc_root` in your `snapserver.conf` point to it
1. Restart `snapserver` and navigate with a browser to
   `http://<snapserver host>:1780`
1. Enjoy :)

Prebuilt versions can be downloaded as zip archive or debian package in [Releases](https://github.com/snapcast/snapweb/releases).

## Setup as WebApp

On Android open `http://<snapserver host>:1780` in Chrome and select in the menu
`Add to homescreen`

## Contributing

Since my time and my web development skills are limited, pull requests are
highly appreciated. Please check the list of
[open issues](https://github.com/snapcast/snapweb/issues).\
Branch from the `develop` branch and ensure it is up to date with the current
`develop` branch before submitting your pull request.

High prio issues:

- Missing opus support [#8](https://github.com/snapcast/snapweb/issues/8)
- Missing Vorbis support [#14](https://github.com/snapcast/snapweb/issues/14)
