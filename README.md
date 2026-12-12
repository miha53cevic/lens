![](src/desktop/icons/icon.ico)
# lens

**The code review tool for the agentic era.**

[What it does](#what-it-does) · [Install](#install) · [Use it](#use-it) · [Command line](#command-line) ·
[Configuration](#configuration) · [Development](#development) · [Non-goals](#non-goals) · [License](#license)

Agents write code faster than anyone can read it. lens makes reading it fast: it folds away the
noise, has your own coding agent brief you on each changed function, and lets you ask it
questions as you read. lens needs no API key: your agent does the writing.

![The Summary tab: the overview and its sequence diagram, then one change, its possible bug marked real](docs/media/summary.gif)

## What it does

- **Code**: folds what carries no review signal (imports, comments, guards, logging,
  boilerplate) into one-line pills, so you see where the behavior lives. Diffs read inline or
  side by side, and hovering a name can show its type (Settings → Code).
- **Summary**: your agent walks you through the change one function at a time: what it does,
  what behaves differently, possible bugs, and callers it may break. lens checks every claim
  against the code.
- **Ask**: ask your agent about the code you're reading; answers cite the lines.

![The Code view: a file's folds opened one by one, then side by side](docs/media/code.gif)

## Install

### macOS (Apple silicon)

```bash
curl -fsSL https://raw.githubusercontent.com/miha53cevic/lens/main/install.sh | sh
```

The app checks GitHub for a newer release once a day; App → Auto-check for updates turns that off.

### From source

Needs [Bun](https://bun.com) 1.4+ and git.

```bash
bun install
bun run app
```

Then in the app, **App** (the plug in the tab strip) installs the `lens` command and the agent skills.

## Use it

1. Open the app and pick a repository and what to review: your changes, a branch, some commits, or a PR.
2. Read the **Code** tab: the noise is folded, the behavior is left.
3. For the **Summary**, ask your agent in the same repository:

   ```
   /lens-review
   ```

   Or pick an agent in Settings → AI, and lens runs it for the Summary and Ask. Your instructions
   to the agent go there too.

4. To **Ask** about the code, type your question in lens and have your agent answer it:

   ```
   /lens-ask
   ```

## Command line

| command | opens |
| --- | --- |
| `lens diff` | your uncommitted changes (`--staged`, or any `git diff` arguments) |
| `lens pr 123` | a GitHub PR (no API token needed) |
| `lens <path>` | files or folders, folded |
| `lens info` | what could be reviewed here: the branch, its changes, the PR remote |
| `lens config` | the config in effect, and where each value comes from |
| `lens clear` | what lens has saved, and clearing it |
| `lens timings` | how long lens's steps took |

Flags: `--port <n>`, `--no-open`, `--summary`, `--fold-level <n>`, `--theme <name>`, `--version`.

## Configuration

Add a `.lens.json` to your repository; it merges over [lens's defaults](lens.defaults.json)
(`"!x"` removes `x` from a list, `"base": false` replaces the defaults).

```json
{
  "foldLevel": 0,
  "folds": { "logging": false, "guard": 2 },
  "exclude": ["generated/**"]
}
```

| field | meaning |
| ----- | ------- |
| `foldLevel` | fold regions scored at or below this, `-1` for none (default `1`) |
| `folds` | per category (`import`, `comment`, `guard`, `logging`, `telemetry`, `error-boilerplate`, `accessor`, `barrel`, `data`): a score 0–3, or `false` to never fold |
| `callPatterns` | more calls to fold: `{ category, receivers, methods?, score? }` |
| `keepCommentMarkers` | comments containing these never fold (TODO and FIXME never do) |
| `keepDirective` | a region marked with it never folds (default `"lens:keep"`) |
| `testFilePatterns` | what counts as a test, for *hide tests* |
| `exclude` | files listed but never read |
| `theme` | the starting code theme: `"andromeda-italic"` (the default, [Andromeda](https://github.com/EliverLara/Andromeda) Italic, MIT) or any [Shiki theme](https://shiki.style/themes) |
| `buildPreviews` | the summary includes UI previews and run-time diagrams (default `true`) |
| `typescriptLsp` | hovering a name shows its type, ⌘-click or Ctrl-click goes to its definition (default `false`) |
| `agent` | the agent lens runs itself: `"claude"`, or `null` for your own through the skills (default `null`) |
| `timings` | record how long lens's steps take (default `true`) |

The last four are also in Settings, which wins over the file. Folding works on
TypeScript and JavaScript; other files get diff markers and syntax colors.

## Development

```bash
bun run test        # typechecks, format check, tests
bun run app         # the desktop app from this checkout
```

## Non-goals

lens never edits your code and has no terminal UI.

## License

[AGPL-3.0](LICENSE). A modified lens that you distribute, or run for others over a network, must share its source
under the same license.
