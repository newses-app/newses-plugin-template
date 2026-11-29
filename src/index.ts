import { definePlugin } from '@newses/plugin-api';
import { z } from 'zod';

/** How long a day's count is kept: long enough for a weekly digest to read the last seven. */
const KEEP_SECONDS = 8 * 24 * 60 * 60;

/** The storage key of a day's count, by its UTC date. */
const dayKey = (date: Date) => `arrived:${date.toISOString().slice(0, 10)}`;

/**
 * The overview's message: of the last day or week, for one article or several. Messages are
 * plain text without plural forms, so each count has a key of its own.
 */
const overviewKey = (arrived: number, days: number) =>
  `text.${days === 1 ? 'day' : 'week'}${arrived === 1 ? 'One' : ''}`;

/**
 * An example: counts the articles that arrive for each user, a day at a time in their storage,
 * and opens their digest with the count of the last day or week. It reaches no hosts.
 */
export default definePlugin({
  id: 'example',
  // Keep in step with package.json; a test checks they match.
  version: '0.1.0',
  // context.language and context.message arrived in plugin API 0.1.4.
  apiVersion: '^0.1.4',
  scopes: ['user'],
  settings: {
    user: z.object({ overview: z.boolean().default(true) }),
  },
  // Settings > Plugins reads name, description, and settings.*; text.* is what the hooks say,
  // through context.message. Every language has the keys English has; a test checks.
  messages: {
    en: {
      name: 'Arrival counts',
      description:
        'Counts the articles that arrive for you, and opens your digest with how many. Sends nothing anywhere.',
      'settings.overview': 'Open my digest with the count',
      'text.dayOne': '{count} article arrived for you since yesterday.',
      'text.day': '{count} articles arrived for you since yesterday.',
      'text.weekOne': '{count} article arrived for you in the last week.',
      'text.week': '{count} articles arrived for you in the last week.',
    },
    de: {
      name: 'Ankunftszähler',
      description:
        'Zählt die Artikel, die für dich ankommen, und beginnt deine Übersicht mit ihrer Zahl. Sendet nichts weiter.',
      'settings.overview': 'Übersicht mit der Zahl beginnen',
      'text.dayOne': 'Seit gestern ist {count} Artikel für dich angekommen.',
      'text.day': 'Seit gestern sind {count} Artikel für dich angekommen.',
      'text.weekOne': 'In der letzten Woche ist {count} Artikel für dich angekommen.',
      'text.week': 'In der letzten Woche sind {count} Artikel für dich angekommen.',
    },
    es: {
      name: 'Contador de llegadas',
      description:
        'Cuenta los artículos que te llegan y empieza tu resumen con cuántos son. No envía nada a ningún sitio.',
      'settings.overview': 'Empezar mi resumen con el recuento',
      'text.dayOne': 'Desde ayer te llegó {count} artículo.',
      'text.day': 'Desde ayer te llegaron {count} artículos.',
      'text.weekOne': 'En la última semana te llegó {count} artículo.',
      'text.week': 'En la última semana te llegaron {count} artículos.',
    },
    it: {
      name: 'Conteggio degli arrivi',
      description:
        'Conta gli articoli che ti arrivano e apre il tuo riepilogo con quanti sono. Non invia nulla altrove.',
      'settings.overview': 'Apri il mio riepilogo con il conteggio',
      'text.dayOne': 'Da ieri ti è arrivato {count} articolo.',
      'text.day': 'Da ieri ti sono arrivati {count} articoli.',
      'text.weekOne': "Nell'ultima settimana ti è arrivato {count} articolo.",
      'text.week': "Nell'ultima settimana ti sono arrivati {count} articoli.",
    },
  },
  hooks: {
    'entries.added': {
      // New entries within 5 minutes of the first arrive as one event.
      debounceSeconds: 300,
      async run(event, context) {
        const store = context.userStorage;
        if (!store) return;
        // Events arrive at least once, so after a retry the count may be a little high.
        const key = dayKey(new Date());
        const counted = Number((await store.get(key)) ?? 0);
        await store.set(key, counted + event.entries.length, { ttlSeconds: KEEP_SECONDS });
      },
    },
    'digest.compose': {
      async run(input, context) {
        const store = context.userStorage;
        if (!store || !context.userSettings?.overview) return null;
        // Today's count and the days before it the digest covers, by UTC date.
        const days = input.frequency === 'weekly' ? 7 : 1;
        let arrived = 0;
        for (let day = 0; day <= days; day++) {
          const date = new Date(Date.now() - day * 24 * 60 * 60 * 1000);
          arrived += Number((await store.get(dayKey(date))) ?? 0);
        }
        // In the digest's language, context.language.
        return arrived > 0
          ? { overview: context.message(overviewKey(arrived, days), { count: arrived }) }
          : null;
      },
    },
  },
});
