const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SECRET = process.env.JWT_SECRET || 'secret123';

// Datos de ejemplo
const students = [
  { id: '1', name: 'Juan Pérez', progress: { matematicas: 90, historia: 85 }, attendance: [] },
  { id: '2', name: 'María Gómez', progress: { matematicas: 95, historia: 92 }, attendance: [] }
];

const parents = [
  { username: 'padre1', password: '1234', studentId: '1' },
  { username: 'padre2', password: '1234', studentId: '2' }
];

const clients = [];

// Funciones para crear y verificar tokens JWT sencillos
function signToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${signature}`;
}

function verifyToken(token) {
  const [header, body, signature] = token.split('.');
  const expected = crypto
    .createHmac('sha256', SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  if (expected !== signature) throw new Error('Firma inválida');
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
  if (payload.exp && Date.now() > payload.exp) throw new Error('Token expirado');
  return payload;
}

function sendEvent(data) {
  clients
    .filter(c => c.studentId === data.studentId)
    .forEach(c => c.res.write(`data: ${JSON.stringify(data)}\n\n`));
}

function parseBody(req, cb) {
  let body = '';
  req.on('data', chunk => (body += chunk));
  req.on('end', () => {
    try {
      cb(JSON.parse(body || '{}'));
    } catch {
      cb({});
    }
  });
}

function auth(req) {
  const header = req.headers['authorization'];
  if (!header) return null;
  const token = header.split(' ')[1];
  try {
    return verifyToken(token);
  } catch {
    return null;
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  // Autenticación de padres
  if (req.method === 'POST' && url.pathname === '/api/login') {
    return parseBody(req, creds => {
      const { username, password } = creds;
      const user = parents.find(u => u.username === username && u.password === password);
      if (!user) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Credenciales inválidas' }));
      }
      const token = signToken({ username: user.username, studentId: user.studentId, exp: Date.now() + 3600_000 });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ token, studentId: user.studentId }));
    });
  }

  // Stream de eventos SSE
  if (req.method === 'GET' && url.pathname === '/events') {
    const token = url.searchParams.get('token');
    if (!token) {
      res.writeHead(401);
      return res.end();
    }
    let user;
    try {
      user = verifyToken(token);
    } catch {
      res.writeHead(401);
      return res.end();
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    });
    const client = { res, studentId: user.studentId };
    clients.push(client);
    req.on('close', () => {
      const idx = clients.indexOf(client);
      if (idx !== -1) clients.splice(idx, 1);
    });
    return;
  }

  // Obtener información del estudiante
  if (req.method === 'GET' && url.pathname.startsWith('/api/students/')) {
    const user = auth(req);
    if (!user) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Token inválido' }));
    }
    const id = url.pathname.split('/').pop();
    if (user.studentId !== id) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Acceso denegado' }));
    }
    const student = students.find(s => s.id === id);
    if (!student) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Estudiante no encontrado' }));
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(student));
  }

  // Registrar asistencia
  if (req.method === 'POST' && url.pathname === '/api/attendance') {
    const user = auth(req);
    if (!user) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Token inválido' }));
    }
    return parseBody(req, data => {
      const { studentId, course, present } = data;
      const student = students.find(s => s.id === studentId);
      if (!student) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Estudiante no encontrado' }));
      }
      const record = { course, present, timestamp: Date.now() };
      student.attendance.push(record);
      sendEvent({ studentId, record });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ status: 'ok' }));
    });
  }

  // Archivos estáticos
  if (req.method === 'GET') {
    const filePath = path.join(
      __dirname,
      'public',
      url.pathname === '/' ? 'index.html' : url.pathname
    );
    return fs.readFile(filePath, (err, content) => {
      if (err) {
        res.writeHead(404);
        return res.end('Not found');
      }
      const ext = path.extname(filePath);
      const type = ext === '.js' ? 'application/javascript' : 'text/html';
      res.writeHead(200, { 'Content-Type': type });
      return res.end(content);
    });
  }

  res.writeHead(404);
  res.end('Not found');
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
