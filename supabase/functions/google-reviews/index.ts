export type Channel = "google" | "facebook"
export type Origin = "synthetic" | "live"
export type Recommendation = "positive" | "negative"

export interface ReviewConnection {
  commerce_id: string
  external_account_id: string
  access_token: string
  connected_at: string
  mode: "simulated" | "real"
}

export interface NormalizedReview {
  external_id: string
  external_review_id: string
  channel: Channel
  origin: Origin
  text: string | null
  rating: number | null
  recommendation: Recommendation | null
  author_label: string | null
  author_external_id: string | null
  commerce_id: string | null
  published_at: string | null
  received_at: string
}

export interface ReviewPage {
  reviews: NormalizedReview[]
  next_cursor: string | null
}

export class ReviewContractError extends Error {}
export class ReviewFetchError extends ReviewContractError {}
export class InvalidTokenError extends ReviewFetchError {
  override name = "InvalidTokenError"
}
export class InsufficientScopeError extends ReviewFetchError {
  override name = "InsufficientScopeError"
}
export class ReviewFetchTimeoutError extends ReviewFetchError {
  override name = "ReviewFetchTimeoutError"
}
export class TokenExpiredError extends ReviewFetchError {}
export class RateLimitedError extends ReviewFetchError {}

export interface FetchOptions {
  since_cursor?: string | null
  page_size?: number | null
  scenario?: string | null
}

// D-008: user-supplied fictionalized reviews; stable dates and IDs are demo data.
const USER_SUPPLIED_REVIEWS: ReadonlyArray<readonly [number, string]> = [
  [5, "Pedi o Burguer da Praça Bacon e o clássico com cheddar. Os dois vieram no ponto certinho, carne suculenta, pão macio. O Léo me atendeu de novo e juro que esse menino é um sol em forma de humano. Atendimento rápido, sorridente e ainda me deu uma dica de molho que salvou o pedido. Voltei pela terceira vez e não me arrependo. Asa Sul tá arrasando!"],
  [5, "Genteeeeee que hambúrguer é esse??? Pedi o Smash com onion e veio perfeito, crocante por fora e suculento por dentro. A promoção de terça em dobro é um presente dos deuses. Atendente super gente boa, ambiente limpo. Já tô planejando a próxima visita. Recomendo de olhos fechados!"],
  [5, "Fui com a família e todo mundo saiu satisfeito. As crianças amaram o kids e eu e meu marido ficamos no clássico com bacon. Porção de batata generosa e bem temperada. Serviço rápido mesmo num sábado lotado. Parabéns pra equipe da Asa Sul, estão de parabéns de verdade."],
  [4, "Comida excelente, hambúrguer no ponto e batata crocante. Único ponto negativo foi a demora um pouco maior que o normal (quase 40 minutos). Mas o atendente veio na mesa, pediu desculpas e ofereceu um refrigerante. Isso pesou positivo. Voltaria sim."],
  [3, "O hambúrguer em si é bom, tempero ok, carne de qualidade. Mas o atendimento deixa a desejar. Pedimos e o garçom sumiu, tivemos que chamar duas vezes pra pedir a conta. Ambiente barulhento demais também. Comida salva, mas a experiência geral fica no médio."],
  [2, "Chegamos 21h e só recebemos o pedido quase 22h. Quando chegou, um dos hambúrgueres veio com o queijo derretido demais e o pão todo molenga. A batata estava fria. A atendente foi educada e trocou o pedido, mas a demora estragou a noite. Comida até que é boa quando chega certa, mas a organização da cozinha precisa melhorar."],
  [2, "Pedi delivery pelo app. Hambúrguer veio morninho e as batatas empapadas. Embalagem ok, mas o sabor não estava no mesmo nível das outras vezes que comi no local. Demorou quase 1h pra chegar sendo que moro perto. Fiquei decepcionado."],
  [1, "Inacreditável. Pedi um hambúrguer mal passado e veio literalmente cru no meio. Duas carnes e as duas com sangue ainda. Batata excessivamente salgada a ponto de ser quase incomível. Paguei quase 80 reais nisso. Já comi em outras unidades e nunca tive problema, mas essa da Asa Sul parece que tá de brincadeira com a comida do cliente. Vergonha."],
  [1, "Pior experiência que tive em hamburgueria em Brasília. Sistema de pedido parece feito de qualquer jeito, os garçons ficam andando de um lado pro outro sem saber quem pediu o quê. Um pedido veio errado, outro demorou 50 minutos. Comida mediana e não justifica o caos. Saí estressado e com fome ainda. Não volto."],
  [1, "Pedi pelo iFood e recebi um hambúrguer com a carne completamente crua. Liguei na loja e ninguém me deu retorno dentro do prazo do iFood. A unidade do Guará é ótima, mas a da Asa Sul parece abandonada. Reembolso veio do iFood, da loja zero satisfação. Triste demais."],
  [1, "Atendimento de outro planeta… de tão ruim. Ficamos 25 minutos esperando alguém aparecer na mesa. Quando o pedido chegou, estava incompleto e frio. Reclamamos e a resposta foi um “já já resolvemos” que nunca veio. Comida nem chegou a ser o problema principal, o despreparo da equipe é gritante."],
  [5, "Manooo que delícia kkkkk o smash tava no capricho total, carne no ponto certinho e o molho da casa é viciante. O Léo atendeu a gente e foi super simpático, riu das nossas piadas e ainda deu um upgrade no pedido. Ambiente massa, recomendo demais bbs. Já quero voltar amanhã jkkkk"],
  [1, "Gente do céu… pedi o hambúrguer e veio cru. Tipo, cru de verdade, ainda sangrando. Batata salgada que nem água do mar. Paguei caro pra isso. A loja nem se deu ao trabalho de responder a reclamação. Decepção total, não indico pra ninguém."],
  [5, "Gente eu quase chorei. O hambúrguer tava tão bom que eu senti meu coração bater no ritmo do Léo servindo. A carne tava no ponto de “isso aqui vai me salvar da depressão”. As batatas estavam crocantes igual minha autoestima depois de comer. Voltei pra casa e sonhei com o molho da casa. Burguer da Praça Asa Sul não é restaurante, é terapia."],
  [5, "Pedi o smash e juro por tudo que é sagrado que eu vi Deus. O Léo me olhou nos olhos e disse “vai ser especial hoje” e foi. A carne tava tão suculenta que pingou no meu peito e eu não me importei. Já tô pensando em mudar pra Asa Sul só pra ficar perto. 10/10, recomendo pro meu ex também pra ele sofrer de inveja."],
  [4, "Comida boa pra caralho, mas o ar-condicionado tava tão forte que meu hambúrguer quase congelou no meio do caminho até a mesa. Ainda assim, valeu. O atendimento do menino alto de cabelo enrolado salvou. Quase perdi o dedo de frio, mas o sabor compensou."],
  [1, "Pedi um hambúrguer mal passado e veio um animal ainda vivo. Juro. A carne tava se mexendo. Eu gritei, a mesa do lado gritou, o garçom fingiu que não viu. As batatas estavam tão salgadas que meu sangue virou água do mar. Saí de lá com sede espiritual. A unidade do Guará é civilizada, essa da Asa Sul parece que foi aberta por alguém que odeia a humanidade."],
  [1, "Cheguei 21:40 e só me atenderam 22:30 porque o sistema “travou”. Quando o pedido chegou, o hambúrguer tava cru, a batata tava mole e o refrigerante tava quente. Perguntei pro garçom o que aconteceu e ele respondeu “é o clima de Brasília”. Meu amigo. Eu paguei 92 reais pra ouvir que o clima de Brasília frita hambúrguer. Nunca mais."],
  [1, "O atendimento é tão ruim que eu acho que eles treinam os funcionários pra odiar o cliente. Pedi um clássico com cheddar e veio um pão seco com uma carne que parecia ter sido esquecida no churrasco de 2019. Quando reclamei, a moça me olhou com pena e disse “é o que tem”. Eu quase pedi desculpa por existir. Experiência traumática."],
  [1, "Pedi pelo iFood. O entregador chegou, me entregou o saco e falou “boa sorte”. Abri e o hambúrguer tava com a carne crua e o queijo derretido em cima de uma folha de alface que parecia ter chorado. Liguei na loja e a pessoa do outro lado da linha só deu um suspiro longo e desligou. O iFood me reembolsou. A loja me deu trauma."],
  [5, "Mano eu entrei no Burguer da Praça e saí outra pessoa. O Léo me atendeu e eu juro que ele tem poderes. O hambúrguer tava tão bom que eu senti meus ancestrais dançando. As batatas estavam no nível “isso aqui muda destinos”. Já indiquei pra minha terapeuta. 100 estrelas não bastam."],
  [1, "Pior experiência gastronômica da minha vida desde aquele dia que eu comi sushi no posto de gasolina. O hambúrguer veio cru, a batata veio com gosto de tristeza e o atendimento veio com gosto de “não quero estar aqui”. Saí de lá questionando minhas escolhas de vida. A Asa Sul precisa de intervenção divina urgente."],
  [2, "A comida até que é boa quando chega. O problema é que o pedido parece fazer um intercâmbio antes de chegar na mesa. Demorou tanto que eu tive tempo de repensar meu casamento. Quando chegou, um dos lanches tava errado e o outro tava frio. A atendente pediu desculpas com tanta sinceridade que quase me fez perdoar. Quase."],
]

export const GOOGLE_SYNTHETIC_CATALOG: Record<string, unknown>[] = [
  { external_id: "google-sim-001", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: "Equipe muito atenciosa e ambiente agradável.", rating: 5, recommendation: null, author_label: "Cliente sintético A", author_external_id: null, published_at: "2026-01-10T14:30:00Z", received_at: "2026-01-10T14:35:00Z" },
  { external_id: "google-sim-002", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: "Ótimo atendimento, mas o tempo de espera poderia ser menor.", rating: 4, recommendation: null, author_label: "Cliente sintético B", author_external_id: null, published_at: "2026-02-11T16:20:00Z", received_at: "2026-02-11T16:25:00Z" },
  { external_id: "google-sim-003", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: null, rating: 3, recommendation: null, author_label: "Cliente sintético C", author_external_id: null, published_at: "2026-03-12T18:10:00Z", received_at: "2026-03-12T18:15:00Z" },
  { external_id: "google-sim-004", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: "O estabelecimento ainda não correspondeu ao que foi prometido.", rating: 1, recommendation: null, author_label: "Cliente sintético D", author_external_id: null, published_at: "2026-04-13T11:40:00Z", received_at: "2026-04-13T11:45:00Z" },
  { external_id: "google-sim-005", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: "Produto de qualidade e entrega dentro do prazo combinado.", rating: 5, recommendation: null, author_label: "Cliente sintético E", author_external_id: null, published_at: "2026-05-14T09:15:00Z", received_at: "2026-05-14T09:20:00Z" },
  { external_id: "google-sim-006", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: "A resolução demorou, mas a equipe explicou a situação.", rating: 2, recommendation: null, author_label: "Cliente sintético F", author_external_id: null, published_at: "2026-06-15T12:05:00Z", received_at: "2026-06-15T12:10:00Z" },
  { external_id: "google-sim-006", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: "A resolução demorou, mas a equipe explicou a situação.", rating: 2, recommendation: null, author_label: "Cliente sintético F", author_external_id: null, published_at: "2026-06-15T12:05:00Z", received_at: "2026-06-15T12:10:00Z" },
  ...USER_SUPPLIED_REVIEWS.map(([rating, text], offset) => {
    const index = offset + 1
    const day = String(index).padStart(2, "0")
    return {
      external_id: "google-sim-" + String(index + 6).padStart(3, "0"),
      channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001",
      text, rating, recommendation: null, author_label: "Cliente sintético " + day,
      author_external_id: null, published_at: "2026-07-" + day + "T12:00:00Z",
      received_at: "2026-07-" + day + "T12:05:00Z",
    }
  }),
]

function requiredString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ReviewContractError(`${name} is required`)
  }
  return value.trim()
}

function optionalString(value: unknown, name: string): string | null {
  if (value === null || value === undefined) return null
  if (typeof value !== "string") {
    throw new ReviewContractError(`${name} must be a string or null`)
  }
  return value.trim() || null
}

export function normalizeTimestamp(value: unknown, name = "timestamp"): string | null {
  if (value === null || value === undefined) return null
  if (typeof value !== "string" || value.trim() === "") {
    throw new ReviewContractError(`${name} must be a valid ISO-8601 timestamp`)
  }
  const text = value.trim()
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/i.test(text)) {
    throw new ReviewContractError(`${name} must include a timezone`)
  }
  const date = new Date(text)
  const day = new Date(text.slice(0, 10))
  if (isNaN(date.getTime()) || isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== text.slice(0, 10)) {
    throw new ReviewContractError(`${name} must be a valid ISO-8601 timestamp`)
  }
  const fraction = (text.match(/\.(\d+)/)?.[1] ?? "").padEnd(6, "0")
  return date.toISOString().slice(0, 19) + (fraction === "000000" ? "Z" : `.${fraction}Z`)
}

// PostgreSQL retains microseconds. Compare normalized UTC values at fixed precision.
function timeKey(utc: string): string {
  return utc.includes(".") ? utc : utc.replace("Z", ".000000Z")
}

export function normalizeReview(raw: Record<string, unknown>): NormalizedReview {
  const rawExternalId = raw.external_id ?? raw.external_review_id
  const externalId = requiredString(rawExternalId, "external_id")
  if (raw.channel !== "google" || raw.origin !== "synthetic" || raw.recommendation != null) {
    throw new ReviewContractError("expected synthetic Google review")
  }
  const rating = raw.rating ?? null
  if (rating !== null && (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5)) {
    throw new ReviewContractError("rating must be an integer from 1 to 5")
  }
  const receivedAt = normalizeTimestamp(raw.received_at, "received_at")
  if (receivedAt === null) throw new ReviewContractError("received_at is required")
  return {
    external_id: externalId,
    external_review_id: externalId,
    channel: "google",
    origin: "synthetic",
    text: optionalString(raw.text, "text"),
    rating,
    recommendation: null,
    author_label: optionalString(raw.author_label, "author_label"),
    author_external_id: optionalString(raw.author_external_id, "author_external_id"),
    commerce_id: optionalString(raw.commerce_id, "commerce_id"),
    published_at: normalizeTimestamp(raw.published_at, "published_at"),
    received_at: receivedAt,
  }
}

export function deduplicateReviews(reviews: Iterable<NormalizedReview>): NormalizedReview[] {
  const unique = new Map<string, NormalizedReview>()
  for (const review of reviews) {
    const key = JSON.stringify([review.commerce_id, review.channel, review.origin, review.external_id])
    const current = unique.get(key)
    if (!current || timeKey(review.received_at) > timeKey(current.received_at)) unique.set(key, review)
  }
  return [...unique.values()].sort((a, b) =>
    timeKey(a.received_at).localeCompare(timeKey(b.received_at)) || a.external_id.localeCompare(b.external_id)
  )
}

export function fetch_new_reviews(
  connection: ReviewConnection,
  sinceCursorOrOptions: string | FetchOptions | null = null,
  pageSizeArg: number | null = null,
  scenarioArg: string | null = null,
  catalog: Record<string, unknown>[] = GOOGLE_SYNTHETIC_CATALOG,
): ReviewPage {
  if (!connection || typeof connection !== "object") throw new ReviewContractError("connection is required")
  requiredString(connection.commerce_id, "commerce_id")
  if (connection.external_account_id !== "account-synthetic-google") throw new InsufficientScopeError()
  if (connection.access_token === "expired") throw new TokenExpiredError()
  if (connection.access_token !== "valid-synthetic-token") throw new InvalidTokenError()

  if (connection.mode !== "simulated") throw new ReviewContractError("invalid mode")
  const options: FetchOptions = typeof sinceCursorOrOptions === "string" || sinceCursorOrOptions === null
    ? { since_cursor: sinceCursorOrOptions, page_size: pageSizeArg, scenario: scenarioArg }
    : sinceCursorOrOptions
  const scenario = options.scenario ?? "success"
  if (scenario === "token_expired") throw new TokenExpiredError()
  if (scenario === "rate_limited") throw new RateLimitedError()
  if (scenario === "invalid_token") throw new InvalidTokenError("simulated Google token is invalid")
  if (scenario === "insufficient_scope") throw new InsufficientScopeError("simulated Google scope is insufficient")
  if (scenario === "timeout") throw new ReviewFetchTimeoutError("simulated Google fetch timed out")
  if (scenario !== "success") throw new ReviewContractError("unknown scenario")

  const connectedAt = normalizeTimestamp(connection.connected_at, "connected_at")
  if (!connectedAt) throw new ReviewContractError("connected_at is required")
  const pageSize = options.page_size ?? null
  if (pageSize !== null && (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100)) {
    throw new ReviewContractError("page_size must be between 1 and 100")
  }
  const cursor = options.since_cursor ?? null
  if (cursor !== null && typeof cursor !== "string") throw new ReviewContractError("invalid cursor")
  // Opaque position by reception time and ID. Also accept an initial ISO watermark.
  const position = cursor?.match(/^google:(google-sim-\d+):(.+)$/)
  const since = normalizeTimestamp(position?.[2] ?? cursor, "since_cursor")
  const candidates = catalog.map(normalizeReview).filter((review) => {
    if (review.commerce_id !== connection.commerce_id) throw new ReviewContractError("commerce mismatch")
    if (timeKey(review.published_at ?? review.received_at) <= timeKey(connectedAt)) return false
    if (!since) return true
    const order = timeKey(review.received_at).localeCompare(timeKey(since))
    return order > 0 || (order === 0 && !!position && review.external_id.localeCompare(position[1]) > 0)
  })
  const reviews = deduplicateReviews(candidates).slice(0, pageSize ?? undefined)
  const last = reviews.at(-1)
  return { reviews, next_cursor: last ? `google:${last.external_id}:${last.received_at}` : cursor }
}

const simulated = { origin: "synthetic", mode: "simulated" }

function errorResponse(error: unknown): Response {
  const failure = (code: string, status: number) => Response.json({ ...simulated, error_code: code, synchronized: false }, { status })
  if (error instanceof InvalidTokenError) return failure("invalid_token", 401)
  if (error instanceof TokenExpiredError) return failure("token_expired", 401)
  if (error instanceof InsufficientScopeError) return failure("insufficient_scope", 403)
  if (error instanceof RateLimitedError) return failure("rate_limited", 429)
  if (error instanceof ReviewFetchTimeoutError) return failure("timeout", 504)
  if (error instanceof ReviewContractError || error instanceof SyntaxError) return failure("invalid_request", 400)
  return failure("internal_error", 500)
}

// D-008: HTTP serves one fixed demo. Product access requires a server-side membership check.
const demo = {
  commerce_id: "commerce-synthetic-001",
  external_account_id: "account-synthetic-google",
  connected_at: "2026-02-11T16:20:00Z",
  mode: "simulated",
} as const

// Fault injection is only available to local tests, never selected by the HTTP payload.
export function createHandler(allowTestScenarios = false) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") {
      return new Response(null, { status: 405, headers: { Allow: "POST" } })
    }
    try {
      const body = await request.json()
      const connection = body?.connection
      const allowed = ["connection", "page_size", "since_cursor"]
      if (allowTestScenarios) allowed.push("scenario")
      if (connection?.mode !== demo.mode ||
          Object.keys(body).some(key => !allowed.includes(key)) ||
          Object.keys(connection).some(key => !["mode", "access_token"].includes(key))) {
        throw new ReviewContractError("invalid request")
      }
      const page = fetch_new_reviews({ ...demo, access_token: connection.access_token }, {
        since_cursor: body.since_cursor, page_size: body.page_size, scenario: body.scenario,
      })
      return Response.json({ ...simulated, ...page, synchronized: true })
    } catch (error) {
      return errorResponse(error)
    }
  }
}

export default { fetch: createHandler() }
