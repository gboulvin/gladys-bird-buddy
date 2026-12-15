// Manifest actions: buttons of the Configuration screen. The message resolved
// (multi-language object) is displayed under the button; a thrown error too.

import { hasCredentials } from './config.js';

export async function testConnection(config, service) {
  if (!hasCredentials(config)) {
    return {
      en: 'Enter your email and password first, then save.',
      fr: "Renseignez d'abord votre e-mail et mot de passe, puis enregistrez.",
      de: 'Trage zuerst E-Mail und Passwort ein und speichere.',
      es: 'Introduce primero tu correo y contraseña y guarda.',
    };
  }
  const feeders = await service.discover();
  return {
    en: `Connected to Bird Buddy: ${feeders.length} feeder(s) found.`,
    fr: `Connecté à Bird Buddy : ${feeders.length} mangeoire(s) trouvée(s).`,
    de: `Mit Bird Buddy verbunden: ${feeders.length} Futterhaus/-häuser gefunden.`,
    es: `Conectado a Bird Buddy: ${feeders.length} comedero(s) encontrado(s).`,
  };
}
