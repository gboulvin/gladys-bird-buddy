# Bird Buddy

Bird Buddy Futterhaus: Akku, Status, Besucher und aktuelle Fotos

## Installation

1. Öffne in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suche **Bird Buddy** und klicke auf **Installieren**.
3. Warte, bis der Container gestartet ist: die Integration erscheint in der Liste.

## Konfiguration

Öffne den Tab **Konfiguration** und gib **E-Mail** und **Passwort** deines Bird-Buddy-Kontos ein (empfohlen: ein eigenes Konto, das mit deinem Futterhaus geteilt ist). Optional: Aktualisierungsintervall (standardmäßig 300 s, mindestens 60 s) und Schwelle für schwachen Akku (standardmäßig 20 %). Speichern und dann **Verbindung testen**. Bird Buddy hat keine lokale API: die Daten kommen aus der Cloud, die Integration braucht also Internet. Das Passwort bleibt in Gladys und landet nie in den Logs.

## Geräte

Jedes Futterhaus des Kontos erscheint im Tab **Erkennung**. Es liefert: Akku (und Ladezustand), WLAN-Signal, Status, Besucher der letzten 24 Stunden, die zuletzt gesehene Art und das letzte Foto (Kamera).

## Szenen und Dashboards

**Auslöser**: _Neuer Besucher_ (Variable `species`), _Akku schwach_ (Variable `battery`) und _Futterhaus offline_. Sie lösen bei einer Änderung aus, nicht bei jeder Aktualisierung; beim Start vorhandene Besuche werden nicht gemeldet.

**Aktion**: _Futterhaus aktualisieren_ liest das Futterhaus sofort und liefert `online`, `battery` (-1 wenn unbekannt), `visitors_24h` und `last_visitor`.

**Widget**: _Futterhäuser_ zeigt Akku und Besucher des ersten Futterhauses live, den Zustand jedes Futterhauses und eine Schaltfläche zum Aktualisieren.

## Einschränkungen

Inoffizielle Integration auf Basis der API der Bird-Buddy-App: Bird Buddy kann sie ohne Vorankündigung ändern. Fotos über 150 KB werden nicht veröffentlicht.

## Hilfe

Eine Frage oder ein Problem? Frage im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffne ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-bird-buddy/issues).
