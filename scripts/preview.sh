#!/usr/bin/env bash
# Local preview of the site with live reload.
#   ./scripts/preview.sh            → http://localhost:4000
#   ./scripts/preview.sh --port 4001
# Requires Homebrew ruby@3.3 (brew install ruby@3.3) and `bundle install`.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/opt/ruby@3.3/bin:$PATH"
bundle config set --local path vendor/bundle >/dev/null
bundle check >/dev/null 2>&1 || bundle install
exec bundle exec jekyll serve --livereload --config _config.yml,_config.dev.yml "$@"
