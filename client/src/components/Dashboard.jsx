import { useState, useEffect } from 'react';
import axios from 'axios';
import { LogOut, Calendar, Plus, Trash2, Download } from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

export default function Dashboard({ user, setUser }) {
  const [schedule, setSchedule] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Form State
  const [collegeStart, setCollegeStart] = useState('09:00');
  const [collegeEnd, setCollegeEnd] = useState('15:00');
  const [tasks, setTasks] = useState([]);
  const [newTask, setNewTask] = useState({ name: '', duration: 1, priority: 'medium' });
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchSchedule = async () => {
      try {
        const res = await axios.get(`http://localhost:5000/schedule?userId=${user.id}`);
        if (res.data.schedule) setSchedule(res.data.schedule);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchSchedule();
  }, [user.id]);

  const handleLogout = () => {
    localStorage.removeItem('user');
    setUser(null);
  };

  const addTask = () => {
    if (!newTask.name) return;
    setTasks([...tasks, { ...newTask, id: Date.now() }]);
    setNewTask({ name: '', duration: 1, priority: 'medium' });
  };

  const removeTask = (id) => {
    setTasks(tasks.filter(t => t.id !== id));
  };

  const generateSchedule = async () => {
    setError('');
    // Validation
    if (tasks.length === 0) {
      setError('Please add at least one task');
      return;
    }
    const startHour = parseInt(collegeStart.split(':')[0]);
    const endHour = parseInt(collegeEnd.split(':')[0]);
    if (startHour >= endHour) {
      setError('College start time must be before end time');
      return;
    }

    // Simple scheduling algorithm
    // Total free hours in a day (assuming 8 AM to 10 PM awake time)
    const awakeStart = 8;
    const awakeEnd = 22;
    
    let freeSlots = [];
    if (startHour > awakeStart) freeSlots.push({ start: awakeStart, end: startHour });
    if (endHour < awakeEnd) freeSlots.push({ start: endHour, end: awakeEnd });

    // Sort tasks by priority
    const priorityWeight = { high: 3, medium: 2, low: 1 };
    const sortedTasks = [...tasks].sort((a, b) => priorityWeight[b.priority] - priorityWeight[a.priority]);

    let generated = [];
    let currentSlotIdx = 0;
    let currentHour = freeSlots.length > 0 ? freeSlots[0].start : null;

    let unallocated = [];

    for (let task of sortedTasks) {
      let allocated = false;
      while (currentSlotIdx < freeSlots.length) {
        let slot = freeSlots[currentSlotIdx];
        if (currentHour + task.duration <= slot.end) {
          generated.push({
            ...task,
            startTime: `${currentHour}:00`,
            endTime: `${currentHour + task.duration}:00`
          });
          currentHour += task.duration;
          allocated = true;
          break;
        } else {
          currentSlotIdx++;
          if (currentSlotIdx < freeSlots.length) {
            currentHour = freeSlots[currentSlotIdx].start;
          }
        }
      }
      if (!allocated) unallocated.push(task);
    }

    if (unallocated.length > 0) {
      setError(`Could not fit ${unallocated.length} tasks into free time. You are too busy!`);
    }

    const newSchedule = { college: { start: collegeStart, end: collegeEnd }, tasks: generated };
    setSchedule(newSchedule);

    try {
      await axios.post('http://localhost:5000/schedule', {
        userId: user.id,
        scheduleData: newSchedule
      });
    } catch (err) {
      console.error('Failed to save schedule');
    }
  };

  const downloadPDF = async () => {
    const element = document.getElementById('schedule-view');
    const canvas = await html2canvas(element);
    const data = canvas.toDataURL('image/png');
    const pdf = new jsPDF();
    const imgProperties = pdf.getImageProperties(data);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProperties.height * pdfWidth) / imgProperties.width;
    pdf.addImage(data, 'PNG', 0, 0, pdfWidth, pdfHeight);
    pdf.save('schedule.pdf');
  };

  if (loading) return <div className="flex justify-center items-center h-screen">Loading...</div>;

  return (
    <div className="min-h-screen p-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-8 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div className="flex items-center text-indigo-600">
          <Calendar size={32} className="mr-3" />
          <h1 className="text-2xl font-bold text-slate-800">Hello, {user.username}</h1>
        </div>
        <button onClick={handleLogout} className="flex items-center px-4 py-2 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
          <LogOut size={20} className="mr-2" />
          Logout
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h2 className="text-lg font-bold mb-4">1. College Timings</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-slate-600 mb-1">Start Time</label>
                <input type="time" value={collegeStart} onChange={e => setCollegeStart(e.target.value)} className="w-full p-2 border rounded-md" />
              </div>
              <div>
                <label className="block text-sm text-slate-600 mb-1">End Time</label>
                <input type="time" value={collegeEnd} onChange={e => setCollegeEnd(e.target.value)} className="w-full p-2 border rounded-md" />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h2 className="text-lg font-bold mb-4">2. Add Tasks</h2>
            <div className="space-y-3 mb-4">
              <input type="text" placeholder="Task Name" value={newTask.name} onChange={e => setNewTask({...newTask, name: e.target.value})} className="w-full p-2 border rounded-md" />
              <div className="flex gap-2">
                <input type="number" min="1" placeholder="Hours" value={newTask.duration} onChange={e => setNewTask({...newTask, duration: parseInt(e.target.value)})} className="w-1/2 p-2 border rounded-md" />
                <select value={newTask.priority} onChange={e => setNewTask({...newTask, priority: e.target.value})} className="w-1/2 p-2 border rounded-md">
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <button onClick={addTask} className="w-full py-2 bg-slate-100 text-indigo-600 font-semibold rounded-md hover:bg-indigo-50 flex justify-center items-center">
                <Plus size={18} className="mr-1" /> Add Task
              </button>
            </div>

            <div className="space-y-2">
              {tasks.map(t => (
                <div key={t.id} className="flex justify-between items-center p-3 bg-slate-50 border border-slate-100 rounded-md">
                  <div>
                    <p className="font-semibold text-sm">{t.name} <span className="text-xs text-slate-500 font-normal ml-1">({t.duration}h)</span></p>
                    <p className={`text-xs ${t.priority === 'high' ? 'text-red-500' : t.priority === 'medium' ? 'text-amber-500' : 'text-green-500'}`}>{t.priority.toUpperCase()}</p>
                  </div>
                  <button onClick={() => removeTask(t.id)} className="text-red-400 hover:text-red-600"><Trash2 size={16}/></button>
                </div>
              ))}
            </div>
          </div>

          <button onClick={generateSchedule} className="w-full py-3 bg-indigo-600 text-white font-bold rounded-xl shadow-md hover:bg-indigo-700 transition-all">
            Generate Schedule
          </button>
          {error && <p className="text-red-500 text-sm p-3 bg-red-50 rounded-md">{error}</p>}
        </div>

        <div className="lg:col-span-2">
          {schedule ? (
            <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-slate-800">Your Generated Schedule</h2>
                <button onClick={downloadPDF} className="flex items-center px-4 py-2 bg-emerald-50 text-emerald-600 font-semibold rounded-lg hover:bg-emerald-100 transition-colors">
                  <Download size={18} className="mr-2" /> Download PDF
                </button>
              </div>
              
              <div id="schedule-view" className="space-y-4 p-4 bg-slate-50 rounded-xl border border-slate-100">
                <div className="p-4 bg-indigo-100 border-l-4 border-indigo-500 rounded-r-lg shadow-sm">
                  <h3 className="font-bold text-indigo-900">College / Classes</h3>
                  <p className="text-indigo-700">{schedule.college.start} - {schedule.college.end}</p>
                </div>

                <h3 className="font-bold text-slate-700 mt-6 mb-3 px-2 border-b pb-2">Self Study & Tasks</h3>
                {schedule.tasks.length === 0 && <p className="text-slate-500 italic px-2">No tasks scheduled.</p>}
                
                {schedule.tasks.map((task, idx) => (
                  <div key={idx} className="flex items-center p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
                    <div className="w-24 flex-shrink-0">
                      <p className="text-sm font-bold text-slate-700">{task.startTime}</p>
                      <p className="text-xs text-slate-400">{task.endTime}</p>
                    </div>
                    <div className={`flex-grow p-3 rounded-md ml-4 ${task.priority === 'high' ? 'bg-red-50' : task.priority === 'medium' ? 'bg-amber-50' : 'bg-green-50'}`}>
                      <p className="font-semibold text-slate-800">{task.name}</p>
                      <p className="text-xs text-slate-500 uppercase">{task.priority} Priority</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center text-slate-500">
              <Calendar size={64} className="text-slate-300 mb-4" />
              <p className="text-lg">No schedule generated yet.</p>
              <p className="text-sm">Add your college timings and tasks, then click generate.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
