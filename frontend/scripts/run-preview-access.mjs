import { mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { PreviewError, requirePreview, run, project } from './preview-access.mjs'

try {
  const keep = requirePreview(process.argv.slice(2), process.env)
  function saveAccounts(accounts) {
    const dir = join(homedir(), '.local', 'state', 'mesa10')
    const file = join(dir, 'preview-accounts.json')
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    try {
      writeFileSync(file, JSON.stringify(accounts, null, 2), { flag: 'wx', mode: 0o600 })
    } catch {
      throw new PreviewError('Arquivo de contas existente ou inacessível. Nenhuma conta nova foi criada.')
    }
    console.log('Credenciais de teste em ~/.local/state/mesa10/preview-accounts.json')
  }
  const { VITE_SUPABASE_PUBLISHABLE_KEY: publicKey, SUPABASE_SECRET_KEY: adminKey } = process.env
  const controller = new AbortController()
  for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => controller.abort())
  const sql = (statement, mode = '--yes') => {
    // A CLI precisa da sessão do chaveiro do sistema, mas não da chave do Auth.
    const env = { ...process.env }
    delete env.SUPABASE_SECRET_KEY
    execFileSync('supabase', ['db', 'query', '--remote=' + project, mode, statement], {
      stdio: 'pipe', env, timeout: 60000,
    })
  }
  // Falhar antes de criar contas se a CLI estiver desconectada ou o esquema faltar.
  sql('select id from public.reviews limit 0', '--read-only')
  await run({ publicKey, adminKey, sql, fetch: globalThis.fetch, signal: controller.signal,
    saveAccounts: keep ? saveAccounts : undefined })
} catch (error) {
  // Não imprimir respostas do provedor, argumentos SQL ou credenciais.
  console.error(error instanceof PreviewError ? error.message : 'Erro ao validar a prévia')
  process.exitCode = 1
}
