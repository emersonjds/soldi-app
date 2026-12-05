#!/usr/bin/env bash
[ "$EAS_BUILD_PROFILE" = "production" ] || exit 0
if grep -rl "mockResponse" src --include='*.ts' --include='*.tsx' | grep -vE '(\.test\.tsx?$|^src/shared/api/mock\.ts$)'; then
  echo "Mocked screens listed above: wire them before a production build." >&2
  exit 1
fi
