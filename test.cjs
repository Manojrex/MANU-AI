const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { stream, endpoint } = require("./core.cjs");
test("reject unsafe endpoints", () => {
  for (const s of [
    "http://example.com",
    "https://user:pass@example.org",
    "file:///etc",
    "https://example.org/?key=a",
  ])
    assert.throws(() => endpoint(s));
  assert.equal(
    endpoint("http://localhost:8080/v1/"),
    "http://localhost:8080/v1",
  );
});
test("stream split UTF-8 chunks", async (t) => {
  const bytes = new TextEncoder().encode(
    'data: {"choices":[{"delta":{"content":"🌍"}}]}\n\ndata: [DONE]\n',
  );
  t.mock.method(
    global,
    "fetch",
    async () =>
      new Response(
        new ReadableStream({
          start(c) {
            for (const b of bytes) c.enqueue(Uint8Array.of(b));
            c.close();
          },
        }),
      ),
  );
  const parts = [];
  assert.equal(
    (await stream({ url: "https://example.org" }, [], (x) => parts.push(x)))
      .out,
    "🌍",
  );
  assert.deepEqual(parts, ["🌍"]);
});
test("desktop IPC, SQLite persistence, team and files", async (t) => {
  const fs = require("fs"),
    os = require("os"),
    path = require("path"),
    mod = require("module");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "manu-test-"));
  const webContents = { setWindowOpenHandler() {}, on() {}, send() {} };
  let handler;
  const electron = {
    app: {
      requestSingleInstanceLock: () => true,
      whenReady: () => Promise.resolve(),
      getPath: () => temp,
      on() {},
    },
    BrowserWindow: class {
      webContents = webContents;
      loadFile() {}
      on() {}
    },
    ipcMain: { handle: (k, h) => (handler = h) },
    dialog: {
      showOpenDialog: () => ({ filePaths: [temp] }),
      showMessageBox: () => ({ response: 1 }),
    },
  };
  const real = mod._load;
  t.mock.method(mod, "_load", function (k, ...args) {
    return k === "electron" ? electron : real.call(this, k, ...args);
  });
  const boot = async () => {
    delete require.cache[require.resolve("./main.cjs")];
    require("./main.cjs");
    await Promise.resolve();
  };
  await boot();
  const call = (k, x) => handler({ sender: webContents }, k, x);
  const replies = ['[{"index":0,"task":"review"}]', "reviewed", "complete"];
  t.mock.method(
    global,
    "fetch",
    async () =>
      new Response(
        "data: " +
          JSON.stringify({
            choices: [{ delta: { content: replies.shift() } }],
          }) +
          "\n",
      ),
  );
  const account = await call("connect", {
    url: "http://localhost:11434/v1",
    model: "local",
  });
  await call("agent", { name: "Reviewer", role: "review" });
  await call("run", { text: "test", account, team: true });
  await boot();
  assert.equal((await call("state")).threads[0].log.at(-1).content, "complete");
  await call("folder");
  await assert.rejects(call("read", "../test"));
  await call("write", { name: "src/a.txt", text: "abc" });
  assert.equal(await call("read", "src/a.txt"), "abc");
});
