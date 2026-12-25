# User interface

[Deutsch](ui.de.md)

![Snapweb on three phones](img/hero.jpg)

One page for phones and desktops, in English and German, light and dark. The
pictures show the real page with sample data.

## Rooms

![Rooms on a desktop and a phone](img/rooms.jpg)

Every group of speakers is a room. The card shows what is playing and has the
source, the volume of each speaker and, for groups, the volume of all together.

- **Playback buttons** appear only if the source supports them. If several rooms
  play the same source, pause affects all of them, the card names them.
- **Music Assistant** names its groups `ma_...`. Snapweb shows the names of the
  speakers instead.

### Source names and player links

Two optional parameters of a source in `snapserver.conf`, URL encoded:

```ini
source = pipe:///tmp/snapfifo?name=default&display_name=Living%20room&player_url=http%3A%2F%2F192.0.2.10%3A8081%2F
```

`display_name` replaces the name in Snapweb. `player_url` adds the button
"Open player", only `http` and `https` addresses are accepted.

## Groups and latency

![Edit group and the details of a speaker](img/groups.jpg)

- **Edit group:** give the group a name and select its speakers.
- **Latency:** the buttons change it by 1 to 100 ms, audible right away. Cancel
  restores the old value.

## Devices

All speakers with source, latency and version, on request also those offline.
Deleting an offline device can be undone for a few seconds. A connected device
keeps playing after it was deleted and shows up again as a new one the next time
it connects.

## Listening

"Listen here" plays in the browser, which then shows up as a speaker. Settings
has a switch to start it when the page is opened. It is off by default, and the
browser must allow autoplay for the page, otherwise a tap is needed.

## Password

![Login and settings](img/login.jpg)

The login is set up in the server, in `snapserver.conf`:

```ini
[authorization]
enabled = true
role = all:*
user = family:PASSWORD:all
```

Restart the server afterwards.

- **All snapclients have to sign in, too.** A client that can't stays silent.
  The same goes for all other control apps.
- Without HTTPS the password is sent unencrypted, so use a separate one.
- The page itself stays reachable, only control and audio are protected.
- "Stay signed in" keeps the login in this browser, otherwise it ends with the tab.
