// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module provides the defaults and normalizes the
// received object, so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (test/manifest.test.js checks it).
export const DEFAULT_CONFIG = {
  // Seconds between two reads of the Bird Buddy cloud (60 s minimum: the cloud
  // is not meant to be hammered).
  poll_frequency: 300,
  // The battery percentage at or under which `low_battery` fires.
  low_battery_threshold: 20,
};

/**
 * Merge the user config with the defaults, and force the types: the values
 * can arrive as strings from a form.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const number = (key) => {
    const value = Number(raw[key] ?? DEFAULT_CONFIG[key]);
    return Number.isFinite(value) ? value : DEFAULT_CONFIG[key];
  };
  return {
    email: String(raw.email ?? '').trim(),
    password: String(raw.password ?? ''),
    poll_frequency: Math.max(60, number('poll_frequency')),
    low_battery_threshold: Math.min(100, Math.max(1, number('low_battery_threshold'))),
  };
}

/** True once the user filled in the account. */
export const hasCredentials = (config) => Boolean(config.email && config.password);
