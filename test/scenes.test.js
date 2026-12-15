import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { FEEDERS_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { testConnection } from '../src/actions.js';
import { FEATURE, featureExternalId } from '../src/devices/feeder.js';
import { FEEDER, setup, visit } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);
const widget = WIDGETS[FEEDERS_STATUS_WIDGET];

test('refresh_feeder returns exactly the declared outputs', async () => {
  const gladys = createFakeGladys();
  const { service, config } = setup();
  const device = gladys.externalIds('feeder', FEEDER.id).device;
  const outputs = await SCENE_ACTIONS.refresh_feeder(gladys, {
    fields: { device },
    service,
    config,
  });
  assert.deepEqual(outputs, {
    online: true,
    battery: 80,
    visitors_24h: 1,
    last_visitor: 'Robin',
  });
  const declared = keysOf(manifest.scene_actions.find((a) => a.key === 'refresh_feeder').outputs);
  assert.deepEqual(Object.keys(outputs).sort(), [...declared].sort());
});

test('refresh_feeder never fires a scene event', async () => {
  const gladys = createFakeGladys();
  const { service, config, world } = setup();
  await service.refresh(gladys);
  world.visits.unshift(visit('v2', '2026-06-01T11:00:00Z'));
  const device = gladys.externalIds('feeder', FEEDER.id).device;
  await SCENE_ACTIONS.refresh_feeder(gladys, { fields: { device }, service, config });
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('refresh_feeder fails on an unknown feeder', async () => {
  const gladys = createFakeGladys();
  const { service, config } = setup();
  await assert.rejects(
    SCENE_ACTIONS.refresh_feeder(gladys, { fields: { device: 'nope' }, service, config }),
    /Unknown feeder/,
  );
});

test('the widget content is valid, and its live tiles are features of the feeder', async () => {
  const gladys = createFakeGladys();
  const { service, config } = setup();
  await service.refresh(gladys);
  const content = await widget.get(gladys, { service, config });
  assert.deepEqual(validateWidgetContent(content), []);
  const tiles = content.components.filter((c) => c.device_feature).map((c) => c.device_feature);
  assert.deepEqual(tiles, [
    featureExternalId(gladys, FEEDER.id, FEATURE.BATTERY),
    featureExternalId(gladys, FEEDER.id, FEATURE.VISITORS),
  ]);
});

test('the widget explains the empty state, and an offline feeder shows in red', async () => {
  const gladys = createFakeGladys();
  const { service, config, world } = setup();
  const empty = await widget.get(gladys, { service, config });
  assert.deepEqual(validateWidgetContent(empty), []);
  assert.equal(empty.components[0].type, 'text');

  Object.assign(world.feeders[0], { online: false, state: 'offline' });
  await service.refresh(gladys);
  const content = await widget.get(gladys, { service, config });
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items[0].color, 'danger');
});

test('the widget refresh button is handled, silent, and answers a short toast', async () => {
  const gladys = createFakeGladys();
  const { service, config } = setup();
  await service.refresh(gladys);
  const content = await widget.get(gladys, { service, config });
  const button = content.components.find((c) => c.type === 'button');
  const toast = await widget.action(gladys, { actionKey: button.action.key, service, config });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.ok(toast[lang] && toast[lang].length <= 200);
  }
  assert.equal(gladys.fake.sceneEvents.length, 0);
  await assert.rejects(
    widget.action(gladys, { actionKey: 'unknown', service, config }),
    /Unknown widget/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});

test('test_connection reports the feeders found, or asks for the account first', async () => {
  const { service, config } = setup();
  assert.match((await testConnection(config, service)).en, /1 feeder/);
  const empty = setup({ email: '', password: '' });
  assert.match((await testConnection(empty.config, empty.service)).en, /first/);
});
