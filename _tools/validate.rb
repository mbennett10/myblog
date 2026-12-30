# Run from the repository root with bundle exec ruby _tools/validate.rb
ENV["JEKYLL_ENV"] = "production"
require "jekyll"
require "nokogiri"
require "tmpdir"
require "addressable/uri"

Jekyll::PluginManager.require_from_bundler
errors = []
Dir.mktmpdir("blog-validation") do |dest|
  site = Jekyll::Site.new(Jekyll.configuration("destination" => dest, "future" => true))
  site.process
  posts = site.posts.docs
  pages = site.pages.select { |p| %w[default home single selection commonplace].include?(p.data["layout"]) }
  entries = pages + posts
  by_url = entries.to_h { |p| [p.url, p] }
  entries.group_by { |p| p.destination(dest) }.each_value do |group|
    errors << "Duplicate permalink: #{group.map(&:path).join(', ')}" if group.size > 1
  end

  documents = Dir.glob("#{dest}/**/*.html").to_h { |path| [path, Nokogiri::HTML5(File.read(path))] }
  positions = {}
  entries.each do |page|
    data = page.data
    url = page.url
    check = ->(ok, message) { errors << "#{url} — #{message}" unless ok }
    lang = url.start_with?("/fr/") ? "fr-CA" : "en-CA"
    check.call(data.fetch("locale", "en-CA") == lang, "expected locale #{lang}")
    %w[title description].each { |key| check.call(!data[key].to_s.strip.empty?, "missing #{key}") }
    other = by_url[data["alternate"]]
    check.call(other && other.data["alternate"] == url && other.url.start_with?("/fr/") != url.start_with?("/fr/"),
               "missing or nonreciprocal translation #{data['alternate']}")
    if posts.include?(page)
      # Jekyll supplies a fallback date even when the front matter omits it.
      header = File.read(page.path)[Jekyll::Document::YAML_FRONT_MATTER_REGEXP, 1]
      check.call(header && SafeYAML.load(header)["date"] && page.date.is_a?(Time), "missing publication date")
      if data.values_at("series", "series_order", "series_url").any?
        series = by_url[data["series_url"]]
        order = data["series_order"]
        check.call(series && series.data["series_index"] && series.data["title"] == data["series"] &&
                   series.data["locale"] == lang, "invalid series reference")
        check.call(order.is_a?(Integer) && order.positive?, "expected positive series_order")
        key = [data["series_url"], order]
        check.call(!positions[key], "duplicate series position with #{positions[key]}")
        positions[key] = url
        check.call(other && other.data["series_order"] == order && other.data["series_url"] == series&.data&.dig("alternate"),
                   "translation has different series or position")
      end
    end

    html = documents.fetch(page.destination(dest))
    check.call(html.at_css("html")["lang"] == lang, "incorrect HTML language")
    %w[image image:width image:height image:alt image:type].each do |field|
      value = html.at_css("meta[property='og:#{field}']")&.[]("content")
      check.call(!value.to_s.strip.empty?, "missing og:#{field}")
    end
  end

  # Resolve links against their published URLs, including directory indexes and fragments.
  origin = Addressable::URI.parse(site.config["url"])
  documents.each do |file, html|
    url = file.delete_prefix(dest).delete_suffix("index.html")
    base = origin.join(url)
    html.css("a[href], link[href], img[src], script[src], meta[property='og:image']").each do |node|
      href = node["href"] || node["src"] || node["content"]
      target = base.join(href)
      next unless target.host == origin.host
      # The publishing workflow creates and verifies these cards after Jekyll.
      if node["property"] == "og:image"
        next if target.path.start_with?("/assets/images/social/auto/") && html.at_css("article[data-essay]")
        next if %w[/lately/ /fr/ces-temps-ci/].include?(url) && target.path.match?(%r{^/assets/images/social/lately-(en|fr)\.jpg$})
      end
      path = File.expand_path("." + Addressable::URI.unencode(target.path), dest)
      path = File.join(path, "index.html") if File.directory?(path)
      unless path.start_with?(dest + "/") && File.file?(path)
        errors << "#{url} — broken link or asset #{href}"
        next
      end
      fragment = Addressable::URI.unencode(target.fragment.to_s)
      if !fragment.empty? && documents[path] && !documents[path].xpath("//*[@id=$id]", nil, id: fragment).any?
        errors << "#{url} — missing anchor #{href}"
      end
    rescue Addressable::URI::InvalidURIError
      errors << "#{url} — invalid link #{href}"
    end
  end
  abort errors.uniq.join("\n") unless errors.empty?
  puts "Validated #{entries.size} bilingual pages including #{posts.size} essays."
end
