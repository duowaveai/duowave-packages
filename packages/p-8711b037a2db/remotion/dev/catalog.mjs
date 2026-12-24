// Пишет remotion/sets/catalog.json для подсказки модели: декорации id → { title, look, about, states, spots } (как SETS,
// без компонентов). Что умеет каждый облик, говорит скилл: skill/looks/index.json.
// Запуск из папки пакета: node remotion/dev/catalog.mjs (Node 22.6+, .ts читается без сборки).

import { writeFileSync } from 'node:fs';
import { CATALOG } from '../sets/catalog.ts';

const here = new URL('..', import.meta.url);
const sets = Object.fromEntries(Object.entries(CATALOG).map(([id, s]) => [id, { title: s.title, look: s.look, about: s.about, states: s.states, spots: s.spots }]));
writeFileSync(new URL('sets/catalog.json', here), JSON.stringify(sets, null, 2) + '\n');
console.log(`декораций: ${Object.keys(sets).length}`);
