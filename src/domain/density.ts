import type { Point } from './model'
import { visits } from './atlas'

export function density(tracks: Point[][]) {
  let grid = 5
  for (;;) {
    const cells = visits(tracks, grid, 4000)
    if (cells.length <= 4000) return { cells, grid }
    grid *= 2
  }
}
