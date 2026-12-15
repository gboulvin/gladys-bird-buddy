// -----------------------------------------------------------------------------
// Device registry. Bird Buddy has a single device type, the feeder; the list
// of devices comes from the user's account (see src/service.js), not from a
// static catalog.
// -----------------------------------------------------------------------------

import { DEVICE_TYPE, buildFeederDevice } from './feeder.js';

export { DEVICE_TYPE, buildFeederDevice };

/**
 * Build the discovery payload for Gladys (one device per feeder).
 */
export function buildDiscoveredDevices(gladys, feeders) {
  return feeders.map((feeder) => buildFeederDevice(gladys, feeder));
}
