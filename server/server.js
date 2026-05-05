const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR);
}

const usersFile = path.join(DATA_DIR, 'users.json');
const schedulesFile = path.join(DATA_DIR, 'schedules.json');

// Initialize JSON files if they don't exist
if (!fs.existsSync(usersFile)) fs.writeFileSync(usersFile, JSON.stringify([]));
if (!fs.existsSync(schedulesFile)) fs.writeFileSync(schedulesFile, JSON.stringify({}));

// Helpers
const readUsers = () => JSON.parse(fs.readFileSync(usersFile));
const writeUsers = (data) => fs.writeFileSync(usersFile, JSON.stringify(data, null, 2));

const readSchedules = () => JSON.parse(fs.readFileSync(schedulesFile));
const writeSchedules = (data) => fs.writeFileSync(schedulesFile, JSON.stringify(data, null, 2));

// Routes
app.post('/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Missing username or password' });

  const users = readUsers();
  if (users.find(u => u.username === username)) {
    return res.status(400).json({ error: 'User already exists' });
  }

  const newUser = { id: uuidv4(), username, password }; // In a real app, hash password!
  users.push(newUser);
  writeUsers(users);

  res.status(201).json({ message: 'User registered successfully', userId: newUser.id });
});

app.post('/login', (req, res) => {
  const { username, password } = req.body;
  const users = readUsers();
  
  const user = users.find(u => u.username === username && u.password === password);
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  res.json({ message: 'Login successful', userId: user.id, username: user.username });
});

app.post('/schedule', (req, res) => {
  const { userId, scheduleData } = req.body;
  if (!userId || !scheduleData) return res.status(400).json({ error: 'Missing data' });

  const schedules = readSchedules();
  schedules[userId] = scheduleData;
  writeSchedules(schedules);

  res.json({ message: 'Schedule saved successfully' });
});

app.get('/schedule', (req, res) => {
  const { userId } = req.query;
  if (!userId) return res.status(400).json({ error: 'Missing userId' });

  const schedules = readSchedules();
  const userSchedule = schedules[userId] || null;

  res.json({ schedule: userSchedule });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
