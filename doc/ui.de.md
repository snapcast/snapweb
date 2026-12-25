# Oberfläche – Anleitung

[English](ui.md)

![Snapweb auf drei Handys](img/hero.jpg)

Eine Seite für Handy und PC, auf Deutsch und Englisch, hell und dunkel. Die
Bilder zeigen die echte Oberfläche mit Beispieldaten.

## Räume

![Räume auf PC und Handy](img/rooms.jpg)

Jede Gruppe von Lautsprechern ist ein Raum. Die Karte zeigt, was läuft, dazu die
Quelle, die Lautstärke jedes Lautsprechers und bei Gruppen die gemeinsame.

- **Wiedergabeknöpfe** erscheinen nur, wenn die Quelle sie unterstützt. Spielen
  mehrere Räume dieselbe Quelle, gilt die Pause für alle, die Karte nennt sie.
- **Music Assistant** nennt seine Gruppen `ma_...`. Snapweb zeigt stattdessen die
  Namen der Lautsprecher.

### Quellennamen und Link zum Player

Zwei optionale Angaben einer Quelle in `snapserver.conf`, URL-kodiert:

```ini
source = pipe:///tmp/snapfifo?name=default&display_name=Wohnzimmer&player_url=http%3A%2F%2F192.0.2.10%3A8081%2F
```

`display_name` ersetzt den Namen in Snapweb. `player_url` ergänzt den Knopf
„Player öffnen“, erlaubt sind nur Adressen mit `http` und `https`.

## Gruppen und Latenz

![Gruppe bearbeiten und Angaben zu einem Lautsprecher](img/groups.jpg)

- **Gruppe bearbeiten:** Namen vergeben und Lautsprecher auswählen.
- **Latenz:** Die Knöpfe ändern sie um 1 bis 100 ms, sofort hörbar. „Abbrechen“
  stellt den alten Wert wieder her.

## Geräte

Alle Lautsprecher mit Quelle, Latenz und Version, auf Wunsch auch die
ausgeschalteten. Das Löschen eines ausgeschalteten Geräts lässt sich einige
Sekunden lang rückgängig machen. Ein verbundenes Gerät spielt nach dem Löschen
weiter und erscheint bei der nächsten Verbindung als neues Gerät.

## Mithören

„Hier mithören“ spielt im Browser, der dann als Lautsprecher erscheint. In den
Einstellungen lässt sich einschalten, dass das beim Öffnen der Seite von selbst
startet. Standardmäßig ist das aus. Der Browser muss die automatische Wiedergabe
erlauben, sonst ist ein Tipp nötig.

## Passwort

![Anmeldung und Einstellungen](img/login.jpg)

Die Anmeldung wird im Server eingerichtet, in `snapserver.conf`:

```ini
[authorization]
enabled = true
role = alle:*
user = familie:PASSWORT:alle
```

Danach den Server neu starten.

- **Auch alle Snapclients müssen sich anmelden.** Ein Gerät, das das nicht kann,
  bleibt stumm. Dasselbe gilt für alle anderen Apps zur Steuerung.
- Ohne HTTPS wird das Passwort unverschlüsselt übertragen, nimm also ein eigenes.
- Die Seite selbst bleibt erreichbar, geschützt sind nur Steuerung und Ton.
- „Angemeldet bleiben“ merkt sich die Anmeldung in diesem Browser, sonst endet
  sie mit dem Tab.
