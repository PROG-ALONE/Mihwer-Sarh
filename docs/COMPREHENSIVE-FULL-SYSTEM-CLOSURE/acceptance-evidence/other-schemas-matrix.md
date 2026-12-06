# جرد بقية المخططات

57 جدولاً خارج `public`، بما فيها جداول Auth وStorage والمخططات الداخلية.
الأعمدة والأدوار وتعبيرات السياسات في [البيانات الخام](./other-schemas-audit.jsonl) و[الاستعلام](./other-schemas-audit.sql).
هذه بيانات كتالوج فقط؛ لم تُقرأ سجلات المستخدمين أو قيم الأسرار. لم يُختبر العزل السلوكي لهذه الجداول في هذه الجولة.

| المخطط | الجدول | RLS / forced | أسماء السياسات وأوامرها | PostgreSQL | API |
|---|---|---|---|---|---|
| `_realtime` | `extensions` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `_realtime` | `feature_flags` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `_realtime` | `schema_migrations` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `_realtime` | `tenants` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `audit_log_entries` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `custom_oauth_providers` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `flow_state` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `identities` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `instances` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `mfa_amr_claims` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `mfa_challenges` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `mfa_factors` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `mfa_recovery_code_sets` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `mfa_recovery_codes` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `oauth_authorizations` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `oauth_client_states` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `oauth_clients` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `oauth_consents` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `one_time_tokens` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `refresh_tokens` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `saml_providers` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `saml_relay_states` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `schema_migrations` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `scim_tokens` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `scim_users` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `sessions` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `sso_domains` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `sso_providers` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `users` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `webauthn_challenges` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `auth` | `webauthn_credentials` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `mihwer_private` | `journal_requests` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `mihwer_private` | `owner_grants` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `realtime` | `messages` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `realtime` | `messages_2026_11_30` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `realtime` | `messages_2026_12_01` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `realtime` | `messages_2026_12_02` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `realtime` | `messages_2026_12_03` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `realtime` | `messages_2026_12_04` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `realtime` | `schema_migrations` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `realtime` | `subscription` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `storage` | `bucket_lifecycle_states` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `storage` | `buckets` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `storage` | `buckets_analytics` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `storage` | `buckets_vectors` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `storage` | `iceberg_namespaces` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `storage` | `iceberg_tables` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `storage` | `lifecycle_abandoned_artifacts` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `storage` | `migrations` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `storage` | `objects` | نعم / لا | `mihwer_private_guard_delete` (d)، `mihwer_private_guard_insert` (a)، `mihwer_private_guard_select` (r)، `mihwer_private_guard_update` (w)، `mihwer_private_object_delete` (d)، `mihwer_private_object_insert` (a)، `mihwer_private_object_select` (r)، `mihwer_private_object_update` (w) | NOT_TESTED | NOT_TESTED |
| `storage` | `s3_multipart_uploads` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `storage` | `s3_multipart_uploads_parts` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `storage` | `vector_indexes` | نعم / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `supabase_functions` | `hooks` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `supabase_functions` | `migrations` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `supabase_migrations` | `schema_migrations` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
| `vault` | `secrets` | لا / لا | لا توجد | NOT_TESTED | NOT_TESTED |
