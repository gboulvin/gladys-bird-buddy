import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { FEATURE, featureExternalId } from '../src/devices/feeder.js';
import { FEEDER, setup, visit } from './helpers.js';
import {
  FEEDER_OFFLINE_TRIGGER,
  LOW_BATTERY_TRIGGER,
  NEW_VISITOR_TRIGGER,
} from '../src/service.js';
import { hasCredentials, normalizeConfig } from '../src/config.js';

const eventsOf = (gladys, key) => gladys.fake.sceneEvents.filter((e) => e.key === key);

test('Gladys accepts the discovery payload of the feeders', async () => {
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, [FEEDER]));
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('every feature carries the columns Gladys needs to create it', () => {
  const [device] = buildDiscoveredDevices(createFakeGladys(), [FEEDER]);
  for (const feature of device.features) {
    const where = `${device.name} / ${feature.name}`;
    assert.ok(feature.name, `${where}: name`);
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), `${where}: range`);
    assert.ok(feature.min <= feature.max, `${where}: min <= max`);
    assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
    assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
  }
});

test('the external ids come from the feeder id, not from its name', () => {
  const gladys = createFakeGladys();
  const [a] = buildDiscoveredDevices(gladys, [FEEDER]);
  const [b] = buildDiscoveredDevices(gladys, [{ ...FEEDER, name: 'Renamed' }]);
  assert.equal(a.external_id, b.external_id);
});

test('refresh publishes the battery, the status and the visitors of the last 24 h', async () => {
  const gladys = createFakeGladys();
  const { service, world } = setup();
  world.visits.push(visit('old', '2026-05-30T10:00:00Z', 'Tit'));
  const result = await service.refresh(gladys);
  assert.deepEqual(result, { feeders: 1, newVisits: 0 });
  const state = (key) =>
    gladys.fake.states.find(
      (s) => s.device_feature_external_id === featureExternalId(gladys, FEEDER.id, key),
    );
  assert.equal(state(FEATURE.BATTERY).state, 80);
  assert.equal(state(FEATURE.VISITORS).state, 1, 'the 2-day-old visit does not count');
  assert.equal(state(FEATURE.STATUS).text, 'ready');
  assert.equal(state(FEATURE.LAST_SPECIES).text, 'Robin');
});

test('new_visitor fires once per new visit, never for the visits present at startup', async () => {
  const gladys = createFakeGladys();
  const { service, world } = setup();
  await service.refresh(gladys);
  assert.equal(eventsOf(gladys, NEW_VISITOR_TRIGGER).length, 0, 'startup visits are not new');

  world.visits.unshift(visit('v2', '2026-06-01T11:00:00Z', 'Blue tit'));
  await service.refresh(gladys);
  await service.refresh(gladys);
  const events = eventsOf(gladys, NEW_VISITOR_TRIGGER);
  assert.equal(events.length, 1, 'the same visit is never announced twice');
  assert.equal(events[0].data.species, 'Blue tit');
  assert.equal(events[0].data.device, gladys.externalIds('feeder', FEEDER.id).device);
});

test('low_battery and feeder_offline fire on the transition only', async () => {
  const gladys = createFakeGladys();
  const { service, world } = setup();
  await service.refresh(gladys);
  Object.assign(world.feeders[0], { batteryPercent: 15, online: false, state: 'offline' });
  await service.refresh(gladys);
  await service.refresh(gladys);
  assert.equal(eventsOf(gladys, LOW_BATTERY_TRIGGER).length, 1);
  assert.equal(eventsOf(gladys, LOW_BATTERY_TRIGGER)[0].data.battery, 15);
  assert.equal(eventsOf(gladys, FEEDER_OFFLINE_TRIGGER).length, 1);
  // Recovered, then low again: it fires again.
  Object.assign(world.feeders[0], { batteryPercent: 90, online: true, state: 'ready' });
  await service.refresh(gladys);
  Object.assign(world.feeders[0], { batteryPercent: 10 });
  await service.refresh(gladys);
  assert.equal(eventsOf(gladys, LOW_BATTERY_TRIGGER).length, 2);
});

test('a feeder already low at startup does not fire low_battery', async () => {
  const gladys = createFakeGladys();
  const { service, world } = setup();
  world.feeders[0].batteryPercent = 5;
  await service.refresh(gladys);
  assert.equal(eventsOf(gladys, LOW_BATTERY_TRIGGER).length, 0);
});

test('a silent refresh publishes states but fires nothing and keeps the visit unseen', async () => {
  const gladys = createFakeGladys();
  const { service, world } = setup();
  await service.refresh(gladys);
  world.visits.unshift(visit('v2', '2026-06-01T11:00:00Z'));
  await service.refresh(gladys, { silent: true });
  assert.equal(gladys.fake.sceneEvents.length, 0);
  await service.refresh(gladys);
  assert.equal(eventsOf(gladys, NEW_VISITOR_TRIGGER).length, 1, 'announced by the next poll');
});

test('the newest photo is pushed once, and served on demand', async () => {
  const gladys = createFakeGladys();
  const { service, world } = setup();
  world.visits[0].imageUrl = 'https://cdn/1.jpg';
  await service.refresh(gladys);
  await service.refresh(gladys);
  assert.equal(world.photos.length, 1, 'one download for one photo');
  assert.equal(await service.latestPhoto(service.feeders[0]), 'image/jpg;base64,AAAA');
});

test('a feeder with no photo yet reports it', async () => {
  const gladys = createFakeGladys();
  const { service } = setup();
  await service.refresh(gladys);
  await assert.rejects(service.latestPhoto(service.feeders[0]), /No photo yet/);
});

test('without an account nothing is read', async () => {
  const gladys = createFakeGladys();
  const { service } = setup({ email: '', password: '' });
  assert.equal(service.configured, false);
  assert.deepEqual(await service.refresh(gladys), { feeders: 0, newVisits: 0 });
  assert.deepEqual(await service.discover(), []);
});

test('normalizeConfig coerces strings, enforces the minimum interval and trims the email', () => {
  const config = normalizeConfig({
    email: ' a@b.c ',
    poll_frequency: '10',
    low_battery_threshold: '30',
  });
  assert.equal(config.email, 'a@b.c');
  assert.equal(config.poll_frequency, 60);
  assert.equal(config.low_battery_threshold, 30);
  assert.equal(hasCredentials(config), false, 'the password is missing');
  assert.equal(normalizeConfig().poll_frequency, 300);
});
