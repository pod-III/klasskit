/**
 * Voice Meter 3D — Beast Registry (6 Guardian Beasts)
 */
import { createEmberBeast } from './ember.js';
import { createLionBeast } from './lion.js';
import { createTigerBeast } from './tiger.js';
import { createOwlBeast } from './owl.js';
import { createFoxBeast } from './fox.js';
import { createKrakenBeast } from './kraken.js';

export const BEAST_BUILDERS = {
  dragon: createEmberBeast,
  lion:   createLionBeast,
  tiger:  createTigerBeast,
  owl:    createOwlBeast,
  fox:    createFoxBeast,
  kraken: createKrakenBeast
};

export function createBeast(key, kit) {
  const builder = BEAST_BUILDERS[key] || BEAST_BUILDERS.dragon;
  return builder(kit);
}
