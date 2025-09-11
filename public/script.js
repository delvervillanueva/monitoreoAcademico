let token = null;
let currentId = null;
let evtSource = null;

async function login() {
  const username = document.getElementById('user').value;
  const password = document.getElementById('pass').value;
  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  if (!res.ok) {
    alert('Credenciales inválidas');
    return;
  }
  const data = await res.json();
  token = data.token;
  currentId = data.studentId;
  document.getElementById('login').style.display = 'none';
  document.getElementById('panel').style.display = 'block';
  await loadStudent();
  connectEvents();
}

function connectEvents() {
  evtSource = new EventSource(`/events?token=${token}`);
  evtSource.onmessage = e => {
    const data = JSON.parse(e.data);
    if (data.studentId === currentId) {
      const li = document.createElement('li');
      const status = data.record.present ? 'Presente' : 'Ausente';
      li.textContent = `${new Date(data.record.timestamp).toLocaleString()} - ${data.record.course}: ${status}`;
      document.getElementById('attendance').appendChild(li);
    }
  };
}

async function loadStudent() {
  const res = await fetch(`/api/students/${currentId}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    alert('No se pudo cargar el estudiante');
    return;
  }
  const student = await res.json();
  document.getElementById('studentName').innerText = student.name;
  document.getElementById('progress').innerText = JSON.stringify(student.progress);
  const list = document.getElementById('attendance');
  list.innerHTML = '';
  student.attendance.forEach(record => {
    const li = document.createElement('li');
    const status = record.present ? 'Presente' : 'Ausente';
    li.textContent = `${new Date(record.timestamp).toLocaleString()} - ${record.course}: ${status}`;
    list.appendChild(li);
  });
}
