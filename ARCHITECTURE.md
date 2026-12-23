# Desktop local edition
React and TypeScript compiled by Vite load from dist via file URL. Electron main owns SQLite, encrypted account records, provider streams, project access and subprocesses. No network listener. This iteration uses main-process services in place of a Python server.

## Internal API
Sandboxed preload exposes desk.call(operation, payload) and desk.subscribe(listener). Only the main application frame can invoke the dispatcher. state omits encrypted keys. connect accepts name, url, model and key. models takes account ID. run takes account, thread, text and team. stop aborts current generation. Notifications contain thread snapshots, speaker start or text chunk. See main.cjs for remaining payloads.

## Storage
SQLite store(k text primary key, v JSON text) holds accounts, threads with task logs and reported usage, agents and notes. API keys use Electron safeStorage. Chats, notes and project content are ordinary plaintext. Partial streamed answers are not checkpointed until completion. Single-user use only.
