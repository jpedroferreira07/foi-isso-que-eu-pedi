// Conferência de segurança antes de publicar o site. Roda na publicação (GitHub Actions).
// Olha só o que vai para o ar (a lista é a mesma do workflow pages.yml).
// O validador offline é um arquivo único, com script dentro por projeto: só ele fica de fora da regra de script solto.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const PUBLICADO = ['index.html', 'validador-offline/validador-v2.html', 'jogo-fisico', 'manual-do-professor', 'video-de-apresentacao', 'apresentacao']
const SCRIPT_PERMITIDO = new Set(['validador-offline/validador-v2.html'])
const SEGREDOS = [
  /sk_(live|test)_[0-9a-zA-Z]{16,}/, /sk-(proj-|ant-)?[0-9a-zA-Z_-]{32,}/, /AKIA[0-9A-Z]{16}/, /AIza[0-9A-Za-z_-]{35}/,
  /ghp_[0-9A-Za-z]{36}/, /github_pat_[0-9A-Za-z_]{40,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /service_role/, /sb_secret_/,
]
const problemas = []
let total = 0

const olhar = (caminho) => {
  if (!existsSync(caminho)) { problemas.push('não existe: ' + caminho); return }
  if (statSync(caminho).isDirectory()) { for (const n of readdirSync(caminho)) olhar(join(caminho, n)); return }
  total += 1
  const nome = caminho.replaceAll('\\', '/')
  if (/(^|\/)\.env|\.(map|pem|key)$/.test(nome)) problemas.push('arquivo que não pode ser publicado: ' + nome)
  if (!/\.(html|js|css|json|svg|txt|xml|vtt)$/.test(nome)) return
  const texto = readFileSync(caminho, 'utf8')
  if (SEGREDOS.some((r) => r.test(texto))) problemas.push('parece ter um segredo: ' + nome)
  if (!nome.endsWith('.html')) return
  if (!SCRIPT_PERMITIDO.has(nome) && /<script(?![^>]*\bsrc=)(?![^>]*type="application\/ld\+json")[^>]*>/.test(texto)) problemas.push('<script> solto no HTML: ' + nome)
  for (const tag of texto.match(/<a\b[^>]*target="_blank"[^>]*>/g) ?? []) if (!/rel="[^"]*noopener/.test(tag)) problemas.push('link _blank sem noopener: ' + nome)
  if (nome === 'index.html') {
    const csp = /http-equiv="Content-Security-Policy"\s+content="([^"]*)"/.exec(texto)?.[1]
    if (!csp) problemas.push('falta a política de conteúdo (CSP): ' + nome)
    else for (const d of ["script-src 'none'", "object-src 'none'", 'upgrade-insecure-requests']) if (!csp.includes(d)) problemas.push(`CSP sem "${d}": ${nome}`)
    if (!/name="referrer"/.test(texto)) problemas.push('falta a política de referência: ' + nome)
  }
}

PUBLICADO.forEach(olhar)
if (problemas.length) { console.error('Segurança: corrija antes de publicar\n- ' + problemas.join('\n- ')); process.exit(1) }
console.log(`Segurança: nenhuma falha encontrada em ${total} arquivos do site`)
