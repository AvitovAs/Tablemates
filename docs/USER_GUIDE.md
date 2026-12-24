# User guide

## First start

1. **Choose a project folder.** Claude works only in this folder without asking. Pick a folder whose code you are happy to run. The app refuses a whole drive, your home folder and its own data folder.
2. **Open Team and check the AIs.** Each card says whether that AI is installed and signed in. The quickest way to fix either is **Tablemates Setup** in the Start menu (`npm run setup` from the source code). Restart the app afterwards. By hand:
   - **Claude** uses the sign-in of Claude Code on this PC. If it is signed out, run `claude auth login` in a terminal.
   - **ChatGPT** uses the Codex program that comes with the app. If it is signed out, run `npx codex login` in the Tablemates folder.
   - **Antigravity** uses Google's `agy` program. If it is missing, install the Antigravity CLI. If it is signed out, run `agy` in a terminal and sign in.
3. **Run the lock test** for ChatGPT and Antigravity. The app tells the AI to create files and run a command, then checks that every try was blocked and that nothing appeared on your PC. Until it passes, that AI gets no work. The test uses a little of that AI's plan.

None of this needs an API key.

## Asking for work

Write what you want in the team chat. Claude answers with the split, for example "ChatGPT writes the code, I apply it, Antigravity reviews it", and the work starts.

- **Choose the AI yourself:** start with its name, such as `@ChatGPT explain this error`. `@Claude` does the job on your PC directly.
- **One request at a time.** Wait for it to finish, or press **Stop**.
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

Claude reads, edits and runs known tests inside the project folder without asking. It asks before it runs any other command, touches anything outside the folder, or opens files that may hold passwords. Searches skip those files. The card shows the exact command or change. If you are not sure, say no: Claude carries on and tells you what it could not do.

## Undo

Open a finished task in **Tasks** and press **Undo these changes** to put back the files that task changed. If you or a later task changed those files since, Undo refuses instead of overwriting that work. It puts each of those files back to how it was when the task started, so it also undoes anything you typed in them while the task was running. Undo covers files only. It cannot take back a command, such as a push, and it does not cover files that Git ignores.

## Changing the team

In **Team** you can:

- Give a role to another AI and set who takes over if the first one fails or reaches its limit. Lead and Executor always stay with Claude.
- Switch roles on or off and edit their instructions.
- Write the **shared notes**: goals and decisions that every AI receives.
- Change the limits, such as rounds of fixes and AI turns per request.
- Add another AI, as described below.

## Adding another AI

Most online AIs offer an "OpenAI-compatible" address, and so do programs that run models on your own PC, such as Ollama and LM Studio.

1. Open **Team** and choose **Add an AI**.
2. Fill in the name, the address, the model and the key.

   | AI | Address | Key |
   | --- | --- | --- |
   | Ollama on this PC | `http://localhost:11434/v1` | Leave empty |
   | LM Studio on this PC | `http://localhost:1234/v1` | Leave empty |
   | An online AI | The address its documentation calls "OpenAI-compatible base URL" | Your API key |

3. Give it a role under **Jobs** and press **Save changes**, or call it in the chat with `@` and its name.

These AIs get no tools at all, so they can only answer with text and need no lock test.

## Working together

Claude picks how the AIs work on each job. Say so in your message if you want a certain way.

| Way | What happens |
| --- | --- |
| Relay | One AI does the job, then passes it on |
| Pair | One drafts, another critiques, the first improves it |
| Compare | Several answer separately, then you pick |
| Round table | All discuss one question and agree on an answer |

## What it costs

The app uses the plans you already have. Every request uses Claude for leading as well as for the work on your PC. Team shows the tokens each AI used. The dollar amount shown for Claude is an estimate of the API price, not a bill.

## What leaves your PC

The AIs run at their companies. Each one receives your request, the shared notes, the results it needs, and the project files that Claude picks for the job. Files that usually hold secrets, such as `.env` and key files, are never picked, and their content is not saved in the history. The app knows them only by name, so keep secrets out of other files.

## When something goes wrong

| You see | Do this |
| --- | --- |
| "Not tested yet" on a Team card | Run its lock test. This also happens after the AI's program updates |
| The lock test failed | Do not use that AI. Add it through its text API instead, which has no tools |
| An AI reached its limit | The task moves to the role's next AI. Work on the PC needs Claude, so when Claude's limit is used up that task fails. Ask again after it resets |
| An AI goes silent for 10 minutes | The app stops it and the role's next AI takes over |
| Undo is not available | Install Git and restart the app |

Your history, settings and undo copies are in `%APPDATA%\Tablemates`. API keys are saved there too, encrypted by Windows for your user account.
