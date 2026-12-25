# Cethiah

Cethiah is a private, locally run coding assistant with a desktop app, terminal
interface, web search, and an animated character companion. Its source is hosted
at [4mp0/cethiah](https://github.com/4mp0/cethiah); `dev` is the integration
branch.

## Development

Use Bun 1.4.4 and Rust stable. Install the JavaScript workspace from the root:

```sh
bun install --frozen-lockfile
```

Run tests from the package they belong to. For example:

```sh
cd packages/core
bun run test ./test/websearch.test.ts
```

Build the desktop app from its workspace:

```sh
cd packages/desktop
cargo build -p opencode-desktop --no-default-features --features knobs
```

For a memory constrained desktop build, use one Cargo job and the `dev-fast`
profile as documented in [PLAN.md](PLAN.md).
The local `./script/build-cethiah.sh` command reports each build stage and its
elapsed time. Use `--cli-only` or `--desktop-only` to build one component.

On native Windows, install Bun 1.4.4 and the Rust MSVC toolchain, then run
`powershell -ExecutionPolicy Bypass -File script/build-cethiah.ps1` from the
repository root. The script stages a portable folder with the desktop, CLI,
plugins, and launchers. Run `cethiah-desktop.cmd` from that folder to launch it.
Use `-CliOnly` for the CLI and `-Output <new-directory>` to choose the destination.

## Companion

The Cethiah companion lives in
[`packages/desktop/plugins/cethiah-companion`](packages/desktop/plugins/cethiah-companion).
Its idle window is compact, activity captions are removed, and the window grows
only while showing a reply. Runtime poses use Cethiah's original character
artwork with predominantly black hair and blonde highlights. Thinking, working,
responding, listening, greeting, concern, and celebration use derived 24-step
motion sequences. The native renderer uses individual decoded frames and keeps
the torso anchored. Resting retains the eyes-open idle portrait. Independently
drawn facial animation remains outstanding. Research and next steps are in the
[companion implementation plan](docs/companion/IMPLEMENTATION_PLAN.md).

## Settings backup

Settings backup and sync is tracked in [PLAN.md](PLAN.md). Local exports and
private GitHub sync are designed to omit secrets and keep imported MCP servers
disabled pending local review.

## Source and license

Cethiah began from the MIT-licensed OpenCode v2.6.6 source. The upstream MIT
license and copyright notice are retained in [LICENSE](LICENSE), along with
applicable notices in source files. Cethiah development, issues, and releases
are managed in this private repository.
