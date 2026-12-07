import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

for (const name of ['squat', 'lunge', 'calf-raise', 'glute-bridge', 'plank']) {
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
    assert.ok(gltf.animations[0].channels.length >= 10)
    assert.ok(gltf.animations[0].channels.some(channel => gltf.nodes[channel.target.node].name.startsWith('Torso')))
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
