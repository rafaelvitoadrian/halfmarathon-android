import { fileURLToPath } from 'node:url'

const project = 'halfmarathon'
const branch = 'main'

export async function ensurePagesProject({ accountId, token, request = fetch }) {
  if (!accountId || !token) {
    throw new Error('Tambahkan CLOUDFLARE_ACCOUNT_ID dan CLOUDFLARE_API_TOKEN di GitHub Actions secrets.')
  }

  const endpoint = 'https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent(accountId) + '/pages/projects'
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }
  const existing = await request(endpoint + '/' + project, { headers })
  if (existing.status === 404) {
    const created = await request(endpoint, {
      method: 'POST', headers, body: JSON.stringify({ name: project, production_branch: branch }),
    })
    if (!created.ok) throw new Error('Pembuatan proyek Cloudflare Pages gagal (HTTP ' + created.status + ').')
    await validateProject(created)
    return 'created'
  }
  if (!existing.ok) throw new Error('Pemeriksaan proyek Cloudflare Pages gagal (HTTP ' + existing.status + '). Periksa token dan akun.')
  await validateProject(existing)
  return 'existing'
}

async function validateProject(response) {
  const { success, result } = await response.json()
  if (!success || result?.name !== project) throw new Error('Cloudflare mengembalikan proyek Pages yang tidak sesuai.')
  if (result.production_branch !== branch) throw new Error('Atur production branch proyek halfmarathon ke main sebelum deploy.')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const status = await ensurePagesProject({
      accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
      token: process.env.CLOUDFLARE_API_TOKEN,
    })
    console.log(status === 'created' ? 'Proyek Cloudflare Pages halfmarathon dibuat.' : 'Proyek Cloudflare Pages halfmarathon tersedia.')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
