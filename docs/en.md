# Bird Buddy

Bird Buddy smart bird feeder: battery, status, visitors and recent photos

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Bird Buddy** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the **email** and **password** of your Bird Buddy account (a dedicated account shared with your feeder is recommended). Optionally set the refresh interval (300 s by default, 60 s minimum) and the low battery threshold (20 % by default). Save, then use **Test the connection**. Bird Buddy has no local API: the data comes from its cloud, so the integration needs Internet access. The password is kept by Gladys, never written to the logs.

## Devices

Each feeder of the account appears in the **Discovery** tab. It exposes: battery (and charging), Wi-Fi signal, status, number of visitors over the last 24 hours, the last species seen and the last photo (camera).

## Scenes and dashboards

**Triggers**: _New visitor_ (with the `species` variable), _Low battery_ (with the `battery` variable) and _Feeder offline_. They fire on a change, not at every refresh, and the visits already present when the integration starts are not announced.

**Action**: _Refresh a feeder_ reads the feeder now and returns `online`, `battery` (-1 if unknown), `visitors_24h` and `last_visitor`.

**Widget**: _Bird feeders_ shows the battery and visitors of the first feeder live, the state of every feeder and a refresh button.

## Limits

This is an unofficial integration based on the API used by the Bird Buddy mobile app: Bird Buddy may change it without notice. Photos larger than 150 KB are not published.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-bird-buddy/issues).
