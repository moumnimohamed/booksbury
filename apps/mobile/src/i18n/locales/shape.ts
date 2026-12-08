/** Plural forms English does not have (Arabic has six: zero, one, two, few, many, other). */
type ExtraPluralForms = { [K in `${string}_zero` | `${string}_two` | `${string}_few` | `${string}_many`]?: string };

/**
 * What a translation of an English namespace must hold: every key of the
 * English one, as text. Other plural forms may be added next to `_one` and `_other`.
 */
export type LocaleOf<T> = { [K in keyof T]: T[K] extends string ? string : LocaleOf<T[K]> } & ExtraPluralForms;
