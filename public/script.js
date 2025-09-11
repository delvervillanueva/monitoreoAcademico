let currentId = null;
const evtSource = new EventSource('/events');

evtSource.onmessage = e => {
  const data = JSON.parse(e.data);
  if (currentId && data.studentId === currentId) {
    const li = document.createElement('li');
    const status = data.record.present ? 'Presente' : 'Ausente';
    li.textContent = `${new Date(data.record.timestamp).toLocaleString()} - ${data.record.course}: ${status}`;
    document.getElementById('attendance').appendChild(li);
  }
};

async function loadStudent() {
  const id = document.getElementById('studentId').value;
  const res = await fetch(`/api/students/${id}`);
  if (!res.ok) {
    alert('Estudiante no encontrado');
    return;
  }
  const student = await res.json();
  currentId = student.id;
  document.getElementById('info').innerText = `${student.name} - Progreso: ${JSON.stringify(student.progress)}`;
  const list = document.getElementById('attendance');
  list.innerHTML = '';
  student.attendance.forEach(record => {
    const li = document.createElement('li');
    const status = record.present ? 'Presente' : 'Ausente';
    li.textContent = `${new Date(record.timestamp).toLocaleString()} - ${record.course}: ${status}`;
    list.appendChild(li);
  });
}
