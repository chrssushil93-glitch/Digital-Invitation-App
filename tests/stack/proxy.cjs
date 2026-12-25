// One local address for the app, like a Supabase project URL: /rest/v1 -> PostgREST, /auth/v1 -> GoTrue.
const http = require("http");
const routes = [["/rest/v1", 3001], ["/auth/v1", 9999]];
http.createServer((req, res) => {
  const cors = { "access-control-allow-origin": req.headers.origin || "*", "access-control-allow-credentials": "true",
    "access-control-allow-headers": req.headers["access-control-request-headers"] || "*",
    "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS", "access-control-expose-headers": "content-range,content-profile,x-total-count" };
  if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
  const r = routes.find(([p]) => req.url === p || req.url.startsWith(p + "/") || req.url.startsWith(p + "?"));
  if (!r) { res.writeHead(404, { ...cors, "content-type": "application/json" }); return res.end('{"message":"not served locally"}'); }
  const up = http.request({ host: "127.0.0.1", port: r[1], method: req.method, path: req.url.slice(r[0].length) || "/",
    headers: { ...req.headers, host: `127.0.0.1:${r[1]}` } }, (u) => {
    const h = { ...u.headers }; for (const k of Object.keys(cors)) delete h[k];
    res.writeHead(u.statusCode, { ...h, ...cors }); u.pipe(res); });
  up.on("error", (e) => { res.writeHead(502, cors); res.end(String(e)); });
  req.pipe(up);
}).listen(54321, "127.0.0.1");
