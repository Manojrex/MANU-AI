# MANU AI

**Windows 10 and 11 · 64-bit · Version 0.1.0 · Early build**

MANU AI is a desktop workspace for chatting with AI models, reviewing code, working with local files and asking a team of AI specialists to solve a problem together.

**First time here?** Follow steps 1–3 below. You only need the Windows installer and access to one AI model. The installer includes the app runtime. It does not include model weights, API credits or a local AI server.

[Download and install](#1-download-and-install) · [Choose a model](#2-connect-one-model) · [First chat](#3-test-your-first-chat) · [Features](#features) · [Troubleshooting](#troubleshooting) · [Source code](#run-from-source)

## 1. Download and install

1. Open the [MANU AI repository](https://github.com/Manojrex/MANU-AI) in your browser. Sign in if the repository is private.
2. Click **Releases** on the right or open [all releases](https://github.com/Manojrex/MANU-AI/releases). Choose the latest published version.
3. Expand **Assets** and click **MANU-AI-Setup.exe**. If there is no release or installer listed, skip to [Run from source](#run-from-source) or use the installer supplied separately. The green **Code → Download ZIP** button downloads developer files.
4. Open **File Explorer → Downloads**. Check that you have the expected installer. This early build is unsigned. If Windows blocks it, leave security protections on and check the source or contact the maintainer.
5. Double-click **MANU-AI-Setup.exe** once. Setup installs under your Windows user account, creates Desktop and Start menu shortcuts and tries to launch the app.
6. If the window does not appear, open **Start**, search for **MANU AI** and click it. For future launches, double-click the desktop icon.

You do not need Git, Node.js, Python, Docker or a separate database for this installation. The installer works offline. Cloud chat and web research require internet access.

### Optional download check

In Downloads, right-click an empty area and choose **Open in Terminal**. In PowerShell, run the following command and compare its output with the checksum in the same release.

```powershell
Get-FileHash .\MANU-AI-Setup.exe -Algorithm SHA256
```

If the values differ, do not run the file. Download it again from the trusted release.

## 2. Connect one model

A **provider** runs the AI service. A **model ID** tells the service which model to use. An **API key** gives the app permission to use your provider account. Choose just one path to start.

| Choose this | What you need | Where the request goes |
| --- | --- | --- |
| OpenAI | An API key and available API billing or credits | OpenAI |
| Ollama | Ollama running with a downloaded chat model | Your PC when using the default local address |
| LM Studio | A loaded chat model and the local server started | Your PC when using the default local address |
| Other compatible provider | A streaming chat model, service address and any required key | The endpoint you select |

### Option A · OpenAI

1. Sign in to the [OpenAI API platform](https://platform.openai.com/api-keys) and create a secret key. Check your API billing and spending limits. ChatGPT Plus does not supply an API key or cover API usage.
2. In MANU AI click **Connections** and select **OpenAI**.
3. Check the address is exactly `https://api.openai.com/v1`. Give the account a label such as `My OpenAI`.
4. Paste the key into **API key**. Enter a chat model ID available to your account, for example `gpt-4o-mini` if offered.
5. Click **Save account**, then **Discover models**. Choose or enter a model that supports streaming chat completions. Click **Use model**.
6. Choose the saved account at the top of the window. Continue to step 3.

Keep your key private. Never put it in a message, screenshot, Git commit or Memory. If you expose it, revoke it with the provider and create a new one.

### Option B · Ollama on your PC

1. Install [Ollama for Windows](https://ollama.com/download/windows) and open it.
2. Open PowerShell. Download a small example model and check its installed name.

```powershell
ollama pull llama3.2:1b
ollama list
```

3. Keep Ollama running. In MANU AI open **Connections → Ollama**.
4. Leave the URL as `http://127.0.0.1:11434/v1`. Set the label to `Local`, leave the key blank for the default local setup and enter the exact name from the list, such as `llama3.2:1b`.
5. Click **Save account → Discover models**, then select the model and click **Use model**.

Model downloads can be large. Speed depends on your PC. Start with ordinary chat because small models may struggle with structured team plans. Once downloaded, local text chat can work offline while the server runs.

### Option C · LM Studio or another service

In [LM Studio](https://lmstudio.ai/), download and load a chat model, then start the local server. In Connections select **LM Studio**. Check the address against the server panel. The app defaults to `http://127.0.0.1:1234/v1`. Copy the model ID, enter a label and supply a key if you enabled authentication. Save and select the model.

Other presets include Gemini, Groq, OpenRouter, DeepSeek, Mistral, xAI, Together and Fireworks. These use an OpenAI-compatible interface. Compatibility varies by model. For **Custom**, use a trusted HTTPS base URL without the final `/chat/completions` path. The app adds that part automatically. Only loopback addresses can use plain HTTP.

## 3. Test your first chat

1. Click **New chat** and check the account selector at the top.
2. Leave Team off. Type “Explain a JavaScript array in two sentences and show one example.”
3. Press **Enter** to send. Use **Shift + Enter** for a new line. You should see the reply appear progressively. The square button stops generation.
4. Close and reopen the app. Find the conversation in **History** using a word from the message.

Saving an account only stores the settings. Discover models tests the list request. A successful reply confirms that your chosen model can actually chat.

## How the model works

MANU AI sends your current message, recent conversation context (up to 30 entries) and saved Memory notes to the selected model. It displays text as it arrives and saves completed messages in a local SQLite database. It does not train a new model on your computer. Changing providers in an existing thread can share earlier messages with the new provider. Start a fresh chat and clear shared notes before switching if needed.

## Features

| Tool | How to use it |
| --- | --- |
| Chat | Search history, copy a reply, stop a response or use the speaker controls to hear it read aloud. |
| Studio | Click **Open folder**, select a UTF-8 text file up to 1 MB, edit it and choose **Save file**. Review the path in the confirmation. Save before opening another file. |
| Code generation | Ask for a fenced code block. Click **Open in Studio** under the code, open a folder, enter a relative path such as `src/hello.js`, review and save. |
| PowerShell | Open a folder, enter `Get-Location` in Studio and click **Run**. Review the command before allowing it. Commands run with your Windows permissions and can affect files outside the folder. |
| Research | Enter a public HTTPS URL and click **Extract**. Review up to 16,000 characters of visible text. **Add to draft** lets you edit it before sending. Some sites block extraction. |
| Memory | Write a preference such as “Use beginner-friendly explanations” and click **Save notes**. Clear the text and save again to remove it from future instructions. |
| Voice | Select an OpenAI account, allow microphone access and click the microphone. **Stop & transcribe** sends the audio to OpenAI using whisper-1. Check the draft before sending. Read-aloud uses system voices. |
| Usage | The sidebar counts completed replies and tokens reported by providers. Missing usage data can cause undercounting. Check provider billing for actual charges. |

### Try a team of agents

1. In **Agents**, add a specialist named **Planner** with the instruction “Break the task into small steps.”
2. Add **Reviewer** with “Find mistakes, missing tests and edge cases.”
3. Leave **Follow manager account** selected or choose a different account for a specialist.
4. Start a new chat. Check that **Team on** appears and choose a manager model in the top selector.
5. Ask “Plan a simple to-do app. Have Planner outline it and Reviewer check it.”
6. The manager produces a task list. Up to eight tasks run in order. Each specialist can see recent outputs. The manager reviews the results and gives a final answer. The model decides which specialists to use.

Team mode can use up to ten provider calls for one prompt. Each call can cost money. Specialists can receive information across providers. Turn Team off for a single reply. The app does not automatically save generated files or run suggested commands.

## Troubleshooting

| What happened | What to try |
| --- | --- |
| I downloaded a ZIP and cannot find setup | Open **Releases → Assets** for the installer. Source ZIPs require the developer steps below. |
| The shortcut does nothing | Check Start for MANU AI, close any existing instance and retry. If it still fails, record your Windows version and any error text. |
| No answer or 401 | Check the selected account and key. Remove the incorrect connection and add it again. |
| 404 or model unavailable | Check the base URL and exact model ID. Choose a chat model available to your account. |
| 429 | Check spending limits, remaining credits and rate limits. Wait before retrying. |
| Local connection refused | Start Ollama or LM Studio, load the model and check the port. |
| Discover models fails | Some servers support chat but lack the model list endpoint. Enter the exact model ID manually and test chat. |
| Team stops with a JSON error | Switch to a model that follows structured instructions, or turn Team off. |
| Microphone fails | Select OpenAI and check Windows microphone permissions for desktop apps. |
| A file will not open | Choose a UTF-8 text file within the selected folder. Symbolic links and files over 1 MB are rejected. |

### Update or uninstall

Close the app before running a newer installer. Back up your data first. To uninstall, open **Windows Settings → Apps**, find **MANU AI** and select **Uninstall**. Local history may remain. To locate the database, press **Windows + R**, enter `%APPDATA%` and look for the app folder containing `workspace.sqlite`. Close the app before copying it. Saved API keys use operating-system encryption. Chats, notes and file contents are ordinary text. Keep backups private.

## Run from source

Use this section if you want to edit the project or the installer is unavailable. Install [Node.js 24](https://nodejs.org/en/download) with npm. For the Git method, also install [Git for Windows](https://git-scm.com/download/win). Reopen PowerShell after installation.

**Without Git** — On GitHub select **Code → Download ZIP**. Right-click the ZIP, choose **Extract All**, open the folder containing `package.json`, then right-click inside it and select **Open in Terminal**.

**With Git** — Open PowerShell and run these commands one at a time.

```powershell
git clone https://github.com/Manojrex/MANU-AI.git
cd MANU-AI
```

**For either method**, run the following in the folder containing `package.json`. Wait for each command to finish.

```powershell
node --version
npm.cmd ci
npm.cmd test
npm.cmd start
```

The first install needs internet access. The test command runs three checks using test responses. Start compiles the interface and opens Electron. On later launches from source use `npm.cmd start`. If Electron is missing, run `node node_modules/electron/install.js` and retry. Use a clean checkout for packaging.

### Build a Windows installer

On Windows x64, install [NSIS 3](https://nsis.sourceforge.io/Download) and make sure makensis is on your PATH. After npm ci, run these commands in a fresh source folder.

```powershell
npm.cmd run build
node package.cjs
makensis installer.nsi
```

The output is `MANU-AI-Setup.exe`. Keep generated executables out of Git. Upload the installer and checksum as GitHub Release assets.

## Current limits

This is an early unsigned build. Automated tests use simulated provider responses. Windows installation, live provider calls and audio still need device testing. The app does not provision a local model, browse autonomously, schedule jobs or control the whole computer. See [architecture](ARCHITECTURE.md) and [development status](DEVELOPMENT_STATUS.md) for technical details.
