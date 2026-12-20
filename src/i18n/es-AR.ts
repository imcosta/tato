// Spanish as spoken in Argentina (Rioplatense: "vos", "tocá").
// Only the texts that differ from the neutral Spanish of es.ts.

import { es } from './es';

export const esAR: typeof es = {
  ...es,
  'rotate.hint': 'Girá la pantalla',
  'game.Memory': 'Memotest',
  'panel.level.memory': 'Memotest: {level}',
  'welcome.mic.about': 'Tato es un juego para chicos que todavía hablan poco. Se juega con el dedo; si además usa la voz, pasan cosas graciosas de más. Nadie se la pide.',
  'welcome.code.about': 'Elegí un código para entrar a los ajustes del juego. Es sólo para adultos: se pide al tocar el candado del pasillo.',
  'welcome.code.noteSet': 'Anotalo: se pide al tocar el candado',
  'welcome.code.noteEmpty': '4 números.\nSi lo dejás vacío, se elige después.',
  'welcome.install.apple': 'Tocá Compartir y después "Agregar a inicio": queda con\nsu ícono, a pantalla completa y funciona sin internet.',
  'drawings.full': 'Llena: borrá uno para que dibuje otro',
  'drawings.delete.confirm': 'Tocá otra vez para borrar',
  'passcode.choose': 'Elegí un código de 4 cifras',
  'passcode.repeat': 'Repetí el código',
};
