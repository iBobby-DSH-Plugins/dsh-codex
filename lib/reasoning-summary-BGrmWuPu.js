// src/image-model.ts
/** Presets offered by the image-generation settings. */
const OPENAI_CODEX_IMAGE_MODELS = [
	{
		id: "gpt-image-2",
		name: "GPT Image 2 (Codex default)"
	},
	{
		id: "gpt-image-2.5-sunburst",
		name: "GPT Image 2.5 Sunburst"
	},
	{
		id: "gpt-image-2.5-flare",
		name: "GPT Image 2.5 Flare"
	},
	{
		id: "gpt-image-2.6-sunburst",
		name: "GPT Image 2.6 Sunburst"
	},
	{
		id: "gpt-image-2.6-flare",
		name: "GPT Image 2.6 Flare"
	}
];
/** Follow the model hard-coded by the current official Codex image extension. */
const DEFAULT_OPENAI_CODEX_IMAGE_MODEL = "gpt-image-2";
const IMAGE_GENERATION_SERVICES = ["subscription", "api-key"];
const IMAGEGEN_OUTPUT_MODES = ["workspace", "attachment"];
const IMAGE_MODEL_SLUG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u;
function isOpenAICodexImageModel(value) {
	return OPENAI_CODEX_IMAGE_MODELS.some((model) => model.id === value);
}
/** Validate a preset or custom model slug before sending it to the provider. */
function isImageModelSlug(value) {
	return typeof value === "string" && IMAGE_MODEL_SLUG_PATTERN.test(value);
}
// src/reasoning-summary.ts
const REASONING_SUMMARIES = [
	"auto",
	"concise",
	"detailed",
	"none"
];
const DEFAULT_REASONING_SUMMARY = "auto";
function isReasoningSummary(value) {
	return REASONING_SUMMARIES.some((summary) => summary === value);
}
export { IMAGEGEN_OUTPUT_MODES as a, OPENAI_CODEX_IMAGE_MODELS as c, DEFAULT_OPENAI_CODEX_IMAGE_MODEL as i, isImageModelSlug as l, REASONING_SUMMARIES as n, IMAGE_GENERATION_SERVICES as o, isReasoningSummary as r, IMAGE_MODEL_SLUG_PATTERN as s, DEFAULT_REASONING_SUMMARY as t, isOpenAICodexImageModel as u };
