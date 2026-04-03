import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import '@/App.css';
import '@/index.css';
import { Home, CheckSquare, BarChart3, Calendar, Library, Star, Headphones, Sparkles, Settings } from 'lucide-react';
import TasksPage from './pages/TasksPage';
import AnalyticsPage from './pages/AnalyticsPage';
import CalendarPage from './pages/CalendarPage';
import LibraryPage from './pages/LibraryPage';
import MemoriesPage from './pages/MemoriesPage';
import FocusPage from './pages/FocusPage';
import AIPage from './pages/AIPage';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Universe Background Component
const UniverseBackground = ({ timeOfDay, mood }) => {
  return (
    <div className="universe-bg">
      <div className="absolute inset-0 opacity-30">
        <img 
          src="https://static.prod-images.emergentagent.com/jobs/b24624fd-e6a8-4d35-a6df-0231b85b2770/images/7bea9fbfca5ed634f5d742218151db3c1776dc86f3287ccf0bcdc1e584b46568.png"
          alt="Universe"
          className="w-full h-full object-cover"
        />
      </div>
    </div>
  );
};

// Navigation Component
const Navigation = () => {
  const location = useLocation();
  
  const navItems = [
    { path: '/', icon: Home, label: 'Home' },
    { path: '/tasks', icon: CheckSquare, label: 'Tasks' },
    { path: '/analytics', icon: BarChart3, label: 'Analytics' },
    { path: '/calendar', icon: Calendar, label: 'Calendar' },
    { path: '/library', icon: Library, label: 'Library' },
    { path: '/memories', icon: Star, label: 'Memories' },
    { path: '/focus', icon: Headphones, label: 'Focus' },
    { path: '/ai', icon: Sparkles, label: 'AI' },
  ];
  
  return (
    <nav className="fixed top-8 left-1/2 transform -translate-x-1/2 z-50">
      <div className="glass rounded-full px-6 py-3 flex items-center gap-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          
          return (
            <Link
              key={item.path}
              to={item.path}
              data-testid={`nav-${item.label.toLowerCase()}`}
              className={`relative p-3 rounded-full transition-all duration-500 ${
                isActive 
                  ? 'bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black' 
                  : 'text-white/70 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon size={20} strokeWidth={1.5} />
              {isActive && (
                <motion.div
                  layoutId="navIndicator"
                  className="absolute inset-0 rounded-full"
                  style={{ boxShadow: '0 0 20px rgba(216, 180, 226, 0.4)' }}
                />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

// Dashboard/Home Page
const Dashboard = () => {
  const [tasks, setTasks] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [motivation, setMotivation] = useState('');
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    fetchDashboardData();
  }, []);
  
  const fetchDashboardData = async () => {
    try {
      const [tasksRes, analyticsRes, motivationRes] = await Promise.all([
        axios.get(`${API}/tasks`),
        axios.get(`${API}/analytics/daily`),
        axios.get(`${API}/ai/motivation`)
      ]);
      
      setTasks(tasksRes.data);
      setAnalytics(analyticsRes.data);
      setMotivation(motivationRes.data.message);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };
  
  const pendingTasks = tasks.filter(t => t.status === 'pending').slice(0, 3);
  const completedToday = tasks.filter(t => t.status === 'completed').length;
  const totalTime = analytics?.total_study_time || 0;
  const hours = Math.floor(totalTime / 3600);
  const minutes = Math.floor((totalTime % 3600) / 60);
  
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-[#D8B4E2] text-2xl font-light">Loading your universe...</div>
      </div>
    );
  }
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8 }}
      className="min-h-screen p-8 md:p-12 pt-32"
      data-testid="dashboard"
    >
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-12 text-center">
          <h1 className="text-5xl sm:text-6xl font-light tracking-tight text-glow mb-4">
            Welcome to Your Universe
          </h1>
          <p className="text-lg text-white/70 leading-relaxed max-w-2xl mx-auto">
            {motivation || "Every small step takes you closer to your dreams ✨"}
          </p>
        </div>
        
        {/* Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Today's Stats */}
          <div className="glass glass-hover rounded-3xl p-8 shadow-[0_8px_32px_rgba(0,0,0,0.4)]" data-testid="today-stats">
            <h3 className="text-2xl font-light mb-6">Today's Focus</h3>
            <div className="space-y-4">
              <div>
                <div className="text-4xl font-light text-[#D8B4E2] mb-1">
                  {hours}h {minutes}m
                </div>
                <div className="text-sm uppercase tracking-[0.2em] text-white/40">Total Time</div>
              </div>
              <div className="mt-6">
                <div className="text-3xl font-light text-[#FFA3C5] mb-1">{completedToday}</div>
                <div className="text-sm uppercase tracking-[0.2em] text-white/40">Tasks Completed</div>
              </div>
            </div>
          </div>
          
          {/* Quick Tasks */}
          <div className="md:col-span-2 glass glass-hover rounded-3xl p-8 shadow-[0_8px_32px_rgba(0,0,0,0.4)]" data-testid="quick-tasks">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-light">Up Next</h3>
              <Link 
                to="/tasks" 
                className="text-sm text-[#D8B4E2] hover:text-[#FFA3C5] transition-colors"
              >
                View All →
              </Link>
            </div>
            
            {pendingTasks.length === 0 ? (
              <div className="text-center py-12 text-white/40">
                <Star className="mx-auto mb-4" size={48} strokeWidth={1} />
                <p>No pending tasks. You're all set!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingTasks.map((task) => (
                  <Link
                    key={task.id}
                    to={`/tasks`}
                    className="block p-4 rounded-xl bg-white/[0.02] border border-white/[0.05] hover:bg-white/[0.04] transition-all duration-300"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full ${
                          task.priority === 'deep' ? 'focus-deep' : 
                          task.priority === 'medium' ? 'focus-medium' : 
                          'focus-light'
                        }`} />
                        <span className="font-normal">{task.title}</span>
                      </div>
                      <span className="text-sm text-white/40">{task.duration}m</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
          
          {/* Quick Actions */}
          <div className="glass glass-hover rounded-3xl p-8 shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
            <h3 className="text-2xl font-light mb-6">Quick Actions</h3>
            <div className="space-y-3">
              <Link
                to="/tasks"
                data-testid="create-task-btn"
                className="block w-full px-6 py-3 rounded-full bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black font-medium text-center hover:shadow-[0_0_20px_rgba(216,180,226,0.4)] transition-all"
              >
                Create Task
              </Link>
              <Link
                to="/focus"
                data-testid="start-focus-btn"
                className="block w-full px-6 py-3 rounded-full bg-white/[0.05] border border-white/[0.1] text-white text-center backdrop-blur-md hover:bg-white/[0.1] transition-all"
              >
                Start Focus
              </Link>
              <Link
                to="/ai"
                className="block w-full px-6 py-3 rounded-full bg-white/[0.05] border border-white/[0.1] text-white text-center backdrop-blur-md hover:bg-white/[0.1] transition-all"
              >
                Ask AI
              </Link>
            </div>
          </div>
          
          {/* Recent Memory */}
          <div className="md:col-span-2 glass glass-hover rounded-3xl p-8 shadow-[0_8px_32px_rgba(0,0,0,0.4)] relative overflow-hidden">
            <div 
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage: 'url(https://static.prod-images.emergentagent.com/jobs/b24624fd-e6a8-4d35-a6df-0231b85b2770/images/75df61574b4adbc6732155555dff15ab86cc074d5c55e8365ad4483602beb1fa.png)',
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              }}
            />
            <div className="relative z-10">
              <h3 className="text-2xl font-light mb-4">Your Journey</h3>
              <p className="text-white/70 leading-relaxed mb-6">
                Every moment of focus is a star in your universe. Keep building, keep growing.
              </p>
              <Link
                to="/memories"
                className="inline-block px-6 py-2 rounded-full bg-white/[0.05] border border-white/[0.1] text-sm hover:bg-white/[0.1] transition-all"
              >
                View Memories →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

function App() {
  const [timeOfDay, setTimeOfDay] = useState('day');
  const [mood, setMood] = useState('neutral');
  
  useEffect(() => {
    const hour = new Date().getHours();
    if (hour >= 6 && hour < 12) setTimeOfDay('morning');
    else if (hour >= 12 && hour < 18) setTimeOfDay('day');
    else if (hour >= 18 && hour < 22) setTimeOfDay('evening');
    else setTimeOfDay('night');
  }, []);
  
  return (
    <div className="App">
      <BrowserRouter>
        <UniverseBackground timeOfDay={timeOfDay} mood={mood} />
        <Navigation />
        
        <AnimatePresence mode="wait">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/memories" element={<MemoriesPage />} />
            <Route path="/focus" element={<FocusPage />} />
            <Route path="/ai" element={<AIPage />} />
          </Routes>
        </AnimatePresence>
      </BrowserRouter>
    </div>
  );
}

export default App;