// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`): declarative content the core renders
// with its own theme. Each entry is keyed by the widget `key` and exposes
// `get` (content) and `action` (tapped `button`), registered by index.js.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, featureExternalId } from './devices/feeder.js';

const logger = createLogger({ name: 'widgets' });

export const FEEDERS_STATUS_WIDGET = 'feeders_status';
const ACTIONS = { REFRESH: 'refresh' };

// The status list holds 10 rows at most.
const MAX_FEEDERS = 10;

function batteryColor(feeder, config) {
  if (feeder.batteryPercent === null) {
    return WIDGET_COLORS.NEUTRAL;
  }
  return feeder.batteryPercent <= config.low_battery_threshold
    ? WIDGET_COLORS.DANGER
    : WIDGET_COLORS.SUCCESS;
}

export const WIDGETS = {
  [FEEDERS_STATUS_WIDGET]: {
    async get(gladys, { service, config }) {
      logger.debug(`onWidgetGet <- ${FEEDERS_STATUS_WIDGET}`);
      const feeders = service.feeders.slice(0, MAX_FEEDERS);
      if (feeders.length === 0) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              variant: 'caption',
              text: {
                en: 'No feeder yet: fill in your Bird Buddy account.',
                fr: 'Aucune mangeoire : renseignez votre compte Bird Buddy.',
                de: 'Noch kein Futterhaus: Bird-Buddy-Konto eintragen.',
                es: 'Sin comedero: introduce tu cuenta de Bird Buddy.',
              },
            },
          ],
        };
      }
      const [first] = feeders;
      return {
        ttl_seconds: 300,
        components: [
          // Live tiles of the first feeder: they follow the published states.
          {
            type: 'value',
            label: { en: 'Battery', fr: 'Batterie', de: 'Batterie', es: 'Batería' },
            icon: 'battery',
            device_feature: featureExternalId(gladys, first.id, FEATURE.BATTERY),
          },
          {
            type: 'value',
            label: {
              en: 'Visitors 24 h',
              fr: 'Visiteurs 24 h',
              de: 'Besucher 24 h',
              es: 'Visitas 24 h',
            },
            icon: 'users',
            device_feature: featureExternalId(gladys, first.id, FEATURE.VISITORS),
          },
          {
            type: 'status',
            items: feeders.map((feeder) => ({
              label: feeder.name,
              icon: 'feather',
              value: feeder.online
                ? {
                    en: `Online, ${feeder.batteryPercent ?? '?'}%`,
                    fr: `En ligne, ${feeder.batteryPercent ?? '?'} %`,
                    de: `Online, ${feeder.batteryPercent ?? '?'} %`,
                    es: `En línea, ${feeder.batteryPercent ?? '?'} %`,
                  }
                : { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' },
              color: feeder.online ? batteryColor(feeder, config) : WIDGET_COLORS.DANGER,
            })),
          },
          {
            type: 'button',
            label: {
              en: 'Refresh now',
              fr: 'Actualiser',
              de: 'Jetzt aktualisieren',
              es: 'Actualizar',
            },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH },
          },
        ],
      };
    },

    // The toast is capped at 200 characters. After a successful action the
    // core drops the cached content and open dashboards refetch it.
    async action(gladys, { actionKey, service }) {
      logger.info(`onWidgetAction <- ${FEEDERS_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        // Silent: a widget tap never fires a scene event.
        const { feeders } = await service.refresh(gladys, { silent: true });
        return {
          en: `Refreshed: ${feeders} feeder(s).`,
          fr: `Actualisé : ${feeders} mangeoire(s).`,
          de: `Aktualisiert: ${feeders} Futterhaus/-häuser.`,
          es: `Actualizado: ${feeders} comedero(s).`,
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
