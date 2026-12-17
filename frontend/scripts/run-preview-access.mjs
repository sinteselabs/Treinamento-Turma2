import { execFileSync } from 'node:child_process'
import { PreviewError, requirePreview, run, project } from './preview-access.mjs'

try {
  requirePreview(process.argv.slice(2), process.env)
  const { VITE_SUPABASE_PUBLISHABLE_KEY: publicKey, SUPABASE_SECRET_KEY: adminKey } = process.env
  const controller = new AbortController()
  for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => controller.abort())
  const sql = (statement, mode = '--yes') => {
    const { PATH, HOME, SystemRoot } = process.env
    execFileSync('supabase', ['db', 'query', '--remote=' + project, mode, statement], {
      stdio: 'pipe', env: { PATH, HOME, SystemRoot }, timeout: 60000,
    })
  }
  // Falhar antes de criar contas se a CLI estiver desconectada ou o esquema faltar.
  sql('select id from public.reviews limit 0', '--read-only')
  await run({ publicKey, adminKey, sql, fetch: globalThis.fetch, signal: controller.signal })
} catch (error) {
  // Não imprimir respostas do provedor, argumentos SQL ou credenciais.
  console.error(error instanceof PreviewError ? error.message : 'Erro ao validar a prévia')
  process.exitCode = 1
}
