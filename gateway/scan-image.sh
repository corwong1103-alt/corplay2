#!/usr/bin/env bash
# Local image scan in the ephemeral runner; no registry push or image upload.
set -euo pipefail
umask 077
test "$GITHUB_ACTIONS" = "true"
scanner_dir="$(mktemp -d "$RUNNER_TEMP/wzh-grype-XXXXXX")"
trap 'rm -rf "$scanner_dir"' EXIT
archive="$scanner_dir/grype.tar.gz"
curl --fail --location --silent --show-error --proto '=https' --tlsv1.2 --retry 2 https://github.com/anchore/grype/releases/download/v0.121.3/grype_0.121.3_linux_amd64.tar.gz -o "$archive"
printf '%s  %s\n' 'e9da18cc1429e786722e32161288103600efffd8e483c90761f90485bd1bec85' "$archive" | sha256sum --check --status
tar -xzf "$archive" -C "$scanner_dir" grype
export GRYPE_CHECK_FOR_APP_UPDATE=false
export GRYPE_DB_CACHE_DIR="$scanner_dir/db"
"$scanner_dir/grype" docker:wenzhen-test --output json > container-vulnerabilities.json
node --input-type=module - <<'JS'
import {readFileSync,writeFileSync} from 'node:fs';
const r=JSON.parse(readFileSync('container-vulnerabilities.json')),counts={};
for(const m of r.matches||[])counts[m.vulnerability.severity]=(counts[m.vulnerability.severity]||0)+1;
const summary={scanner:'anchore/grype',version:'0.121.3',scanner_archive_sha256:'e9da18cc1429e786722e32161288103600efffd8e483c90761f90485bd1bec85',source:'https://github.com/anchore/grype/releases/tag/v0.121.3',scan:'local Docker image; no registry push or image upload',counts,db:r.descriptor?.db||null,interpretation:'Observed database matches, not a blanket vulnerability-free claim; final reviewer must assess severity and fixes.'};
writeFileSync('container-security-summary.json',JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary));
JS
