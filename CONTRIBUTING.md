# Contributing to Avio Protocol

Thanks for your interest! Issues and pull requests are welcome.

## Ground rules

- **Read-only, always.** No tool may sign, send or hold keys. Pull requests that add signing will not be merged.
- **Real data only.** Examples in docs must come from real tool calls.
- Keep the website dependency-free (plain HTML, CSS, JS).

## Getting set up

```bash
npm install
npm test
npm start
```

See [docs/development.md](docs/development.md) for the project layout and how to add a tool or a network.

## Pull requests

1. Branch from the default branch.
2. Keep changes focused; describe what and why.
3. Make sure `npm test` passes.
4. Update the docs when behaviour changes.

## Reporting bugs

Open an issue with the tool name, the arguments you used and the response you got.
For security issues, see [SECURITY.md](SECURITY.md).
