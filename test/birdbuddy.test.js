import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BirdBuddyError,
  createBirdBuddyClient,
  normalizeFeeder,
  normalizeVisit,
} from '../src/birdbuddy.js';

const json = (body, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

test('normalizeFeeder clamps the battery and detects an offline feeder', () => {
  const feeder = normalizeFeeder({
    id: 7,
    name: 'Garden',
    state: 'OFFLINE',
    battery: { percentage: 140, charging: true },
  });
  assert.equal(feeder.id, '7');
  assert.equal(feeder.batteryPercent, 100);
  assert.equal(feeder.signalPercent, null, 'an unknown value stays null, not 0');
  assert.equal(feeder.online, false);
  assert.equal(feeder.charging, true);
});

test('normalizeVisit keeps the species and the first thumbnail', () => {
  const visit = normalizeVisit({
    id: 'a',
    createdAt: '2026-06-01T10:00:00Z',
    species: { name: 'Robin' },
    medias: [{ thumbnailUrl: 'https://x/y.jpg' }],
  });
  assert.deepEqual(visit, {
    id: 'a',
    at: '2026-06-01T10:00:00Z',
    feederId: null,
    species: 'Robin',
    imageUrl: 'https://x/y.jpg',
  });
});

test('the client signs in once, then reuses the token', async () => {
  const calls = [];
  const fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ auth: init.headers.authorization, query: body.query });
    if (body.query.includes('SignIn')) {
      return json({ data: { authEmailSignIn: { accessToken: 'tok' } } });
    }
    return json({ data: { me: { feeders: [{ id: '1', name: 'A', state: 'ready' }] } } });
  };
  const client = createBirdBuddyClient({ email: 'a@b.c', password: 'pw', fetch });
  assert.equal((await client.getFeeders()).length, 1);
  await client.getFeeders();
  assert.equal(calls.filter((c) => c.query.includes('SignIn')).length, 1);
  assert.equal(calls.at(-1).auth, 'Bearer tok');
});

test('the client signs in again when the token has expired', async () => {
  let signIns = 0;
  let expired = true;
  const fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    if (body.query.includes('SignIn')) {
      signIns += 1;
      return json({ data: { authEmailSignIn: { accessToken: `tok${signIns}` } } });
    }
    if (expired) {
      expired = false;
      return json({}, 401);
    }
    return json({ data: { me: { feeders: [] } } });
  };
  const client = createBirdBuddyClient({ email: 'a@b.c', password: 'pw', fetch });
  assert.deepEqual(await client.getFeeders(), []);
  assert.equal(signIns, 2);
});

test('a refused account is an authentication error, and never leaks the password', async () => {
  const fetch = async () => json({ data: { authEmailSignIn: { __typename: 'Problem' } } });
  const client = createBirdBuddyClient({ email: 'a@b.c', password: 'secret-pw', fetch });
  await assert.rejects(client.getFeeders(), (err) => {
    assert.ok(err instanceof BirdBuddyError && err.authentication);
    assert.ok(!err.message.includes('secret-pw'));
    return true;
  });
});

test('getVisits keeps the sightings and the photos, newest first', async () => {
  const fetch = async (url, init) =>
    JSON.parse(init.body).query.includes('SignIn')
      ? json({ data: { authEmailSignIn: { accessToken: 't' } } })
      : json({
          data: {
            feed: {
              edges: [
                { node: { id: '1', createdAt: '2026-06-01T08:00:00Z', species: { name: 'Tit' } } },
                {
                  node: { id: '2', createdAt: '2026-06-01T09:00:00Z', species: { name: 'Robin' } },
                },
                { node: { id: '3', createdAt: '2026-06-01T10:00:00Z' } },
              ],
            },
          },
        });
  const client = createBirdBuddyClient({ email: 'a', password: 'b', fetch });
  assert.deepEqual(
    (await client.getVisits()).map((v) => v.id),
    ['2', '1'],
  );
});

test('downloadImage refuses plain HTTP and oversized photos', async () => {
  const big = { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(151 * 1024) };
  const client = createBirdBuddyClient({ email: 'a', password: 'b', fetch: async () => big });
  await assert.rejects(client.downloadImage('http://x/y.jpg'), /non-HTTPS/);
  await assert.rejects(client.downloadImage('https://x/y.jpg'), /150 KB/);
});
