# Bird Buddy

Mangeoire connectée Bird Buddy : batterie, état, visiteurs et dernières photos

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Bird Buddy** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez l'**e-mail** et le **mot de passe** de votre compte Bird Buddy (un compte dédié, partagé avec votre mangeoire, est recommandé). Réglez si besoin l'intervalle de rafraîchissement (300 s par défaut, 60 s minimum) et le seuil de batterie faible (20 % par défaut). Enregistrez, puis utilisez **Tester la connexion**. Bird Buddy n'a pas d'API locale : les données viennent de son cloud, l'intégration a donc besoin d'Internet. Le mot de passe est conservé par Gladys et n'est jamais écrit dans les logs.

## Appareils

Chaque mangeoire du compte apparaît dans l'onglet **Découverte**. Elle expose : la batterie (et la charge), le signal Wi-Fi, l'état, le nombre de visiteurs des dernières 24 heures, la dernière espèce vue et la dernière photo (caméra).

## Scènes et tableaux de bord

**Déclencheurs** : _Nouveau visiteur_ (variable `species`), _Batterie faible_ (variable `battery`) et _Mangeoire hors ligne_. Ils se déclenchent sur un changement, pas à chaque rafraîchissement, et les visites déjà présentes au démarrage ne sont pas annoncées.

**Action** : _Actualiser une mangeoire_ lit la mangeoire maintenant et renvoie `online`, `battery` (-1 si inconnue), `visitors_24h` et `last_visitor`.

**Widget** : _Mangeoires_ affiche en direct la batterie et les visiteurs de la première mangeoire, l'état de chacune et un bouton d'actualisation.

## Limites

Intégration non officielle, fondée sur l'API de l'application mobile Bird Buddy : Bird Buddy peut la modifier sans préavis. Les photos de plus de 150 Ko ne sont pas publiées.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-bird-buddy/issues).
