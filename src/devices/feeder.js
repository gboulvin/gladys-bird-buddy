// -----------------------------------------------------------------------------
// Device type: BIRD BUDDY FEEDER.
//
// One Gladys device per feeder of the user's Bird Buddy account. The platform
// id is the feeder id Bird Buddy gives (never its name, which the user can
// change): it is the key of the device, its history, scenes and dashboards.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'feeder';

// Feature keys, kept in one place so discovery and publication always agree.
export const FEATURE = {
  BATTERY: 'battery',
  CHARGING: 'charging',
  SIGNAL: 'signal',
  STATUS: 'status',
  VISITORS: 'visitors_24h',
  LAST_SPECIES: 'last_species',
  PHOTO: 'photo',
};

export const deviceExternalId = (gladys, feederId) =>
  gladys.externalIds(DEVICE_TYPE, feederId).device;

export const featureExternalId = (gladys, feederId, key) =>
  gladys.externalIds(DEVICE_TYPE, feederId).feature(key);

// Common columns Gladys stores NOT NULL, even when they mean nothing.
const sensor = (extra) => ({ read_only: true, has_feedback: false, ...extra });

export function buildFeederDevice(gladys, feeder) {
  const ids = gladys.externalIds(DEVICE_TYPE, feeder.id);
  return {
    name: feeder.name,
    external_id: ids.device,
    features: [
      sensor({
        name: 'Battery',
        external_id: ids.feature(FEATURE.BATTERY),
        category: DEVICE_FEATURE_CATEGORIES.BATTERY,
        type: DEVICE_FEATURE_TYPES.BATTERY.INTEGER,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
        keep_history: true,
      }),
      sensor({
        name: 'Charging',
        external_id: ids.feature(FEATURE.CHARGING),
        category: DEVICE_FEATURE_CATEGORIES.BATTERY,
        type: DEVICE_FEATURE_TYPES.BATTERY.CHARGING,
        min: 0,
        max: 1,
        keep_history: false,
      }),
      sensor({
        name: 'Wi-Fi signal',
        external_id: ids.feature(FEATURE.SIGNAL),
        category: DEVICE_FEATURE_CATEGORIES.SIGNAL,
        type: DEVICE_FEATURE_TYPES.SIGNAL.QUALITY,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
        keep_history: true,
      }),
      sensor({
        name: 'Status',
        external_id: ids.feature(FEATURE.STATUS),
        category: DEVICE_FEATURE_CATEGORIES.TEXT,
        type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
        // No range for a text, but Gladys still requires min and max.
        min: 0,
        max: 0,
        keep_history: false,
      }),
      sensor({
        name: 'Visitors (24 h)',
        external_id: ids.feature(FEATURE.VISITORS),
        category: DEVICE_FEATURE_CATEGORIES.COUNTER_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
        min: 0,
        max: 10000,
        keep_history: true,
      }),
      sensor({
        name: 'Last visitor',
        external_id: ids.feature(FEATURE.LAST_SPECIES),
        category: DEVICE_FEATURE_CATEGORIES.TEXT,
        type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
        min: 0,
        max: 0,
        keep_history: false,
      }),
      sensor({
        name: 'Last photo',
        external_id: ids.feature(FEATURE.PHOTO),
        category: DEVICE_FEATURE_CATEGORIES.CAMERA,
        type: DEVICE_FEATURE_TYPES.CAMERA.IMAGE,
        min: 0,
        max: 0,
        // Images never go through the states history.
        keep_history: false,
      }),
    ],
  };
}
