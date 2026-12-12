# Preparing a blog photograph

Keep the camera original outside the repository. Export a web-ready JPEG with location metadata removed to `assets/images/photo-name.jpg`. The JPEG remains public as the fallback. Use a unique lowercase filename with hyphens.

Run these commands from the repository root with Node.js and npm installed. Replace `matt-bennett` with the filename without its extension.

```sh
tools_dir=$(mktemp -d)
npm install --prefix "$tools_dir" --no-save --no-audit --no-fund sharp@0.34.5
NODE_PATH="$tools_dir/node_modules" node _tools/photo.cjs matt-bennett
```

The script keeps the embedded colour profile, respects orientation and skips upscaling. Commit the JPEG, the generated WebP files and the matching JSON file in `_data/photos/` together. GitHub Pages needs no additional build step.

For an article, supply a description in the article language and a sizes value matching the column.

```liquid
{% include photo.html src="/assets/images/photo-name.jpg" alt="Describe the photograph" sizes="(max-width: 760px) 89vw, 42rem" %}
```

Article photos load lazily by default. The homepage already uses the include with high priority. When replacing the portrait, use a 3:2 JPEG and review the desktop crop and both translations. The social cards have a separate workflow.
