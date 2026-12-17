Call get_metadata once with path or recent_file (1 is the latest file). Pass its
source_ref to video_view. Use modalities: [] for metadata alone, ["frames"] for
visuals, ["audio"] for sound or both when useful. For an overview sample 8–12
frames over the duration. For small details use one short window with resolution
set to a larger short side or {width,height}. Increase fps for fast action.
Sampling can miss events.
