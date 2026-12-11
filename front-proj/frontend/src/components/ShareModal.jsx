import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { X, Share2, Link, Copy, Mail, Users, Trash2, Check, UserPlus } from 'lucide-react';
import UserAvatar from './UserAvatar';

/**
 * @file ShareModal.jsx
 * @brief Modal window for sharing a file or folder with contacts, by email, or via public link.
 */

/**
 * @brief Renders the access management modal for a file or folder.
 * @param {Object} props - Component props.
 * @returns {JSX.Element|null}
 */
export default function ShareModal({ isOpen, onClose, selectedItem, shareItemType, user, contacts, fetchMyStorage, showToast }) {
  const [shareToken, setShareToken] = useState(null);
  const [shareEmailInput, setShareEmailInput] = useState('');
  const [selectedRole, setSelectedRole] = useState('VIEWER');
  const [accessList, setAccessList] = useState([]); 

  const baseUrl = shareItemType === 'folder' ? '/api/folders' : '/api/files';

  useEffect(() => {
    if (isOpen && selectedItem) {
      setShareToken(selectedItem.publicToken || null);
      loadAccessList();
    }
  }, [isOpen, selectedItem]);

  const loadAccessList = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${baseUrl}/${selectedItem.id}/access`, { headers: { Authorization: `Bearer ${token}` } });
      setAccessList(res.data);
    } catch (err) {}
  };

  const handleTogglePublicLink = async () => {
    if (shareItemType === 'folder') return showToast('Публічні посилання для папок поки недоступні', 'error');
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(`${baseUrl}/${selectedItem.id}/share/public`, {}, { headers: { Authorization: `Bearer ${token}` } });
      setShareToken(res.data.publicToken); fetchMyStorage(); showToast(res.data.isPublic ? 'Створено' : 'Вимкнено');
    } catch (err) { showToast('Помилка', 'error'); }
  };

  const handleShareWithContact = async (contactId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${baseUrl}/${selectedItem.id}/share/contact`, { contactId, role: selectedRole }, { headers: { 
        Authorization: `Bearer ${token}` } });
      showToast('Доступ надано'); loadAccessList();
    } catch (err) { showToast(err.response?.data?.message || 'Помилка', 'error'); }
  };

  const handleShareByEmail = async (e) => {
    e.preventDefault();
    if (!shareEmailInput) return;
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${baseUrl}/${selectedItem.id}/share/email`, { email: shareEmailInput, 
        role: selectedRole }, { headers: { Authorization: `Bearer ${token}` } });
      showToast('Доступ надано'); setShareEmailInput(''); loadAccessList();
    } catch (err) { showToast(err.response?.data?.message || 'Помилка', 'error'); }
  };

  const handleRevokeAccess = async (userId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${baseUrl}/${selectedItem.id}/share/${userId}`, { headers: { Authorization: `Bearer ${token}` } });
      showToast('Доступ закрито'); loadAccessList();
    } catch (err) { showToast('Помилка', 'error'); }
  };

  if (!isOpen || !selectedItem) return null;
  const canManageAccess = selectedItem.userId === user?.id || selectedItem.currentUserRole === 'EDITOR';

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-70 p-4" onMouseDown={onClose}>
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col animate-in zoom-in-95" 
      onMouseDown={(e) => e.stopPropagation()}>
        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
          <h3 className="font-black text-xl text-slate-800 flex items-center gap-3">
            <Share2 className="text-indigo-500"/> Налаштування доступу</h3>
          <button onClick={onClose} className="bg-slate-100 border-none p-2 rounded-full hover:bg-slate-200"><X size={20} /></button>
        </div>
        
        <div className="p-8 flex flex-col gap-6 bg-slate-50 max-h-[75vh] overflow-y-auto">
          {canManageAccess && (
            <div className="bg-white p-5 rounded-2xl border border-indigo-200">
              <h4 className="font-bold text-slate-800 mb-3 flex items-center gap-2"><UserPlus size={18} 
              className="text-indigo-500"/> Рівень доступу для нових користувачів</h4>
              <select value={selectedRole} onChange={e => setSelectedRole(e.target.value)} 
              className="w-full px-4 py-2 bg-white border border-indigo-200 rounded-xl outline-none font-bold text-indigo-900 cursor-pointer">
                <option value="VIEWER">Читач (Тільки перегляд/скачування)</option>
                <option value="EDITOR">Співавтор (Може перейменовувати, видаляти, поширювати)</option>
              </select>
            </div>
          )}

          {shareItemType === 'file' && canManageAccess && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200">
              <div className="flex justify-between items-center"><h4 className="font-bold text-slate-800 flex items-center gap-2">
                <Link size={18} className="text-indigo-500"/> Публічне посилання</h4><button onClick={handleTogglePublicLink} 
                className={`relative inline-flex h-6 w-11 items-center rounded-full border-none transition-colors ${shareToken ? 'bg-indigo-600' 
                : 'bg-slate-300'}`}>
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${shareToken ? 'translate-x-6' 
                    : 'translate-x-1'}`} /></button></div>
              {shareToken && <div className="flex gap-2 mt-4"><input type="text" readOnly value={`http://localhost:5173/shared/${shareToken}`} 
              className="flex-1 px-4 py-2 bg-slate-50 border rounded-xl text-sm font-mono outline-none" /><button onClick={() => { 
                navigator.clipboard.writeText(`http://localhost:5173/shared/${shareToken}`); showToast('Скопійовано!'); }} 
                className="bg-indigo-100 text-indigo-700 p-2.5 rounded-xl border-none font-bold"><Copy size={18}/></button></div>}
            </div>
          )}

          {canManageAccess && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200">
              <h4 className="font-bold text-slate-800 mb-3 flex items-center gap-2"><Users size={18} 
              className="text-indigo-500"/> Поділитися з контактом</h4>
              {contacts.length === 0 ? <p className="text-sm text-slate-500">У вас немає контактів.</p> : (
                <div className="space-y-2 max-h-32 overflow-y-auto pr-1">
                  {contacts.map(c => {
                    const access = accessList.find(u => u.id === c.id);
                    return (
                      <div key={c.id} className="flex justify-between items-center p-2 bg-slate-50 rounded-lg border border-slate-100">
                        <div className="flex items-center gap-2"><UserAvatar userData={c} size="w-7 h-7 text-[10px]" />
                        <span className="text-sm font-bold text-slate-700">{c.firstName} {c.lastName || ''}</span></div>
                        {access ? <span className={`text-xs font-bold px-2 py-1 rounded-md flex items-center gap-1 ${
                          access.role === 'EDITOR' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-50 text-emerald-600'}`}><Check size={12}/> {
                            access.role === 'EDITOR' ? 'Співавтор' : 'Читач'}</span> 
                                : <button onClick={() => handleShareWithContact(c.id)} 
                                className="bg-indigo-100 text-indigo-700 border-none px-3 py-1.5 rounded-md text-xs font-bold">Надати</button>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="bg-white p-5 rounded-2xl border border-slate-200">
            <h4 className="font-bold text-slate-800 mb-3 flex items-center gap-2"><Users size={18} className="text-indigo-500"/> Хто має доступ</h4>
            {accessList.length === 0 ? <p className="text-sm text-slate-500 font-medium">Поки що тільки автор.</p> : (
              <div className="space-y-3">
                {accessList.map(u => (
                  <div key={u.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-3"><UserAvatar userData={u} size="w-8 h-8 text-xs" /><div><p 
                    className="font-bold text-slate-700 text-sm leading-tight">{u.firstName} {u.lastName || ''}</p><p 
                    className="text-[10px] uppercase font-bold text-slate-400">{u.role === 'EDITOR' ? 'Співавтор' : 'Читач'}</p></div></div>
                    {canManageAccess && <button onClick={() => handleRevokeAccess(u.id)} 
                    className="bg-rose-50 border-none text-rose-600 p-2 rounded-lg"><Trash2 size={18}/></button>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}