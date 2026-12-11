import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Image as ImageIcon, Film, FileText, Play } from 'lucide-react';

const thumbCache = new Map();

/**
 * @file FileThumbnail.jsx
 * @brief File thumbnail component (image preview, audio cover, or file type icon).
 */

/**
 * @brief Renders a preview thumbnail for a file in list or grid view.
 * @param {Object} props - Component props.
 * @param {Object} props.file - File object.
 * @returns {JSX.Element}
 */
export default function FileThumbnail({ file }) {
  const [thumbUrl, setThumbUrl] = useState(() => thumbCache.get(file.id) || null);

  useEffect(() => {
    if (thumbCache.has(file.id)) {
      setThumbUrl(thumbCache.get(file.id));
      return;
    }

    const isImage = file.mimeType.startsWith('image/');
    const isVideo = file.mimeType.startsWith('video/');
    const isPdf = file.mimeType === 'application/pdf';

    if (!(isImage || isVideo || isPdf)) return;

    let isMounted = true;

    const fetchThumb = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(`/api/files/${file.id}/download`, { 
          headers: { Authorization: `Bearer ${token}` }, 
          responseType: 'blob' 
        });
        
        const objectUrl = window.URL.createObjectURL(res.data);
        thumbCache.set(file.id, objectUrl);
        
        if (isMounted) {
          setThumbUrl(objectUrl);
        }
      } catch (err) {
        console.error("Помилка завантаження мініатюри", err);
      }
    };
    
    fetchThumb();
    
    return () => { 
      isMounted = false;
    };

  }, [file.id, file.size, file.mimeType]); 

  if (file.mimeType.startsWith('video/') && thumbUrl) {
    return (
      <div className="relative w-full h-full group">
        <video src={thumbUrl} className="w-full h-full object-cover" muted />
        <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/40 transition-colors">
          <Play className="text-white fill-white shadow-xl" size={24} />
        </div>
      </div>
    );
  }

  if (thumbUrl) {
    if (file.mimeType === 'application/pdf') {
      return (
        <div className="relative w-full h-full group overflow-hidden bg-white">
          <iframe 
            src={`${thumbUrl}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`} 
            className="w-full h-full border-0 pointer-events-none transition-transform duration-500 group-hover:scale-110" 
            title={file.originalName}
          />
        </div>
      );
    }
    return <img src={thumbUrl} alt={file.originalName} className="w-full h-full object-cover transition-transform 
    duration-500 group-hover:scale-110" />;
  }
  
  if (file.mimeType === 'application/pdf') return <FileText className="text-rose-500 opacity-50" size={32} />;
  if (file.mimeType.startsWith('image/')) return <ImageIcon className="text-indigo-500 opacity-50" size={32} />;
  if (file.mimeType.startsWith('video/')) return <Film className="text-violet-500 opacity-50" size={32} />;
  return <FileText className="text-slate-400 opacity-50" size={32} />;
}