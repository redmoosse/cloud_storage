import React, { useState, useEffect, useRef } from 'react';
import { Folder, FolderOpen, Share2, Edit2, Trash2, MoreVertical, Download, Music, Check } from 'lucide-react';
import UserAvatar from './UserAvatar';
import FileThumbnail from './FileThumbnail';
import { formatDateTime, formatBytes, getFileExtension, getFileIcon } from '../utils/helpers';
import axios from 'axios';
import jsmediatags from "jsmediatags/dist/jsmediatags.min.js";
import { createPortal } from 'react-dom';

const MAX_PREVIEW_SIZE = 100 * 1024 * 1024;

const globalCoverCache = new Map();
const globalFetchingSet = new Set();

/**
 * @file FileLists.jsx
 * @brief Component for displaying files and folders in list or grid mode with a context action menu.
 */

/**
 * @brief Audio file cover component displayed in grid view.
 * @param {Object} props - Component props.
 * @returns {JSX.Element}
 */
const AudioGridCover = ({ file, sizeClass = "w-10 h-10" }) => {
  const [cover, setCover] = useState(globalCoverCache.get(file.id) || null);

  useEffect(() => {
    const fileSize = Number(file.size);
    if (!fileSize || fileSize > MAX_PREVIEW_SIZE) return;

    if (globalCoverCache.has(file.id) || globalFetchingSet.has(file.id)) return;


    let objectUrl = null;
    const fetchCover = async () => {
      globalFetchingSet.add(file.id);
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get(`/api/files/${file.id}/download`, {
          headers: { Authorization: `Bearer ${token}` },
          responseType: 'blob'
        });
        jsmediatags.read(response.data, {
          onSuccess: function (tag) {
            const picture = tag.tags.picture;
            if (picture) {
              const byteArray = new Uint8Array(picture.data);
              const blob = new Blob([byteArray], { type: picture.format });
              objectUrl = URL.createObjectURL(blob);
              globalCoverCache.set(file.id, objectUrl);
              setCover(objectUrl);
            } else {
              globalCoverCache.set(file.id, null);
            }
          },
          onError: function () { globalCoverCache.set(file.id, null); }
        });
      } catch (e) {
        globalCoverCache.set(file.id, null);
      } finally {
        globalFetchingSet.delete(file.id);
      }
    };
    fetchCover();
  }, [file.id, file.size]);

  if (cover) {
    return <img src={cover} alt="Cover" className={`${sizeClass} object-cover rounded shadow-sm`} />;
  }

  return (
    <div className={`${sizeClass} bg-sky-50 rounded flex items-center justify-center`}>
      <Music className="text-sky-500" size={sizeClass.includes('w-10') ? 20 : 32} />
    </div>
  );
};

/**
 * @brief Context action menu for a file or folder (share, rename, download, delete).
 * @param {Object} props - Component props.
 * @returns {JSX.Element}
 */
const ActionMenu = ({ item, itemType, user, activeTab, onShare, onRename, onDelete, onDownload, selectedItems }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const buttonRef = useRef(null);

  const canEdit = item.userId === user?.id || item.currentUserRole === 'EDITOR';
  const isMultiSelect = selectedItems?.has(item.id) && selectedItems?.size > 1;
  const multiCount = selectedItems?.size || 0;

  useEffect(() => {
    const closeMenu = () => setIsOpen(false);
    if (isOpen) {
      document.addEventListener('mousedown', closeMenu);
      window.addEventListener('scroll', closeMenu, true);
    }
    return () => {
      document.removeEventListener('mousedown', closeMenu);
      window.removeEventListener('scroll', closeMenu, true);
    };
  }, [isOpen]);

  const openMenu = (e) => {
    e.stopPropagation();
    if (!isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setCoords({ top: rect.bottom + 8, left: rect.right - 192 });
    }
    setIsOpen(!isOpen);
  };

  if (!canEdit && activeTab === 'shared' && itemType === 'folder') return null;

  return (
    <>
      <button ref={buttonRef} onClick={openMenu} className={`p-1.5 rounded-lg border-none 
        transition-colors cursor-pointer ${isOpen ? 'bg-indigo-100 text-indigo-700'
          : 'bg-white/80 backdrop-blur-sm text-slate-500 hover:bg-slate-200 hover:text-slate-700 shadow-sm'}`}>
        <MoreVertical size={18} />
      </button>

      {isOpen && document.body && createPortal(
        <div className="fixed w-48 bg-white border border-slate-200 rounded-xl shadow-xl py-2 z-[99999]"
          style={{ top: coords.top, left: coords.left }} onMouseDown={(e) => e.stopPropagation()}>
          {itemType === 'file' && (
            <button onClick={(e) => { e.stopPropagation(); setIsOpen(false); onDownload(item); }}
              className="w-full text-left px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-3 
            border-none bg-transparent cursor-pointer">
              <Download size={16} /> {isMultiSelect ? `Скачати вибрані (${multiCount})` : 'Скачати'}
            </button>
          )}
          {canEdit && !isMultiSelect && (
            <button onClick={(e) => { e.stopPropagation(); setIsOpen(false); onShare(item, itemType); }}
              className="w-full text-left px-4 py-2 text-sm font-bold text-indigo-600 hover:bg-indigo-50 flex 
            items-center gap-3 border-none bg-transparent cursor-pointer">
              <Share2 size={16} /> Поділитися
            </button>
          )}
          {canEdit && !isMultiSelect && (
            <button onClick={(e) => { e.stopPropagation(); setIsOpen(false); onRename(item, itemType); }} className="w-full text-left 
            px-4 py-2 text-sm font-bold text-emerald-600 hover:bg-emerald-50 flex items-center gap-3 border-none bg-transparent cursor-pointer">
              <Edit2 size={16} /> Перейменувати
            </button>
          )}
          {canEdit && (
            <button onClick={(e) => { e.stopPropagation(); setIsOpen(false); onDelete(item.id, itemType); }} className={`w-full 
            text-left px-4 py-2 text-sm font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-3 border-none bg-transparent 
            cursor-pointer mt-1 ${!isMultiSelect ? 'border-t border-slate-50' : ''}`}>
              <Trash2 size={16} /> {isMultiSelect ? `Видалити вибрані (${multiCount})` : 'Видалити'}
            </button>
          )}
        </div>,
        document.body
      )}
    </>
  );
};

/**
 * @brief Main component for rendering files and folders in list or grid layout.
 * @param {Object} props - Component props.
 * @returns {JSX.Element}
 */
export default function FileLists({ viewMode, activeTab, localFilteredFolders, localFilteredFiles,
  groupedGalleryFiles, handleFolderClick, handleDropFileToFolder, setSelectedFile, user, onShareClick,
  onRenameClick, onDeleteClick, onDownloadClick, currentFolderRole, selectedItems, toggleSelection, clipboard }) {
  const [dragOverFolderId, setDragOverFolderId] = useState(null);

  const renderSafePreview = (file, sizeClass) => {
    if (file.mimeType.startsWith('audio/')) {
      return <AudioGridCover file={file} sizeClass={sizeClass} />;
    }
    if ((file.mimeType.startsWith('image/') || file.mimeType.startsWith('video/')) && file.size <= MAX_PREVIEW_SIZE) {
      return <FileThumbnail file={file} />;
    }
    return <div className="flex items-center justify-center w-full h-full scale-[1.5]">{getFileIcon(file.mimeType, file.originalName)}</div>;
  };

  return (
    <>
      {(viewMode === 'compact' || viewMode === 'list') && (
        <div className="w-full text-sm">
          <div className="flex items-center text-xs font-bold text-slate-500 border-b border-slate-200 pb-2 mb-1 px-4 gap-4">
            <div className="flex-1 min-w-0">Назва</div>
            {activeTab === 'shared' && <div className="w-40 hidden lg:block shrink-0">Власник</div>}
            <div className="w-32 hidden sm:block shrink-0">Дата додання</div>
            <div className="w-20 shrink-0">Розмір</div>
            <div className="w-8 shrink-0"></div>
          </div>

          <div className="flex flex-col">
            {localFilteredFolders.map(folder => {
              const isDragOver = dragOverFolderId === folder.id;
              const isSelected = selectedItems.has(folder.id);

              return (
                <div key={folder.id} onClick={() => handleFolderClick(folder)}
                  onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('bg-indigo-50'); setDragOverFolderId(folder.id); }}
                  onDragLeave={(e) => { e.currentTarget.classList.remove('bg-indigo-50'); setDragOverFolderId(null); }}
                  onDrop={(e) => {
                    e.currentTarget.classList.remove('bg-indigo-50'); setDragOverFolderId(null);
                    handleDropFileToFolder(e, folder.id);
                  }}
                  className={`flex items-center ${viewMode === 'compact' ? 'py-2.5' : 'py-2'} px-4 border-b 
                border-slate-100 hover:bg-slate-50 cursor-pointer transition-all duration-300 gap-4 group ${isDragOver ? 'scale-105 shadow-md' : ''} ${isSelected ? 'bg-indigo-50' : ''} ${clipboard?.action === 'cut' && clipboard?.items?.has(folder.id) ? 'opacity-50 grayscale' : ''}`}>

                  <div className="flex-1 min-w-0 flex items-center gap-3">
                    <div onClick={(e) => toggleSelection(e, folder.id)} className="cursor-pointer shrink-0">
                      <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white opacity-100'
                          : 'bg-white border-slate-300 hover:border-indigo-400 opacity-0 group-hover:opacity-100'}`}>
                        {isSelected && <Check size={14} />}
                      </div>
                    </div>
                    {viewMode === 'list' ?
                      <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-100 overflow-hidden flex 
                    items-center justify-center shrink-0">
                        {isDragOver ? <FolderOpen className="text-amber-500 fill-amber-200" size={20} />
                          : <Folder className="text-amber-500 fill-amber-200" size={20} />}
                      </div>
                      : (isDragOver ? <FolderOpen className="text-amber-500 fill-amber-200" size={20} />
                        : <Folder className="text-amber-500 fill-amber-200" size={20} />)}
                    <span className="truncate font-bold text-slate-800">{folder.name}</span>
                  </div>

                  {activeTab === 'shared' &&
                    <div className="w-40 hidden lg:flex items-center gap-2 truncate text-slate-600 shrink-0">
                      <UserAvatar userData={folder.user} size="w-6 h-6 text-[10px]" />
                      <span className="truncate text-xs font-medium">{folder.user?.firstName} {folder.user?.lastName || ''}</span>
                    </div>}

                  <div className="w-32 hidden sm:block text-slate-500 text-xs shrink-0 font-medium">{formatDateTime(folder.createdAt)}</div>
                  <div className="w-20 text-slate-400 text-xs shrink-0 font-medium">—</div>
                  <div className="w-8 shrink-0 flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                    <ActionMenu item={folder} itemType="folder" user={user} activeTab={activeTab} onShare={onShareClick}
                      onRename={onRenameClick} onDelete={onDeleteClick} selectedItems={selectedItems} />
                  </div>
                </div>
              );
            })}

            {localFilteredFiles.map(file => {
              const isSelected = selectedItems.has(file.id);

              return (
                <div key={file.id} onClick={() => setSelectedFile(file)} draggable onDragStart={(e) => e.dataTransfer.setData('fileId', file.id)} className={`flex items-center ${viewMode === 'compact' ? 'py-2.5' : 'py-2'} px-4 border-b border-slate-100 hover:bg-slate-50 cursor-grab active:cursor-grabbing transition-colors gap-4 group ${isSelected ? 'bg-indigo-50' : ''} ${clipboard?.action === 'cut' && clipboard?.items?.has(file.id) ? 'opacity-50 grayscale' : ''}`}>
                  <div className="flex-1 min-w-0 flex items-center gap-3">
                    <div onClick={(e) => toggleSelection(e, file.id)} className="cursor-pointer shrink-0">
                      <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white opacity-100' : 'bg-white border-slate-300 hover:border-indigo-400 opacity-0 group-hover:opacity-100'}`}>
                        {isSelected && <Check size={14} />}
                      </div>
                    </div>

                    {viewMode === 'list' ? (
                      <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0 relative">
                        {renderSafePreview(file, "w-full h-full")}
                      </div>
                    ) : getFileIcon(file.mimeType, file.originalName)}

                    <span className="truncate font-medium text-slate-800">{file.originalName}</span>
                  </div>
                  {activeTab === 'shared' && <div className="w-40 hidden lg:flex items-center gap-2 truncate text-slate-600 shrink-0"><UserAvatar userData={file.user} size="w-5 h-5 text-[8px]" /><span className="truncate text-xs">{file.user?.firstName} {file.user?.lastName || ''}</span></div>}
                  <div className="w-32 hidden sm:block text-slate-500 text-xs shrink-0">{formatDateTime(file.createdAt)}</div>
                  <div className="w-20 text-slate-500 text-xs shrink-0">{formatBytes(file.size)}</div>
                  <div className="w-8 shrink-0 flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                    <ActionMenu item={file} itemType="file" user={user} activeTab={activeTab} onShare={onShareClick} onRename={onRenameClick} onDelete={onDeleteClick} onDownload={onDownloadClick} selectedItems={selectedItems} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === 'grid' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {localFilteredFolders.map(folder => {
            const isDragOver = dragOverFolderId === folder.id;
            const isSelected = selectedItems.has(folder.id);
            return (
              <div key={folder.id} onClick={() => handleFolderClick(folder)}
                onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('scale-105', 'bg-indigo-50', 'border-indigo-400'); setDragOverFolderId(folder.id); }}
                onDragLeave={(e) => { e.currentTarget.classList.remove('scale-105', 'bg-indigo-50', 'border-indigo-400'); setDragOverFolderId(null); }}
                onDrop={(e) => { e.currentTarget.classList.remove('scale-105', 'bg-indigo-50', 'border-indigo-400'); setDragOverFolderId(null); handleDropFileToFolder(e, folder.id); }}
                className={`bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-3xl p-6 cursor-pointer group flex flex-col items-center justify-center gap-4 transition-all duration-300 h-56 col-span-2 sm:col-span-1 shadow-sm relative ${isDragOver ? 'scale-105 shadow-md ring-2 ring-indigo-400' : ''} ${isSelected ? 'ring-2 ring-indigo-500 bg-indigo-50' : ''} ${clipboard?.action === 'cut' && clipboard?.items?.has(folder.id) ? 'opacity-50 grayscale' : ''}`}>

                <div className="absolute top-3 left-3 z-20" onClick={(e) => toggleSelection(e, folder.id)}>
                  <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors cursor-pointer ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white opacity-100' : 'bg-white/80 backdrop-blur-sm border-slate-300 opacity-0 group-hover:opacity-100 hover:border-indigo-400'}`}>
                    {isSelected && <Check size={14} />}
                  </div>
                </div>

                {activeTab === 'shared' && folder.user && (
                  <div className={`absolute top-2 ${isSelected ? 'left-10' : 'left-2 group-hover:left-10'} transition-all z-10 shadow-md rounded-full bg-white p-0.5`}><UserAvatar userData={folder.user} size="w-8 h-8 text-xs" /></div>
                )}

                <div className={`flex flex-col items-center gap-3 px-2 overflow-hidden w-full ${isDragOver ? 'scale-110' : ''}`}>
                  {isDragOver ? <FolderOpen className="text-indigo-500 fill-indigo-100 shrink-0" size={64} /> : <Folder className="text-amber-500 fill-amber-100 shrink-0" size={64} />}
                  <span className="text-sm font-bold text-slate-800 truncate w-full text-center">{folder.name}</span>
                </div>

                <div className="absolute top-2 right-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity">
                  <ActionMenu item={folder} itemType="folder" user={user} activeTab={activeTab} onShare={onShareClick} onRename={onRenameClick} onDelete={onDeleteClick} selectedItems={selectedItems} />
                </div>
              </div>
            );
          })}

          {localFilteredFiles.map(file => {
            const isSelected = selectedItems.has(file.id);
            return (
              <div key={file.id} onClick={() => setSelectedFile(file)} draggable onDragStart={(e) => e.dataTransfer.setData('fileId', file.id)} className={`bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-xl p-3 cursor-pointer group flex flex-col h-56 transition-colors relative ${isSelected ? 'ring-2 ring-indigo-500 bg-indigo-50' : ''} ${clipboard?.action === 'cut' && clipboard?.items?.has(file.id) ? 'opacity-50 grayscale' : ''}`}>

                <div className="absolute top-4 left-4 z-20" onClick={(e) => toggleSelection(e, file.id)}>
                  <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors cursor-pointer ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white opacity-100' : 'bg-white/80 backdrop-blur-sm border-slate-300 opacity-0 group-hover:opacity-100 hover:border-indigo-400'}`}>
                    {isSelected && <Check size={14} />}
                  </div>
                </div>

                <div className="absolute top-2 right-2 z-20 bg-white/80 rounded-lg backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity">
                  <ActionMenu item={file} itemType="file" user={user} activeTab={activeTab} onShare={onShareClick} onRename={onRenameClick} onDelete={onDeleteClick} onDownload={onDownloadClick} selectedItems={selectedItems} />
                </div>

                <div className="flex-1 bg-white rounded-lg border border-slate-200 overflow-hidden flex items-center justify-center relative mb-2 pointer-events-none">
                  {renderSafePreview(file, "w-full h-full")}
                </div>

                <div className="flex items-center gap-2 mb-1.5 truncate">
                  {getFileIcon(file.mimeType, file.originalName)}
                  <span className="text-xs font-bold text-slate-700 truncate">{file.originalName}</span>
                </div>

                <div className="flex flex-col text-[10px] text-slate-500 font-medium">
                  <div className="flex justify-between items-center mb-0.5"><span>{formatBytes(file.size)}</span><span className="uppercase bg-slate-200/50 px-1 rounded">{getFileExtension(file.originalName)}</span></div>
                  <div>{formatDateTime(file.createdAt)}</div>
                  {activeTab === 'shared' && file.user && (
                    <div className="flex items-center gap-1.5 mt-1.5"><UserAvatar userData={file.user} size="w-4 h-4 text-[8px]" /><span className="text-[10px] font-bold text-indigo-600 truncate">{file.user.firstName} {file.user.lastName || ''}</span></div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'gallery' && (
        <div className="flex flex-col space-y-6 pb-10">
          {Object.entries(groupedGalleryFiles).map(([month, mFiles]) => (
            <div key={month}>
              <h4 className="text-sm font-bold text-slate-800 mb-2 pl-1 flex items-center gap-2">{month} <span className="text-slate-400 font-medium text-[10px] uppercase bg-slate-100 px-2 py-0.5 rounded-full">{mFiles.length} файлів</span></h4>
              <div className="flex flex-wrap gap-2">
                {mFiles.map(file => {
                  const isSelected = selectedItems.has(file.id);
                  return (
                    <div key={file.id} onClick={() => setSelectedFile(file)} draggable onDragStart={(e) => e.dataTransfer.setData('fileId', file.id)} className={`w-24 h-24 sm:w-32 sm:h-32 relative group cursor-pointer hover:opacity-90 transition-all rounded-xl ${isSelected ? 'ring-4 ring-indigo-500 scale-95' : ''} ${clipboard?.action === 'cut' && clipboard?.items?.has(file.id) ? 'opacity-50 grayscale' : ''}`}>

                      <div className="absolute top-2 left-2 z-30" onClick={(e) => toggleSelection(e, file.id)}>
                        <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors cursor-pointer ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white opacity-100' : 'bg-white/80 backdrop-blur-sm border-slate-300 opacity-0 group-hover:opacity-100 hover:border-indigo-400'}`}>
                          {isSelected && <Check size={14} />}
                        </div>
                      </div>

                      <div className="w-full h-full rounded-xl overflow-hidden shadow-sm border border-slate-200 bg-slate-100">
                        {renderSafePreview(file, "w-full h-full")}

                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2 pointer-events-none"><span className="text-white text-[9px] font-medium truncate w-full leading-tight">{file.originalName}</span></div>
                      </div>
                      {activeTab === 'shared' && file.user && (
                        <div className={`absolute top-1 ${isSelected ? 'left-8' : 'left-1 group-hover:left-8'} transition-all z-10 shadow-md rounded-full bg-white p-0.5`}><UserAvatar userData={file.user} size="w-6 h-6 text-[10px]" /></div>
                      )}
                      <div className="absolute top-1 right-1 z-20 opacity-0 group-hover:opacity-100 bg-white/50 backdrop-blur-sm rounded-lg">
                        <ActionMenu item={file} itemType="file" user={user} activeTab={activeTab} onShare={onShareClick} onRename={onRenameClick} onDelete={onDeleteClick} onDownload={onDownloadClick} selectedItems={selectedItems} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}