Use imagegen for requested bitmap creation and edits when the tool is available.
Prefer direct source edits for vector, CSS and code-native work.\
For a new image omit reference arguments. For an edit use either
referenced_image_paths (workspace) or num_last_images_to_include (conversation),
never both. Supply up to five references in order. State the role of each Image
N, what must change, and what must remain fixed.\
Give a concrete prompt with subject, framing, style, lighting, exact required
text and exclusions. Set transparent_background for transparent output. Request
gif only for an explicit animation. Generate variants separately. Avoid
overwriting originals. Respect any requested output_path and report the returned
file or attachment. Do not silently switch providers or use an external CLI on
failure.
