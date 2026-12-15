// -----------------------------------------------------------------------------
// Service: keeps the last known state of the account, publishes it to Gladys
// and fires the scene triggers.
//
// Everything that talks to Bird Buddy goes through one `refresh()`: devices,
// widgets and scene actions share its result instead of each calling the cloud.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { createBirdBuddyClient } from './birdbuddy.js';
import { hasCredentials } from './config.js';
import { FEATURE, deviceExternalId, featureExternalId } from './devices/feeder.js';

const logger = createLogger({ name: 'service' });

// Scene trigger keys, as declared in the manifest `scene_triggers` field. Keys
// are forever: scenes store them.
export const NEW_VISITOR_TRIGGER = 'new_visitor';
export const LOW_BATTERY_TRIGGER = 'low_battery';
export const FEEDER_OFFLINE_TRIGGER = 'feeder_offline';
export const SCENE_TRIGGER_KEYS = [
  NEW_VISITOR_TRIGGER,
  LOW_BATTERY_TRIGGER,
  FEEDER_OFFLINE_TRIGGER,
];

const DAY_MS = 24 * 60 * 60 * 1000;

// A visit belongs to a feeder; the feed may not say which one when the account
// owns a single feeder.
const visitBelongsTo = (visit, feeder, feeders) =>
  visit.feederId === feeder.id || (visit.feederId === null && feeders.length === 1);

export function createService({
  createClient = createBirdBuddyClient,
  now = () => Date.now(),
} = {}) {
  let client = null;
  let config = null;
  let feeders = [];
  let visits = [];
  // null until the first refresh: the visits already there at startup are not
  // "new", they would otherwise all fire at once.
  let seenVisitIds = null;
  const lowBattery = new Map();
  const offline = new Map();
  let lastPhotoIds = new Map();

  const service = {
    get feeders() {
      return feeders;
    },
    get visits() {
      return visits;
    },

    /** (Re)create the client from the config, and forget the previous account. */
    configure(newConfig) {
      config = newConfig;
      client = hasCredentials(config)
        ? createClient({ email: config.email, password: config.password })
        : null;
      feeders = [];
      visits = [];
      seenVisitIds = null;
      lowBattery.clear();
      offline.clear();
      lastPhotoIds = new Map();
    },

    get configured() {
      return client !== null;
    },

    /** Sign in and list the feeders (used by discovery and the test action). */
    async discover() {
      if (!client) {
        return [];
      }
      feeders = await client.getFeeders();
      return feeders;
    },

    visitsOf(feeder) {
      return visits.filter((visit) => visitBelongsTo(visit, feeder, feeders));
    },

    visitorsLast24h(feeder) {
      const since = now() - DAY_MS;
      return service.visitsOf(feeder).filter((visit) => Date.parse(visit.at) >= since).length;
    },

    /**
     * Read the cloud, publish the states and fire the triggers.
     * `silent` publishes the states only: used when the refresh answers a scene
     * action or a widget tap, which must never fire a scene event themselves.
     */
    async refresh(gladys, { silent = false } = {}) {
      if (!client) {
        return { feeders: 0, newVisits: 0 };
      }
      feeders = await client.getFeeders();
      visits = await client.getVisits();

      await gladys.publishStates(feeders.flatMap((feeder) => statesOf(gladys, service, feeder)));

      let newVisits = [];
      if (!silent) {
        const known = seenVisitIds;
        seenVisitIds = new Set(visits.map((visit) => visit.id));
        newVisits = known === null ? [] : visits.filter((visit) => !known.has(visit.id));
        await publishPhotos(gladys, client, service, lastPhotoIds);
        await fireTriggers(gladys, service, config, { newVisits, lowBattery, offline });
      }
      return { feeders: feeders.length, newVisits: newVisits.length };
    },

    /** The freshest photo of a feeder, as an `image/jpg;base64,...` string. */
    async latestPhoto(feeder) {
      const visit = service.visitsOf(feeder).find((v) => v.imageUrl);
      if (!client || !visit) {
        throw new Error('No photo yet for this feeder.');
      }
      return client.downloadImage(visit.imageUrl);
    },
  };
  return service;
}

// The text states are published with `text`, the numeric ones with `state`.
function statesOf(gladys, service, feeder) {
  const id = (key) => featureExternalId(gladys, feeder.id, key);
  const last = service.visitsOf(feeder).find((visit) => visit.species);
  const states = [
    {
      device_feature_external_id: id(FEATURE.STATUS),
      text: feeder.online ? feeder.state : 'offline',
    },
    { device_feature_external_id: id(FEATURE.VISITORS), state: service.visitorsLast24h(feeder) },
    { device_feature_external_id: id(FEATURE.LAST_SPECIES), text: last?.species ?? '-' },
    { device_feature_external_id: id(FEATURE.CHARGING), state: feeder.charging ? 1 : 0 },
  ];
  // An unknown value is not published as 0: a 0 % battery would look real.
  if (feeder.batteryPercent !== null) {
    states.push({ device_feature_external_id: id(FEATURE.BATTERY), state: feeder.batteryPercent });
  }
  if (feeder.signalPercent !== null) {
    states.push({ device_feature_external_id: id(FEATURE.SIGNAL), state: feeder.signalPercent });
  }
  return states;
}

// Push the newest photo of each feeder, once per new photo.
async function publishPhotos(gladys, client, service, lastPhotoIds) {
  for (const feeder of service.feeders) {
    const visit = service.visitsOf(feeder).find((v) => v.imageUrl);
    if (!visit || lastPhotoIds.get(feeder.id) === visit.id) {
      continue;
    }
    try {
      await gladys.publishCameraImage(
        deviceExternalId(gladys, feeder.id),
        await client.downloadImage(visit.imageUrl),
      );
      lastPhotoIds.set(feeder.id, visit.id);
    } catch (err) {
      logger.warn(`Photo of ${feeder.id} not published: ${err.message}`);
    }
  }
}

// Events fire on a TRANSITION, never once per poll: the core admits 300
// events a minute per integration, and a scene must not run every 5 minutes
// while the battery stays low.
async function fireTriggers(gladys, service, config, { newVisits, lowBattery, offline }) {
  for (const visit of newVisits) {
    const feeder = service.feeders.find((f) => visitBelongsTo(visit, f, service.feeders));
    if (!feeder) {
      continue;
    }
    await gladys.publishSceneEvent(NEW_VISITOR_TRIGGER, {
      device: deviceExternalId(gladys, feeder.id),
      species: visit.species ?? 'unknown',
    });
  }
  for (const feeder of service.feeders) {
    const device = deviceExternalId(gladys, feeder.id);
    const isLow =
      feeder.batteryPercent !== null && feeder.batteryPercent <= config.low_battery_threshold;
    if (isLow && lowBattery.get(feeder.id) === false) {
      await gladys.publishSceneEvent(LOW_BATTERY_TRIGGER, {
        device,
        battery: feeder.batteryPercent,
      });
    }
    lowBattery.set(feeder.id, isLow);

    if (!feeder.online && offline.get(feeder.id) === false) {
      await gladys.publishSceneEvent(FEEDER_OFFLINE_TRIGGER, { device });
    }
    offline.set(feeder.id, !feeder.online);
  }
}
