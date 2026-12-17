from collections.abc import Iterator, Mapping
from dataclasses import dataclass
from typing import Any, Literal

from app.domain.review_contract import (
    InsufficientScopeError,
    InvalidTokenError,
    ReplyPublishExpiredAuthorizationError,
    ReplyPublishForbiddenError,
    ReplyPublishRateLimitedError,
    ReplyPublishServerError,
    ReplyPublishTimeoutError,
    ReplyPublishWrongReviewError,
    ReviewConnection,
    ReviewContractError,
    ReviewFetchTimeoutError,
    ReviewPage,
)


from app.adapters.synthetic_reviews import SyntheticReviewsAdapter


GOOGLE_SYNTHETIC_CATALOG: tuple[dict[str, Any], ...] = (
    {
        "external_id": "google-sim-001",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Equipe muito atenciosa e ambiente agradável.",
        "rating": 5,
        "recommendation": None,
        "author_label": "Cliente sintético A",
        "author_external_id": None,
        "published_at": "2026-01-10T14:30:00Z",
        "received_at": "2026-01-10T14:35:00Z",
    },
    {
        "external_id": "google-sim-002",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Ótimo atendimento, mas o tempo de espera poderia ser menor.",
        "rating": 4,
        "recommendation": None,
        "author_label": "Cliente sintético B",
        "author_external_id": None,
        "published_at": "2026-02-11T16:20:00Z",
        "received_at": "2026-02-11T16:25:00Z",
    },
    {
        "external_id": "google-sim-003",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": None,
        "rating": 3,
        "recommendation": None,
        "author_label": "Cliente sintético C",
        "author_external_id": None,
        "published_at": "2026-03-12T18:10:00Z",
        "received_at": "2026-03-12T18:15:00Z",
    },
    {
        "external_id": "google-sim-004",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "O estabelecimento ainda não correspondeu ao que foi prometido.",
        "rating": 1,
        "recommendation": None,
        "author_label": "Cliente sintético D",
        "author_external_id": None,
        "published_at": "2026-04-13T11:40:00Z",
        "received_at": "2026-04-13T11:45:00Z",
    },
    {
        "external_id": "google-sim-005",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Produto de qualidade e entrega dentro do prazo combinado.",
        "rating": 5,
        "recommendation": None,
        "author_label": "Cliente sintético E",
        "author_external_id": None,
        "published_at": "2026-05-14T09:15:00Z",
        "received_at": "2026-05-14T09:20:00Z",
    },
    {
        "external_id": "google-sim-006",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "A resolução demorou, mas a equipe explicou a situação.",
        "rating": 2,
        "recommendation": None,
        "author_label": "Cliente sintético F",
        "author_external_id": None,
        "published_at": "2026-06-15T12:05:00Z",
        "received_at": "2026-06-15T12:10:00Z",
    },
    # Duplicata deliberada para provar a deduplicação estável.
    {
        "external_id": "google-sim-006",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "A resolução demorou, mas a equipe explicou a situação.",
        "rating": 2,
        "recommendation": None,
        "author_label": "Cliente sintético F",
        "author_external_id": None,
        "published_at": "2026-06-15T12:05:00Z",
        "received_at": "2026-06-15T12:10:00Z",
    },
)

# D-008: user-supplied fictionalized reviews; stable dates and IDs are demo data.
_USER_SUPPLIED_REVIEWS: tuple[tuple[int, str], ...] = (
    (5, "Pedi o Burguer da Praça Bacon e o clássico com cheddar. Os dois vieram no ponto certinho, carne suculenta, pão macio. O Léo me atendeu de novo e juro que esse menino é um sol em forma de humano. Atendimento rápido, sorridente e ainda me deu uma dica de molho que salvou o pedido. Voltei pela terceira vez e não me arrependo. Asa Sul tá arrasando!"),
    (5, "Genteeeeee que hambúrguer é esse??? Pedi o Smash com onion e veio perfeito, crocante por fora e suculento por dentro. A promoção de terça em dobro é um presente dos deuses. Atendente super gente boa, ambiente limpo. Já tô planejando a próxima visita. Recomendo de olhos fechados!"),
    (5, "Fui com a família e todo mundo saiu satisfeito. As crianças amaram o kids e eu e meu marido ficamos no clássico com bacon. Porção de batata generosa e bem temperada. Serviço rápido mesmo num sábado lotado. Parabéns pra equipe da Asa Sul, estão de parabéns de verdade."),
    (4, "Comida excelente, hambúrguer no ponto e batata crocante. Único ponto negativo foi a demora um pouco maior que o normal (quase 40 minutos). Mas o atendente veio na mesa, pediu desculpas e ofereceu um refrigerante. Isso pesou positivo. Voltaria sim."),
    (3, "O hambúrguer em si é bom, tempero ok, carne de qualidade. Mas o atendimento deixa a desejar. Pedimos e o garçom sumiu, tivemos que chamar duas vezes pra pedir a conta. Ambiente barulhento demais também. Comida salva, mas a experiência geral fica no médio."),
    (2, "Chegamos 21h e só recebemos o pedido quase 22h. Quando chegou, um dos hambúrgueres veio com o queijo derretido demais e o pão todo molenga. A batata estava fria. A atendente foi educada e trocou o pedido, mas a demora estragou a noite. Comida até que é boa quando chega certa, mas a organização da cozinha precisa melhorar."),
    (2, "Pedi delivery pelo app. Hambúrguer veio morninho e as batatas empapadas. Embalagem ok, mas o sabor não estava no mesmo nível das outras vezes que comi no local. Demorou quase 1h pra chegar sendo que moro perto. Fiquei decepcionado."),
    (1, "Inacreditável. Pedi um hambúrguer mal passado e veio literalmente cru no meio. Duas carnes e as duas com sangue ainda. Batata excessivamente salgada a ponto de ser quase incomível. Paguei quase 80 reais nisso. Já comi em outras unidades e nunca tive problema, mas essa da Asa Sul parece que tá de brincadeira com a comida do cliente. Vergonha."),
    (1, "Pior experiência que tive em hamburgueria em Brasília. Sistema de pedido parece feito de qualquer jeito, os garçons ficam andando de um lado pro outro sem saber quem pediu o quê. Um pedido veio errado, outro demorou 50 minutos. Comida mediana e não justifica o caos. Saí estressado e com fome ainda. Não volto."),
    (1, "Pedi pelo iFood e recebi um hambúrguer com a carne completamente crua. Liguei na loja e ninguém me deu retorno dentro do prazo do iFood. A unidade do Guará é ótima, mas a da Asa Sul parece abandonada. Reembolso veio do iFood, da loja zero satisfação. Triste demais."),
    (1, "Atendimento de outro planeta… de tão ruim. Ficamos 25 minutos esperando alguém aparecer na mesa. Quando o pedido chegou, estava incompleto e frio. Reclamamos e a resposta foi um “já já resolvemos” que nunca veio. Comida nem chegou a ser o problema principal, o despreparo da equipe é gritante."),
    (5, "Manooo que delícia kkkkk o smash tava no capricho total, carne no ponto certinho e o molho da casa é viciante. O Léo atendeu a gente e foi super simpático, riu das nossas piadas e ainda deu um upgrade no pedido. Ambiente massa, recomendo demais bbs. Já quero voltar amanhã jkkkk"),
    (1, "Gente do céu… pedi o hambúrguer e veio cru. Tipo, cru de verdade, ainda sangrando. Batata salgada que nem água do mar. Paguei caro pra isso. A loja nem se deu ao trabalho de responder a reclamação. Decepção total, não indico pra ninguém."),
    (5, "Gente eu quase chorei. O hambúrguer tava tão bom que eu senti meu coração bater no ritmo do Léo servindo. A carne tava no ponto de “isso aqui vai me salvar da depressão”. As batatas estavam crocantes igual minha autoestima depois de comer. Voltei pra casa e sonhei com o molho da casa. Burguer da Praça Asa Sul não é restaurante, é terapia."),
    (5, "Pedi o smash e juro por tudo que é sagrado que eu vi Deus. O Léo me olhou nos olhos e disse “vai ser especial hoje” e foi. A carne tava tão suculenta que pingou no meu peito e eu não me importei. Já tô pensando em mudar pra Asa Sul só pra ficar perto. 10/10, recomendo pro meu ex também pra ele sofrer de inveja."),
    (4, "Comida boa pra caralho, mas o ar-condicionado tava tão forte que meu hambúrguer quase congelou no meio do caminho até a mesa. Ainda assim, valeu. O atendimento do menino alto de cabelo enrolado salvou. Quase perdi o dedo de frio, mas o sabor compensou."),
    (1, "Pedi um hambúrguer mal passado e veio um animal ainda vivo. Juro. A carne tava se mexendo. Eu gritei, a mesa do lado gritou, o garçom fingiu que não viu. As batatas estavam tão salgadas que meu sangue virou água do mar. Saí de lá com sede espiritual. A unidade do Guará é civilizada, essa da Asa Sul parece que foi aberta por alguém que odeia a humanidade."),
    (1, "Cheguei 21:40 e só me atenderam 22:30 porque o sistema “travou”. Quando o pedido chegou, o hambúrguer tava cru, a batata tava mole e o refrigerante tava quente. Perguntei pro garçom o que aconteceu e ele respondeu “é o clima de Brasília”. Meu amigo. Eu paguei 92 reais pra ouvir que o clima de Brasília frita hambúrguer. Nunca mais."),
    (1, "O atendimento é tão ruim que eu acho que eles treinam os funcionários pra odiar o cliente. Pedi um clássico com cheddar e veio um pão seco com uma carne que parecia ter sido esquecida no churrasco de 2019. Quando reclamei, a moça me olhou com pena e disse “é o que tem”. Eu quase pedi desculpa por existir. Experiência traumática."),
    (1, "Pedi pelo iFood. O entregador chegou, me entregou o saco e falou “boa sorte”. Abri e o hambúrguer tava com a carne crua e o queijo derretido em cima de uma folha de alface que parecia ter chorado. Liguei na loja e a pessoa do outro lado da linha só deu um suspiro longo e desligou. O iFood me reembolsou. A loja me deu trauma."),
    (5, "Mano eu entrei no Burguer da Praça e saí outra pessoa. O Léo me atendeu e eu juro que ele tem poderes. O hambúrguer tava tão bom que eu senti meus ancestrais dançando. As batatas estavam no nível “isso aqui muda destinos”. Já indiquei pra minha terapeuta. 100 estrelas não bastam."),
    (1, "Pior experiência gastronômica da minha vida desde aquele dia que eu comi sushi no posto de gasolina. O hambúrguer veio cru, a batata veio com gosto de tristeza e o atendimento veio com gosto de “não quero estar aqui”. Saí de lá questionando minhas escolhas de vida. A Asa Sul precisa de intervenção divina urgente."),
    (2, "A comida até que é boa quando chega. O problema é que o pedido parece fazer um intercâmbio antes de chegar na mesa. Demorou tanto que eu tive tempo de repensar meu casamento. Quando chegou, um dos lanches tava errado e o outro tava frio. A atendente pediu desculpas com tanta sinceridade que quase me fez perdoar. Quase."),
)

GOOGLE_SYNTHETIC_CATALOG += tuple(
    {
        "external_id": f"google-sim-{index + 6:03d}",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": text,
        "rating": rating,
        "recommendation": None,
        "author_label": f"Cliente sintético {index:02d}",
        "author_external_id": None,
        "published_at": f"2026-07-{index:02d}T12:00:00Z",
        "received_at": f"2026-07-{index:02d}T12:05:00Z",
    }
    for index, (rating, text) in enumerate(_USER_SUPPLIED_REVIEWS, start=1)
)


SyntheticReplyState = Literal[
    "published",
    "temporary_failure",
    "uncertain_result",
    "expired_authorization",
]


class GoogleSyntheticTimeoutError(ReplyPublishTimeoutError, ReviewFetchTimeoutError):
    pass


class GoogleSyntheticExpiredAuthorizationError(ReplyPublishExpiredAuthorizationError):
    pass


class GoogleSyntheticWrongReviewError(ReplyPublishWrongReviewError):
    pass


class GoogleSyntheticForbiddenError(ReplyPublishForbiddenError):
    pass


class GoogleSyntheticRateLimitedError(ReplyPublishRateLimitedError):
    pass


class GoogleSyntheticServerError(ReplyPublishServerError):
    pass


@dataclass(frozen=True)
class GoogleSyntheticReply(Mapping[str, Any]):
    reply_id: str
    review_external_id: str
    text: str
    state: SyntheticReplyState
    origin: Literal["synthetic"]
    simulated: bool
    external_reply_id: str | None

    @property
    def status(self) -> SyntheticReplyState:
        return self.state

    def to_dict(self) -> dict[str, Any]:
        return {
            "reply_id": self.reply_id,
            "review_external_id": self.review_external_id,
            "text": self.text,
            "state": self.state,
            "origin": self.origin,
            "simulated": self.simulated,
            "external_reply_id": self.external_reply_id,
        }

    def __getitem__(self, key: str) -> Any:
        return self.to_dict()[key]

    def __iter__(self) -> Iterator[str]:
        return iter(self.to_dict())

    def __len__(self) -> int:
        return len(self.to_dict())


class GoogleSyntheticAdapter:
    """Deterministic Google simulator; never performs network or external publication."""

    def __init__(self, scenario: str | None = None) -> None:
        self._reviews = SyntheticReviewsAdapter()
        self._replies: dict[str, GoogleSyntheticReply] = {}
        self._pending_scenarios: dict[str, str] = {}
        self._reply_commerce: dict[str, str] = {}
        self._google_replies: dict[str, dict[str, str] | None] = {}
        self._scenario = scenario

    def fetch_new_reviews(
        self,
        connection: ReviewConnection,
        since_cursor: str | None = None,
        page_size: int | None = None,
        scenario: str | None = None,
    ) -> ReviewPage:
        if not isinstance(connection, ReviewConnection):
            raise ReviewContractError("connection is required")

        normalized_scenario = scenario if scenario is not None else self._scenario
        if normalized_scenario is not None:
            if not isinstance(normalized_scenario, str):
                raise ReviewContractError("scenario is invalid")
            normalized_scenario = normalized_scenario.strip().lower()
            fetch_scenarios = {
                "invalid_token",
                "insufficient_scope",
                "timeout",
                "success",
            }
            if normalized_scenario not in fetch_scenarios:
                raise ReviewContractError("scenario is unknown")
            if normalized_scenario == "invalid_token":
                raise InvalidTokenError("simulated Google token is invalid")
            if normalized_scenario == "insufficient_scope":
                raise InsufficientScopeError("simulated Google scope is insufficient")
            if normalized_scenario == "timeout":
                raise GoogleSyntheticTimeoutError("simulated Google fetch timed out")

        if page_size is not None:
            if isinstance(page_size, bool) or not isinstance(page_size, int):
                raise ReviewContractError("page_size must be a positive integer")
            if page_size < 1:
                raise ReviewContractError("page_size must be a positive integer")

        if isinstance(since_cursor, str) and since_cursor.startswith("page:"):
            if page_size is None:
                raise ReviewContractError("page cursor requires page_size")
            cursor_rest = since_cursor[len("page:"):]
            start_text, separator, base_since_cursor = cursor_rest.partition(":")
            if not start_text:
                raise ReviewContractError("since_cursor is invalid")
            try:
                start = int(start_text)
            except ValueError as exc:
                raise ReviewContractError("since_cursor is invalid") from exc
            if start < 0:
                raise ReviewContractError("since_cursor is invalid")
            if separator:
                base_since_cursor = base_since_cursor or None
            else:
                base_since_cursor = None
        else:
            start = 0
            base_since_cursor = since_cursor

        page = self._reviews.fetch_new_reviews(
            connection=connection,
            catalog=GOOGLE_SYNTHETIC_CATALOG,
            since_cursor=base_since_cursor,
        )

        if page_size is None:
            return page

        end = start + page_size
        selected = page.reviews[start:end]
        if end < len(page.reviews):
            if base_since_cursor is not None:
                next_cursor = f"page:{end}:{base_since_cursor}"
            else:
                next_cursor = f"page:{end}"
        else:
            next_cursor = page.next_cursor

        return ReviewPage(reviews=selected, next_cursor=next_cursor)

    def publish_reply(
        self,
        connection: ReviewConnection,
        review_external_id: str,
        text: str,
        scenario: str | None = None,
    ) -> GoogleSyntheticReply:
        if not isinstance(connection, ReviewConnection):
            raise ReviewContractError("connection is required")
        if not connection.commerce_id or not connection.external_account_id:
            raise ReviewContractError("connection fields are required")
        if not isinstance(review_external_id, str) or not review_external_id.strip():
            raise GoogleSyntheticWrongReviewError("review_external_id is required")
        if not isinstance(text, str) or not text.strip():
            raise ReviewContractError("text is required")

        known_review = next(
            (
                raw
                for raw in GOOGLE_SYNTHETIC_CATALOG
                if raw["external_id"] == review_external_id
            ),
            None,
        )
        if known_review is None:
            raise GoogleSyntheticWrongReviewError(
                "review_external_id does not belong to the synthetic catalog"
            )
        if connection.commerce_id != known_review["commerce_id"]:
            raise GoogleSyntheticWrongReviewError(
                "review_external_id does not belong to the connection commerce"
            )

        normalized_scenario = scenario if scenario is not None else self._scenario
        if normalized_scenario is None:
            normalized_scenario = "success"
        if not isinstance(normalized_scenario, str):
            raise ReviewContractError("scenario is invalid")
        normalized_scenario = normalized_scenario.strip().lower()

        publish_scenarios = {
            "success",
            "timeout",
            "timeout_landed",
            "timeout_lost",
            "uncertain",
            "expired_authorization",
            "wrong_review",
            "forbidden",
            "rate_limited",
            "server_error",
        }
        if normalized_scenario not in publish_scenarios:
            raise ReviewContractError("scenario is unknown")

        reply_id = f"google-simulated-reply-{review_external_id}"
        reply_text = text.strip()
        self._pending_scenarios[reply_id] = normalized_scenario
        self._reply_commerce[reply_id] = connection.commerce_id

        if normalized_scenario == "expired_authorization":
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=reply_text,
                state="expired_authorization",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            self._google_replies[reply_id] = None
            raise GoogleSyntheticExpiredAuthorizationError(
                "simulated Google authorization is expired"
            )

        if normalized_scenario == "wrong_review":
            raise GoogleSyntheticWrongReviewError(
                "simulated reply cannot be assigned to this review"
            )

        if normalized_scenario == "forbidden":
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=reply_text,
                state="temporary_failure",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            self._google_replies[reply_id] = None
            raise GoogleSyntheticForbiddenError("simulated Google returned 403")

        if normalized_scenario == "rate_limited":
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=reply_text,
                state="temporary_failure",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            self._google_replies[reply_id] = None
            raise GoogleSyntheticRateLimitedError("simulated Google returned 429")

        if normalized_scenario == "server_error":
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=reply_text,
                state="temporary_failure",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            self._google_replies[reply_id] = None
            raise GoogleSyntheticServerError("simulated Google returned 5xx")

        if normalized_scenario == "uncertain":
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=reply_text,
                state="uncertain_result",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            self._google_replies[reply_id] = None
            return reply

        if normalized_scenario in ("timeout", "timeout_landed", "timeout_lost"):
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=reply_text,
                state="uncertain_result",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            if normalized_scenario == "timeout_landed":
                self._google_replies[reply_id] = {
                    "review_external_id": review_external_id,
                    "text": reply_text,
                }
            else:
                self._google_replies[reply_id] = None
            raise GoogleSyntheticTimeoutError(
                "simulated Google publish timed out"
            )

        reply = GoogleSyntheticReply(
            reply_id=reply_id,
            review_external_id=review_external_id,
            text=reply_text,
            state="published",
            origin="synthetic",
            simulated=True,
            external_reply_id=f"google-simulated-external-{review_external_id}",
        )
        self._replies[reply_id] = reply
        self._google_replies[reply_id] = {
            "review_external_id": review_external_id,
            "text": reply_text,
        }
        return reply

    def get_reply(
        self,
        connection: ReviewConnection,
        reply_id: str | GoogleSyntheticReply,
    ) -> GoogleSyntheticReply:
        if not isinstance(connection, ReviewConnection):
            raise ReviewContractError("connection is required")
        if isinstance(reply_id, GoogleSyntheticReply):
            reply_id = reply_id.reply_id
        if not isinstance(reply_id, str) or not reply_id.strip():
            raise ReviewContractError("reply_id is required")

        reply = self._replies.get(reply_id)
        if reply is None:
            raise ReviewContractError("simulated reply was not found")
        if self._reply_commerce.get(reply_id) != connection.commerce_id:
            raise GoogleSyntheticWrongReviewError(
                "reply does not belong to the connection commerce"
            )
        return reply

    def reconcile_reply(
        self,
        connection: ReviewConnection,
        reply_id: str | GoogleSyntheticReply,
    ) -> GoogleSyntheticReply:
        reply = self.get_reply(connection, reply_id)
        scenario = self._pending_scenarios.get(reply.reply_id)

        if reply.state in ("published", "expired_authorization", "temporary_failure"):
            return reply

        if reply.state == "uncertain_result":
            google_reply = self._google_replies.get(reply.reply_id)
            if (
                scenario == "timeout_landed"
                and google_reply is not None
                and google_reply["review_external_id"] == reply.review_external_id
                and google_reply["text"] == reply.text
            ):
                reconciled = GoogleSyntheticReply(
                    reply_id=reply.reply_id,
                    review_external_id=reply.review_external_id,
                    text=reply.text,
                    state="published",
                    origin="synthetic",
                    simulated=True,
                    external_reply_id=(
                        f"google-simulated-external-{reply.review_external_id}"
                    ),
                )
                self._replies[reply.reply_id] = reconciled
                return reconciled
        return reply

    reconcile = reconcile_reply


GoogleSyntheticReviewsAdapter = GoogleSyntheticAdapter
SyntheticGoogleAdapter = GoogleSyntheticAdapter
