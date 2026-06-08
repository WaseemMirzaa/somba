export const I18N_NAMESPACES = ['common', 'auth', 'account', 'errors', 'enums', 'system', 'warehouse', 'admin'] as const;

export type I18nNamespace = (typeof I18N_NAMESPACES)[number];

/**
 * i18n key helper type — format: "namespace:section.key"
 * e.g. "auth:login.title", "errors:AUTH.INVALID_CREDENTIALS"
 * The completeness test (U10) checks file-to-file parity and
 * that every ErrorCode / OrderStatus / Role has a key in errors/enums namespaces.
 */
export type I18nKey = `${I18nNamespace}:${string}`;
