import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import { Plus, Play, Pause, Check, X, Clock, Flag, Trash2 } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const TasksPage = () => {
  const [tasks, setTasks] = useState([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    duration: 25,
    priority: 'medium',
    deadline: ''
  });
  const [activeTimer, setActiveTimer] = useState(null);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const timerInterval = useRef(null);

  useEffect(() => {
    fetchTasks();
  }, []);

  const fetchTasks = async () => {
    try {
      const response = await axios.get(`${API}/tasks`);
      setTasks(response.data);
    } catch (error) {
      console.error('Error fetching tasks:', error);
    }
  };

  const createTask = async () => {
    if (!newTask.title) return;
    
    try {
      await axios.post(`${API}/tasks`, newTask);
      setShowCreateDialog(false);
      setNewTask({ title: '', duration: 25, priority: 'medium', deadline: '' });
      fetchTasks();
    } catch (error) {
      console.error('Error creating task:', error);
    }
  };

  const startTimer = (task) => {
    if (activeTimer === task.id) return;
    
    if (timerInterval.current) {
      clearInterval(timerInterval.current);
    }
    
    setActiveTimer(task.id);
    setTimerSeconds(task.time_spent || 0);
    
    timerInterval.current = setInterval(() => {
      setTimerSeconds(prev => {
        const newTime = prev + 1;
        updateTaskTime(task.id, newTime);
        return newTime;
      });
    }, 1000);
    
    updateTaskStatus(task.id, 'in_progress');
  };

  const pauseTimer = () => {
    if (timerInterval.current) {
      clearInterval(timerInterval.current);
    }
    if (activeTimer) {
      updateTaskStatus(activeTimer, 'paused');
    }
    setActiveTimer(null);
  };

  const completeTask = async (taskId) => {
    if (timerInterval.current) {
      clearInterval(timerInterval.current);
    }
    
    try {
      await axios.patch(`${API}/tasks/${taskId}`, {
        status: 'completed',
        completion_percent: 100
      });
      setActiveTimer(null);
      fetchTasks();
    } catch (error) {
      console.error('Error completing task:', error);
    }
  };

  const deleteTask = async (taskId) => {
    try {
      await axios.delete(`${API}/tasks/${taskId}`);
      fetchTasks();
    } catch (error) {
      console.error('Error deleting task:', error);
    }
  };

  const updateTaskTime = async (taskId, timeSpent) => {
    try {
      const task = tasks.find(t => t.id === taskId);
      const totalDuration = task.duration * 60;
      const completionPercent = Math.min((timeSpent / totalDuration) * 100, 100);
      
      await axios.patch(`${API}/tasks/${taskId}`, {
        time_spent: timeSpent,
        completion_percent: completionPercent
      });
    } catch (error) {
      console.error('Error updating task time:', error);
    }
  };

  const updateTaskStatus = async (taskId, status) => {
    try {
      await axios.patch(`${API}/tasks/${taskId}`, { status });
    } catch (error) {
      console.error('Error updating task status:', error);
    }
  };

  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h > 0 ? h + 'h ' : ''}${m}m ${s}s`;
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'deep': return 'focus-deep';
      case 'medium': return 'focus-medium';
      case 'light': return 'focus-light';
      default: return 'focus-light';
    }
  };

  const pendingTasks = tasks.filter(t => t.status !== 'completed');
  const completedTasks = tasks.filter(t => t.status === 'completed');

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8 }}
      className="min-h-screen p-8 md:p-12 pt-32"
      data-testid="tasks-page"
    >
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-12">
          <h1 className="text-5xl font-light tracking-tight text-glow">Tasks</h1>
          <button
            onClick={() => setShowCreateDialog(true)}
            data-testid="open-create-task-btn"
            className="px-8 py-3 rounded-full bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black font-medium hover:shadow-[0_0_20px_rgba(216,180,226,0.4)] transition-all flex items-center gap-2"
          >
            <Plus size={20} />
            New Task
          </button>
        </div>

        {/* Active Tasks */}
        <div className="mb-12">
          <h2 className="text-2xl font-light mb-6">Active Tasks</h2>
          {pendingTasks.length === 0 ? (
            <div className="glass rounded-3xl p-12 text-center text-white/40">
              <Check className="mx-auto mb-4" size={48} strokeWidth={1} />
              <p>No active tasks. Create one to get started!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {pendingTasks.map((task) => {
                const isActive = activeTimer === task.id;
                const progress = (task.completion_percent || 0);
                const currentTime = isActive ? timerSeconds : (task.time_spent || 0);
                
                return (
                  <motion.div
                    key={task.id}
                    layout
                    className={`glass glass-hover rounded-2xl p-6 shadow-[0_8px_32px_rgba(0,0,0,0.4)] task-card ${
                      isActive ? 'ring-2 ring-[#D8B4E2]' : ''
                    }`}
                    data-testid={`task-card-${task.id}`}
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full ${getPriorityColor(task.priority)}`} />
                        <h3 className="text-xl font-normal">{task.title}</h3>
                      </div>
                      <button
                        onClick={() => deleteTask(task.id)}
                        data-testid={`delete-task-${task.id}`}
                        className="text-white/40 hover:text-[#FF8B94] transition-colors"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>

                    <div className="mb-4">
                      <div className="progress-bar">
                        <div 
                          className="progress-fill" 
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <div className="flex justify-between mt-2 text-sm text-white/60">
                        <span>{formatTime(currentTime)}</span>
                        <span>{task.duration}m goal</span>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {!isActive ? (
                        <button
                          onClick={() => startTimer(task)}
                          data-testid={`start-task-${task.id}`}
                          className="flex-1 px-4 py-2 rounded-full bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black font-medium hover:shadow-[0_0_20px_rgba(216,180,226,0.4)] transition-all flex items-center justify-center gap-2"
                        >
                          <Play size={16} />
                          Start
                        </button>
                      ) : (
                        <button
                          onClick={pauseTimer}
                          data-testid={`pause-task-${task.id}`}
                          className="flex-1 px-4 py-2 rounded-full bg-white/[0.05] border border-white/[0.1] text-white hover:bg-white/[0.1] transition-all flex items-center justify-center gap-2"
                        >
                          <Pause size={16} />
                          Pause
                        </button>
                      )}
                      <button
                        onClick={() => completeTask(task.id)}
                        data-testid={`complete-task-${task.id}`}
                        className="px-4 py-2 rounded-full bg-white/[0.05] border border-white/[0.1] text-white hover:bg-white/[0.1] transition-all"
                      >
                        <Check size={16} />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* Completed Tasks */}
        {completedTasks.length > 0 && (
          <div>
            <h2 className="text-2xl font-light mb-6">Completed</h2>
            <div className="space-y-3">
              {completedTasks.map((task) => (
                <div
                  key={task.id}
                  className="glass rounded-xl p-4 opacity-60"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Check size={20} className="text-[#A8E6CF]" />
                      <span className="line-through">{task.title}</span>
                    </div>
                    <span className="text-sm text-white/40">
                      {formatTime(task.time_spent || 0)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Create Task Dialog */}
        <AnimatePresence>
          {showCreateDialog && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
              onClick={() => setShowCreateDialog(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="glass rounded-3xl p-8 max-w-md w-full shadow-[0_8px_32px_rgba(0,0,0,0.4)]"
                onClick={(e) => e.stopPropagation()}
                data-testid="create-task-dialog"
              >
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-light">Create Task</h2>
                  <button
                    onClick={() => setShowCreateDialog(false)}
                    className="text-white/40 hover:text-white transition-colors"
                  >
                    <X size={24} />
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm uppercase tracking-[0.2em] text-white/40 mb-2">
                      Task Title
                    </label>
                    <input
                      type="text"
                      value={newTask.title}
                      onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                      data-testid="task-title-input"
                      className="w-full px-4 py-3 rounded-xl bg-black/50 border border-white/[0.1] focus:border-[#D8B4E2] focus:ring-1 focus:ring-[#D8B4E2] transition-all text-white"
                      placeholder="What do you want to focus on?"
                    />
                  </div>

                  <div>
                    <label className="block text-sm uppercase tracking-[0.2em] text-white/40 mb-2">
                      Duration (minutes)
                    </label>
                    <input
                      type="number"
                      value={newTask.duration}
                      onChange={(e) => setNewTask({ ...newTask, duration: parseInt(e.target.value) })}
                      data-testid="task-duration-input"
                      className="w-full px-4 py-3 rounded-xl bg-black/50 border border-white/[0.1] focus:border-[#D8B4E2] focus:ring-1 focus:ring-[#D8B4E2] transition-all text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-sm uppercase tracking-[0.2em] text-white/40 mb-2">
                      Priority
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                      {['light', 'medium', 'deep'].map((priority) => (
                        <button
                          key={priority}
                          onClick={() => setNewTask({ ...newTask, priority })}
                          data-testid={`priority-${priority}`}
                          className={`px-4 py-3 rounded-xl border transition-all capitalize ${
                            newTask.priority === priority
                              ? 'bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black border-transparent'
                              : 'bg-white/[0.05] border-white/[0.1] text-white hover:bg-white/[0.1]'
                          }`}
                        >
                          {priority}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm uppercase tracking-[0.2em] text-white/40 mb-2">
                      Deadline (optional)
                    </label>
                    <input
                      type="date"
                      value={newTask.deadline}
                      onChange={(e) => setNewTask({ ...newTask, deadline: e.target.value })}
                      data-testid="task-deadline-input"
                      className="w-full px-4 py-3 rounded-xl bg-black/50 border border-white/[0.1] focus:border-[#D8B4E2] focus:ring-1 focus:ring-[#D8B4E2] transition-all text-white"
                    />
                  </div>

                  <button
                    onClick={createTask}
                    data-testid="submit-create-task"
                    className="w-full px-8 py-3 rounded-full bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black font-medium hover:shadow-[0_0_20px_rgba(216,180,226,0.4)] transition-all"
                  >
                    Create Task
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default TasksPage;
