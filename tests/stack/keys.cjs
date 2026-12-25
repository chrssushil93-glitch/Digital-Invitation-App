// Writes a made-up local JWT secret and the two keys signed with it. Prints nothing.
const fs = require("fs"), crypto = require("crypto"), path = require("path");
const out = path.join(__dirname, "keys.env");
if (fs.existsSync(out)) process.exit(0);
const secret = crypto.randomBytes(32).toString("hex");
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sign = (p) => { const h = b64({ alg: "HS256", typ: "JWT" }), b = b64(p);
  return `${h}.${b}.${crypto.createHmac("sha256", secret).update(`${h}.${b}`).digest("base64url")}`; };
const iat = Math.floor(Date.now() / 1000), exp = iat + 10 * 365 * 86400;
fs.writeFileSync(out, [`JWT_SECRET=${secret}`, `ANON_KEY=${sign({ iss: "supabase", role: "anon", iat, exp })}`,
  `SERVICE_KEY=${sign({ iss: "supabase", role: "service_role", iat, exp })}`,
  `PAYMENTS_DB_SECRET=${crypto.randomBytes(24).toString("hex")}`, `SETTINGS_ENCRYPTION_KEY=${crypto.randomBytes(32).toString("hex")}`].join("\n") + "\n", { mode: 0o600 });
