import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import axios from 'axios';
import { ChevronLeft, ChevronRight, Circle } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const CalendarPage = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [tasks, setTasks] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTasks();
  }, [currentDate]);

  const fetchTasks = async () => {
    try {
      const response = await axios.get(`${API}/tasks`);
      setTasks(response.data);
    } catch (error) {
      console.error('Error fetching tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    return { daysInMonth, startingDayOfWeek };
  };

  const getTasksForDate = (date) => {
    return tasks.filter(task => {
      const taskDate = new Date(task.created_at);
      return (
        taskDate.getDate() === date.getDate() &&
        taskDate.getMonth() === date.getMonth() &&
        taskDate.getFullYear() === date.getFullYear()
      );
    });
  };

  const previousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1));
  };

  const { daysInMonth, startingDayOfWeek } = getDaysInMonth(currentDate);
  const monthName = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const renderCalendar = () => {
    const days = [];
    
    // Empty cells for days before the month starts
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(<div key={`empty-${i}`} className="p-4" />);
    }

    // Days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
      const dayTasks = getTasksForDate(date);
      const isToday = 
        date.getDate() === new Date().getDate() &&
        date.getMonth() === new Date().getMonth() &&
        date.getFullYear() === new Date().getFullYear();
      const isSelected = selectedDate && 
        date.getDate() === selectedDate.getDate() &&
        date.getMonth() === selectedDate.getMonth();

      days.push(
        <motion.div
          key={day}
          whileHover={{ scale: 1.05 }}
          onClick={() => setSelectedDate(date)}
          data-testid={`calendar-day-${day}`}
          className={`p-4 rounded-xl cursor-pointer transition-all border ${
            isSelected
              ? 'bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black border-transparent'
              : isToday
              ? 'bg-white/[0.08] border-[#D8B4E2]'
              : 'bg-white/[0.02] border-white/[0.05] hover:bg-white/[0.05]'
          }`}
        >
          <div className="text-center mb-2">
            <div className={`text-lg ${
              isSelected ? 'font-medium' : 'font-light'
            }`}>{day}</div>
          </div>
          
          {dayTasks.length > 0 && (
            <div className="flex justify-center gap-1">
              {dayTasks.slice(0, 3).map((task, idx) => {
                const color = 
                  task.priority === 'deep' ? 'bg-[#D8B4E2]' :
                  task.priority === 'medium' ? 'bg-[#FFD3B6]' :
                  'bg-[#A8E6CF]';
                return (
                  <div
                    key={idx}
                    className={`w-1.5 h-1.5 rounded-full ${color}`}
                  />
                );
              })}
              {dayTasks.length > 3 && (
                <div className="text-xs text-white/60">+{dayTasks.length - 3}</div>
              )}
            </div>
          )}
        </motion.div>
      );
    }

    return days;
  };

  const selectedDateTasks = selectedDate ? getTasksForDate(selectedDate) : [];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-[#D8B4E2] text-2xl font-light">Loading calendar...</div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8 }}
      className="min-h-screen p-8 md:p-12 pt-32"
      data-testid="calendar-page"
    >
      <div className="max-w-7xl mx-auto">
        <h1 className="text-5xl font-light tracking-tight text-glow mb-12">Calendar</h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Calendar */}
          <div className="lg:col-span-2">
            <div className="glass rounded-3xl p-8">
              {/* Month Navigation */}
              <div className="flex items-center justify-between mb-8">
                <button
                  onClick={previousMonth}
                  data-testid="previous-month"
                  className="p-2 rounded-full hover:bg-white/[0.05] transition-all"
                >
                  <ChevronLeft size={24} />
                </button>
                <h2 className="text-2xl font-light">{monthName}</h2>
                <button
                  onClick={nextMonth}
                  data-testid="next-month"
                  className="p-2 rounded-full hover:bg-white/[0.05] transition-all"
                >
                  <ChevronRight size={24} />
                </button>
              </div>

              {/* Week Days */}
              <div className="grid grid-cols-7 gap-2 mb-4">
                {weekDays.map((day) => (
                  <div
                    key={day}
                    className="text-center text-sm uppercase tracking-[0.2em] text-white/40 py-2"
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-2">
                {renderCalendar()}
              </div>
            </div>
          </div>

          {/* Selected Date Tasks */}
          <div className="glass rounded-3xl p-8">
            <h3 className="text-2xl font-light mb-6">
              {selectedDate 
                ? selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                : 'Select a Date'
              }
            </h3>

            {selectedDate && selectedDateTasks.length > 0 ? (
              <div className="space-y-3">
                {selectedDateTasks.map((task) => (
                  <div
                    key={task.id}
                    className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.05]"
                    data-testid={`task-${task.id}`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div className={`w-2 h-2 rounded-full ${
                        task.priority === 'deep' ? 'focus-deep' :
                        task.priority === 'medium' ? 'focus-medium' :
                        'focus-light'
                      }`} />
                      <span className="font-medium">{task.title}</span>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-white/60">
                      <span>{task.duration}m</span>
                      <span>•</span>
                      <span className="capitalize">{task.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : selectedDate ? (
              <div className="text-center py-12 text-white/40">
                <Circle size={48} strokeWidth={1} className="mx-auto mb-4" />
                <p>No tasks on this date</p>
              </div>
            ) : (
              <div className="text-center py-12 text-white/40">
                <p>Click a date to view tasks</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default CalendarPage;