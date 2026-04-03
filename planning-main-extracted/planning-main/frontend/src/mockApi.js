import axios from 'axios'

const originalGet = axios.get.bind(axios)
const originalPost = axios.post.bind(axios)
const originalPatch = axios.patch.bind(axios)
const originalDelete = axios.delete.bind(axios)

const KEYS = {
  tasks: 'planning.tasks.v1',
  memories: 'planning.memories.v1',
  files: 'planning.files.v1',
  moods: 'planning.moods.v1',
}

function nowIso() {
  return new Date().toISOString()
}

function uid(prefix) {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 100000)}`
}

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return Array.isArray(fallback) ? (Array.isArray(parsed) ? parsed : fallback) : (parsed ?? fallback)
  } catch {
    return fallback
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // ignore storage failures
  }
}

function makeResp(data) {
  return Promise.resolve({ data })
}

function getTasks() {
  return readJson(KEYS.tasks, [])
}

function setTasks(tasks) {
  writeJson(KEYS.tasks, tasks)
}

function getMemories() {
  return readJson(KEYS.memories, [])
}

function setMemories(memories) {
  writeJson(KEYS.memories, memories)
}

function getFiles() {
  return readJson(KEYS.files, [])
}

function setFiles(files) {
  writeJson(KEYS.files, files)
}

function getMoods() {
  return readJson(KEYS.moods, [])
}

function setMoods(moods) {
  writeJson(KEYS.moods, moods)
}

function dailyAnalytics() {
  const tasks = getTasks()
  const today = new Date().toISOString().slice(0, 10)
  const completedToday = tasks.filter((t) => (t.status === 'completed') && String(t.created_at || '').slice(0, 10) === today).length
  const totalStudyTime = tasks.reduce((sum, t) => sum + Number(t.time_spent || 0), 0)
  const moods = getMoods()
  const recent = moods.slice(-7)
  const moodBoost = recent.length ? Math.min(1, recent.filter((m) => ['happy', 'great', 'amazing'].includes(m.mood)).length / recent.length) : 0.4
  const focusScore = Math.min(100, Math.round((completedToday * 20) + (totalStudyTime / 1800) * 8 + moodBoost * 20))
  return {
    id: uid('analytics'),
    date: today,
    total_study_time: totalStudyTime,
    completed_tasks: completedToday,
    focus_score: focusScore,
    streak: Math.min(14, Math.max(0, completedToday)),
    user_id: 'default_user',
  }
}

function weeklyAnalytics() {
  const tasks = getTasks()
  const out = []
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const day = d.toISOString().slice(0, 10)
    const dayTasks = tasks.filter((t) => String(t.created_at || '').slice(0, 10) === day)
    const completed = dayTasks.filter((t) => t.status === 'completed').length
    const total = dayTasks.reduce((s, t) => s + Number(t.time_spent || 0), 0)
    out.push({
      id: uid('weekly'),
      date: day,
      total_study_time: total,
      completed_tasks: completed,
      focus_score: Math.min(100, completed * 18 + Math.round(total / 2200) * 10),
      streak: completed,
      user_id: 'default_user',
    })
  }
  return out
}

function monthlyAnalytics() {
  const tasks = getTasks()
  const out = []
  for (let i = 29; i >= 0; i -= 1) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const day = d.toISOString().slice(0, 10)
    const dayTasks = tasks.filter((t) => String(t.created_at || '').slice(0, 10) === day)
    const completed = dayTasks.filter((t) => t.status === 'completed').length
    const total = dayTasks.reduce((s, t) => s + Number(t.time_spent || 0), 0)
    out.push({
      id: uid('monthly'),
      date: day,
      total_study_time: total,
      completed_tasks: completed,
      focus_score: Math.min(100, completed * 18 + Math.round(total / 2200) * 10),
      streak: completed,
      user_id: 'default_user',
    })
  }
  return out
}

function isApiUrl(url = '') {
  return typeof url === 'string' && url.includes('/api')
}

function parsePath(url) {
  const idx = url.indexOf('/api')
  return idx >= 0 ? url.slice(idx + 4) : url
}

function parseQuery(url) {
  try {
    const u = new URL(url, window.location.origin)
    return u.searchParams
  } catch {
    return new URLSearchParams()
  }
}

axios.get = async (url, config) => {
  if (!isApiUrl(url)) return originalGet(url, config)
  const path = parsePath(url)
  const query = parseQuery(url)

  if (path === '/tasks') return makeResp(getTasks())
  if (path.startsWith('/tasks/')) {
    const id = path.split('/')[2]
    const t = getTasks().find((x) => x.id === id)
    return makeResp(t || null)
  }
  if (path === '/memories') {
    const items = [...getMemories()].sort((a, b) => String(b.date).localeCompare(String(a.date)))
    return makeResp(items)
  }
  if (path === '/files') {
    const category = query.get('category')
    const files = getFiles().filter((f) => !f.is_deleted && (!category || f.category === category))
    return makeResp(files)
  }
  if (path.startsWith('/files/') && path.endsWith('/download')) {
    const id = path.split('/')[2]
    const record = getFiles().find((f) => f.id === id && !f.is_deleted)
    if (!record) return makeResp(new Blob())
    const blob = record.dataUrl
      ? await (await fetch(record.dataUrl)).blob()
      : new Blob([`Mock file: ${record.original_filename}`], { type: record.content_type || 'text/plain' })
    return makeResp(blob)
  }
  if (path === '/analytics/daily') return makeResp(dailyAnalytics())
  if (path === '/analytics/weekly') return makeResp(weeklyAnalytics())
  if (path === '/analytics/monthly') return makeResp(monthlyAnalytics())
  if (path === '/calendar/tasks') {
    const start = query.get('start_date') || ''
    const end = query.get('end_date') || ''
    const tasks = getTasks().filter((t) => {
      const d = String(t.created_at || '')
      return (!start || d >= start) && (!end || d <= end)
    })
    return makeResp(tasks)
  }
  if (path === '/ai/suggestions') {
    return makeResp({
      suggestions: [
        'Start with one 25-minute focus session.',
        'Finish your top priority task before switching.',
        'Take a short break and resume with calm breathing.',
      ],
    })
  }
  if (path === '/ai/motivation') {
    return makeResp({ message: 'Small progress is still progress. Keep going gently.' })
  }
  if (path === '/') return makeResp({ message: 'Planning API Ready (local mode)' })

  return makeResp({})
}

axios.post = async (url, data, config) => {
  if (!isApiUrl(url)) return originalPost(url, data, config)
  const path = parsePath(url)
  const query = parseQuery(url)

  if (path === '/tasks') {
    const tasks = getTasks()
    const item = {
      id: uid('task'),
      title: data.title,
      duration: Number(data.duration || 25),
      priority: data.priority || 'medium',
      deadline: data.deadline || null,
      status: 'pending',
      time_spent: 0,
      completion_percent: 0,
      created_at: nowIso(),
      user_id: 'default_user',
    }
    tasks.unshift(item)
    setTasks(tasks)
    return makeResp(item)
  }

  if (path === '/memories') {
    const memories = getMemories()
    const item = {
      id: uid('memory'),
      text: data.text,
      date: data.date || nowIso(),
      user_id: 'default_user',
    }
    memories.unshift(item)
    setMemories(memories)
    return makeResp(item)
  }

  if (path === '/files/upload') {
    const files = getFiles()
    const category = query.get('category') || 'general'
    const form = data
    const file = form.get('file')
    const toDataUrl = () =>
      new Promise((resolve) => {
        const r = new FileReader()
        r.onload = () => resolve(r.result)
        r.readAsDataURL(file)
      })
    const dataUrl = file ? await toDataUrl() : ''
    const item = {
      id: uid('file'),
      storage_path: `local/${uid('obj')}`,
      original_filename: file?.name || 'file',
      content_type: file?.type || 'application/octet-stream',
      size: file?.size || 0,
      category,
      is_deleted: false,
      created_at: nowIso(),
      user_id: 'default_user',
      dataUrl,
    }
    files.unshift(item)
    setFiles(files)
    return makeResp(item)
  }

  if (path === '/mood') {
    const moods = getMoods()
    const item = {
      id: uid('mood'),
      session_id: data?.session_id || null,
      mood: data?.mood || 'neutral',
      notes: data?.notes || null,
      timestamp: nowIso(),
      user_id: 'default_user',
    }
    moods.unshift(item)
    setMoods(moods)
    return makeResp(item)
  }

  if (path === '/ai/chat') {
    const message = String(data?.message || '').trim()
    const reply = message
      ? `I hear you. For "${message}", start with one small step now, then continue for 25 minutes.`
      : 'I am here with you. What would you like to focus on right now?'
    return makeResp({ response: reply, suggestions: [] })
  }

  if (path === '/analytics/daily') return makeResp({ message: 'Analytics updated' })

  return makeResp({})
}

axios.patch = async (url, data, config) => {
  if (!isApiUrl(url)) return originalPatch(url, data, config)
  const path = parsePath(url)
  if (path.startsWith('/tasks/')) {
    const id = path.split('/')[2]
    const tasks = getTasks()
    const idx = tasks.findIndex((t) => t.id === id)
    if (idx >= 0) {
      tasks[idx] = { ...tasks[idx], ...data }
      setTasks(tasks)
      return makeResp(tasks[idx])
    }
    return makeResp(null)
  }
  return makeResp({})
}

axios.delete = async (url, config) => {
  if (!isApiUrl(url)) return originalDelete(url, config)
  const path = parsePath(url)
  if (path.startsWith('/tasks/')) {
    const id = path.split('/')[2]
    setTasks(getTasks().filter((t) => t.id !== id))
    return makeResp({ message: 'Task deleted' })
  }
  if (path.startsWith('/memories/')) {
    const id = path.split('/')[2]
    setMemories(getMemories().filter((m) => m.id !== id))
    return makeResp({ message: 'Memory deleted' })
  }
  if (path.startsWith('/files/')) {
    const id = path.split('/')[2]
    const files = getFiles().map((f) => (f.id === id ? { ...f, is_deleted: true } : f))
    setFiles(files)
    return makeResp({ message: 'File deleted' })
  }
  return makeResp({})
}

