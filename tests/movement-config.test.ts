import assert from 'node:assert/strict'
import test from 'node:test'
import { trainingSchema } from '../src/domain/config'
import { cooldownIds, strengthCatalog, strengthIds, warmupIds } from '../src/domain/strength'

test('old exercise choices survive and new strength choices can be saved in a JSON backup', () => {
  const old = trainingSchema.parse({ exercises: ['squat', 'plank'] })
  assert.deepEqual(old.exercises, ['squat', 'plank'])
  const updated = trainingSchema.parse({ ...old, exercises: [...old.exercises, 'hip-abduction', 'single-leg-balance'] })
  assert.deepEqual(trainingSchema.parse(JSON.parse(JSON.stringify(updated))).exercises, updated.exercises)
})

test('preparation and cooldown remain outside scheduled strength selection', () => {
  for (const id of [...warmupIds, ...cooldownIds]) {
    assert.equal(trainingSchema.safeParse({ exercises: [id] }).success, false)
    assert.ok(strengthCatalog[id].dose)
    assert.equal(strengthCatalog[id].instructions.length, 2)
  }
  assert.equal(strengthIds.length, 7)
})
