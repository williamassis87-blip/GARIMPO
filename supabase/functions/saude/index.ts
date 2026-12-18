// Edge Function: saude
// Diz quais segredos esperados existem (só o NOME e se está preenchido; nunca o valor).
const ESPERADOS = ['ANTHROPIC_API_KEY']

Deno.serve(() => {
  const env = Deno.env.toObject()
  const parecidos = Object.keys(env).filter((k) => /anthropic|claude/i.test(k))
  const corpo = {
    esperados: Object.fromEntries(ESPERADOS.map((k) => [k, Boolean(env[k] && env[k].trim())])),
    nomes_parecidos: parecidos,
  }
  return new Response(JSON.stringify(corpo), { headers: { 'Content-Type': 'application/json' } })
})
