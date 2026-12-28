#!/usr/bin/env bash
# Keep the SDK's Python environment and compiler paths local to this command.
sdk=${IDF_PATH:-"$HOME/esp/esp-idf"}
if [[ $sdk != /* || ! -r "$sdk/export.sh" || ! -x "$sdk/tools/idf.py" ]]; then
  echo "Set IDF_PATH to an installed ESP-IDF directory." >&2
  exit 1
fi
project=$PWD
cd "$sdk" || exit 1
source "$sdk/export.sh" >&2 || exit 1
cd "$project" || exit 1
exec "$sdk/tools/idf.py" "$@"
