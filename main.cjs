const {
  app,
  BrowserWindow,
  dialog,
  safeStorage,
  ipcMain,
} = require("electron");
const fs = require("node:fs"),
  path = require("node:path"),
  { DatabaseSync } = require("node:sqlite"),
  { randomUUID: id } = require("node:crypto"),
  { endpoint, request, stream } = require("./core.cjs");
let win, db, root, controller;
function put(k, v) {
  db.prepare("INSERT OR REPLACE INTO store VALUES (?,?)").run(
    k,
    JSON.stringify(v),
  );
}
function get(k, f) {
  const x = db.prepare("SELECT v FROM store WHERE k=?").get(k);
  return x ? JSON.parse(x.v) : f;
}
const accounts = () => get("accounts", []);
function account(key) {
  const a = accounts().find((x) => x.id === key);
  if (!a) throw Error("Select an account in Connections.");
  return {
    ...a,
    key: a.secret
      ? safeStorage.decryptString(Buffer.from(a.secret, "base64"))
      : "",
  };
}
const send = (x) => win.webContents.send("update", x);
async function confirm(message, detail) {
  if (
    (
      await dialog.showMessageBox(win, {
        message,
        detail,
        type: "warning",
        buttons: ["Cancel", "Allow once"],
        defaultId: 0,
        cancelId: 0,
      })
    ).response !== 1
  )
    throw Error("Cancelled");
}
function local(name = "") {
  if (!root) throw Error("Open a folder first.");
  if (name.split(/[\\/]/).some((x) => x === ".." || x.includes(":")))
    throw Error("Invalid path");
  const p = path.resolve(root, name);
  if (
    p !== root &&
    !p.startsWith(root + path.sep) &&
    !(root.endsWith(path.sep) && p.startsWith(root))
  )
    throw Error("Outside workspace");
  let t = root;
  for (const part of path.relative(root, p).split(path.sep)) {
    t = path.join(t, part);
    if (fs.lstatSync(t, { throwIfNoEntry: false })?.isSymbolicLink())
      throw Error("Links are disabled");
  }
  return p;
}
async function run(x) {
  if (controller) throw Error("Another request is active");
  controller = new AbortController();
  const signal = controller.signal;
  const threads = get("threads", []);
  let t = threads.find((a) => a.id === x.thread);
  if (!t) {
    t = { id: id(), title: x.text.slice(0, 44), log: [] };
    threads.unshift(t);
  }
  function add(role, name, content, meta = {}) {
    t.log.push({ role, name, content, ...meta });
    put("threads", threads);
    send({ thread: t });
  }
  try {
    add("user", "You", x.text);
    const team = x.team ? get("agents", []) : [];
    const manager = account(x.account);
    const ask = async (name, instruction, a = manager) => {
      signal.throwIfAborted();
      send({ start: name });
      const messages = [
        {
          role: "system",
          content: instruction + "\nWorkspace notes: " + get("notes", ""),
        },
        ...t.log
          .slice(-30)
          .map((m) => ({ role: m.role, content: m.name + ": " + m.content })),
      ];
      const result = await stream(
        a,
        messages,
        (chunk) => send({ chunk }),
        AbortSignal.any([signal, AbortSignal.timeout(300000)]),
      );
      add("assistant", name, result.out, {
        model: a.model,
        tokens: result.tokens,
        time: Date.now(),
      });
      return result.out;
    };
    if (team.length) {
      const plan = await ask(
        "Manager",
        "Delegate the user request. Return only a JSON array of objects with integer index and string task. Available specialists: " +
          JSON.stringify(
            team.map((a, index) => ({ index, name: a.name, role: a.role })),
          ),
      );
      const tasks = JSON.parse(
        plan.slice(plan.indexOf("["), plan.lastIndexOf("]") + 1),
      );
      if (!tasks.length) throw Error("Manager returned no tasks");
      for (const job of tasks.slice(0, 8)) {
        const agent = team[job.index];
        if (!agent || typeof job.task !== "string")
          throw Error("Invalid delegation from manager");
        await ask(
          agent.name,
          agent.role + "\nYour assigned task: " + job.task,
          agent.account ? account(agent.account) : manager,
        );
      }
      await ask(
        "Manager",
        "Review the specialist outputs and deliver the final answer to the user.",
      );
    } else
      await ask(
        "Manu",
        "Act as a helpful engineering assistant. You cannot run commands directly. For code use fenced blocks.",
      );
  } catch (e) {
    add("assistant", "Run stopped", signal.aborted ? "Cancelled" : e.message);
    throw e;
  } finally {
    controller = null;
  }
}
async function handle(e, op, x) {
  if (
    e.sender !== win.webContents ||
    e.senderFrame !== win.webContents.mainFrame
  )
    throw Error("Untrusted window");
  switch (op) {
    case "state":
      return {
        accounts: accounts().map(({ secret, ...a }) => a),
        threads: get("threads", []),
        agents: get("agents", []),
        notes: get("notes", ""),
        root,
      };
    case "connect": {
      const url = endpoint(x.url);
      if (x.key && !safeStorage.isEncryptionAvailable())
        throw Error("System credential encryption unavailable");
      const secret = x.key
        ? safeStorage.encryptString(x.key).toString("base64")
        : "";
      const a = { id: id(), name: x.name, url, secret, model: x.model };
      put("accounts", [...accounts(), a]);
      return a.id;
    }
    case "models":
      return (
        await (
          await request(
            account(x),
            "/models",
            undefined,
            AbortSignal.timeout(20000),
          )
        ).json()
      ).data.map((m) => m.id);
    case "model":
      put(
        "accounts",
        accounts().map((a) => (a.id === x.id ? { ...a, model: x.model } : a)),
      );
      break;
    case "remove":
      if (controller) throw Error("Stop active run first");
      if (["threads", "accounts", "agents"].includes(x.list))
        put(
          x.list,
          get(x.list, []).filter((a) => a.id !== x.id),
        );
      break;
    case "agent":
      put("agents", [...get("agents", []), { ...x, id: id() }]);
      break;
    case "notes":
      put("notes", x);
      break;
    case "run":
      return run(x);
    case "stop":
      controller?.abort();
      break;
    case "voice": {
      const a = account(x.id);
      if (a.url !== "https://api.openai.com/v1")
        throw Error("Choose an OpenAI account for transcription");
      const form = new FormData();
      form.append(
        "file",
        new Blob([x.bytes], { type: "audio/webm" }),
        "voice.webm",
      );
      form.append("model", "whisper-1");
      return (
        await (
          await request(
            a,
            "/audio/transcriptions",
            form,
            AbortSignal.timeout(90000),
          )
        ).json()
      ).text;
    }
    case "folder": {
      const r = await dialog.showOpenDialog(win, {
        properties: ["openDirectory"],
      });
      if (!r.canceled) root = fs.realpathSync(r.filePaths[0]);
      return root;
    }
    case "list":
      return fs
        .readdirSync(local(x), { withFileTypes: true })
        .filter((d) => !d.isSymbolicLink())
        .map((d) => ({ name: d.name, dir: d.isDirectory() }));
    case "read": {
      const p = local(x);
      if (fs.statSync(p).size > 1000000)
        throw Error("Text files up to 1 MB only");
      const s = fs.readFileSync(p, "utf8");
      if (s.includes("\0") || s.includes("�"))
        throw Error("Expected UTF-8 text");
      return s;
    }
    case "write": {
      const p = local(x.name);
      await confirm(
        "Save text file?",
        p +
          "\n" +
          (fs.existsSync(p) ? "Replace existing contents" : "Create new file"),
      );
      if (local(x.name) !== p) throw Error("Folder changed");
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, x.text);
      break;
    }
    case "shell": {
      const cwd = local();
      await confirm(
        "Run with your Windows permissions? Commands can affect files outside this folder.",
        cwd + "\n" + x,
      );
      return new Promise((resolve) =>
        require("node:child_process").execFile(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-Command", x],
          { cwd, timeout: 60000, windowsHide: true },
          (err, out, stderr) =>
            resolve(
              [out, stderr, err?.message].filter(Boolean).join("\n") ||
                "Completed",
            ),
        ),
      );
    }
    case "browse": {
      const u = new URL(x);
      if (u.protocol !== "https:") throw Error("Enter a full HTTPS address.");
      const b = new BrowserWindow({
        webPreferences: {
          partition: "research-" + id(),
          sandbox: true,
          nodeIntegration: false,
          contextIsolation: true,
        },
      });
      const w = b.webContents;
      w.session.setPermissionRequestHandler((a, d, cb) => cb(false));
      w.session.on("will-download", (e) => e.preventDefault());
      w.setWindowOpenHandler(() => ({ action: "deny" }));
      await b.loadURL(u.href);
      return await w.executeJavaScript(
        'location.href+"\\n"+document.title+"\\n"+document.body.innerText.slice(0,16000)',
      );
    }
    default:
      throw Error("Unknown operation");
  }
}
if (!app.requestSingleInstanceLock()) app.quit();
else
  app.whenReady().then(() => {
    db = new DatabaseSync(
      path.join(app.getPath("userData"), "workspace.sqlite"),
    );
    db.exec(
      "CREATE TABLE IF NOT EXISTS store(k TEXT PRIMARY KEY,v TEXT NOT NULL)",
    );
    win = new BrowserWindow({
      width: 1250,
      height: 820,
      minWidth: 900,
      minHeight: 620,
      backgroundColor: "#101116",
      autoHideMenuBar: true,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        preload: path.join(__dirname, "preload.cjs"),
      },
    });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    ipcMain.handle("desk", handle);
    win.loadFile(path.join(__dirname, "dist", "index.html"));
    win.on("closed", () => app.quit());
    app.on("second-instance", () => {
      win.restore();
      win.focus();
    });
  });
