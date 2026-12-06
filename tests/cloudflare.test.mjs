import assert from 'node:assert/strict'
import test from 'node:test'
import { ensurePagesProject } from '../scripts/cloudflare-pages.mjs'

const input = { accountId: 'test-account', token: 'test-token' }
const projectResponse = (name = 'halfmarathon', production_branch = 'main') =>
  Response.json({ success: true, result: { name, production_branch } })

test('deploy uses an existing Cloudflare Pages project', async () => {
  const calls = []
  const result = await ensurePagesProject({
    ...input,
    request: async (url, options) => {
      calls.push([url, options.method ?? 'GET'])
      return projectResponse()
    },
  })
  assert.equal(result, 'existing')
  assert.deepEqual(calls, [['https://api.cloudflare.com/client/v4/accounts/test-account/pages/projects/halfmarathon', 'GET']])
})

test('deploy provisions the project only when Cloudflare responds with a 404', async () => {
  const calls = []
  const result = await ensurePagesProject({
    ...input,
    request: async (url, options) => {
      calls.push([url, options.method ?? 'GET', options.body])
      return options.method === 'POST' ? projectResponse() : new Response('', { status: 404 })
    },
  })
  assert.equal(result, 'created')
  assert.equal(calls[1][0], 'https://api.cloudflare.com/client/v4/accounts/test-account/pages/projects')
  assert.deepEqual(JSON.parse(calls[1][2]), { name: 'halfmarathon', production_branch: 'main' })
})

test('deploy reports missing secrets, an unauthorized account, or a mismatched production branch', async () => {
  await assert.rejects(ensurePagesProject({ accountId: '', token: '' }), /GitHub Actions secrets/)
  await assert.rejects(ensurePagesProject({ ...input, request: async () => new Response('', { status: 403 }) }), /HTTP 403/)
  await assert.rejects(ensurePagesProject({ ...input, request: async () => projectResponse('halfmarathon', 'legacy') }), /production branch/)
})
