#!/usr/bin/env bash
# Runs the whole-app test from WSL in the Chrome installed on Windows, hidden and with a throwaway profile.
# Needs WSL's mirrored networking mode. Extra arguments go to Playwright.
set -euo pipefail
cd "$(dirname "$0")/.."

port=9333
chrome="/mnt/c/Program Files/Google/Chrome/Application/chrome.exe"
temp=$(cd /mnt/c && cmd.exe /c "echo %TEMP%" 2>/dev/null | tr -d '\r')
name="javolto-test-$$"
profile="$temp\\$name"

"$chrome" --headless=new --remote-debugging-port=$port --user-data-dir="$profile" --no-first-run about:blank >/dev/null 2>&1 &
cleanup() {
  # Ending the Linux side doesn't end Chrome on Windows. The profile's name makes sure it's only ours.
  powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"name='chrome.exe'\" |
    Where-Object { \$_.CommandLine -like '*$name*' } |
    ForEach-Object { Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" </dev/null >/dev/null 2>&1 || true
  sleep 0.5
  rm -rf "$(wslpath "$profile")" || true
}
trap cleanup EXIT

for _ in $(seq 40); do
  curl -sf "http://127.0.0.1:$port/json/version" >/dev/null && break
  sleep 0.25
done
pnpm exec vite build
CHROME_URL="http://127.0.0.1:$port" pnpm exec playwright test "$@"
