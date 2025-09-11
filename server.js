const express = require('express');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
app.use(express.json());

const SECRET = process.env.JWT_SECRET || 'secret123';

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

const parents = [
  { username: 'padre1', password: '1234', studentId: '1' },
  { username: 'padre2', password: '1234', studentId: '2' }
];

const clients = [];

function sendEvent(data) {
  clients
    .filter(c => c.studentId === data.studentId)
    .forEach(c => c.res.write(`data: ${JSON.stringify(data)}\n\n`));
}

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const user = parents.find(u => u.username === username && u.password === password);
  if (!user) return res.status(401).json({ error: 'Credenciales inválidas' });
  const token = jwt.sign({ username: user.username, studentId: user.studentId }, SECRET, { expiresIn: '1h' });
  res.json({ token, studentId: user.studentId });
});

function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: 'Token requerido' });
  const token = header.split(' ')[1];
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Token inválido' });
  }
}

app.get('/events', (req, res) => {
  const { token } = req.query;
  if (!token) return res.status(401).end();
  try {
    const user = jwt.verify(token, SECRET);
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    });
    res.flushHeaders();
    const client = { res, studentId: user.studentId };
    clients.push(client);
    req.on('close', () => {
      const idx = clients.indexOf(client);
      if (idx !== -1) clients.splice(idx, 1);
    });
  } catch {
    res.status(401).end();
  }
});

app.get('/api/students/:id', auth, (req, res) => {
  if (req.user.studentId !== req.params.id) return res.status(403).json({ error: 'Acceso denegado' });
  const student = students.find(s => s.id === req.params.id);
  if (!student) return res.status(404).json({ error: 'Estudiante no encontrado' });
  res.json(student);
});

app.post('/api/attendance', auth, (req, res) => {
  const { studentId, course, present } = req.body;
  const student = students.find(s => s.id === studentId);
  if (!student) return res.status(404).json({ error: 'Estudiante no encontrado' });
  const record = { course, present, timestamp: Date.now() };
  student.attendance.push(record);
  sendEvent({ studentId, record });
  res.json({ status: 'ok' });
});

app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
