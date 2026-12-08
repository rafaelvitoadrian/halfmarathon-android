import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

for (const name of ['squat', 'lunge', 'calf-raise', 'glute-bridge', 'plank', 'hip-abduction', 'single-leg-balance', 'march', 'leg-swing', 'ankle-rock', 'calf-stretch', 'quad-stretch', 'hip-hinge']) {
  test(`${name}: Blender model has a complete, local animation and no studio floor`, () => {
    const bytes = readFileSync(new URL(`../public/strength/${name}.glb`, import.meta.url))
    assert.equal(bytes.readUInt32LE(0), 0x46546c67)
    assert.equal(bytes.readUInt32LE(4), 2)
    assert.equal(bytes.readUInt32LE(8), bytes.length)
    const length = bytes.readUInt32LE(12)
    const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + length))
    assert.match(gltf.asset.generator, /Blender/)
    assert.ok(bytes.length < 1_000_000)
    assert.equal(gltf.animations.length, 1)
    assert.ok(gltf.animations[0].channels.length >= 2)
    if (name !== 'plank') {
      const translations = gltf.animations[0].channels.filter(channel => channel.target.path === 'translation')
      assert.ok(translations.some(channel => {
        const output = gltf.accessors[gltf.animations[0].samplers[channel.sampler].output]
        const view = gltf.bufferViews[output.bufferView]
        const binaryStart = 20 + length + 8
        const values = []
        for (let i = 0; i < output.count; i++) {
          const offset = binaryStart + (view.byteOffset ?? 0) + (output.byteOffset ?? 0) + i * (view.byteStride ?? 12)
          values.push([0, 4, 8].map(axis => bytes.readFloatLE(offset + axis)))
        }
        return [0, 1, 2].some(axis => Math.max(...values.map(v => v[axis])) - Math.min(...values.map(v => v[axis])) > .04)
      }), `${name} must visibly move, not only contain a timeline`)
    }
    assert.ok(gltf.meshes.length >= 20)
    assert.ok(gltf.nodes.every(node => !node.name.startsWith('Studio floor')))
    assert.ok(gltf.buffers.every(buffer => !buffer.uri))
    assert.ok((gltf.images ?? []).every(image => !image.uri))
    for (const sampler of gltf.animations[0].samplers) {
      const time = gltf.accessors[sampler.input]
      assert.ok(time.count >= 2)
      assert.ok(time.max[0] > 2.8 && time.max[0] <= 3)
    }
  })
}
