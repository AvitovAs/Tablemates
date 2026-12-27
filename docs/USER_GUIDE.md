# User guide

## First start

1. **Choose where the team works.** Press **Make a new folder for me**, which makes one in Documents\Tablemates, or use a folder you have. Claude works only in this folder without asking, so pick one whose code you are happy to run. The app refuses a whole drive, your home folder and its own data folder.
2. **Look at the table.** An AI that cannot work is asleep and says why. **Team** has more: each card says whether that AI is installed and signed in. To fix either, press **Sign in** or **Install it** on the card. By hand:
   - **Claude** uses the Claude Code program (CLI) on this PC and its sign-in. If it is missing, run `winget install --source winget Anthropic.ClaudeCode` in a terminal. If it is signed out, run `claude auth login` in a terminal.
   - **ChatGPT** uses OpenAI's Codex program (CLI). If it is missing, run `winget install --source winget OpenAI.Codex`. If it is signed out, open **Tablemates Setup** in the Start menu.
   - **Antigravity** uses Google's `agy` program. If it is missing, run `winget install --source winget Google.AntigravityCLI`. If it is signed out, run `agy` in a terminal and sign in.
3. **Wait for the safety test** of ChatGPT and Antigravity. It starts by itself once there is a project folder, and again after an update or with another model. The app tells the AI to create files and run a command, then checks that every try was blocked and that nothing appeared on your PC. Until it passes, that AI gets no work. The test uses a little of that AI's plan. After a failure it does not repeat by itself: run it again on the AI's card in Team.

Only these command-line programs are needed, not the desktop apps of Claude, ChatGPT or Antigravity. None of this needs an API key.

## Asking for work

Write what you want in the team chat. The lead answers with the split, for example "ChatGPT writes the code, I apply it, Antigravity reviews it", and the work starts.

- **Choose who leads** at the top of the chat. The lead reads your messages, hands out the work and reports back.
- **Choose the AI yourself:** start with its name, such as `@ChatGPT explain this error`. `@Claude` does the job on your PC directly.
- **One request at a time.** While the team works you can write your next message. It is sent when they are done. After a Stop or a failure it waits for you.
- **Show a picture.** Paste or drop a PNG or JPEG in the message box, such as a screenshot of what looks wrong. It is saved in the project's `pictures` folder. Only Claude can see pictures.
- **Go on from before.** The team remembers the chat and the last results in the same folder, so "OK, now build it" works.
- **Stop** ends every AI at once, including Claude's current command.

## Reading the room

| Bubble | Meaning |
| --- | --- |
| Three bouncing dots | Thinking or working |
| Big green V | Its job is done |
| Orange circle with "?" | It is waiting for you |
| Red "!" | Something failed. The chat says what |
| No bubble | Free, or waiting for another AI |

- The **yellow paper** is work being passed on. Click it to read it.
- A badge such as **"3 helpers"** means that the AI opened smaller agents. Click it to see each one. Antigravity does not report how its helpers are doing, so they show "Status not reported".

## Questions and approvals

When an AI has a question, its bubble turns orange and the question appears in the chat. Your next message answers it.

Claude reads, edits and runs known tests inside the project folder without asking. It asks before it runs any other command, touches anything outside the folder, or opens files that may hold passwords. Searches skip those files. The card says what Claude wants to do and shows the exact command or change. When Claude asks to run the same program a second time, you can say yes for the rest of the request. If you are not sure, say no: Claude carries on and tells you what it could not do.

## The result

When a request ends, a card in the chat says how it went. A finished web page also shows on the screen on the wall and in **Work**. **Open it** opens it, and **Open the folder** shows the files. While another AI still checks a page, you can look at it already.

The card lists only checks that really happened: the builds and tests Claude ran, and web pages. The app opens each finished page itself, out of sight and without internet, and looks for errors. When Claude says how to use a new page, the app also tries that one example: it types, clicks, closes the page and opens it again. When something goes wrong, Claude gets one more try before the others see the work. One example is not everything, so try the page yourself too. A page that needs a server or the internet is not checked this way.

## Undo

The card also shows which files changed. Click a file name to see the changed lines. Press **Undo** there, or later in **Work**, to put back the files that task changed, over all its rounds of fixes. If you or a later task changed those files since, Undo refuses instead of overwriting that work. It puts each of those files back to how it was when the task started, so it also undoes anything you typed in them while the task was running. Undo covers files only. It cannot take back a command, such as a push, and it does not cover files that Git ignores.

## Changing the team

In **Team** you can:

- Give a role to another AI and, under **Backups and instructions**, set who takes over if the first one fails or reaches its limit. The Builder is always Claude, because it is the only AI that may touch your PC.
- Switch roles on or off and edit their instructions.
- Pick a model for an AI, under **Details**. Empty means the one its program picks.
- Add another AI, as described below.

In **Settings** you can write notes for the open project, which every AI receives, and change the text size, notifications, the number of AI turns before the app asks you, and the most Claude may cost per turn.

Everything saves itself.

## Adding another AI

Most online AIs offer an "OpenAI-compatible" address, and so do programs that run models on your own PC, such as Ollama and LM Studio.

1. Open **Team** and choose **Add an AI**.
2. Fill in the name, the address, the model and the key.

   | AI | Address | Key |
   | --- | --- | --- |
   | Ollama on this PC | `http://localhost:11434/v1` | Leave empty |
   | LM Studio on this PC | `http://localhost:1234/v1` | Leave empty |
   | An online AI | The address its documentation calls "OpenAI-compatible base URL" | Your API key |

3. Give it a role under **Who does what**, or call it in the chat with `@` and its name.

These AIs get no tools at all, so they can only answer with text and need no safety test. To change one later, open its **Details**.

## Working together

The lead picks how the AIs work on each job. Say so in your message if you want a certain way.

| Way | What happens |
| --- | --- |
| Relay | One AI does the job, then passes it on |
| Compare | Several answer separately. When a later step builds on one, you pick which |
| Round table | All give a view and answer each other once, then one writes the joint answer |

## Dark mode

The app looks like the rest of your Windows, light or dark. To choose one yourself, use **Look** in **Settings**.

## What it costs

The app uses the plans you already have. Every request uses the lead's plan for handing out the work, and Claude's for the work on your PC. **Work** shows the tokens each AI used for a request.

## What leaves your PC

The AIs run at their companies. Each one receives your request, your notes for the project, the results it needs, and the project files that the lead picks for the job. Files that usually hold secrets, such as `.env` and key files, are never picked, and their content is not saved in the history. The app knows them only by name, so keep secrets out of other files.

## When something goes wrong

| You see | Do this |
| --- | --- |
| "Needs its safety test" on a Team card | Press **Run the safety test** |
| The safety test failed | Do not use that AI. Add it through its text API instead, which has no tools |
| An AI reached its limit | The task moves to the role's next AI. Work on the PC needs Claude, so when Claude's limit is used up that task fails. Ask again after it resets |
| An AI goes silent for 10 minutes | The app stops it and the role's next AI takes over |
| No changes are listed and there is no Undo | Install Git: open **Tablemates Setup** in the Start menu |
| The setup window closes at once | Open Tablemates from the Start menu. On a PC from work or school, ask whoever manages it to allow the setup |

Your history, settings and undo copies are in `%APPDATA%\Tablemates`. API keys are saved there too, encrypted by Windows for your user account. Uninstalling keeps that folder, so delete it yourself if you want everything gone.
