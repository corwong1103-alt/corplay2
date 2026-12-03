require 'csv'
require 'date'
require 'digest'
require 'json'
require 'open3'
require 'yaml'

repo = ARGV.fetch(0)
kb_commit = '7f380123ae9ab92e002347bfdaca406c07c9d0b9'
source_csv, status = Open3.capture2('git', "--git-dir=#{repo}", 'show', "#{kb_commit}:registry/sources.csv")
abort 'source registry unavailable' unless status.success?
# CSV::Table#to_h varies with Ruby version; build the explicit source map.
registry = CSV.parse(source_csv.sub(/\A\uFEFF/, ''), headers: true).each_with_object({}) do |row, map|
  map[row['source_id']] = row
end
inventory = File.readlines('docs/knowledge/MIGRATION-INVENTORY.jsonl').map { |line| JSON.parse(line) }
blobs = File.readlines('docs/knowledge/kb-card-blobs.jsonl').to_h do |line|
  row = JSON.parse(line)
  [row.fetch('path'), row.fetch('blob_sha')]
end
legacy_file = 'data/rules/09-朱鹊桥-解释判据.json'
legacy = JSON.parse(File.read(legacy_file)).fetch('records').to_h { |record| [record.fetch('key'), record] }

entries = Open3.popen2('git', "--git-dir=#{repo}", 'cat-file', '--batch') do |writer, reader, wait|
  rows = inventory.map do |entry|
    id, collection = entry.values_at('id', 'collection')
    if collection == 'knowledge_base'
      sha = blobs.fetch(entry.fetch('path'))
      writer.puts("#{kb_commit}:#{entry.fetch('path')}")
      writer.flush
      blob_id, type, size = reader.readline.split
      abort "wrong frozen blob #{id}" unless blob_id == sha && type == 'blob'
      raw = reader.read(Integer(size)).force_encoding('UTF-8')
      abort "malformed Git result #{id}" unless reader.read(1) == "\n"
      _, header, body = raw.split(/^---\s*$\n?/, 3)
      abort "missing body #{id}" unless body && !body.strip.empty?
      fields = YAML.safe_load(header, permitted_classes: [Date, Time])
      abort "wrong card id #{id}" unless fields.fetch('rule_id') == id
      sources = Array(fields['source_ids'])
      pages = Array(fields['page_evidence']).map do |anchor|
        source = registry[anchor['source_id']]
        value = anchor['page'].to_s
        declared_hash = anchor['sha256']
        anchor.select { |key, _| ['source_id','page','book_page'].include?(key) }.merge(
          'registry_source_exists' => !source.nil?,
          'registry_digest_matches' => source && declared_hash && source['sha256'] == declared_hash,
          'pdf_page_in_bounds' => source && value.match?(/\Apdf:\d+\z/) &&
            value.delete_prefix('pdf:').to_i.between?(1, source['pdf_pages'].to_i)
        )
      end
      {
        id: id, collection: collection, blob_sha: sha, body_sha256: Digest::SHA256.hexdigest(body.strip),
        archived_status: fields['status'], source_ids: sources,
        unregistered_source_ids: sources.reject { |source| registry.key?(source) }, anchors: pages,
        schools: Array(fields['systems']), condition_count: Array(fields['applicable_conditions']).size,
        exclusion_count: Array(fields['excluded_conditions']).size,
        source_status: entry['source_status'], duplicate_status: entry['duplicate_status'],
        conflict_group: fields['conflict_group'], executable_status: entry['executable_status'],
        base_page_review: 'SOURCE_PENDING', new_distribution_rights: 'NOT_VERIFIED',
      }
    else
      rule = legacy.fetch(id)
      quote = rule.fetch('quote')
      anchor = rule.fetch('anchor')
      source = registry[anchor['source_id']]
      abort "wrong legacy quote hash #{id}" unless Digest::SHA1.hexdigest(quote)[0, 16] == anchor['quote_sha1']
      abort "wrong legacy quote length #{id}" unless quote.length == anchor['quote_len']
      {
        id: id, collection: collection, quote_sha256: Digest::SHA256.hexdigest(quote),
        schools: rule.fetch('systems'), condition_count: rule.fetch('logic').size,
        exclusion_count: rule.fetch('exceptions').size, conflict_count: Array(rule['conflicts']).size,
        anchor: anchor, registry_source_exists: !source.nil?,
        pdf_page_in_bounds: source && anchor['pdf_page'].is_a?(Integer) &&
          anchor['pdf_page'].between?(1, source['pdf_pages'].to_i),
        source_status: entry['source_status'], duplicate_status: entry['duplicate_status'],
        executable_status: entry['executable_status'], base_page_review: 'SOURCE_PENDING',
        new_distribution_rights: 'NOT_VERIFIED',
      }
    end
  end
  writer.close
  abort 'frozen blob audit failed' unless wait.value.success?
  rows
end
entries.each { |row| puts JSON.generate(row) }
