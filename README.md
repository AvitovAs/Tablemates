# Tablemates

A Windows desktop app that puts several AIs around one conference table. You write what you want in one chat. Claude decides who does each job, and you watch the work move between them.

**Claude is the only AI that can run commands or change files on your PC.** ChatGPT, Antigravity and any AI you add later only send text, which Claude checks and applies.

The app has no server, and everything it saves stays on your PC. The AIs themselves run at their companies, so they receive the text they need for each job.

## Install it

You need:

- Windows 11 (64-bit) and about 2 GB of free space
- An internet connection
- An account for each AI you want to use: a Claude plan that includes Claude Code, a ChatGPT account with Codex, and a Google account for Antigravity. No API keys

Only Claude is required. The others can wait.

1. Download **Tablemates Setup** from [Releases](https://github.com/AvitovAs/Tablemates/releases) and run it. If there is no download yet, [run it from the source code](#run-it-from-the-source-code) instead. Windows may say "Windows protected your PC", because the installer is not signed. If you trust where you got it, choose **More info**, then **Run anyway**.
2. On the last page, choose whether you want a desktop icon. Leave **Set up the AIs** ticked and press **Finish**. The setup window opens and checks this PC:

   | It checks | If it is missing |
   | --- | --- |
   | Git, for Undo and Claude's commands | Offers to install it from its maker |
   | Antigravity's program | Offers to install it from Google |
   | Claude's and ChatGPT's programs | Nothing to do, they come with the app |
   | Whether you are signed in to each AI | Opens that sign-in, in your browser or its own window |

3. Press Enter to open the app.

To run the checks again, open **Tablemates Setup** in the Start menu. It skips whatever is already done.

## First use

1. **Choose a project folder.** Claude works in this folder without asking, so start with a new, empty one.
2. **Open Team and run the lock test** for ChatGPT and Antigravity. Each is told to break its lock, and the app checks that it could not. It gets no work until it passes.
3. **Write in the team chat.** For example:

   > Make a web page that converts Celsius to Fahrenheit. ChatGPT writes it, Claude saves it, Antigravity reviews it.

## What you can use it for

| You want to | Write something like |
| --- | --- |
| Build a small tool | "Build a command-line habit tracker with tests. ChatGPT plans, Claude builds, Antigravity reviews the code" |
| Fix a bug | "The total is wrong when the cart is empty. Find out why, fix it and add a test" |
| Get several opinions | "Compare: how should I store the user settings?" |
| Settle a design question | "Discuss as a round table whether we need a database" |
| Ask one AI | "@ChatGPT explain this error" |

## What it can do

- **Live room.** See which AI is working, what it is doing, and each piece of work as it is passed on.
- **Review loop.** A reviewer's fixes go back to the AI that did the work, until the reviewer approves or you decide.
- **Swappable roles.** On the Team screen, choose who plans, codes and reviews, and who takes over if an AI fails or reaches its limit. Lead and Executor always stay with Claude.
- **Four ways to work together.** Relay, pair, compare and round table.
- **Approvals.** Claude asks before it runs an unfamiliar command or touches anything outside the project.
- **Stop and Undo.** Stop ends every AI at once. Undo puts back the files that a task changed.
- **History.** Replay any request step by step.
- **More AIs.** Add another one through its text API, including models that run on your own PC.

The [user guide](docs/USER_GUIDE.md) explains each of these, what it costs, what leaves your PC, and what to do when something goes wrong.

## Run it from the source code

You also need [Node.js](https://nodejs.org) 24 or newer.

```powershell
npm install
npm run setup
npm start
```

| Command | What it does |
| --- | --- |
| `npm run setup` | Installs missing programs and opens the sign-ins, as the installer does |
| `npm start` | Builds and opens the app |
| `npm run demo` | Opens it with pretend AIs, which use none of your plans and change nothing |
| `npm run dev` | Opens it and reloads when you change the code |
| `npm run typecheck` | Checks the code for type mistakes |
| `npm run package` | Makes the Windows installer in `release/` |

## Ask for a feature or send a change

- **You want a feature or found a bug:** [open an issue](https://github.com/AvitovAs/Tablemates/issues/new/choose).
- **You made a change yourself:** open a pull request that says what it does and how you tried it. For something big, open an issue first.

One rule never changes: Claude stays the only AI that can run commands or change files on the PC.

## License

[MIT](LICENSE). The programs from Anthropic, OpenAI and Google that the app uses keep their own licenses.
