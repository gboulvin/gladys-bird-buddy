// -----------------------------------------------------------------------------
// Bird Buddy cloud client.
//
// Bird Buddy has no local API: the feeder talks to Bird Buddy's cloud only, so
// this integration is "cloud" transport. The client speaks the GraphQL API the
// official mobile app uses (the same one the Home Assistant integration relies
// on). It is NOT a documented public API: every GraphQL document lives in this
// file, and the `normalize*` functions are the only place that knows the shape
// of the answers, so a change on Bird Buddy's side is fixed here and nowhere
// else. `fetch` is injected so the tests never touch the network.
// -----------------------------------------------------------------------------

export const API_URL = 'https://graphql.mybirdbuddy.com/graphql';

const SIGN_IN = `mutation SignIn($input: AuthEmailSignInInput!) {
  authEmailSignIn(emailSignInInput: $input) {
    __typename
    ... on Auth { accessToken refreshToken }
  }
}`;

const FEEDERS = `query Feeders {
  me {
    __typename
    ... on Me {
      feeders {
        id name state
        battery { percentage charging }
        signal { value }
      }
    }
  }
}`;

const VISITS = `query Visits($first: Int!) {
  feed(first: $first) {
    edges {
      node {
        __typename id createdAt
        ... on FeedItemNewPostcard { medias { thumbnailUrl } }
        ... on FeedItemSpeciesSighting { species { name } feederId }
      }
    }
  }
}`;

/** Error carrying a message safe to show the user (never a token). */
export class BirdBuddyError extends Error {
  constructor(message, { authentication = false } = {}) {
    super(message);
    this.name = 'BirdBuddyError';
    this.authentication = authentication;
  }
}

const clampPercent = (value) =>
  Number.isFinite(Number(value)) ? Math.min(100, Math.max(0, Math.round(Number(value)))) : null;

// A feeder is reachable unless Bird Buddy says otherwise.
const OFFLINE_STATES = ['offline', 'unreachable', 'disconnected'];

export function normalizeFeeder(raw) {
  const state = String(raw.state ?? 'unknown').toLowerCase();
  return {
    id: String(raw.id),
    name: raw.name || 'Bird Buddy',
    state,
    online: !OFFLINE_STATES.includes(state),
    batteryPercent: clampPercent(raw.battery?.percentage),
    charging: Boolean(raw.battery?.charging),
    signalPercent: clampPercent(raw.signal?.value),
  };
}

export function normalizeVisit(node) {
  const species = node.species?.name ?? null;
  const thumbnail = node.medias?.[0]?.thumbnailUrl ?? null;
  return {
    id: String(node.id),
    at: node.createdAt,
    feederId: node.feederId ? String(node.feederId) : null,
    species,
    imageUrl: thumbnail,
  };
}

/**
 * @param {{ email: string, password: string, fetch?: typeof fetch }} options
 */
export function createBirdBuddyClient({ email, password, fetch: fetchFn = globalThis.fetch }) {
  // Kept in memory only: nothing about the account is ever written to disk.
  let accessToken = null;

  async function request(query, variables, { authenticated = true } = {}) {
    const headers = { 'content-type': 'application/json' };
    if (authenticated) {
      headers.authorization = `Bearer ${accessToken}`;
    }
    const response = await fetchFn(API_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(20_000),
    });
    if (response.status === 401 || response.status === 403) {
      throw new BirdBuddyError('Bird Buddy refused the credentials.', { authentication: true });
    }
    if (!response.ok) {
      throw new BirdBuddyError(`Bird Buddy answered HTTP ${response.status}.`);
    }
    const body = await response.json();
    if (body.errors?.length) {
      const unauthenticated = body.errors.some((e) =>
        /auth|token|unauthori[sz]ed/i.test(e.message ?? ''),
      );
      throw new BirdBuddyError(String(body.errors[0].message ?? 'Bird Buddy API error.'), {
        authentication: unauthenticated,
      });
    }
    return body.data;
  }

  async function signIn() {
    if (!email || !password) {
      throw new BirdBuddyError('Email and password are required.', { authentication: true });
    }
    const data = await request(SIGN_IN, { input: { email, password } }, { authenticated: false });
    const token = data?.authEmailSignIn?.accessToken;
    if (!token) {
      throw new BirdBuddyError('Bird Buddy refused the email or the password.', {
        authentication: true,
      });
    }
    accessToken = token;
  }

  // Sign in lazily, and once more when the token has expired.
  async function authenticated(query, variables) {
    if (!accessToken) {
      await signIn();
    }
    try {
      return await request(query, variables);
    } catch (err) {
      if (!(err instanceof BirdBuddyError) || !err.authentication) {
        throw err;
      }
      await signIn();
      return request(query, variables);
    }
  }

  return {
    signIn,
    async getFeeders() {
      const data = await authenticated(FEEDERS, {});
      return (data?.me?.feeders ?? []).map(normalizeFeeder);
    },
    /** Recent sightings, newest first. */
    async getVisits(first = 30) {
      const data = await authenticated(VISITS, { first });
      return (data?.feed?.edges ?? [])
        .map((edge) => edge.node)
        .filter((node) => node?.species?.name || node?.medias?.length)
        .map(normalizeVisit)
        .sort((a, b) => String(b.at).localeCompare(String(a.at)));
    },
    /** Download a photo as the `image/jpg;base64,...` string Gladys wants. */
    async downloadImage(url) {
      if (!/^https:\/\//.test(url)) {
        throw new BirdBuddyError('Refusing a non-HTTPS photo URL.');
      }
      const response = await fetchFn(url, { signal: AbortSignal.timeout(20_000) });
      if (!response.ok) {
        throw new BirdBuddyError(`Photo download failed (HTTP ${response.status}).`);
      }
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > 150 * 1024) {
        throw new BirdBuddyError('The photo is larger than the 150 KB Gladys limit.');
      }
      return `image/jpg;base64,${bytes.toString('base64')}`;
    },
  };
}
