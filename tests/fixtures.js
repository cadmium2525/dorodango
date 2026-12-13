import { cupSeed, settleCup } from '../src/grow.js'

// Keep 12-command benchmark recipes comparable, with no stat bonuses.
export function loseTrainingCup(run) {
  if (run.tour) settleCup(run, cupSeed(run), {win:false, reason:'判定'})
}
