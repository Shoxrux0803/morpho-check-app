const assert = require('node:assert/strict');
const http = require('node:http');
const { test } = require('node:test');
const express = require('express');
const setupProxy = require('../src/setupProxy');

const listen = (server) =>
  new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const close = (server) =>
  new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve()))
  );

test('development proxy preserves API paths, queries and login bodies', async () => {
  const backend = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ url: req.url, method: req.method, body }));
  });
  const app = express();
  const frontend = http.createServer(app);
  const previousTarget = process.env.REACT_APP_PROXY_TARGET;
  try {
    await listen(backend);
    process.env.REACT_APP_PROXY_TARGET = `http://127.0.0.1:${backend.address().port}`;
    setupProxy(app);
    app.use((req, res) => res.status(200).send('frontend'));
    await listen(frontend);
    const origin = `http://127.0.0.1:${frontend.address().port}`;

    for (const path of [
      '/api',
      '/api/utils/geo-ip',
      '/api/ai/chat/public-status?_t=123',
    ]) {
      const response = await fetch(origin + path);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        url: path,
        method: 'GET',
        body: '',
      });
    }
    const body = 'username=example&password=test';
    const response = await fetch(origin + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    assert.deepEqual(await response.json(), {
      url: '/api/auth/login',
      method: 'POST',
      body,
    });
    for (const path of ['/', '/login', '/static/main.js', '/apiary']) {
      assert.equal(await (await fetch(origin + path)).text(), 'frontend');
    }
  } finally {
    if (previousTarget === undefined) delete process.env.REACT_APP_PROXY_TARGET;
    else process.env.REACT_APP_PROXY_TARGET = previousTarget;
    await Promise.all([close(frontend), close(backend)]);
  }
});
