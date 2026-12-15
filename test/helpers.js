// Shared fixtures: a fake Bird Buddy cloud, no network.
import { createService } from '../src/service.js';

export const NOW = Date.parse('2026-06-01T12:00:00Z');

export const FEEDER = {
  id: 'feeder-1',
  name: 'Garden',
  state: 'ready',
  online: true,
  batteryPercent: 80,
  charging: false,
  signalPercent: 70,
};

export const visit = (id, at, species = 'Robin', feederId = 'feeder-1', imageUrl = null) => ({
  id,
  at,
  feederId,
  species,
  imageUrl,
});

/** A scripted client: `world` is mutated by the tests between refreshes. */
export function fakeWorld() {
  const world = {
    feeders: [{ ...FEEDER }],
    visits: [visit('v1', '2026-06-01T10:00:00Z')],
    photos: [],
  };
  const client = {
    getFeeders: async () => world.feeders.map((f) => ({ ...f })),
    getVisits: async () => [...world.visits],
    downloadImage: async (url) => {
      world.photos.push(url);
      return 'image/jpg;base64,AAAA';
    },
  };
  return { world, client };
}

export function setup(config = {}) {
  const { world, client } = fakeWorld();
  const service = createService({ createClient: () => client, now: () => NOW });
  const full = {
    email: 'a@b.c',
    password: 'x',
    poll_frequency: 300,
    low_battery_threshold: 20,
    ...config,
  };
  service.configure(full);
  return { world, service, config: full };
}
