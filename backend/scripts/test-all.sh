#!/usr/bin/env bash

set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

files=(test/*.test.ts)
total=${#files[@]}
failed=()
passed=0

for file in "${files[@]}"; do
  printf '── %s\n' "$file"
  log_file="/tmp/rendez-test-$(basename "$file").log"

  if bun test --parallel=1 "$file" >"$log_file" 2>&1; then
    passed=$((passed + 1))
  else
    failed+=("$file")
    grep -E "\(fail\)|error:|Expected|Received" "$log_file" | head -20
  fi
done

printf '\n%s/%s file pass' "$passed" "$total"
if [ "${#failed[@]}" -gt 0 ]; then
  printf ', %s file fail:\n' "${#failed[@]}"
  printf '  - %s\n' "${failed[@]}"
  exit 1
fi
printf '\n'
