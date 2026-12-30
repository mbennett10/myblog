## Checking the blog

Run `bundle exec ruby _tools/validate.rb` from the project root after `bundle install`.
The check builds the production site in a temporary directory, including scheduled essays.
Jekyll downloads the configured remote theme. The check leaves `_site` alone.

Both languages need a title, description and reciprocal `alternate` paths. English
defaults to `en-CA`. French pages under `/fr/` use `locale: fr-CA`. Give each
essay an explicit `date`. For series, match the local index title and URL and use
the same positive `series_order` in both languages.

The check also detects duplicate output paths, missing social image metadata,
broken local links, anchors and referenced files. It runs on pushes and pull requests.
