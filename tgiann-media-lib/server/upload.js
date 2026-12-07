// Discord webhook uploads: a file has to go as multipart binary, which Lua PerformHttpRequest corrupts; the Node
// runtime of the server sends it as it is.
const https = require("https");

const MAX_ATTEMPTS = 3;
const TIMEOUT_MS = 120000;

function post(targetUrl, filename, contentType, fileBuffer, cb) {
  const boundary = "----tgiannmedia" + Date.now().toString(16);
  const head = Buffer.from(
    `--${boundary}\r\n` +
      'Content-Disposition: form-data; name="payload_json"\r\n\r\n{}\r\n' +
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="files[0]"; filename="${filename}"\r\n` +
      `Content-Type: ${contentType}\r\n\r\n`
  );
  const body = Buffer.concat([head, fileBuffer, Buffer.from(`\r\n--${boundary}--\r\n`)]);

  const url = new URL(targetUrl);
  const req = https.request(
    {
      hostname: url.hostname,
      path: url.pathname + url.search,
      method: "POST",
      headers: {
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": body.length,
        "User-Agent": "tgiann-media-lib",
      },
    },
    (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => cb(res.statusCode || 0, data));
    }
  );
  req.on("error", (err) => cb(0, String(err)));
  req.setTimeout(TIMEOUT_MS, () => req.destroy(new Error("timeout")));
  req.write(body);
  req.end();
}

// cb(url | null, error | null); the webhook gets ?wait=true so Discord answers with the message and its attachment
function discordUpload(webhook, filename, contentType, base64, cb) {
  const fileBuffer = Buffer.from(base64, "base64");
  const target = webhook + (webhook.includes("?") ? "&" : "?") + "wait=true";
  const attempt = (n) => {
    post(target, filename, contentType, fileBuffer, (status, data) => {
      if (status >= 200 && status < 300) {
        let url = null;
        try {
          const parsed = JSON.parse(data);
          url = (parsed.attachments && parsed.attachments[0] && parsed.attachments[0].url) || null;
        } catch (err) {
          url = null;
        }
        cb(url, url ? null : "Discord answered without an attachment");
        return;
      }
      if (n < MAX_ATTEMPTS) {
        setTimeout(() => attempt(n + 1), n * 700);
        return;
      }
      cb(null, `HTTP ${status}: ${String(data).slice(0, 150)}`);
    });
  };
  attempt(1);
}

exports("MediaDiscordUpload", discordUpload);
