/**
 * Voice Meter 3D — Boss Registry (7 Distinct 3D Archetypes, 12 Boss Levels)
 */
import { createSlimeBoss } from './slime.js';
import { createGoblinBoss } from './goblin.js';
import { createYetiBoss } from './yeti.js';
import { createGolemBoss } from './golem.js';
import { createMechaBoss } from './mecha.js';
import { createPhantomBoss } from './phantom.js';
import { createShadowBoss } from './shadow.js';

export const BOSS_BUILDERS = {
  slime:   createSlimeBoss,
  goblin:  createGoblinBoss,
  yeti:    createYetiBoss,
  golem:   createGolemBoss,
  mecha:   createMechaBoss,
  phantom: createPhantomBoss,
  shadow:  createShadowBoss
};

export function createBoss(archetype, variant = 0, kit) {
  const builder = BOSS_BUILDERS[archetype] || BOSS_BUILDERS.slime;
  return builder(variant, kit);
}
