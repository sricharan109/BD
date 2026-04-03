import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import axios from 'axios';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp, Clock, CheckCircle, Zap } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AnalyticsPage = () => {
  const [weeklyData, setWeeklyData] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [dailyStats, setDailyStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const [weeklyRes, monthlyRes, dailyRes] = await Promise.all([
        axios.get(`${API}/analytics/weekly`),
        axios.get(`${API}/analytics/monthly`),
        axios.get(`${API}/analytics/daily`)
      ]);

      setWeeklyData(weeklyRes.data);
      setMonthlyData(monthlyRes.data);
      setDailyStats(dailyRes.data);
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h}h ${m}m`;
  };

  const weeklyChartData = weeklyData.map(item => ({
    date: new Date(item.date).toLocaleDateString('en-US', { weekday: 'short' }),
    hours: (item.total_study_time / 3600).toFixed(1),
    tasks: item.completed_tasks
  }));

  const totalWeeklyTime = weeklyData.reduce((sum, item) => sum + item.total_study_time, 0);
  const totalWeeklyTasks = weeklyData.reduce((sum, item) => sum + item.completed_tasks, 0);
  const avgFocusScore = weeklyData.length > 0 
    ? (weeklyData.reduce((sum, item) => sum + (item.focus_score || 0), 0) / weeklyData.length).toFixed(1)
    : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-[#D8B4E2] text-2xl font-light">Loading analytics...</div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8 }}
      className="min-h-screen p-8 md:p-12 pt-32"
      data-testid="analytics-page"
    >
      <div className="max-w-7xl mx-auto">
        <h1 className="text-5xl font-light tracking-tight text-glow mb-12">Analytics</h1>

        {/* Key Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
          <div className="glass rounded-2xl p-6" data-testid="weekly-time-stat">
            <div className="flex items-center gap-3 mb-3">
              <Clock className="text-[#D8B4E2]" size={24} strokeWidth={1.5} />
              <span className="text-sm uppercase tracking-[0.2em] text-white/40">Weekly Time</span>
            </div>
            <div className="text-3xl font-light">{formatTime(totalWeeklyTime)}</div>
          </div>

          <div className="glass rounded-2xl p-6" data-testid="weekly-tasks-stat">
            <div className="flex items-center gap-3 mb-3">
              <CheckCircle className="text-[#FFA3C5]" size={24} strokeWidth={1.5} />
              <span className="text-sm uppercase tracking-[0.2em] text-white/40">Tasks Done</span>
            </div>
            <div className="text-3xl font-light">{totalWeeklyTasks}</div>
          </div>

          <div className="glass rounded-2xl p-6" data-testid="focus-score-stat">
            <div className="flex items-center gap-3 mb-3">
              <Zap className="text-[#B6A1F2]" size={24} strokeWidth={1.5} />
              <span className="text-sm uppercase tracking-[0.2em] text-white/40">Focus Score</span>
            </div>
            <div className="text-3xl font-light">{avgFocusScore}%</div>
          </div>

          <div className="glass rounded-2xl p-6" data-testid="streak-stat">
            <div className="flex items-center gap-3 mb-3">
              <TrendingUp className="text-[#A8E6CF]" size={24} strokeWidth={1.5} />
              <span className="text-sm uppercase tracking-[0.2em] text-white/40">Streak</span>
            </div>
            <div className="text-3xl font-light">{dailyStats?.streak || 0} days</div>
          </div>
        </div>

        {/* Weekly Chart */}
        <div className="glass rounded-3xl p-8 mb-12">
          <h2 className="text-2xl font-light mb-6">Weekly Focus Time</h2>
          {weeklyChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={weeklyChartData}>
                <XAxis 
                  dataKey="date" 
                  stroke="rgba(255,255,255,0.3)" 
                  style={{ fontSize: '14px' }}
                />
                <YAxis 
                  stroke="rgba(255,255,255,0.3)" 
                  style={{ fontSize: '14px' }}
                />
                <Tooltip 
                  contentStyle={{ 
                    background: 'rgba(255,255,255,0.05)', 
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '12px',
                    backdropFilter: 'blur(24px)'
                  }}
                />
                <Bar 
                  dataKey="hours" 
                  fill="url(#colorGradient)" 
                  radius={[8, 8, 0, 0]}
                  style={{ filter: 'drop-shadow(0 0 10px rgba(216, 180, 226, 0.5))' }}
                />
                <defs>
                  <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#D8B4E2" stopOpacity={0.8} />
                    <stop offset="100%" stopColor="#FFA3C5" stopOpacity={0.6} />
                  </linearGradient>
                </defs>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-center py-12 text-white/40">
              No data available yet. Start tracking your focus time!
            </div>
          )}
        </div>

        {/* Monthly Overview */}
        <div className="glass rounded-3xl p-8">
          <h2 className="text-2xl font-light mb-6">Monthly Trends</h2>
          {monthlyData.length > 0 ? (
            <div className="space-y-4">
              {monthlyData.slice(0, 7).map((item, index) => {
                const date = new Date(item.date);
                const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
                const dateNum = date.getDate();
                const timeHours = (item.total_study_time / 3600).toFixed(1);
                
                return (
                  <div key={index} className="flex items-center justify-between p-4 rounded-xl bg-white/[0.02] border border-white/[0.05]">
                    <div className="flex items-center gap-4">
                      <div className="text-center">
                        <div className="text-xs uppercase tracking-[0.2em] text-white/40">{dayName}</div>
                        <div className="text-2xl font-light">{dateNum}</div>
                      </div>
                      <div>
                        <div className="text-white">{timeHours}h focused</div>
                        <div className="text-sm text-white/40">{item.completed_tasks} tasks completed</div>
                      </div>
                    </div>
                    <div className="w-24">
                      <div className="progress-bar">
                        <div 
                          className="progress-fill" 
                          style={{ width: `${Math.min((item.total_study_time / 14400) * 100, 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 text-white/40">
              No monthly data available yet.
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default AnalyticsPage;