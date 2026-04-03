import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import axios from 'axios';
import { Upload, FileText, Image as ImageIcon, File, Download, Trash2, Filter } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const LibraryPage = () => {
  const [files, setFiles] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);

  const categories = ['all', 'study', 'notes', 'resources', 'general'];

  useEffect(() => {
    fetchFiles();
  }, [selectedCategory]);

  const fetchFiles = async () => {
    try {
      const url = selectedCategory === 'all' 
        ? `${API}/files`
        : `${API}/files?category=${selectedCategory}`;
      const response = await axios.get(url);
      setFiles(response.data);
    } catch (error) {
      console.error('Error fetching files:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (event, category = 'general') => {
    const file = event.target.files[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', category);

      await axios.post(`${API}/files/upload?category=${category}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      fetchFiles();
    } catch (error) {
      console.error('Error uploading file:', error);
    } finally {
      setUploading(false);
    }
  };

  const downloadFile = async (fileId) => {
    try {
      const response = await axios.get(`${API}/files/${fileId}/download`, {
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `file-${fileId}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error('Error downloading file:', error);
    }
  };

  const deleteFile = async (fileId) => {
    try {
      await axios.delete(`${API}/files/${fileId}`);
      fetchFiles();
    } catch (error) {
      console.error('Error deleting file:', error);
    }
  };

  const getFileIcon = (contentType) => {
    if (contentType.startsWith('image/')) return <ImageIcon size={24} className="text-[#FFA3C5]" />;
    if (contentType.includes('pdf')) return <FileText size={24} className="text-[#D8B4E2]" />;
    return <File size={24} className="text-[#B6A1F2]" />;
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  };

  const filteredFiles = selectedCategory === 'all' 
    ? files 
    : files.filter(f => f.category === selectedCategory);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-[#D8B4E2] text-2xl font-light">Loading library...</div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8 }}
      className="min-h-screen p-8 md:p-12 pt-32"
      data-testid="library-page"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-12">
          <h1 className="text-5xl font-light tracking-tight text-glow">Library</h1>
          <label className="px-8 py-3 rounded-full bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black font-medium hover:shadow-[0_0_20px_rgba(216,180,226,0.4)] transition-all flex items-center gap-2 cursor-pointer">
            <Upload size={20} />
            Upload File
            <input
              type="file"
              onChange={handleFileUpload}
              data-testid="file-upload-input"
              className="hidden"
            />
          </label>
        </div>

        {/* Category Filter */}
        <div className="glass rounded-2xl p-4 mb-8 flex items-center gap-4">
          <Filter size={20} className="text-white/40" />
          <div className="flex gap-2 flex-wrap">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                data-testid={`category-${category}`}
                className={`px-4 py-2 rounded-full text-sm transition-all capitalize ${
                  selectedCategory === category
                    ? 'bg-gradient-to-r from-[#D8B4E2] to-[#FFA3C5] text-black'
                    : 'bg-white/[0.05] border border-white/[0.1] text-white hover:bg-white/[0.1]'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {/* Files Grid */}
        {uploading && (
          <div className="glass rounded-2xl p-8 mb-6 text-center">
            <div className="animate-pulse text-[#D8B4E2]">Uploading file...</div>
          </div>
        )}

        {filteredFiles.length === 0 ? (
          <div className="glass rounded-3xl p-12 text-center">
            <Upload className="mx-auto mb-4 text-white/40" size={64} strokeWidth={1} />
            <p className="text-white/70 text-lg">No files yet. Upload your first file!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredFiles.map((file) => (
              <motion.div
                key={file.id}
                layout
                className="glass glass-hover rounded-2xl p-6"
                data-testid={`file-${file.id}`}
              >
                <div className="flex items-start gap-4 mb-4">
                  <div className="p-3 rounded-xl bg-white/[0.05]">
                    {getFileIcon(file.content_type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium truncate mb-1">{file.original_filename}</h3>
                    <div className="flex items-center gap-2 text-xs text-white/40">
                      <span className="uppercase">{file.category}</span>
                      <span>•</span>
                      <span>{formatFileSize(file.size)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => downloadFile(file.id)}
                    data-testid={`download-${file.id}`}
                    className="flex-1 px-4 py-2 rounded-full bg-white/[0.05] border border-white/[0.1] text-white hover:bg-white/[0.1] transition-all flex items-center justify-center gap-2 text-sm"
                  >
                    <Download size={16} />
                    Download
                  </button>
                  <button
                    onClick={() => deleteFile(file.id)}
                    data-testid={`delete-file-${file.id}`}
                    className="px-4 py-2 rounded-full bg-white/[0.05] border border-white/[0.1] text-white hover:bg-[#FF8B94]/20 hover:border-[#FF8B94] transition-all"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default LibraryPage;