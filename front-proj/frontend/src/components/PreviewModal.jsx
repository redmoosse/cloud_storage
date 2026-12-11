import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { X, Download, Trash2, Info, Edit2, Share2, FileText, Music, GripVertical, GripHorizontal, Archive } from 'lucide-react';
import { formatBytes, formatDateTime, getFileExtension, getFileIcon } from '../utils/helpers';
import UserAvatar from './UserAvatar';
import jsmediatags from "jsmediatags/dist/jsmediatags.min.js";
import JSZip from 'jszip';

/**
 * @file PreviewModal.jsx
 * @brief Modal window for previewing files (images, video, audio, PDF, text).
 */

/**
 * @brief Renders the file preview modal for the selected file.
 * @param {Object} props - Component props.
 * @returns {JSX.Element|null}
 */
export default function PreviewModal({ selectedFile, setSelectedFile, onClose, user, onShareClick, 
  onDelete, onDownload, fetchMyStorage, showToast }) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewText, setPreviewText] = useState(null);
  const [zipContents, setZipContents] = useState(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [imageDimensions, setImageDimensions] = useState(null);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [renameInput, setRenameInput] = useState('');
  const [albumCover, setAlbumCover] = useState(null);

  const [isDesktop, setIsDesktop] = useState(window.innerWidth >= 1024);

  useEffect(() => {
    const handleResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [infoWidth, setInfoWidth] = useState(400);
  const [infoHeight, setInfoHeight] = useState(350);
  
  const isDragging = useRef(false);
  const dragMode = useRef('horizontal');
  const startPos = useRef(0); 
  const startSize = useRef(0);

  const startDrag = (e, mode) => {
    e.preventDefault();
    isDragging.current = true;
    dragMode.current = mode;
    
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    if (mode === 'horizontal') {
      startPos.current = clientX;
      startSize.current = infoWidth;
      document.body.style.cursor = 'col-resize';
    } else {
      startPos.current = clientY;
      startSize.current = infoHeight;
      document.body.style.cursor = 'row-resize';
    }
    
    document.addEventListener('mousemove', onDrag);
    document.addEventListener('mouseup', stopDrag);
    document.addEventListener('touchmove', onDrag, { passive: false });
    document.addEventListener('touchend', stopDrag);
  };

  const onDrag = (e) => {
    if (!isDragging.current) return;
    
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    if (dragMode.current === 'horizontal') {
      const deltaX = startPos.current - clientX; 
      let newWidth = startSize.current + deltaX;
      if (newWidth < 300) newWidth = 300; 
      if (newWidth > 800) newWidth = 800; 
      setInfoWidth(newWidth);
    } else {
      const deltaY = startPos.current - clientY; 
      let newHeight = startSize.current + deltaY;
      if (newHeight < 200) newHeight = 200; 
      if (newHeight > window.innerHeight * 0.7) newHeight = window.innerHeight * 0.7;
      setInfoHeight(newHeight);
    }
  };

  const stopDrag = () => {
    isDragging.current = false;
    document.removeEventListener('mousemove', onDrag);
    document.removeEventListener('mouseup', stopDrag);
    document.removeEventListener('touchmove', onDrag);
    document.removeEventListener('touchend', stopDrag);
    document.body.style.cursor = '';
  };

  useEffect(() => {
    return () => stopDrag();
  }, []);

  useEffect(() => {
    let objectUrl = null;
    let coverObjectUrl = null;

    const loadPreview = async () => {
      if (!selectedFile) return;
      setImageDimensions(null); 
      setAlbumCover(null);
      setIsRenameModalOpen(false);
      setRenameInput('');

      const currentExt = selectedFile.originalName.toLowerCase().split('.').pop();
      
      const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(currentExt);
      const isVideo = ['mp4', 'webm', 'ogg', 'mov', 'mkv', 'avi'].includes(currentExt);
      const isAudio = ['mp3', 'wav', 'ogg', 'm4a', 'flac'].includes(currentExt);
      const isText = ['txt', 'py', 'js', 'jsx', 'ts', 'tsx', 'html', 'css', 'json', 'md', 'csv'].includes(currentExt);
      const isPdf = currentExt === 'pdf';
      const isZip = currentExt === 'zip';

      if (isImage || isVideo || isAudio || isText || isPdf || isZip) {
        setIsPreviewLoading(true);
        try {
          const token = localStorage.getItem('token');

          const response = await axios.get(`/api/files/${selectedFile.id}/download`, { 
            headers: { Authorization: `Bearer ${token}` }, 
            responseType: 'blob' 
          });
          
          if (isText) {
            setPreviewText(await response.data.text());
          } else if (isZip) {
            const fileBlob = response.data;
            const zip = new JSZip();
            const contents = await zip.loadAsync(fileBlob);
            const fileList = [];
            contents.forEach((relativePath, zipEntry) => {
              fileList.push({
                name: zipEntry.name,
                dir: zipEntry.dir,
                size: zipEntry._data ? zipEntry._data.uncompressedSize : 0
              });
            });
            setZipContents(fileList.sort((a, b) => {
              if (a.dir && !b.dir) return -1;
              if (!a.dir && b.dir) return 1;
              return a.name.localeCompare(b.name);
            }));
          } else {
            const fileBlob = response.data;
            objectUrl = window.URL.createObjectURL(new Blob([fileBlob], { type: selectedFile.mimeType }));
            setPreviewUrl(objectUrl);
            
            if (isImage) {
              const img = new Image();
              img.onload = () => { setImageDimensions(`${img.naturalWidth} x ${img.naturalHeight} px`); };
              img.src = objectUrl;
            }

            if (isAudio) {
              jsmediatags.read(fileBlob, {
                onSuccess: function(tag) {
                  const picture = tag.tags.picture;
                  if (picture) {
                    const byteArray = new Uint8Array(picture.data);
                    const coverBlob = new Blob([byteArray], { type: picture.format });
                    coverObjectUrl = URL.createObjectURL(coverBlob);
                    setAlbumCover(coverObjectUrl);
                  }
                },
                onError: function() {} 
              });
            }
          }
        } catch (err) {
          console.error("Помилка завантаження прев'ю:", err);
        } finally { 
          setIsPreviewLoading(false); 
        }
      }
    };
    
    loadPreview();
    
    return () => { 
      if (objectUrl) window.URL.revokeObjectURL(objectUrl); 
      if (coverObjectUrl) window.URL.revokeObjectURL(coverObjectUrl);
      setPreviewUrl(null); 
      setPreviewText(null); 
      setZipContents(null);
      setIsPreviewLoading(false); 
    };
  }, [selectedFile]);

  const handleRenameFile = async (e) => {
    e.preventDefault();
    if (!renameInput.trim()) return;
    try {
      const token = localStorage.getItem('token');
      const res = await axios.put(`/api/files/${selectedFile.id}/rename`, { 
        newName: renameInput }, { 
          headers: { 
            Authorization: `Bearer ${token}` } 
          });
      setSelectedFile({ ...selectedFile, originalName: res.data.originalName });
      setIsRenameModalOpen(false);
      fetchMyStorage();
      showToast('Перейменовано успішно!');
    } catch (err) { showToast('Помилка', 'error'); }
  };

  if (!selectedFile) return null;

  const canEdit = selectedFile.userId === user?.id || selectedFile.currentUserRole === 'EDITOR';
  const currentExt = selectedFile.originalName.toLowerCase().split('.').pop();
  const isAudio = ['mp3', 'wav', 'ogg', 'm4a', 'flac'].includes(currentExt);

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onMouseDown={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[1400px] h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95" 
      onMouseDown={(e) => e.stopPropagation()}>
        
        <div className="flex justify-between items-center p-4 border-b border-slate-100 bg-white z-10 shrink-0">
          <div className="flex items-center gap-3 truncate px-2 text-slate-800">
            {getFileIcon(selectedFile.mimeType, selectedFile.originalName)} 
            <span className="font-bold text-lg truncate">{selectedFile.originalName}</span>
          </div>
          <div className="flex items-center gap-2">
            
            {canEdit && (
              <button onClick={onShareClick} 
              className="flex items-center gap-2 px-3 lg:px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-sm font-bold 
              border-none cursor-pointer transition-colors">
                <Share2 size={16}/> 
                <span className="hidden lg:inline">Поділитися</span>
              </button>
            )}
            
            <button onClick={onClose} className="p-2 hover:bg-slate-100 text-slate-500 rounded-xl border-none cursor-pointer transition-colors"><X 
            size={20}/></button>
          </div>
        </div>
        
        <div className="flex flex-col lg:flex-row flex-1 overflow-hidden bg-slate-100/50 relative">
          
          <div className="relative flex-1 overflow-hidden p-4 flex items-center justify-center group/preview">
            
            {isPreviewLoading ? (
              <div className="animate-spin w-10 h-10 border-4 border-indigo-600 rounded-full border-t-transparent"></div>
            ) : previewUrl ? (
              
              selectedFile.mimeType.startsWith('video/') ? (
                <video src={previewUrl} controls className="max-w-full max-h-full rounded-lg shadow-lg outline-none" />
              ) : isAudio ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6">
                  {albumCover ? (
                    <img src={albumCover} alt="Обкладинка" className="w-48 h-48 sm:w-64 sm:h-64 object-cover 
                    rounded-2xl shadow-xl mb-8 border border-slate-200 bg-white" />
                  ) : (
                    <div className="w-48 h-48 sm:w-64 sm:h-64 bg-white rounded-2xl flex items-center justify-center mb-8 
                    shadow-xl border border-slate-200 text-slate-300">
                      <Music size={80} />
                    </div>
                  )}
                  <audio src={previewUrl} controls className="w-full max-w-md outline-none rounded-full shadow-lg" />
                </div>
              ) : currentExt === 'pdf' ? (
                <iframe src={`${previewUrl}#toolbar=0`} className="w-full h-full rounded-lg shadow-lg border-0 bg-white" title="PDF Preview" />
              ) : (
                <img src={previewUrl} className="max-w-full max-h-full rounded-lg shadow-lg object-contain" alt="Preview" />
              )

            ) : previewText ? (
              <pre className="bg-white w-full h-full p-6 text-sm overflow-auto rounded-xl shadow-inner border border-slate-200">{previewText}</pre>
            ) : zipContents ? (
              <div className="bg-white w-full h-full p-6 overflow-auto rounded-xl shadow-inner border border-slate-200">
                <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
                  Вміст архіву
                  </h3>
                <div className="space-y-1">
                  {zipContents.map((file, idx) => (
                    <div key={idx} className="flex justify-between items-center py-2 px-3 hover:bg-slate-50 
                    rounded-lg border-b border-slate-100 last:border-0">
                      <div className="flex items-center gap-3 truncate">
                        {file.dir ? <span className="text-blue-500 font-bold">📁</span> : <FileText size={16} className="text-slate-400" />}
                        <span className="text-sm truncate font-medium text-slate-700">{file.name}</span>
                      </div>
                      {!file.dir && <span className="text-xs text-slate-400 font-bold shrink-0 ml-4">{formatBytes(file.size)}</span>}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-slate-400 text-center">
                <FileText size={64} className="mx-auto mb-4 opacity-50"/>
                <p className="text-base font-bold">Перегляд недоступний</p>
              </div>
            )}

            <div 
              onMouseDown={(e) => startDrag(e, 'horizontal')}
              onTouchStart={(e) => startDrag(e, 'horizontal')}
              className="hidden lg:flex absolute top-0 right-0 w-4 h-full cursor-col-resize z-20 
              items-center justify-center hover:bg-indigo-500/10 transition-colors"
            >
              <div className="w-1 h-12 bg-slate-300 rounded-full group-hover/preview:bg-indigo-400 
              transition-colors flex items-center justify-center">
                 <GripVertical size={12} className="text-slate-400 opacity-0 group-hover/preview:opacity-100" />
              </div>
            </div>

            <div 
              onMouseDown={(e) => startDrag(e, 'vertical')}
              onTouchStart={(e) => startDrag(e, 'vertical')}
              className="flex lg:hidden absolute bottom-0 left-0 w-full h-4 cursor-row-resize z-20 
              items-center justify-center hover:bg-indigo-500/10 transition-colors"
            >
              <div className="w-12 h-1.5 bg-slate-300 rounded-full group-hover/preview:bg-indigo-400 
              transition-colors flex items-center justify-center">
                 <GripHorizontal size={12} className="text-slate-400 opacity-0 group-hover/preview:opacity-100" />
              </div>
            </div>
          </div>
          
          <div 
            className="bg-white p-6 sm:p-8 flex flex-col gap-6 sm:gap-8 shrink-0 overflow-y-auto border-t 
            lg:border-t-0 lg:border-l border-slate-200"
            style={{ 
              width: isDesktop ? `${infoWidth}px` : '100%',
              height: isDesktop ? '100%' : `${infoHeight}px`
            }}
          >
            <div>
              <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-2">
                <h3 className="font-black text-sm text-slate-400 uppercase tracking-widest flex items-center gap-2"><Info size={16}/> Деталі</h3>
                {canEdit && <button onClick={() => {setIsRenameModalOpen(!isRenameModalOpen); setRenameInput(
                  selectedFile.originalName);}} 
                  className="text-indigo-600 text-xs font-bold flex items-center gap-1 border-none 
                  bg-transparent hover:bg-indigo-50 px-2 py-1 rounded cursor-pointer transition-colors"><Edit2 size={14}/> Перейменувати</button>}
              </div>

              {isRenameModalOpen && canEdit && (
                <form onSubmit={handleRenameFile} className="mb-6 bg-indigo-50 p-4 rounded-xl border border-indigo-100 
                animate-in fade-in slide-in-from-top-2">
                  <label className="text-[10px] text-indigo-500 font-bold uppercase mb-1 block">Нова назва (з розширенням)</label>
                  <div className="flex gap-2">
                    <input autoFocus type="text" value={renameInput} onChange={e => setRenameInput(e.target.value)} 
                    className="flex-1 px-3 py-2 border rounded-lg text-sm outline-none" />
                    <button type="submit" className="bg-indigo-600 text-white px-3 rounded-lg font-bold text-xs border-none cursor-pointer">ОК</button>
                  </div>
                </form>
              )}
              
              {selectedFile.user && selectedFile.userId !== user?.id && (
                <div className="flex items-center gap-4 bg-indigo-50/50 border border-indigo-100 p-4 rounded-2xl mb-6">
                  <UserAvatar userData={selectedFile.user} size="w-12 h-12 text-lg" />
                  <div className="overflow-hidden">
                    <p className="text-[10px] text-indigo-400 uppercase font-black mb-0.5">Власник</p>
                    <p className="text-base font-black text-indigo-900 truncate">{selectedFile.user.firstName} {selectedFile.user.lastName || ''}</p>
                    <p className="text-xs font-medium text-indigo-600 truncate">{selectedFile.user.email}</p>
                  </div>
                </div>
              )}
              <div className="space-y-3">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex justify-between items-center"><span 
                className="text-xs text-slate-500 font-bold">Розмір</span>
                <span className="text-sm font-black text-slate-800">{formatBytes(selectedFile.size)}</span>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex justify-between items-center">
                  <span className="text-xs text-slate-500 font-bold">Формат</span>
                <span className="text-sm font-black text-slate-800 uppercase">{getFileExtension(selectedFile.originalName)}</span>
                </div>
                {imageDimensions && <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex justify-between items-center"><span 
                className="text-xs text-slate-500 font-bold">Дозвіл</span>
                <span className="text-sm font-black text-slate-800">{imageDimensions}</span>
                </div>}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col justify-center">
                  <span className="text-xs text-slate-500 font-bold mb-1">Завантажено</span><span className="text-sm font-black text-slate-800">{
                  formatDateTime(selectedFile.createdAt)}</span>
                </div>
              </div>
            </div>

            <div className="mt-auto pt-6 space-y-3 border-t border-slate-100">
              <button onClick={() => onDownload(selectedFile)} className="w-full bg-indigo-600 text-white font-black py-4 
              rounded-xl flex justify-center items-center gap-3 border-none hover:bg-indigo-700 transition-colors cursor-pointer 
              shadow-md shadow-indigo-100">
              <Download size={20}/> Скачати
              </button>
              {canEdit && <button onClick={() => onDelete(selectedFile.id)} className="w-full bg-white hover:bg-rose-50 border-2 
              border-rose-100 text-rose-600 font-black py-3.5 rounded-xl flex justify-center items-center gap-3 transition-colors 
              cursor-pointer">
              <Trash2 size={20}/> Видалити файл
              </button>}
            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
}