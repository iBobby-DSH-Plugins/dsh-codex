/**
 * Package-owned invariant companion for `dsh-codex`.
 * @module dsh-codex/invariant
 */
/** Cordis companion plugin name. */
declare const name = "openai-codex-invariant";
/** Retain the legacy entry for profiles that mounted this no-op companion. */
declare function apply(): void;
export { apply, name };