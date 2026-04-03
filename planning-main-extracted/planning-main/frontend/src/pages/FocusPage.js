import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import axios from 'axios';
import { Play, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const FocusPage = () => {
  const [timerMinutes, setTimerMinutes] = useState(25);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [initialSeconds, setInitialSeconds] = useState(25 * 60);
  const [showMoodSelector, setShowMoodSelector] = useState(false);
  const [sessionStartTime, setSessionStartTime] = useState(null);
  const timerInterval = useRef(null);

  useEffect(() => {
    return () => {
      if (timerInterval.current) clearInterval(timerInterval.current);
    };
  }, []);

  useEffect(() => {
    if (isRunning && totalSeconds > 0) {
      timerInterval.current = setInterval(() => {
        setTotalSeconds(prev => {
          if (prev <= 1) {
            handleTimerComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerInterval.current) clearInterval(timerInterval.current);
    }

    return () => {
      if (timerInterval.current) clearInterval(timerInterval.current);
    };
  }, [isRunning, totalSeconds]);

  useEffect(() => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    setTimerMinutes(mins);
    setTimerSeconds(secs);
  }, [totalSeconds]);

  const handleStart = () => {
    if (!isRunning) {
      setSessionStartTime(new Date());
    }
    setIsRunning(true);
  };

  const handlePause = () => {
    setIsRunning(false);
  };

  const handleReset = () => {
    setIsRunning(false);
    setTotalSeconds(initialSeconds);
    if (timerInterval.current) clearInterval(timerInterval.current);
  };

  const handleTimerComplete = () => {
    setIsRunning(false);
    setShowMoodSelector(true);
    if (timerInterval.current) clearInterval(timerInterval.current);
  };

  const handleMoodSelection = async (mood) => {
    try {
      await axios.post(`${API}/mood`, {
        mood,
        session_id: sessionStartTime?.toISOString()
      });
      setShowMoodSelector(false);
      setTotalSeconds(initialSeconds);
    } catch (error) {
      console.error('Error saving mood:', error);
    }
  };

  const setCustomTime = (minutes) => {
    const seconds = minutes * 60;
    setTotalSeconds(seconds);
    setInitialSeconds(seconds);
    setIsRunning(false);
  };

  const progress = ((initialSeconds - totalSeconds) / initialSeconds) * 100;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8 }}
      className="min-h-screen p-8 md:p-12 pt-32 relative"
      data-testid="focus-page"
    >
      {/* Background */}
      <div 
        className="absolute inset-0 opacity-20 z-0"
        style={{
          backgroundImage: 'url(https://static.prod-images.emergentagent.com/jobs/b24624fd-e6a8-4d35-a6df-0231b85b2770/images/b797d6dc3761ba6239ef78b7ddfc871ed3a69a0385c70c7fb9db07dc8b9edf2b.png)',
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        }}
      />

      <div className="max-w-7xl mx-auto relative z-10">
        <h1 className="text-5xl font-light tracking-tight text-glow mb-12 text-center">Focus Mode</h1>

        {/* Timer Orb */}
        <div className="flex justify-center mb-12">
          <div className={`timer-orb ${isRunning ? 'active' : ''}`} data-testid="timer-orb">
            <div className="timer-orb-inner" />
            <div className="relative z-10 text-center">
              <div className="text-6xl font-light tracking-tight text-glow mb-2">
                {String(timerMinutes).padStart(2, '0')}:{String(timerSeconds).padStart(2, '0')}
              </div>
              <div className="text-sm uppercase tracking-[0.2em] text-white/40">
                {isRunning ? 'Focusing...' : 'Ready to Focus'}
              </div>
            </div>
          </div>
        </div>

        {/* Progress Ring */}
        <div className="max-w-xs mx-auto mb-8">
          <div className="progress-bar h-2">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>

        {/* Timer Controls */}
        <div className="flex justify-center gap-4 mb-12">
          {!isRunning ? (
            <button
              onClick={handleStart}
              data-testid="start-focus-button"
              className="px-12 py-4 rounded-full bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black font-medium hover:shadow-[0_0_20px_rgba(216,180,226,0.4)] transition-all flex items-center gap-2 text-lg"
            >
              <Play size={24} />
              Start
            </button>
          ) : (
            <button
              onClick={handlePause}
              data-testid="pause-focus-button"
              className="px-12 py-4 rounded-full bg-white/[0.05] border border-white/[0.1] text-white hover:bg-white/[0.1] transition-all flex items-center gap-2 text-lg backdrop-blur-md"
            >
              <Pause size={24} />
              Pause
            </button>
          )}
          <button
            onClick={handleReset}
            data-testid="reset-focus-button"
            className="px-8 py-4 rounded-full bg-white/[0.05] border border-white/[0.1] text-white hover:bg-white/[0.1] transition-all backdrop-blur-md"
          >
            <RotateCcw size={24} />
          </button>
        </div>

        {/* Quick Time Presets */}
        <div className="glass rounded-3xl p-8 max-w-2xl mx-auto mb-12">
          <h3 className="text-xl font-light mb-6 text-center">Quick Set</h3>
          <div className="grid grid-cols-4 gap-3">
            {[15, 25, 45, 60].map((mins) => (
              <button
                key={mins}
                onClick={() => setCustomTime(mins)}
                data-testid={`preset-${mins}min`}
                className={`px-4 py-3 rounded-xl border transition-all ${
                  initialSeconds === mins * 60
                    ? 'bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black border-transparent'
                    : 'bg-white/[0.05] border-white/[0.1] text-white hover:bg-white/[0.1]'
                }`}
              >
                {mins}m
              </button>
            ))}
          </div>
        </div>

        {/* Ambient Sound Controls */}
        <div className="glass rounded-3xl p-8 max-w-2xl mx-auto">
          <h3 className="text-xl font-light mb-6">Ambient Sounds</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-xl bg-white/[0.02] border border-white/[0.05]">
              <div className="flex items-center gap-3">
                <Volume2 size={20} className="text-[#D8B4E2]" />
                <span>Rain</span>
              </div>
              <button className="text-white/40 hover:text-white transition-colors">
                <Play size={20} />
              </button>
            </div>
            <div className="flex items-center justify-between p-4 rounded-xl bg-white/[0.02] border border-white/[0.05]">
              <div className="flex items-center gap-3">
                <Volume2 size={20} className="text-[#D8B4E2]" />
                <span>Lo-fi Beats</span>
              </div>
              <button className="text-white/40 hover:text-white transition-colors">
                <Play size={20} />
              </button>
            </div>
            <div className="flex items-center justify-between p-4 rounded-xl bg-white/[0.02] border border-white/[0.05]">
              <div className="flex items-center gap-3">
                <Volume2 size={20} className="text-[#D8B4E2]" />
                <span>Nature Sounds</span>
              </div>
              <button className="text-white/40 hover:text-white transition-colors">
                <Play size={20} />
              </button>
            </div>
          </div>
          <p className="text-sm text-white/40 text-center mt-6">
            Audio files can be added in settings
          </p>
        </div>

        {/* Mood Selector */}
        {showMoodSelector && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="glass rounded-3xl p-8 max-w-md w-full text-center"
              data-testid="mood-selector"
            >
              <h2 className="text-3xl font-light mb-4">Session Complete!</h2>
              <p className="text-white/70 mb-8">How was your focus?</p>
              
              <div className="flex justify-center gap-4 mb-6">
                {[
                  { emoji: '😞', value: 'sad' },
                  { emoji: '😐', value: 'neutral' },
                  { emoji: '🙂', value: 'happy' },
                  { emoji: '😄', value: 'great' },
                  { emoji: '😍', value: 'amazing' }
                ].map((mood) => (
                  <button
                    key={mood.value}
                    onClick={() => handleMoodSelection(mood.value)}
                    data-testid={`mood-${mood.value}`}
                    className="mood-btn"
                  >
                    {mood.emoji}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};

export default FocusPage;