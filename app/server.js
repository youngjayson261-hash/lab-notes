// Lab Notes viewer - zero-dependency local server
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 7788);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function send(res, code, body, type) {
  res.writeHead(code, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}
const sendJson = (res, obj) => send(res, 200, JSON.stringify(obj), 'application/json');

function docMeta(dayDir, file) {
  const full = path.join(dayDir, file);
  const stat = fs.statSync(full);
  let title = file.replace(/\.md$/, '').replace(/^\d{4}-?/, '');
  let type = '';
  try {
    const head = fs.readFileSync(full, 'utf8').slice(0, 2000);
    const hm = head.match(/^#\s+(.+)$/m);
    if (hm) title = hm[1].trim();
    const tm = head.match(/^type:\s*(.+)$/m);
    if (tm) type = tm[1].trim();
  } catch (e) {}
  return { file, title, type, mtime: stat.mtimeMs };
}

function listTree() {
  if (!fs.existsSync(ROOT)) return [];
  return fs.readdirSync(ROOT, { withFileTypes: true })
    .filter(d => d.isDirectory() && DAY_RE.test(d.name))
    .map(d => d.name)
    .sort().reverse()
    .map(day => {
      const dir = path.join(ROOT, day);
      const docs = fs.readdirSync(dir)
        .filter(f => f.endsWith('.md'))
        .map(f => docMeta(dir, f))
        .sort((a, b) => b.file.localeCompare(a.file));
      return { day, docs };
    });
}

function safeDocPath(day, file) {
  if (!DAY_RE.test(day) || !file || !file.endsWith('.md')) return null;
  const p = path.resolve(ROOT, day, file);
  if (!p.startsWith(ROOT + path.sep)) return null;
  return fs.existsSync(p) ? p : null;
}

function search(q) {
  const needle = q.toLowerCase();
  const hits = [];
  for (const group of listTree()) {
    for (const doc of group.docs) {
      const full = path.join(ROOT, group.day, doc.file);
      let content = '';
      try { content = fs.readFileSync(full, 'utf8'); } catch (e) { continue; }
      const idx = content.toLowerCase().indexOf(needle);
      const titleHit = doc.title.toLowerCase().includes(needle);
      if (idx < 0 && !titleHit) continue;
      let snippet = '';
      if (idx >= 0) {
        const start = Math.max(0, idx - 40);
        snippet = (start > 0 ? '…' : '') + content.slice(start, idx + q.length + 80).replace(/\s+/g, ' ') + '…';
        snippet = snippet.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const qi = snippet.toLowerCase().indexOf(needle);
        if (qi >= 0) snippet = snippet.slice(0, qi) + '<mark>' + snippet.slice(qi, qi + q.length) + '</mark>' + snippet.slice(qi + q.length);
      }
      hits.push({ day: group.day, file: doc.file, title: doc.title, type: doc.type, snippet });
    }
  }
  return hits;
}

function graphData() {
  const nodes = [], links = [], edgeKeys = new Set(), titleToId = {};
  for (const group of listTree()) {
    for (const doc of group.docs) {
      let content = '';
      try { content = fs.readFileSync(path.join(ROOT, group.day, doc.file), 'utf8'); } catch (e) {}
      const tm = content.match(/^tags:\s*\[(.*)\]\s*$/m);
      const tags = tm ? tm[1].split(',').map(s => s.trim()).filter(Boolean) : [];
      const id = group.day + '/' + doc.file;
      nodes.push({ id, day: group.day, file: doc.file, title: doc.title, type: doc.type, tags });
      titleToId[doc.title] = id;
      titleToId[doc.file.replace(/\.md$/, '')] = id;
    }
  }
  const addEdge = (a, b, kind, label) => {
    if (a === b) return;
    const k = [a, b].sort().join('|') + '|' + kind + '|' + (label || '');
    if (!edgeKeys.has(k)) { edgeKeys.add(k); links.push({ source: a, target: b, kind, label: label || '' }); }
  };
  for (const n of nodes) {
    let content = '';
    try { content = fs.readFileSync(path.join(ROOT, n.day, n.file), 'utf8'); } catch (e) {}
    const re = /\[\[([^\]]+)\]\]/g;
    let m;
    while ((m = re.exec(content))) {
      const t = titleToId[m[1].trim()];
      if (t) addEdge(n.id, t, 'link');
    }
  }
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const shared = nodes[i].tags.filter(t => nodes[j].tags.includes(t));
      for (const t of shared) addEdge(nodes[i].id, nodes[j].id, 'tag', t);
    }
  }
  return { nodes, links };
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/' || url.pathname === '/index.html') {
    return send(res, 200, fs.readFileSync(path.join(__dirname, 'index.html')), 'text/html');
  }
  if (url.pathname === '/api/tree') return sendJson(res, listTree());
  if (url.pathname === '/api/doc') {
    const p = safeDocPath(url.searchParams.get('day'), url.searchParams.get('file'));
    if (!p) return send(res, 404, '{"error":"not found"}', 'application/json');
    return sendJson(res, { content: fs.readFileSync(p, 'utf8') });
  }
  if (url.pathname === '/api/graph') return sendJson(res, graphData());
  if (url.pathname.startsWith('/files/')) {
    const rel = decodeURIComponent(url.pathname.slice('/files/'.length));
    const parts = rel.split('/').filter(Boolean);
    if (parts.length < 2 || !DAY_RE.test(parts[0])) return send(res, 404, 'not found', 'text/plain');
    const p = path.resolve(ROOT, ...parts);
    if (!p.startsWith(ROOT + path.sep) || !fs.existsSync(p) || !fs.statSync(p).isFile()) return send(res, 404, 'not found', 'text/plain');
    const ext = path.extname(p).toLowerCase();
    const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.html': 'text/html', '.pdf': 'application/pdf' }[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
    return res.end(fs.readFileSync(p));
  }
  if (url.pathname === '/api/search') {
    const q = (url.searchParams.get('q') || '').trim();
    return sendJson(res, q ? search(q) : []);
  }
  send(res, 404, 'not found', 'text/plain');
});

server.listen(PORT, () => {
  console.log('Lab Notes viewer running:  http://localhost:' + PORT);
  console.log('Notes folder: ' + ROOT);
});
server.on('error', err => {
  if (err.code === 'EADDRINUSE') { console.log('Port ' + PORT + ' already in use - the viewer may already be running.'); process.exit(0); }
  throw err;
});


