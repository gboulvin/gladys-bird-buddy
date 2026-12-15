// -----------------------------------------------------------------------------
// Entry point of the Bird Buddy external integration: SDK wiring only. The
// handlers are registered BEFORE connect(); the logic lives in src/.
//
// The Gladys supervisor provides GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN
// and GLADYS_INTEGRATION_SELECTOR: `new GladysIntegration()` reads them.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { hasCredentials, normalizeConfig } from './src/config.js';
import { buildDiscoveredDevices } from './src/devices/index.js';
import { deviceExternalId } from './src/devices/feeder.js';
import { createService } from './src/service.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';
import { testConnection } from './src/actions.js';

const gladys = new GladysIntegration();
const service = createService();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();
let pollTimer = null;

const NOT_CONFIGURED = {
  en: 'Enter your Bird Buddy email and password in the configuration.',
  fr: 'Renseignez votre e-mail et mot de passe Bird Buddy dans la configuration.',
  de: 'Trage deine Bird-Buddy-E-Mail und dein Passwort in der Konfiguration ein.',
  es: 'Introduce tu correo y contraseña de Bird Buddy en la configuración.',
};

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing the feeders of the account');
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, await service.discover()));
});

// --- Camera: Gladys wants a FRESH photo of a feeder --------------------------
gladys.onGetImage(async (device) => {
  const feeder = service.feeders.find((f) => deviceExternalId(gladys, f.id) === device.external_id);
  if (!feeder) {
    throw new Error(`Unknown feeder ${device.external_id}`);
  }
  return service.latestPhoto(feeder);
});

// The feeders are read-only sensors: no onSetValue, no onPoll (the integration
// polls the cloud itself, see startPolling).

// --- Manifest actions: buttons of the Configuration screen -------------------
gladys.onAction('test_connection', () => testConnection(config, service));

// --- Scene actions and dashboard widgets ------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, service, config }));
}
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, service, config }));
  gladys.onWidgetAction(widgetKey, (actionKey, params) =>
    widget.action(gladys, { actionKey, params, service, config }),
  );
}

// One refresh of the cloud; a failure is reported, never thrown at the timer.
async function pollOnce() {
  try {
    await service.refresh(gladys);
    await gladys.setConnectionStatus(true);
    refreshWidgets(gladys);
  } catch (err) {
    logger.error(`Bird Buddy refresh failed: ${err.message}`);
    await gladys
      .setConnectionStatus(false, {
        en: 'Bird Buddy is not reachable or refused the account.',
        fr: 'Bird Buddy est injoignable ou refuse le compte.',
        de: 'Bird Buddy ist nicht erreichbar oder lehnt das Konto ab.',
        es: 'Bird Buddy no responde o rechaza la cuenta.',
      })
      .catch(() => {});
  }
}

function stopPolling() {
  clearInterval(pollTimer);
  pollTimer = null;
}

// (Re)start from the current config: sign in, publish the devices, poll.
async function start() {
  stopPolling();
  service.configure(config);
  if (!hasCredentials(config)) {
    await gladys.setConnectionStatus(false, NOT_CONFIGURED);
    return;
  }
  try {
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, await service.discover()));
  } catch (err) {
    logger.error(`Discovery failed: ${err.message}`);
  }
  await pollOnce();
  pollTimer = setInterval(pollOnce, config.poll_frequency * 1000);
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await start();
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await start();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, siehe Logs der Integration.',
        es: 'Falló la inicialización, consulta los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.on('disconnected', stopPolling);

// The SDK disconnects cleanly and exits 0 on SIGTERM/SIGINT.
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  stopPolling();
});

logger.info('Starting the Bird Buddy integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
