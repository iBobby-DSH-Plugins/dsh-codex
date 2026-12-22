// Modified by iBobby from Yan-Zero/dsh-codex (Apache-2.0). See docs/THIRD_PARTY_NOTICES.md.
/** Presets offered by the image-generation settings. */

export const OPENAI_CODEX_IMAGE_MODELS = [
  { id: "gpt-image-2", name: "GPT Image 2 (Codex default)" },
  { id: "gpt-image-2.5-sunburst", name: "GPT Image 2.5 Sunburst" },
  { id: "gpt-image-2.5-flare", name: "GPT Image 2.5 Flare" },
  { id: "gpt-image-2.6-sunburst", name: "GPT Image 2.6 Sunburst" },
  { id: "gpt-image-2.6-flare", name: "GPT Image 2.6 Flare" },
] as const;

export type OpenAICodexImageModel =
  (typeof OPENAI_CODEX_IMAGE_MODELS)[number]["id"];

/** Follow the model hard-coded by the current official Codex image extension. */
export const DEFAULT_OPENAI_CODEX_IMAGE_MODEL: OpenAICodexImageModel =
  "gpt-image-2";

export const IMAGE_GENERATION_SERVICES = ["subscription", "api-key"] as const;
export type ImageGenerationService = (typeof IMAGE_GENERATION_SERVICES)[number];
export const IMAGEGEN_OUTPUT_MODES = ["workspace", "attachment"] as const;
export type ImagegenOutput = (typeof IMAGEGEN_OUTPUT_MODES)[number];
export const IMAGE_MODEL_SLUG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u;

export function isOpenAICodexImageModel(
  value: unknown
): value is OpenAICodexImageModel {
  return OPENAI_CODEX_IMAGE_MODELS.some(model => model.id === value);
}

/** Validate a preset or custom model slug before sending it to the provider. */
export function isImageModelSlug(value: unknown): value is string {
  return typeof value === "string" && IMAGE_MODEL_SLUG_PATTERN.test(value);
}
