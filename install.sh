#!/usr/bin/env bash
set -e

echo "=========================================="
echo "Installing Cethiah (AI Development Studio)"
echo "=========================================="

BIN_DIR="${HOME}/.local/bin"
APP_DIR="${HOME}/.local/share/applications"
mkdir -p "$BIN_DIR"
mkdir -p "$APP_DIR"

echo "[1/3] Setting up CLI wrapper..."
cat << 'EOF' > "$BIN_DIR/cethiah"
#!/usr/bin/env bash
exec /tmp/opencode/cethiah-tools/node_modules/@oven/bun-linux-x64/bin/bun run --cwd "/home/ynaes/custom-opencode/packages/cli" --conditions=browser src/index.ts "$@"
EOF

chmod +x "$BIN_DIR/cethiah"

echo "[2/3] Setting up desktop application entry..."
cat << 'EOF' > "$APP_DIR/cethiah.desktop"
[Desktop Entry]
Name=Cethiah
Comment=AI Development Studio & Voice Companion
Exec=/home/ynaes/.local/bin/cethiah serve
Icon=utilities-terminal
Terminal=false
Type=Application
Categories=Development;IDE;
StartupNotify=true
EOF

if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database "$APP_DIR" || true
fi

echo "=========================================="
echo "Installation complete!"
echo "Cethiah is now ready in your application search menu."
echo "To start: Search 'Cethiah' in your app menu or run 'cethiah serve'"
echo "=========================================="
