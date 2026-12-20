// Spanish as spoken in Spain.
// Only the texts that differ from the neutral Spanish of es.ts.

import { es } from './es';

export const esES: typeof es = {
  ...es,
  'game.Lava': 'El suelo es lava',
  'about.Draw': 'Pintar y pegar pegatinas',
  'welcome.install.prompt': 'Queda con su icono, a pantalla completa\ny funciona sin internet.',
  'welcome.install.apple': 'Toca Compartir y después "Añadir a inicio": queda con\nsu icono, a pantalla completa y funciona sin internet.',
  'welcome.install.menu': 'En el menú del navegador, "Añadir a la pantalla de inicio":\nqueda con su icono, a pantalla completa y sin internet.',
};
