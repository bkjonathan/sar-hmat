#!/bin/sh
# SarHmat production deploy.
#
#   npm run deploy                     # check, build and deploy to the "production" alias
#   npm run deploy -- --setup          # first time: create missing secrets and connector config
#   npm run deploy -- --dry-run        # validate everything without changing production
#   npm run deploy -- --backups        # also enable PITR, delete protection and daily backups
#   npm run deploy -- --project staging --yes
#
# Every check that can fail runs before anything is deployed, so a failure
# never leaves functions, rules and hosting at different versions.
set -eu
cd "$(dirname "$0")/.."

project=production
dry_run=false
setup=false
backups=false
assume_yes=false
migration=auto

bold=$(printf '\033[1m')
red=$(printf '\033[31m')
yellow=$(printf '\033[33m')
green=$(printf '\033[32m')
reset=$(printf '\033[0m')
step() { printf '\n%s▸ %s%s\n' "$bold" "$1" "$reset"; }
ok() { printf '  %s✓%s %s\n' "$green" "$reset" "$1"; }
warn() { printf '  %s!%s %s\n' "$yellow" "$reset" "$1"; }
fail() {
  printf '\n%s✗ %s%s\n' "$red" "$1" "$reset" >&2
  exit 1
}
usage() { sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; }

while [ $# -gt 0 ]; do
  case "$1" in
    --project | -P)
      [ $# -ge 2 ] || fail "--project needs a value."
      project=$2
      shift 2
      ;;
    --project=*)
      project=${1#--project=}
      shift
      ;;
    --dry-run) dry_run=true && shift ;;
    --setup) setup=true && shift ;;
    --backups) backups=true && shift ;;
    --yes | -y) assume_yes=true && shift ;;
    --skip-migration) migration=skip && shift ;;
    -h | --help) usage && exit 0 ;;
    *) fail "Unknown option: $1 (see --help)" ;;
  esac
done

fb() { npx --no-install firebase "$@"; }

confirm() {
  if "$assume_yes"; then return 0; fi
  if [ ! -t 0 ]; then fail "$1 Rerun with --yes to confirm non-interactively."; fi
  printf '  %s [y/N] ' "$1"
  read -r answer
  case "$answer" in y | Y | yes | YES) return 0 ;; *) return 1 ;; esac
}

# Reads a value without echoing it to the terminal.
ask_hidden() {
  [ -t 0 ] || fail "Setup needs an interactive terminal."
  printf '  %s: ' "$1" >&2
  stty -echo
  read -r value
  stty echo
  printf '\n' >&2
  printf '%s' "$value"
}

ask() {
  [ -t 0 ] || fail "Setup needs an interactive terminal."
  printf '  %s [%s]: ' "$1" "$2" >&2
  read -r value
  printf '%s' "${value:-$2}"
}

project_id=$(node -e '
  const fs = require("node:fs");
  const id = process.argv[1];
  console.log(JSON.parse(fs.readFileSync(".firebaserc", "utf8")).projects[id] ?? id);
' "$project")

mode=""
if "$dry_run"; then mode=" (dry run)"; fi
printf '%sSarHmat deploy → %s%s%s\n' "$bold" "$project_id" "$mode" "$reset"

# ─── Preflight ──────────────────────────────────────────────────────────────

step "Toolchain"
node_major=$(node -p 'process.versions.node.split(".")[0]')
[ "$node_major" = 24 ] || fail "Use Node.js 24 (found $(node --version)); Cloud Functions run on Node 24."
ok "Node $(node --version)"
command -v openssl >/dev/null || fail "openssl is required."
fb --version >/dev/null 2>&1 || fail "Firebase CLI not found. Run npm ci first."
ok "Firebase CLI $(fb --version)"

step "Firebase sign-in and project access"
if ! fb apps:list WEB --project "$project_id" >/dev/null 2>&1; then
  fail "Cannot reach project $project_id. Run: npx firebase login"
fi
ok "Signed in with access to $project_id"

step "Web app configuration (.env.local)"
[ -f .env.local ] || fail "Missing .env.local. Copy .env.example and fill in the Firebase web app values."
env_value() { sed -n "s/^$1=//p" .env.local | tail -1 | tr -d '"'"'"; }
for name in NEXT_PUBLIC_FIREBASE_API_KEY NEXT_PUBLIC_FIREBASE_PROJECT_ID NEXT_PUBLIC_FIREBASE_APP_ID; do
  [ -n "$(env_value "$name")" ] || fail "$name is empty in .env.local."
done
web_project=$(env_value NEXT_PUBLIC_FIREBASE_PROJECT_ID)
[ "$web_project" = "$project_id" ] ||
  fail ".env.local points the web app at $web_project, not $project_id."
ok "Web app points at $project_id"

step "Server secrets"
secrets="GEMINI_API_KEY USDA_API_KEY AI_KEY_ENCRYPTION_KEY AI_ACCESS_PIN"
missing=""
for name in $secrets; do
  if fb functions:secrets:get "$name" --project "$project_id" >/dev/null 2>&1; then
    ok "$name"
  else
    missing="$missing $name"
    warn "$name is not set"
  fi
done
if [ -n "$missing" ]; then
  "$setup" || fail "Missing secrets:$missing. Rerun with --setup to create them."
  "$dry_run" && fail "Missing secrets:$missing. Run --setup without --dry-run first."
  for name in $missing; do
    case "$name" in
      AI_KEY_ENCRYPTION_KEY)
        # Generated once. Rotating it makes every saved user key unreadable.
        openssl rand -base64 32 |
          fb functions:secrets:set AI_KEY_ENCRYPTION_KEY --data-file - \
            --project "$project_id" --non-interactive >/dev/null
        ok "AI_KEY_ENCRYPTION_KEY generated (never rotate it once users save keys)"
        ;;
      AI_ACCESS_PIN)
        pin=$(ask_hidden "Access PIN for people without their own Gemini key (6 digits)")
        printf '%s' "$pin" | grep -Eq '^[0-9]{6}$' || fail "The PIN must be exactly 6 digits."
        again=$(ask_hidden "Repeat the PIN")
        [ "$pin" = "$again" ] || fail "The PINs did not match."
        printf '%s' "$pin" | fb functions:secrets:set AI_ACCESS_PIN --data-file - \
          --project "$project_id" --non-interactive >/dev/null
        ok "AI_ACCESS_PIN set"
        ;;
      *)
        secret=$(ask_hidden "$name")
        [ -n "$secret" ] || fail "$name cannot be empty."
        printf '%s' "$secret" | fb functions:secrets:set "$name" --data-file - \
          --project "$project_id" --non-interactive >/dev/null
        ok "$name set"
        ;;
    esac
  done
fi

step "Chat connector configuration (functions/.env.$project_id)"
# Firebase uploads this file as the functions' environment on every deploy.
# Without it, a redeploy switches the ChatGPT/Claude connector off.
connector_env="functions/.env.$project_id"
connector_value() { sed -n "s/^$1=//p" "$connector_env" 2>/dev/null | tail -1; }
if [ -z "$(connector_value MENU_PUBLIC_ORIGIN)" ] && "$setup"; then
  printf '  Copy each callback URL exactly from the chat client'"'"'s connector settings.\n'
  origin=$(ask "Public origin" "https://$project_id.web.app")
  claude=$(ask "Claude callback (- to skip)" "https://claude.ai/api/mcp/auth_callback")
  chatgpt=$(ask "ChatGPT callback (- to skip)" "https://chatgpt.com/connector_platform_oauth_redirect")
  writes=$(ask "Allow chat clients to save menus (true/false)" "true")
  {
    echo "# Chat connector settings for $project_id. Not secrets; uploaded on deploy."
    echo "MENU_PUBLIC_ORIGIN=$origin"
    [ "$claude" = "-" ] || echo "MENU_CLAUDE_CALLBACK=$claude"
    [ "$chatgpt" = "-" ] || echo "MENU_CHATGPT_CALLBACK=$chatgpt"
    echo "MENU_MCP_WRITES=$writes"
  } >"$connector_env"
  ok "Wrote $connector_env"
fi
if [ -n "$(connector_value MENU_PUBLIC_ORIGIN)" ]; then
  case "$(connector_value MENU_PUBLIC_ORIGIN)" in
    https://*) ;;
    *) fail "MENU_PUBLIC_ORIGIN in $connector_env must use https://." ;;
  esac
  [ -n "$(connector_value MENU_CLAUDE_CALLBACK)$(connector_value MENU_CHATGPT_CALLBACK)" ] ||
    fail "$connector_env needs MENU_CLAUDE_CALLBACK or MENU_CHATGPT_CALLBACK."
  ok "Origin $(connector_value MENU_PUBLIC_ORIGIN)"
  [ -n "$(connector_value MENU_CLAUDE_CALLBACK)" ] && ok "Claude callback set"
  [ -n "$(connector_value MENU_CHATGPT_CALLBACK)" ] && ok "ChatGPT callback set"
  ok "Menu writes from chat: $(connector_value MENU_MCP_WRITES || true)"
else
  warn "No connector configuration. This deploy turns the ChatGPT/Claude connector OFF."
  confirm "Deploy with the chat connector switched off?" ||
    fail "Stopped. Rerun with --setup to configure the connector."
fi

step "Data migration credentials"
if [ "$migration" = auto ]; then
  if [ -n "${GOOGLE_APPLICATION_CREDENTIALS:-}" ] ||
    [ -f "$HOME/.config/gcloud/application_default_credentials.json" ]; then
    migration=run
    ok "Application Default Credentials found; the idempotent migration will run"
  else
    migration=skip
    warn "No Application Default Credentials; skipping the one-time v2 data migration."
    warn "It only matters for accounts created before the v2 release."
  fi
else
  warn "Migration skipped (--skip-migration)"
fi

step "Source tree"
branch=$(git rev-parse --abbrev-ref HEAD)
commit=$(git rev-parse --short HEAD)
ok "Branch $branch at $commit"
if [ -n "$(git status --porcelain)" ]; then
  warn "There are uncommitted changes; the deploy will not match any commit."
  "$dry_run" || confirm "Deploy uncommitted changes?" || fail "Stopped. Commit first."
fi
[ "$branch" = main ] || warn "Not on main."

# ─── Checks and build ───────────────────────────────────────────────────────

step "Install"
npm ci --silent
npm ci --silent --prefix functions
ok "Dependencies installed"

step "Checks"
npm run --silent lint
npx tsc --noEmit
npm test --silent
(cd functions && node --test ai-access.test.js >/dev/null)
ok "Lint, types and unit tests pass"

step "Production build"
NEXT_PUBLIC_FIREBASE_EMULATORS=false npm run --silent build
for page in index.html privacy.html terms.html guide.html sw.js; do
  [ -f "out/$page" ] || fail "Build output is missing out/$page."
done
# The emulator project ID in the bundle means the build would talk to localhost.
if grep -rqs "demo-sarhmat" out/_next/static; then
  fail "The build contains emulator settings. Check NEXT_PUBLIC_FIREBASE_EMULATORS."
fi
grep -rqs "$project_id" out/_next/static ||
  fail "The build does not contain project $project_id."
ok "Static export ready in out/"

# ─── Deploy ─────────────────────────────────────────────────────────────────

flags="--project $project_id --non-interactive"
"$dry_run" && flags="$flags --dry-run"

if ! "$dry_run"; then
  step "Ready"
  printf '  Functions, Firestore rules and indexes, then hosting, to %s%s%s.\n' "$bold" "$project_id" "$reset"
  confirm "Deploy now?" || fail "Stopped before deploying."
fi

step "Functions, Firestore rules and indexes"
# shellcheck disable=SC2086
fb deploy --only functions:singapore,firestore:rules,firestore:indexes $flags

if [ "$migration" = run ]; then
  step "Data migration"
  if "$dry_run"; then
    node functions/migrate-journal.js "$project_id" --dry-run
  else
    node functions/migrate-journal.js "$project_id" --apply
  fi
fi

step "Hosting"
# shellcheck disable=SC2086
fb deploy --only hosting $flags

if "$dry_run"; then
  printf '\n%sDry run passed. Nothing was changed.%s\n' "$green" "$reset"
  exit 0
fi

# ─── Smoke test ─────────────────────────────────────────────────────────────

step "Smoke test"
origin=$(connector_value MENU_PUBLIC_ORIGIN)
origin=${origin:-https://$project_id.web.app}
status() { curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$origin$1"; }
for path in / /privacy /terms /guide; do
  code=$(status "$path")
  [ "$code" = 200 ] && ok "$path → 200" || warn "$path → $code"
done
code=$(status /.well-known/oauth-authorization-server)
if [ "$code" = 200 ]; then
  ok "Chat connector is configured"
else
  warn "Chat connector metadata → $code (503 means it is switched off)"
fi

if "$backups"; then
  step "Backups"
  sh scripts/enable-backups.sh "$project_id" ||
    warn "Backup setup reported an error; a daily schedule may already exist."
fi

printf '\n%sDeployed %s (%s) to %s.%s\n' "$green" "$commit" "$branch" "$origin" "$reset"
