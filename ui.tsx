import React, { useState as use, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Plus,
  ArrowUp,
  Mic,
  Square,
  MessagesSquare,
  Blocks,
  Users,
  FolderCode,
  Globe,
  Notebook,
  AudioLines,
  Trash2,
  Copy,
  Code,
} from "lucide-react";
import "./style.css";
const bridge = (window as any).desk,
  call = bridge.call;
const urls: Record<string, string> = {
  OpenAI: "https://api.openai.com/v1",
  Ollama: "http://127.0.0.1:11434/v1",
  "LM Studio": "http://127.0.0.1:1234/v1",
  Gemini: "https://generativelanguage.googleapis.com/v1beta/openai",
  Groq: "https://api.groq.com/openai/v1",
  OpenRouter: "https://openrouter.ai/api/v1",
  DeepSeek: "https://api.deepseek.com",
  Mistral: "https://api.mistral.ai/v1",
  xAI: "https://api.x.ai/v1",
  Together: "https://api.together.xyz/v1",
  Fireworks: "https://api.fireworks.ai/inference/v1",
  Custom: "",
};
const nav = ["Chat", "Studio", "Agents", "Research", "Memory", "Connections"],
  icons = [MessagesSquare, FolderCode, Users, Globe, Notebook, Blocks];
type Row = {
  id: string;
  name: string;
  url: string;
  model: string;
  title: string;
  log: Msg[];
  role: string;
};
type Msg = { name: string; content: string; model?: string; tokens?: number };
type State = {
  threads: Row[];
  accounts: Row[];
  agents: Row[];
  root: string;
  notes: string;
};
function App() {
  const [s, S] = use<State>({
      threads: [],
      accounts: [],
      agents: [],
      root: "",
      notes: "",
    }),
    [page, P] = use(0),
    [cid, C] = use(localStorage.cid || ""),
    [tid, T] = use(localStorage.tid || ""),
    [draft, D] = use(""),
    [error, E] = use(""),
    [busy, B] = use(false),
    [partial, H] = use(""),
    [speaker, F] = use(""),
    [team, G] = use(false),
    [query, Q] = use(""),
    [preset, U] = use("OpenAI"),
    [models, M] = use<string[]>([]),
    [notes, N] = use(""),
    [address, A] = use(""),
    [web, W] = use(""),
    [name, L] = use(""),
    [code, K] = use(""),
    [cmd, J] = use(""),
    [output, O] = use(""),
    [dir, R] = use(""),
    [files, Y] = use<{ name: string; dir: boolean }[]>([]),
    [record, V] = use(false),
    [status, Z] = use("");
  const recorder = useRef<MediaRecorder | null>(null),
    end = useRef<HTMLDivElement>(null);
  const account = s.accounts.find((a) => a.id === cid),
    chat = s.threads.find((t) => t.id === tid),
    all = s.threads.flatMap((t) => t.log).filter((m) => m.model);
  async function refresh() {
    const state = await call("state");
    S(state);
    return state;
  }
  function select(id: string) {
    C(id);
    localStorage.cid = id;
    M([]);
  }
  function open(id: string) {
    T(id);
    localStorage.tid = id;
    P(0);
  }
  async function safe(fn: () => Promise<unknown>) {
    E("");
    Z("");
    try {
      await fn();
    } catch (e: any) {
      E(e.message || String(e));
    }
  }
  useEffect(() => {
    safe(async () => {
      const state = await refresh();
      N(state.notes);
      if (!state.accounts.some((a: Row) => a.id === cid))
        select(state.accounts[0]?.id || "");
    });
    bridge.subscribe((x: any) => {
      if (x.thread) {
        S((old) => ({
          ...old,
          threads: [
            x.thread,
            ...old.threads.filter((t) => t.id !== x.thread.id),
          ],
        }));
        T(x.thread.id);
        localStorage.tid = x.thread.id;
        H("");
        F("");
      }
      if (x.start) F(x.start);
      if (x.chunk) H((old) => old + x.chunk);
    });
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView();
  }, [partial, chat, page]);
  function send() {
    if (!draft.trim() || busy) return;
    if (!account) {
      P(5);
      return;
    }
    const text = draft;
    D("");
    B(true);
    safe(async () => {
      try {
        await call("run", {
          thread: tid,
          text,
          account: cid,
          team: team && s.agents.length > 0,
        });
      } finally {
        B(false);
        F("");
        H("");
      }
    });
  }
  function remove(list: string, id: string) {
    return (
      <button
        title="Remove"
        onClick={() =>
          safe(async () => {
            await call("remove", { list, id });
            const r = await refresh();
            if (id === cid) select(r.accounts[0]?.id || "");
            if (id === tid) open("");
          })
        }
      >
        <Trash2 />
      </button>
    );
  }
  async function mic() {
    if (record) {
      recorder.current?.stop();
      V(false);
      return;
    }
    if (account?.url !== urls.OpenAI)
      throw Error(
        "Select an OpenAI account for voice input. Recording is sent to OpenAI when stopped.",
      );
    const media = await navigator.mediaDevices.getUserMedia({ audio: true });
    const rec = new MediaRecorder(media, { mimeType: "audio/webm" });
    recorder.current = rec;
    rec.ondataavailable = (e) =>
      safe(async () => {
        media.getTracks().forEach((t) => t.stop());
        Z("Transcribing…");
        const text = await call("voice", {
          id: cid,
          bytes: await e.data.arrayBuffer(),
        });
        D((d) => d + " " + text);
        Z("");
      });
    rec.start();
    V(true);
  }
  async function list(path: string) {
    const entries = await call("list", path);
    Y(entries);
    R(path);
  }
  function attach(text: string) {
    D((d) => d + "\n" + text);
    P(0);
  }
  function form(fn: (v: Record<string, string>) => Promise<void>) {
    return (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const f = e.currentTarget,
        v = Object.fromEntries(new FormData(f)) as Record<string, string>;
      safe(async () => {
        await fn(v);
        f.reset();
        await refresh();
      });
    };
  }
  return (
    <div className="layout">
      <aside>
        <h3>
          <i>M</i> MANU AI
        </h3>
        <button
          className="new"
          disabled={busy}
          onClick={() => {
            open("");
            D("");
          }}
        >
          <Plus /> New chat
        </button>
        {nav.map((n, i) => {
          const Icon = icons[i];
          return (
            <button
              key={n}
              className={page === i ? "on" : ""}
              onClick={() => P(i)}
            >
              <Icon />
              {n}
            </button>
          );
        })}
        <small>HISTORY</small>
        <input
          placeholder="Search chats"
          value={query}
          onChange={(e) => Q(e.target.value)}
        />
        <section>
          {s.threads
            .filter((t) =>
              t.log.some((m) =>
                m.content.toLowerCase().includes(query.toLowerCase()),
              ),
            )
            .map((t) => (
              <div className="row" key={t.id}>
                <button
                  disabled={busy}
                  className={t.id === tid ? "on cut" : "cut"}
                  onClick={() => open(t.id)}
                >
                  {t.title}
                </button>
                {remove("threads", t.id)}
              </div>
            ))}
        </section>
        <footer>
          {all.length} replies · {all.reduce((a, m) => a + (m.tokens || 0), 0)}{" "}
          reported tokens
        </footer>
      </aside>
      <main>
        <header>
          <b>{nav[page]}</b>
          <span />
          {busy && "Running…"}
          <select value={cid} onChange={(e) => select(e.target.value)}>
            <option value="">Select account</option>
            {s.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} / {a.model}
              </option>
            ))}
          </select>
        </header>
        {(error || status) && (
          <button
            className={error ? "error" : "on"}
            onClick={() => {
              E("");
              Z("");
            }}
          >
            {error || status} ×
          </button>
        )}
        {page === 0 ? (
          <>
            <section>
              <article>
                {!chat ? (
                  <div className="hero">
                    <i>M</i>
                    <h1>What are we building?</h1>
                    <p>
                      {account
                        ? "Start a conversation or bring in a file from Studio."
                        : "Connect a model to start chatting, or open a local project."}
                    </p>
                    <div className="row">
                      <button
                        className="panel"
                        onClick={() => P(account ? 2 : 5)}
                      >
                        <Blocks />
                        {account ? "Build a team" : "Connect a model"}
                      </button>
                      <button className="panel" onClick={() => P(1)}>
                        <FolderCode />
                        Open Studio
                      </button>
                    </div>
                  </div>
                ) : (
                  chat.log.map((m, i) => (
                    <div className="msg" key={i}>
                      <b>{m.name}</b> <em>{m.model}</em>
                      {m.content.split(/```/).map((v, j) =>
                        j % 2 ? (
                          <pre key={j}>
                            {v}
                            <button
                              onClick={() => {
                                K(v.replace(/^[^\n]*\n/, ""));
                                L("");
                                P(1);
                              }}
                            >
                              <Code />
                              Open in Studio
                            </button>
                          </pre>
                        ) : (
                          <div key={j}>{v}</div>
                        ),
                      )}
                      <div className="row">
                        <button
                          title="Copy"
                          onClick={() =>
                            navigator.clipboard.writeText(m.content)
                          }
                        >
                          <Copy />
                        </button>
                        <button
                          title="Read aloud"
                          onClick={() => {
                            speechSynthesis.cancel();
                            speechSynthesis.speak(
                              new SpeechSynthesisUtterance(m.content),
                            );
                          }}
                        >
                          <AudioLines />
                        </button>
                        <button
                          title="Stop reading"
                          onClick={() => speechSynthesis.cancel()}
                        >
                          <Square />
                        </button>
                      </div>
                    </div>
                  ))
                )}
                {speaker && (
                  <div className="msg">
                    <b>{speaker}</b>
                    <div>{partial || "Thinking…"}</div>
                  </div>
                )}
                <div ref={end} />
              </article>
            </section>
            <div className="composer panel">
              <textarea
                placeholder="Message Manu… "
                value={draft}
                onChange={(e) => D(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <div className="row">
                <button
                  className={team ? "on" : ""}
                  onClick={() => (s.agents.length ? G(!team) : P(2))}
                >
                  <Users />
                  {team && s.agents.length ? "Team on" : "Team"}
                </button>
                <span />
                <button
                  title="Record and send audio to OpenAI on stop"
                  onClick={() => safe(mic)}
                >
                  {record ? (
                    <>
                      <Square />
                      Stop & transcribe
                    </>
                  ) : (
                    <Mic />
                  )}
                </button>
                <button
                  className="primary"
                  title={busy ? "Stop" : "Send"}
                  onClick={() => (busy ? call("stop") : send())}
                >
                  {busy ? <Square /> : <ArrowUp />}
                </button>
              </div>
            </div>
          </>
        ) : (
          <section>
            <article>
              {page === 5 && (
                <>
                  <h1>Connections</h1>
                  <p>
                    Use an OpenAI-compatible endpoint. Keys are encrypted
                    locally. Confirm the destination before entering a key.
                  </p>
                  <form
                    onSubmit={form(async (v) => {
                      select(await call("connect", v));
                      Z("Account saved. Discover models to test access.");
                    })}
                  >
                    <select value={preset} onChange={(e) => U(e.target.value)}>
                      {Object.keys(urls).map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                    <input
                      key={preset}
                      name="url"
                      type="url"
                      defaultValue={urls[preset]}
                      required
                      placeholder="API base URL"
                    />
                    <input name="name" placeholder="Account label" required />
                    <input
                      type="password"
                      autoComplete="off"
                      name="key"
                      placeholder="API key · optional for local"
                    />
                    <input
                      name="model"
                      required
                      placeholder="Model ID, e.g. gpt-4o-mini"
                    />
                    <button className="primary">Save account</button>
                  </form>
                  {s.accounts.map((a) => (
                    <div className="row panel" key={a.id}>
                      <button
                        className={cid === a.id ? "on" : ""}
                        onClick={() => select(a.id)}
                      >
                        {a.name} / {a.model}
                      </button>
                      <span />
                      {remove("accounts", a.id)}
                    </div>
                  ))}
                  {account && (
                    <>
                      <button
                        onClick={() =>
                          safe(async () => {
                            const m = await call("models", cid);
                            M(m);
                            Z(m.length + " models returned");
                          })
                        }
                      >
                        Discover models
                      </button>
                      <form
                        key={cid}
                        onSubmit={form(async (v) => {
                          await call("model", { id: cid, ...v });
                          P(0);
                        })}
                      >
                        <input
                          list="models"
                          name="model"
                          required
                          defaultValue={account.model}
                        />
                        <datalist id="models">
                          {models.map((m) => (
                            <option key={m}>{m}</option>
                          ))}
                        </datalist>
                        <button>Use model</button>
                      </form>
                    </>
                  )}
                </>
              )}
              {page === 2 && (
                <>
                  <h1>Agent team</h1>
                  <p>
                    Enable Team in chat. The selected model assigns tasks and
                    reviews the results. Specialists receive recent conversation
                    history including prior outputs and memory. Each call may
                    incur charges.
                  </p>
                  <form
                    onSubmit={form(async (v) => {
                      await call("agent", v);
                      G(true);
                    })}
                  >
                    <input name="name" required placeholder="Specialist name" />
                    <textarea
                      name="role"
                      required
                      placeholder="Role and instructions"
                    />
                    <select name="account">
                      <option value="">Follow manager account</option>
                      {s.accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                    <button className="primary">Add specialist</button>
                  </form>
                  {s.agents.map((a) => (
                    <div className="panel row" key={a.id}>
                      <b>{a.name}</b>
                      <span>{a.role}</span>
                      {remove("agents", a.id)}
                    </div>
                  ))}
                </>
              )}
              {page === 4 && (
                <>
                  <h1>Shared memory</h1>
                  <p>
                    Saved notes go to every model you chat with, including
                    specialists.
                  </p>
                  <textarea
                    rows={12}
                    value={notes}
                    onChange={(e) => N(e.target.value)}
                  />
                  <button
                    className="primary"
                    onClick={() =>
                      safe(async () => {
                        await call("notes", notes);
                        Z("Notes saved");
                      })
                    }
                  >
                    Save notes
                  </button>
                </>
              )}
              {page === 3 && (
                <>
                  <h1>Research</h1>
                  <p>
                    Open a public page in an isolated window and extract visible
                    text. Review untrusted content before adding it to chat.
                  </p>
                  <div className="row">
                    <input
                      placeholder="https://"
                      value={address}
                      onChange={(e) => A(e.target.value)}
                    />
                    <button
                      className="primary"
                      onClick={() =>
                        safe(async () => {
                          W("");
                          W(await call("browse", address));
                        })
                      }
                    >
                      Extract
                    </button>
                  </div>
                  <textarea
                    rows={16}
                    value={web}
                    onChange={(e) => W(e.target.value)}
                  />
                  <button disabled={!web} onClick={() => attach(web)}>
                    Add to draft
                  </button>
                </>
              )}
              {page === 1 && (
                <>
                  <div className="row">
                    <button
                      className="primary"
                      onClick={() =>
                        safe(async () => {
                          if (await call("folder")) {
                            await refresh();
                            await list("");
                            L("");
                          }
                        })
                      }
                    >
                      Open folder
                    </button>
                    {s.root} / {dir}
                  </div>
                  <div className="files">
                    {dir && (
                      <button
                        onClick={() =>
                          safe(() =>
                            list(dir.split("/").slice(0, -1).join("/")),
                          )
                        }
                      >
                        ↑ Parent
                      </button>
                    )}
                    {files.map((f) => {
                      const path = [dir, f.name].filter(Boolean).join("/");
                      return (
                        <button
                          key={path}
                          onClick={() =>
                            safe(async () => {
                              if (f.dir) return list(path);
                              const text = await call("read", path);
                              K(text);
                              L(path);
                            })
                          }
                        >
                          {f.dir ? "▸ " : ""}
                          {f.name}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    placeholder="Relative path · src/app.js"
                    value={name}
                    onChange={(e) => L(e.target.value)}
                  />
                  <textarea
                    className="code"
                    rows={13}
                    spellCheck={false}
                    value={code}
                    onChange={(e) => K(e.target.value)}
                    placeholder="Edit UTF-8 source here"
                  />
                  <div className="row">
                    <button
                      className="primary"
                      disabled={!name}
                      onClick={() =>
                        safe(async () => {
                          await call("write", { name, text: code });
                          Z("Saved " + name);
                          await list(dir);
                        })
                      }
                    >
                      Save file
                    </button>
                    <button onClick={() => attach(name + "\n" + code)}>
                      Add to draft
                    </button>
                  </div>
                  <h3>PowerShell</h3>
                  <div className="row">
                    <input
                      value={cmd}
                      onChange={(e) => J(e.target.value)}
                      placeholder="Enter a command"
                    />
                    <button
                      disabled={!cmd}
                      onClick={() =>
                        safe(async () => {
                          O("");
                          O(await call("shell", cmd));
                        })
                      }
                    >
                      Run
                    </button>
                  </div>
                  <pre>{output}</pre>
                </>
              )}
            </article>
          </section>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("app")!).render(<App />);
