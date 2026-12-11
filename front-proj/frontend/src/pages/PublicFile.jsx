import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FileText, Download, Save, AlertCircle, CheckCircle, XCircle } from 'lucide-react';

/**
 * @file PublicFile.jsx
 * @brief Page for viewing and downloading a file via a public link.
 */

/**
 * @brief Public file access page component.
 * @returns {JSX.Element}
 */
export default function PublicFile() {
  const { token } = useParams();
  const navigate = useNavigate();
  
  const [fileInfo, setFileInfo] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewText, setPreviewText] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const [toast, setToast] = useState(null); 
  const showToast = (msg, type = 'success') => {
    setToast({ message: msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const fetchFileInfo = async () => {
      try {
        const infoRes = await axios.get(`/api/files/public/${token}/info`);
        setFileInfo(infoRes.data);
        
        const isImage = infoRes.data.mimeType.startsWith('image/');
        const isVideo = infoRes.data.mimeType.startsWith('video/');
        const isText = infoRes.data.mimeType.startsWith('text/') || infoRes.data.originalName.match(/\.(txt|js|py)$/i);

        if (isImage || isVideo || isText) {
          const fileRes = await axios.get(`/api/files/public/${token}/download`, { responseType: 'blob' });
          if (isText) setPreviewText(await fileRes.data.text());
          else setPreviewUrl(window.URL.createObjectURL(new Blob([fileRes.data], { type: infoRes.data.mimeType })));
        }
      } catch (err) { setError('Файл не знайдено, або доступ до нього закрито.'); } 
      finally { setIsLoading(false); }
    };
    fetchFileInfo();
  }, [token]);

  const handleDownload = () => { window.location.href = `/api/files/public/${token}/download`; };

  const handleSaveToMyStorage = async () => {
    const userToken = localStorage.getItem('token');
    if (!userToken) {
      navigate(`/auth?redirect=/shared/${token}`);
      return;
    }
    try {
      await axios.post(`/api/files/public/${token}/save`, {}, { headers: { Authorization: `Bearer ${userToken}` } });
      showToast('Файл успішно збережено на ваш диск!');
      setTimeout(() => navigate('/dashboard'), 1500);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('token');
        navigate(`/auth?redirect=/shared/${token}`);
      } else {
        showToast(err.response?.data?.message || 'Помилка збереження', 'error');
      }
    }
  };

  if (isLoading) 
    return 
  <div className="min-h-screen flex items-center justify-center bg-slate-50">
    <p className="text-xl font-bold animate-pulse text-indigo-600">
      Завантаження файлу...
    </p>
  </div>;
  if (error) 
    return 
  <div className="min-h-screen flex items-center justify-center bg-slate-50">
    <div className="bg-white p-8 rounded-3xl shadow-lg text-center">
      <AlertCircle size={64} className="text-rose-500 mx-auto mb-4"/>
      <h1 className="text-2xl font-black text-slate-800">{error}
        </h1>
    </div>
  </div>;

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-4 relative">
      <div className="bg-slate-800 p-8 rounded-3xl shadow-2xl w-full max-w-4xl flex flex-col items-center">
        <h1 className="text-2xl font-black mb-6 truncate max-w-full">
          {fileInfo.originalName}
        </h1>
        {fileInfo.user && (
          <div className="flex items-center gap-3 bg-slate-700/50 px-4 py-2 rounded-full mb-6 border border-slate-600">
            {fileInfo.user.avatarUrl ? (
              <img src={fileInfo.user.avatarUrl} alt="Avatar" className="w-8 h-8 rounded-full object-cover" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center font-bold text-white text-xs">
                {fileInfo.user.firstName?.charAt(0).toUpperCase() || 'U'}
              </div>
            )}
            <div className="text-left">
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-0.5">
                Власник
              </p>
              <p className="text-sm font-medium leading-none">{fileInfo.user.firstName} {fileInfo.user.lastName || ''}
              </p>
            </div>
          </div>
        )}
        <div className="w-full bg-slate-900 rounded-2xl flex items-center justify-center min-h-[40vh] max-h-[60vh] overflow-auto border border-slate-700 mb-8 p-4">
          {previewUrl ? ( fileInfo.mimeType.startsWith('image/') 
          ? <img src={previewUrl} className="max-h-[50vh] rounded-lg" /> 
          : <video src={previewUrl} controls className="max-h-[50vh] rounded-lg" /> ) 
          : previewText ? <pre className="text-sm font-mono whitespace-pre-wrap">{previewText}</pre> 
          : <FileText size={80} className="text-slate-600" />}
        </div>

        <div className="flex flex-col sm:flex-row gap-4 w-full justify-center">
          <button onClick={handleDownload} 
          className="bg-slate-700 hover:bg-slate-600 border-none text-white font-bold py-4 px-8 rounded-2xl 
          transition-all flex items-center justify-center gap-3"><Download size={24} /> 
          Завантажити
          </button>
          <button onClick={handleSaveToMyStorage} 
          className="bg-indigo-600 hover:bg-indigo-500 border-none text-white font-bold py-4 px-8 rounded-2xl 
          transition-all flex items-center justify-center gap-3 shadow-lg shadow-indigo-500/30"><Save size={24} /> 
          Зберегти на мою хмару
          </button>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-10 left-1/2 transform -translate-x-1/2 z-[100] bg-[#1a1a1a] 
        text-white px-6 py-3.5 rounded-full shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-8">
          {toast.type === 'error' ? <XCircle className="text-rose-500" size={20} /> 
          : <CheckCircle className="text-[#00d084]" size={20} />}
          <span className="font-bold text-sm tracking-wide">{toast.message}
          </span>
        </div>
      )}
    </div>
  );
}