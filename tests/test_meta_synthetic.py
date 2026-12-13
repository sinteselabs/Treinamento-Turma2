import pytest

from app.adapters.meta_synthetic import (
    META_SYNTHETIC_CATALOG,
    MetaExpiredAuthorizationError,
    MetaInsufficientScopeError,
    MetaInvalidAuthorizationError,
    MetaConfigurationError,
    MetaRealAdapterUnavailableError,
    MetaSyntheticAdapter,
    MetaTimeoutError,
    create_meta_adapter,
    meta_adapter_config_from_env,
)


AUTH = MetaSyntheticAdapter  # Keeps test setup names readable.


def authorization(**changes):
    from app.adapters.meta_synthetic import MetaAuthorization

    values = {
        "commerce_id": "commerce-synthetic-001",
        "page_id": "page-synthetic",
        "access_token": "synthetic-token",
        "scopes": ("pages_read_engagement", "pages_manage_engagement"),
    }
    values.update(changes)
    return MetaAuthorization(**values)


def test_meta_catalog_is_realistic_deterministic_and_contains_required_shapes():
    adapter = MetaSyntheticAdapter()
    first = adapter.fetch_new_reviews(authorization())
    second = adapter.fetch_new_reviews(authorization())

    assert first == second
    assert {review.recommendation for review in first.reviews} == {"positive", "negative"}
    assert any(review.text is None for review in META_SYNTHETIC_CATALOG)
    assert len(META_SYNTHETIC_CATALOG) == 6


def test_meta_catalog_paginates_and_duplicate_entries_are_deduplicated():
    catalog = list(META_SYNTHETIC_CATALOG) + [META_SYNTHETIC_CATALOG[0]]
    adapter = MetaSyntheticAdapter(catalog)

    first = adapter.fetch_new_reviews(authorization(), page_size=2)
    second = adapter.fetch_new_reviews(
        authorization(), since_cursor=first.next_cursor, page_size=2
    )

    assert len(first.reviews) == 2
    assert len(second.reviews) == 2
    assert len({review.external_id for review in first.reviews + second.reviews}) == 4


@pytest.mark.parametrize(
    ("token", "scopes", "error"),
    [
        ("invalid", ("pages_manage_engagement",), MetaInvalidAuthorizationError),
        ("expired", ("pages_manage_engagement",), MetaExpiredAuthorizationError),
        ("token", ("pages_read_engagement",), MetaInsufficientScopeError),
    ],
)
def test_meta_typed_authorization_failures(token, scopes, error):
    adapter = MetaSyntheticAdapter()
    with pytest.raises(error):
        adapter.fetch_new_reviews(
            authorization(access_token=token, scopes=scopes)
        )


def test_meta_pagination_cursor_rejects_garbage():
    adapter = MetaSyntheticAdapter()
    with pytest.raises(Exception, match="cursor"):
        adapter.fetch_new_reviews(authorization(), since_cursor="garbage")


def test_meta_timeout_is_typed_and_does_not_create_a_reply():
    adapter = MetaSyntheticAdapter()
    with pytest.raises(MetaTimeoutError):
        adapter.publish_reply(
            authorization(),
            "meta-fb-timeout",
            "Obrigado pelo contato.",
            "timeout-key",
        )
    with pytest.raises(Exception):
        adapter.get_reply("meta-reply-timeout-key")


def test_uncertain_publication_requires_reconciliation_and_is_not_external():
    adapter = MetaSyntheticAdapter()
    uncertain = adapter.publish_reply(
        authorization(),
        "meta-fb-uncertain",
        "Lamentamos o ocorrido.",
        "uncertain-key",
    )

    assert uncertain.publication_state == "uncertain"
    assert uncertain.externally_published is False
    assert uncertain.origin == "synthetic"

    reconciled = adapter.reconcile_reply(uncertain.reply_id)
    assert reconciled.publication_state == "externally_published"
    assert reconciled.origin == "externally_published"
    assert reconciled.externally_published is True
    assert reconciled.confirmed_at is not None


def test_duplicate_idempotency_key_returns_the_same_reply():
    adapter = MetaSyntheticAdapter()
    first = adapter.publish_reply(
        authorization(), "meta-fb-positive-001", "Obrigado.", "same-key"
    )
    second = adapter.publish_reply(
        authorization(), "meta-fb-negative-002", "Texto alterado.", "same-key"
    )

    assert first == second
    assert second.text == "Obrigado."


def test_environment_switch_selects_synthetic_without_credentials():
    config = meta_adapter_config_from_env({"MESA10_META_PROVIDER": "synthetic"})
    assert config.provider == "synthetic"
    assert isinstance(create_meta_adapter({"MESA10_META_PROVIDER": "synthetic"}),
                      MetaSyntheticAdapter)


def test_real_environment_requires_credentials_and_is_not_routed():
    with pytest.raises(MetaConfigurationError, match="requires"):
        create_meta_adapter({"MESA10_META_PROVIDER": "real"})

    with pytest.raises(MetaRealAdapterUnavailableError, match="no Graph API"):
        create_meta_adapter({
            "MESA10_META_PROVIDER": "real",
            "MESA10_META_PAGE_ID": "page",
            "MESA10_META_ACCESS_TOKEN": "token",
        })
