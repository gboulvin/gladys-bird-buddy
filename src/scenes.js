// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the manifest key;
// index.js registers each with `gladys.onSceneAction`.
//
// Scene TRIGGERS are the other direction: src/service.js fires them. A scene
// action never fires a scene event itself (a scene bound to it would loop), so
// it refreshes in `silent` mode.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { deviceExternalId } from './devices/feeder.js';

const logger = createLogger({ name: 'scenes' });

/** Find the feeder behind a device external_id chosen in a `devices` field. */
export function findFeeder(gladys, service, externalId) {
  return service.feeders.find((feeder) => deviceExternalId(gladys, feeder.id) === externalId);
}

export const SCENE_ACTIONS = {
  // Read the feeder now and return what a scene needs to decide what to do.
  async refresh_feeder(gladys, { fields, service }) {
    logger.info(`Scene action refresh_feeder <- ${fields.device}`);
    await service.refresh(gladys, { silent: true });
    const feeder = findFeeder(gladys, service, fields.device);
    if (!feeder) {
      throw new Error('Unknown feeder.');
    }
    const last = service.visitsOf(feeder).find((visit) => visit.species);
    return {
      online: feeder.online,
      battery: feeder.batteryPercent ?? -1,
      visitors_24h: service.visitorsLast24h(feeder),
      last_visitor: last?.species ?? '',
    };
  },
};
