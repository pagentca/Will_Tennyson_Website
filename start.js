const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");

const ROOT = __dirname;
const PREFERRED_PORT = Number(process.env.PORT) || 3000;
const SITE_MARKER = "Will Tennyson";

const MIME = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

function send(res, status, body, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type });
  res.end(body);
}

function resolvePath(urlPath) {
  const decoded = decodeURIComponent((urlPath || "/").split("?")[0]);
  const resolved = path.normalize(path.join(ROOT, decoded));
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) return null;
  return resolved;
}

function isPortFree(port) {
  return new Promise((resolve, reject) => {
    const tester = net.createServer();
    tester.once("error", (err) => {
      if (err.code === "EADDRINUSE") resolve(false);
      else reject(err);
    });
    tester.once("listening", () => tester.close(() => resolve(true)));
    tester.listen(port);
  });
}

function findFreePort(startPort) {
  return new Promise((resolve, reject) => {
    const tryPort = (port) => {
      isPortFree(port)
        .then((free) => (free ? resolve(port) : tryPort(port + 1)))
        .catch(reject);
    };
    tryPort(startPort);
  });
}

function siteAlreadyRunning(port) {
  return new Promise((resolve) => {
    const req = http.get({ hostname: "127.0.0.1", port, path: "/", timeout: 800 }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        body += chunk;
        if (body.length > 4000) req.destroy();
      });
      res.on("end", () => resolve(res.statusCode === 200 && body.includes(SITE_MARKER)));
    });
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
  });
}

const server = http.createServer((req, res) => {
  let filePath = resolvePath(req.url);
  if (!filePath) return send(res, 403, "Forbidden");

  fs.stat(filePath, (statErr, stat) => {
    if (!statErr && stat.isDirectory()) filePath = path.join(filePath, "index.html");
    fs.readFile(filePath, (readErr, data) => {
      if (readErr) return send(res, 404, "Not found");
      const type = MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream";
      res.writeHead(200, { "Content-Type": type });
      res.end(data);
    });
  });
});

async function start() {
  const preferredFree = await isPortFree(PREFERRED_PORT);
  if (!preferredFree) {
    if (await siteAlreadyRunning(PREFERRED_PORT)) {
      console.log(`Already running at http://localhost:${PREFERRED_PORT}`);
      return;
    }
    const port = await findFreePort(PREFERRED_PORT + 1);
    server.listen(port, () => {
      console.log(`Port ${PREFERRED_PORT} is in use. Serving http://localhost:${port}`);
    });
    return;
  }

  server.listen(PREFERRED_PORT, () => {
    console.log(`Serving http://localhost:${PREFERRED_PORT}`);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
