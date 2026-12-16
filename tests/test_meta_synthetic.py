import pytest

from app.adapters.meta_synthetic import (
    CONTRACT_VERSION,
    META_SYNTHETIC_CATALOG,
    MetaAuthorization,
    MetaExpiredAuthorizationError,
    MetaInsufficientScopeError,
    MetaInvalidAuthorizationError,
    MetaNotFoundError,
    MetaRateLimitError,
    MetaReviewAdapterV1,
    MetaSyntheticAdapter,
    MetaTimeoutError,
    MetaTransientError,
    create_meta_adapter,
    meta_adapter_config_from_env,
)
from app.domain.review_contract import ReviewConflictError, ReviewContractError


def authorization(**changes):
    values = {
        "commerce_id": "commerce-synthetic-001",
        "page_id": "page-synthetic",
        "access_token": "synthetic-token",
        "scopes": ("pages_read_user_content", "pages_manage_engagement"),
    }
    values.update(changes)
    return MetaAuthorization(**values)


def assert_meta_v1_contract(adapter: MetaReviewAdapterV1, auth: MetaAuthorization):
    """Reusable contract scenario for any future implementation of MetaReviewAdapterV1."""
    page = adapter.fetch_new_reviews(auth, page_size=2)
    assert page.reviews
    assert all(review.channel == "facebook" for review in page.reviews)
    assert all(review.origin == "synthetic" for review in page.reviews)

    reply = adapter.publish_reply(
        auth,
        "meta-fb-positive-001",
        "Resposta sintetica de contrato.",
        "contract-smoke-key",
    )
    assert reply.origin == "synthetic"
    assert reply.externally_published is False
    assert adapter.get_reply(reply.reply_id, auth) == reply


def test_meta_adapter_implements_versioned_reusable_port():
    adapter = MetaSyntheticAdapter()
    assert CONTRACT_VERSION == "1.0"
    assert isinstance(adapter, MetaReviewAdapterV1)
    assert_meta_v1_contract(adapter, authorization())


def test_meta_catalog_is_deterministic_and_contains_required_shapes():
    adapter = MetaSyntheticAdapter()
    first = adapter.fetch_new_reviews(authorization())
    second = adapter.fetch_new_reviews(authorization())

    assert first == second
    assert {review.recommendation for review in first.reviews} == {"positive", "negative"}
    assert any(item["text"] is None for item in META_SYNTHETIC_CATALOG)
    assert len(META_SYNTHETIC_CATALOG) == 6
    assert all(
        "sintetico" in item["author_label"].lower()
        for item in META_SYNTHETIC_CATALOG
        if item["author_label"] is not None
    )


def test_meta_catalog_deduplicates_and_uses_stable_cursor_with_ties_and_late_items():
    base = dict(META_SYNTHETIC_CATALOG[0])
    tied = dict(base, external_id="meta-fb-tied", received_at=base["received_at"])
    late = dict(base, external_id="meta-fb-late", received_at="2026-05-10T14:35:00.500000Z")
    catalog = [late, tied, base, dict(base)]
    adapter = MetaSyntheticAdapter(catalog)

    first = adapter.fetch_new_reviews(authorization(), page_size=1)
    second = adapter.fetch_new_reviews(authorization(), since_cursor=first.next_cursor, page_size=1)
    third = adapter.fetch_new_reviews(authorization(), since_cursor=second.next_cursor, page_size=1)
    exhausted = adapter.fetch_new_reviews(authorization(), since_cursor=third.next_cursor, page_size=1)

    ids = [review.external_id for page in (first, second, third, exhausted) for review in page.reviews]
    assert ids == ["meta-fb-positive-001", "meta-fb-tied", "meta-fb-late"]
    assert third.next_cursor is not None
    assert exhausted.reviews == []
    assert exhausted.next_cursor == third.next_cursor


@pytest.mark.parametrize(
    ("auth", "error", "operation"),
    [
        (authorization(access_token="invalid"), MetaInvalidAuthorizationError, "fetch"),
        (authorization(access_token="expired"), MetaExpiredAuthorizationError, "fetch"),
        (authorization(scopes=("pages_read_user_content",)), MetaInsufficientScopeError, "publish"),
        (authorization(access_token=None), MetaInvalidAuthorizationError, "fetch"),
        (authorization(scopes=None), ReviewContractError, "fetch"),
    ],
)
def test_meta_typed_authorization_failures(auth, error, operation):
    with pytest.raises(error):
        if operation == "fetch":
            MetaSyntheticAdapter().fetch_new_reviews(auth)
        else:
            MetaSyntheticAdapter().publish_reply(
                auth, "meta-fb-positive-001", "Resposta.", "missing-write-scope"
            )


def test_meta_read_requires_read_scope_but_not_write_scope():
    read_only = authorization(scopes=("pages_read_user_content",))
    page = MetaSyntheticAdapter().fetch_new_reviews(read_only)
    assert page.reviews
    with pytest.raises(MetaInsufficientScopeError):
        MetaSyntheticAdapter().publish_reply(
            read_only, "meta-fb-positive-001", "Resposta.", "read-only-key"
        )


@pytest.mark.parametrize("cursor", ["garbage", "***", "eyJ4IjoxfQ"])
def test_meta_pagination_cursor_rejects_malformed_values(cursor):
    with pytest.raises(ReviewContractError, match="cursor"):
        MetaSyntheticAdapter().fetch_new_reviews(authorization(), since_cursor=cursor)


@pytest.mark.parametrize("page_size", [0, -1, "2", True, None])
def test_meta_pagination_rejects_invalid_page_size(page_size):
    with pytest.raises(ReviewContractError):
        MetaSyntheticAdapter().fetch_new_reviews(authorization(), page_size=page_size)


def test_meta_invalid_or_cross_commerce_catalog_is_rejected():
    assert MetaSyntheticAdapter().fetch_new_reviews(
        authorization(commerce_id="commerce-B")
    ).reviews == []
    with pytest.raises(ReviewContractError):
        MetaSyntheticAdapter().publish_reply(
            authorization(), "not-in-catalog", "Resposta.", "unknown-review-key"
        )


def test_idempotency_is_scoped_and_conflicts_on_changed_request():
    catalog = list(META_SYNTHETIC_CATALOG) + [
        dict(review, commerce_id="commerce-B") for review in META_SYNTHETIC_CATALOG
    ]
    adapter = MetaSyntheticAdapter(catalog)
    auth_a = authorization()
    original = adapter.publish_reply(
        auth_a, "meta-fb-positive-001", "Obrigado.", "shared-key"
    )
    assert adapter.publish_reply(
        auth_a, "meta-fb-positive-001", "Obrigado.", "shared-key"
    ) == original

    with pytest.raises(ReviewConflictError):
        adapter.publish_reply(
            auth_a, "meta-fb-negative-002", "Outro texto.", "shared-key"
        )

    auth_b = authorization(commerce_id="commerce-B", page_id="page-B")
    reply_b = adapter.publish_reply(
        auth_b, "meta-fb-positive-001", "Resposta B.", "shared-key"
    )
    assert reply_b.reply_id != original.reply_id


def test_reply_lookup_enforces_commerce_and_page_isolation():
    adapter = MetaSyntheticAdapter()
    reply = adapter.publish_reply(
        authorization(), "meta-fb-positive-001", "Resposta.", "isolation-key"
    )
    with pytest.raises(MetaNotFoundError):
        adapter.get_reply(reply.reply_id, authorization(commerce_id="commerce-B"))
    with pytest.raises(MetaNotFoundError):
        adapter.get_reply(reply.reply_id, authorization(page_id="other-page"))


@pytest.mark.parametrize("outcome", ["timeout_after_write", "timeout_before_write"])
def test_timeout_persists_reconciliation_state_and_prevents_replay(outcome):
    adapter = MetaSyntheticAdapter(publication_outcomes={"timeout-key": outcome})
    with pytest.raises(MetaTimeoutError) as raised:
        adapter.publish_reply(
            authorization(), "meta-fb-positive-001", "Resposta.", "timeout-key"
        )
    reply_id = raised.value.reply_id
    assert reply_id is not None
    pending = adapter.get_reply(reply_id, authorization())
    assert pending.publication_state == "reconciliation_needed"
    assert pending.origin == "synthetic"
    assert pending.externally_published is False
    with pytest.raises(MetaTimeoutError, match="reconciliation"):
        adapter.publish_reply(
            authorization(), "meta-fb-positive-001", "Resposta.", "timeout-key"
        )

    resolved = adapter.reconcile_reply(reply_id, authorization(), confirmed=True)
    assert resolved.publication_state == "synthetic"
    assert resolved.origin == "synthetic"
    assert resolved.externally_published is False
    assert resolved.confirmed_at is not None


def test_reconciliation_can_resolve_as_not_published_without_external_claim():
    adapter = MetaSyntheticAdapter(publication_outcomes={"uncertain-key": "uncertain"})
    pending = adapter.publish_reply(
        authorization(), "meta-fb-positive-001", "Resposta.", "uncertain-key"
    )
    resolved = adapter.reconcile_reply(pending.reply_id, authorization(), confirmed=False)
    assert resolved.publication_state == "failed"
    assert resolved.origin == "synthetic"
    assert resolved.externally_published is False


@pytest.mark.parametrize(
    "outcome", ["confirmed", "uncertain", "timeout_after_write", "timeout_before_write"]
)
def test_no_synthetic_publication_path_claims_external_publication(outcome):
    adapter = MetaSyntheticAdapter(publication_outcomes={"property-key": outcome})
    try:
        reply = adapter.publish_reply(
            authorization(), "meta-fb-positive-001", "Resposta.", "property-key"
        )
    except MetaTimeoutError as timeout:
        assert timeout.reply_id is not None
        reply = adapter.get_reply(timeout.reply_id, authorization())

    if reply.publication_state in ("uncertain", "reconciliation_needed"):
        reply = adapter.reconcile_reply(
            reply.reply_id, authorization(), confirmed=outcome != "timeout_before_write"
        )
    assert reply.origin == "synthetic"
    assert reply.externally_published is False


def test_provider_failures_are_typed_for_429_and_5xx():
    with pytest.raises(MetaRateLimitError):
        MetaSyntheticAdapter(operation_failures={"fetch": "rate_limit"}).fetch_new_reviews(
            authorization()
        )
    with pytest.raises(MetaTransientError):
        MetaSyntheticAdapter(operation_failures={"publish": "server_error"}).publish_reply(
            authorization(), "meta-fb-positive-001", "Resposta.", "server-error-key"
        )


def test_token_is_hidden_from_authorization_and_provider_config_repr():
    auth = authorization(access_token="secret-token-value")
    assert "secret-token-value" not in repr(auth)
    config = meta_adapter_config_from_env(
        {"MESA10_META_PROVIDER": "real", "MESA10_META_ACCESS_TOKEN": "secret-token-value"}
    )
    assert "secret-token-value" not in repr(config)


def test_environment_defaults_to_synthetic_without_credentials():
    config = meta_adapter_config_from_env({"MESA10_META_PROVIDER": "synthetic"})
    assert config.provider == "synthetic"
    assert isinstance(create_meta_adapter({"MESA10_META_PROVIDER": "synthetic"}), MetaReviewAdapterV1)


def test_real_environment_requires_credentials_and_is_not_routed():
    from app.adapters.meta_synthetic import MetaConfigurationError, MetaRealAdapterUnavailableError

    with pytest.raises(MetaConfigurationError, match="requires"):
        create_meta_adapter({"MESA10_META_PROVIDER": "real"})
    with pytest.raises(MetaRealAdapterUnavailableError, match="no Graph API"):
        create_meta_adapter(
            {
                "MESA10_META_PROVIDER": "real",
                "MESA10_META_PAGE_ID": "page",
                "MESA10_META_ACCESS_TOKEN": "token",
            }
        )