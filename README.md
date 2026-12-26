# Tablemates

**Ask once. Claude, ChatGPT and Gemini do the work together, and you watch.**

![The three AIs at their table, with a finished birthday page in the chat](docs/tablemates.png)

You write what you want in one chat. The AI you choose as the lead decides who does each job. One writes, one builds, one checks, and you see the work move between them.

**Claude is the only AI that can run commands or change files on your PC.** The others only send text, which Claude checks and applies.

It is free and runs on Windows 11 with the AI plans you already have. You need a paid Claude plan. ChatGPT and Google's Antigravity are optional: each adds one more AI to the table.

## Install it

You need:

- Windows 11 (64-bit) and about 2 GB of free space
- An internet connection
- A paid Claude plan. A ChatGPT account and a Google account are optional

1. Download **Tablemates Setup** from [Releases](https://github.com/AvitovAs/Tablemates/releases) and run it. If there is no download yet, come back soon, or [run it from the source code](#run-it-from-the-source-code) if you are used to a terminal. Windows may say "Windows protected your PC", because the installer is not signed. If you trust where you got it, choose **More info**, then **Run anyway**. Without that button, Smart App Control is on, and this version cannot be installed on that PC.
2. On the last page, choose whether you want a desktop icon. Leave **Set up the AIs** ticked and press **Finish**. The setup window opens and checks this PC:

   | It checks | If it is missing |
   | --- | --- |
   | Git, a free helper program. Undo needs it, and so does Claude to test its work | Offers to install it from its maker |
   | Antigravity's program | Offers to install it from Google |
   | Claude's and ChatGPT's programs | Nothing to do, they come with the app |
   | Whether you are signed in to each AI | Opens that sign-in, in your browser or its own window |

3. Press Enter to open the app.

To run the checks again, open **Tablemates Setup** in the Start menu. It skips whatever is already done.

## First use

1. **Choose where the team works.** The app can make a new folder for you, or you can pick one you have. Claude works in that folder without asking.
2. **Wait a minute or two.** The app checks that ChatGPT and Antigravity cannot touch your files. It starts by itself and uses a little of their plans.
3. **Write in the team chat.** For example:

   > Make a funny quiz about my friend Dana. She loves cats, hates coriander and is always late. Five questions, then a big score card.

4. **Press Open it** on the green card when it says Ready. Want a change? Write it in the chat, or paste a picture of what you mean.

## What you can use it for

| You want to | Write something like |
| --- | --- |
| Make something small | "Make a memory card game with emoji. ChatGPT plans, Claude builds, Antigravity checks it" |
| Fix a bug | "The total is wrong when the cart is empty. Find out why and fix it" |
| Get several opinions | "Compare: three ideas for a birthday party for ten people" |
| Let them discuss a choice | "Discuss as a round table: a weekend in Rome or in Athens?" |
| Ask one AI | "@ChatGPT explain this error" |

## Good to know

- **Checked work.** The app opens a finished page and clicks through one example itself. What the reviewer finds goes back to be fixed. The result card shows what was really checked.
- **You stay in charge.** Claude asks before it runs an unfamiliar command or leaves the project folder. Stop ends all work, and Undo puts the files back.
- **Your team.** Choose who leads, plans, codes and reviews, pick their models, or add another AI, even one that runs on your own PC.

The [user guide](docs/USER_GUIDE.md) explains the rest: every feature, what it costs, what leaves your PC, and what to do when something goes wrong.

## Run it from the source code

You also need [Node.js](https://nodejs.org) 24 or newer. Press **Code**, then **Download ZIP** on this page, unpack it, and open a terminal in that folder.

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
