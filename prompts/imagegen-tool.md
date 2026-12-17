Generate or edit an image with the GPT Image backend selected in OpenAI Codex
settings. Omit both reference fields for a new image. Use referenced_image_paths
for workspace files, or num_last_images_to_include for attached, viewed, or
previously generated conversation images. Never provide both. Multiple images
keep chronological/path-array order; identify them as Image 1, Image 2, and so
on in the prompt. Use gif only when the user asks for an animation. The original
PNG or GIF is written to the active workspace when allowed. The attachment for a
GIF can be a static preview.
