import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import { Plus, X, Upload, Star } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const MemoriesPage = () => {
  const [memories, setMemories] = useState([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newMemory, setNewMemory] = useState({ text: '', date: '' });
  const [selectedImage, setSelectedImage] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMemories();
  }, []);

  const fetchMemories = async () => {
    try {
      const response = await axios.get(`${API}/memories`);
      setMemories(response.data);
    } catch (error) {
      console.error('Error fetching memories:', error);
    } finally {
      setLoading(false);
    }
  };

  const createMemory = async () => {
    if (!newMemory.text) return;

    try {
      // Send as JSON (backend expects JSON, not FormData)
      await axios.post(`${API}/memories`, {
        text: newMemory.text,
        date: newMemory.date || new Date().toISOString()
      });
      
      setShowCreateDialog(false);
      setNewMemory({ text: '', date: '' });
      setSelectedImage(null);
      fetchMemories();
    } catch (error) {
      console.error('Error creating memory:', error);
    }
  };

  const deleteMemory = async (memoryId) => {
    try {
      await axios.delete(`${API}/memories/${memoryId}`);
      fetchMemories();
    } catch (error) {
      console.error('Error deleting memory:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-[#D8B4E2] text-2xl font-light">Loading memories...</div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8 }}
      className="min-h-screen p-8 md:p-12 pt-32 relative"
      data-testid="memories-page"
    >
      {/* Background */}
      <div 
        className="absolute inset-0 opacity-20 z-0"
        style={{
          backgroundImage: 'url(https://static.prod-images.emergentagent.com/jobs/b24624fd-e6a8-4d35-a6df-0231b85b2770/images/75df61574b4adbc6732155555dff15ab86cc074d5c55e8365ad4483602beb1fa.png)',
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        }}
      />

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="flex items-center justify-between mb-12">
          <h1 className="text-5xl font-light tracking-tight text-glow flex items-center gap-3">
            <Star className="text-[#D8B4E2]" size={48} strokeWidth={1} />
            Memories
          </h1>
          <button
            onClick={() => setShowCreateDialog(true)}
            data-testid="create-memory-btn"
            className="px-8 py-3 rounded-full bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black font-medium hover:shadow-[0_0_20px_rgba(216,180,226,0.4)] transition-all flex items-center gap-2"
          >
            <Plus size={20} />
            New Memory
          </button>
        </div>

        {/* Timeline View */}
        {memories.length === 0 ? (
          <div className="glass rounded-3xl p-12 text-center">
            <Star className="mx-auto mb-4 text-white/40" size={64} strokeWidth={1} />
            <p className="text-white/70 text-lg">No memories yet. Create your first one!</p>
          </div>
        ) : (
          <div className="space-y-6">
            {memories.map((memory, index) => (
              <motion.div
                key={memory.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="glass rounded-2xl p-6 hover:bg-white/[0.06] transition-all"
                data-testid={`memory-${memory.id}`}
              >
                <div className="flex gap-6">
                  <div className="flex flex-col items-center">
                    <div className="memory-star" />
                    {index < memories.length - 1 && (
                      <div className="w-px h-full bg-gradient-to-b from-[#D8B4E2] to-transparent mt-3" />
                    )}
                  </div>
                  
                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-3">
                      <div className="text-sm uppercase tracking-[0.2em] text-white/40">
                        {new Date(memory.date).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </div>
                      <button
                        onClick={() => deleteMemory(memory.id)}
                        className="text-white/40 hover:text-[#FF8B94] transition-colors"
                      >
                        <X size={18} />
                      </button>
                    </div>
                    <p className="text-white/90 leading-relaxed">{memory.text}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* Create Memory Dialog */}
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
                className="glass rounded-3xl p-8 max-w-md w-full"
                onClick={(e) => e.stopPropagation()}
                data-testid="create-memory-dialog"
              >
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-light">New Memory</h2>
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
                      Memory
                    </label>
                    <textarea
                      value={newMemory.text}
                      onChange={(e) => setNewMemory({ ...newMemory, text: e.target.value })}
                      data-testid="memory-text-input"
                      rows={4}
                      className="w-full px-4 py-3 rounded-xl bg-black/50 border border-white/[0.1] focus:border-[#D8B4E2] focus:ring-1 focus:ring-[#D8B4E2] transition-all text-white resize-none"
                      placeholder="What moment do you want to remember?"
                    />
                  </div>

                  <div>
                    <label className="block text-sm uppercase tracking-[0.2em] text-white/40 mb-2">
                      Date (optional)
                    </label>
                    <input
                      type="date"
                      value={newMemory.date}
                      onChange={(e) => setNewMemory({ ...newMemory, date: e.target.value })}
                      data-testid="memory-date-input"
                      className="w-full px-4 py-3 rounded-xl bg-black/50 border border-white/[0.1] focus:border-[#D8B4E2] focus:ring-1 focus:ring-[#D8B4E2] transition-all text-white"
                    />
                  </div>

                  <button
                    onClick={createMemory}
                    data-testid="submit-memory"
                    className="w-full px-8 py-3 rounded-full bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black font-medium hover:shadow-[0_0_20px_rgba(216,180,226,0.4)] transition-all"
                  >
                    Save Memory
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

export default MemoriesPage;