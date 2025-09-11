const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const students = [
  {
    id: '1',
    name: 'Juan Pérez',
    progress: { matematicas: 90, historia: 85 },
    attendance: []
  },
  {
    id: '2',
    name: 'María Gómez',
    progress: { matematicas: 95, historia: 92 },
    attendance: []
  }
];

const clients = [];

function sendEvent(data) {
  clients.forEach(res => res.write(`data: ${JSON.stringify(data)}\n\n`));
}

function serveStatic(filePath, res) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath);
    const type = ext === '.html' ? 'text/html' : 'text/javascript';
    res.writeHead(200, { 'Content-Type': type });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);

  if (req.method === 'GET' && parsedUrl.pathname === '/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    });
    res.write('\n');
    clients.push(res);
    req.on('close', () => {
      const idx = clients.indexOf(res);
      if (idx !== -1) clients.splice(idx, 1);
    });
    return;
  }

  if (req.method === 'GET' && parsedUrl.pathname.startsWith('/api/students/')) {
    const id = parsedUrl.pathname.split('/').pop();
    const student = students.find(s => s.id === id);
    if (!student) {
      res.writeHead(404);
      res.end('Student not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(student));
    return;
  }

  if (req.method === 'POST' && parsedUrl.pathname === '/api/attendance') {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => {
      try {
        const { studentId, course, present } = JSON.parse(body);
        const student = students.find(s => s.id === studentId);
        if (!student) {
          res.writeHead(404);
          res.end('Student not found');
          return;
        }
        const record = { course, present, timestamp: Date.now() };
        student.attendance.push(record);
        sendEvent({ studentId, record });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok' }));
      } catch (e) {
        res.writeHead(400);
        res.end('Invalid JSON');
      }
    });
    return;
  }

  const publicPath = path.join(__dirname, 'public');
  const filePath = parsedUrl.pathname === '/' ? path.join(publicPath, 'index.html') : path.join(publicPath, parsedUrl.pathname);
  serveStatic(filePath, res);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
