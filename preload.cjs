const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desk", {
  call: (op, arg) => ipcRenderer.invoke("desk", op, arg),
  subscribe: (f) => ipcRenderer.on("update", (_, x) => f(x)),
});
