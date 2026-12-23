function endpoint(raw) {
  const u = new URL(raw);
  if (
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    !(
      u.protocol === "https:" ||
      (u.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname))
    )
  )
    throw Error("Use HTTPS or a local HTTP server.");
  return u.href.replace(/\/+$/, "");
}
async function request(a, path, body, signal) {
  const r = await fetch(endpoint(a.url) + path, {
    signal,
    redirect: "error",
    method: body ? "POST" : "GET",
    headers: {
      ...(a.key ? { Authorization: "Bearer " + a.key } : {}),
      ...(body && !(body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
    },
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
  if (!r.ok)
    throw Error(
      "Provider returned " +
        r.status +
        " • " +
        ({
          401: "Check your API key",
          429: "Rate limit or billing quota",
          404: "Check model and base URL",
        }[r.status] || r.statusText),
    );
  return r;
}
async function stream(a, messages, emit, signal) {
  const r = await request(
    a,
    "/chat/completions",
    { model: a.model, messages, stream: true },
    signal,
  );
  let pending = "",
    out = "",
    usage;
  function line(l) {
    if (!l.startsWith("data:")) return;
    const data = l.slice(5).trim();
    if (!data || data === "[DONE]") return;
    const x = JSON.parse(data);
    if (x.error) throw Error("Provider stream failed");
    usage = x.usage || usage;
    const s = x.choices?.[0]?.delta?.content;
    if (s) {
      out += s;
      emit(s);
    }
  }
  for await (const chunk of r.body.pipeThrough(new TextDecoderStream())) {
    const rows = (pending + chunk).split("\n");
    pending = rows.pop();
    rows.forEach(line);
  }
  line(pending);
  if (!out) throw Error("No text received. Choose a streaming chat model.");
  return { out, tokens: usage?.total_tokens };
}
module.exports = { endpoint, request, stream };
