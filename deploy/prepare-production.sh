#!/bin/sh
set -eu

deploy_path=${1:?Informe o diretório de publicação.}
index_file="$deploy_path/index.html"
test -f "$index_file"
grep -q '<meta name="robots" content="noindex, nofollow">' "$index_file"

tmp_file=$(mktemp "$deploy_path/.index.XXXXXX")
trap 'rm -f "$tmp_file"' EXIT HUP INT TERM

awk '
  /<meta name="robots" content="noindex, nofollow">/ {
    print
    print "  <link rel=\"canonical\" href=\"https://cloud.everestdigital.com.br/\">"
    print "  <meta property=\"og:type\" content=\"website\">"
    print "  <meta property=\"og:title\" content=\"Everest Cloud | Infraestrutura com contrato em reais e Data Center Tier III\">"
    print "  <meta property=\"og:description\" content=\"Cloud, serviços gerenciados, observabilidade e infraestrutura para IA com Data Center Tier III, operação 24x7, contrato em reais e dados processados no Brasil.\">"
    print "  <meta property=\"og:url\" content=\"https://cloud.everestdigital.com.br/\">"
    print "  <meta property=\"og:image\" content=\"https://cloud.everestdigital.com.br/assets/img/hero-data-center.webp\">"
    print "  <meta name=\"twitter:card\" content=\"summary_large_image\">"
    next
  }
  /<body>/ { print "<body data-production>"; next }
  /<form class="lead-form reveal" id="lead-form" method="post" novalidate>/ {
    sub(/ novalidate>/, " data-endpoint=\"/lead-submit.php\" novalidate>")
    print
    next
  }
  /<script src="assets\/js\/main[.]js[?]v=[0-9][0-9]*" defer><\/script>/ {
    print "  <script src=\"assets/js/consent.js?v=2\" defer></script>"
  }
  { print }
' "$index_file" > "$tmp_file"
/bin/chmod 644 "$tmp_file"
/bin/mv "$tmp_file" "$index_file"
trap - EXIT HUP INT TERM

cat > "$deploy_path/robots.txt" <<'EOF'
User-agent: *
Disallow: /
EOF
