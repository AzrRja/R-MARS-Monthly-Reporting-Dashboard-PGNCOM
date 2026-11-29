const http = require('http');

const GATEWAY_PORT = process.env.GATEWAY_PORT || 8088;
const WEB_TARGET = process.env.WEB_TARGET || 'http://127.0.0.1:3000';
const API_TARGET = process.env.API_TARGET || 'http://127.0.0.1:3100';

const server = http.createServer((clientReq, clientRes) => {
  const isApi = clientReq.url.startsWith('/api/') || clientReq.url === '/api';
  const targetBase = isApi ? API_TARGET : WEB_TARGET;
  const targetPath = isApi ? (clientReq.url.replace(/^\/api/, '') || '/') : clientReq.url;
  const targetUrl = new URL(targetPath, targetBase);

  const forwardHeaders = { ...clientReq.headers };
  forwardHeaders.host = targetUrl.host;
  forwardHeaders['x-forwarded-host'] = clientReq.headers.host || '';
  forwardHeaders['x-forwarded-proto'] = clientReq.headers['x-forwarded-proto'] || 'http';

  const proxyReq = http.request(
    {
      hostname: targetUrl.hostname,
      port: targetUrl.port,
      path: targetUrl.pathname + targetUrl.search,
      method: clientReq.method,
      headers: forwardHeaders,
    },
    (proxyRes) => {
      clientRes.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(clientRes, { end: true });
    }
  );

  proxyReq.on('error', (err) => {
    if (!clientRes.headersSent) {
      clientRes.writeHead(502, { 'Content-Type': 'application/json' });
      clientRes.end(JSON.stringify({ error: 'Bad Gateway', message: err.message }));
    }
  });

  clientReq.pipe(proxyReq, { end: true });
});

// Handle WebSocket upgrades (HMR / WebSockets)
server.on('upgrade', (req, socket, head) => {
  const isApi = req.url.startsWith('/api/') || req.url === '/api';
  const targetPort = isApi ? 3100 : 3000;
  const targetPath = isApi ? (req.url.replace(/^\/api/, '') || '/') : req.url;

  const proxyReq = http.request({
    hostname: '127.0.0.1',
    port: targetPort,
    path: targetPath,
    method: req.method,
    headers: req.headers,
  });

  proxyReq.on('upgrade', (proxyRes, proxySocket, proxyHead) => {
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\n` +
      Object.entries(proxyRes.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n') +
      `\r\n\r\n`
    );
    if (proxyHead && proxyHead.length) proxySocket.unshift(proxyHead);
    if (head && head.length) socket.unshift(head);
    proxySocket.pipe(socket);
    socket.pipe(proxySocket);
  });

  proxyReq.on('error', () => {
    socket.destroy();
  });

  proxyReq.end();
});

server.listen(GATEWAY_PORT, '0.0.0.0', () => {
  console.log(`[R-MARS Gateway] Running on http://127.0.0.1:${GATEWAY_PORT}`);
  console.log(` -> Web target: ${WEB_TARGET}`);
  console.log(` -> API target: ${API_TARGET}`);
});
