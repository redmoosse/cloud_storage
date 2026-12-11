import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import AvatarEditor from 'react-avatar-editor';
import { X, User as UserIcon, Mail, ShieldCheck, KeyRound } from 'lucide-react';
import UserAvatar from './UserAvatar';

/**
 * @file ProfileModal.jsx
 * @brief Modal window for editing user profile, changing email, and deleting the account.
 */

/**
 * @brief Renders the user profile settings modal.
 * @param {Object} props - Component props.
 * @returns {JSX.Element|null}
 */
export default function ProfileModal({ isOpen, onClose, user, setUser, showToast }) {
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState(''); 
  const [editDob, setEditDob] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeleteZone, setShowDeleteZone] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  
  const [editAvatar, setEditAvatar] = useState('');
  const [updateMessage, setUpdateMessage] = useState({ type: '', text: '' });
  const [passwordMessage, setPasswordMessage] = useState({ type: '', text: '' });
  
  const [emailChangeStep, setEmailChangeStep] = useState('idle');
  const [emailCode, setEmailCode] = useState('');
  const [cooldown, setCooldown] = useState(0); 

  const [cropperFile, setCropperFile] = useState(null);
  const [editorScale, setEditorScale] = useState(1.2);
  const editorRef = useRef(null);

  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  useEffect(() => {
    if (isOpen && user) {
      setEditFirstName(user.firstName || ''); 
      setEditLastName(user.lastName || '');
      setEditEmail(user.email || ''); 
      if (user.dob) {
        try {
          const d = new Date(user.dob);
          if (!isNaN(d.getTime())) {
            const localDate = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
            setEditDob(localDate.toISOString().split('T')[0]);
          } else {
            const parts = String(user.dob).match(/\d+/g);
            if (parts && parts.length >= 3) {
              if (parts[2].length === 4) setEditDob(`${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`);
              else if (parts[0].length === 4) setEditDob(`${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`);
              else setEditDob(String(user.dob).split('T')[0]);
            } else {
              setEditDob(String(user.dob).split('T')[0]);
            }
          }
        } catch (e) {
          setEditDob(String(user.dob).split('T')[0]);
        }
      } else {
        setEditDob('');
      }
      setEditAvatar(user.avatarUrl || '');
      
      setCurrentPassword(''); setEditPassword(''); setConfirmNewPassword('');
      setUpdateMessage({ type: '', text: '' });
      setPasswordMessage({ type: '', text: '' });
      setEmailChangeStep('idle'); setEmailCode(''); setCooldown(0);
    }
  }, [isOpen]);

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) return showToast('Файл завеликий', 'error');
      setCropperFile(file); setEditorScale(1.2); 
    }
  };

  const handleDeleteAccount = async (e) => {
      e.preventDefault();
      
      if (deletePassword !== 'ВИДАЛИТИ') {
          return showToast('Введіть слово ВИДАЛИТИ для підтвердження', 'error');
      }

      try {
          const token = localStorage.getItem('token');
          await axios.delete('/api/users/profile', {
              headers: { Authorization: `Bearer ${token}` },
              data: { confirmationWord: deletePassword }
          });
          
          showToast('Акаунт успішно видалено', 'success');
          
          onClose();

          setTimeout(() => {
              localStorage.removeItem('token');
              window.location.href = '/auth';
          }, 500);

      } catch (error) {
          showToast(error.response?.data?.message || 'Помилка видалення', 'error');
      }
  };

  const handleSaveCrop = () => {
    if (editorRef.current) {
      const canvasScaled = editorRef.current.getImageScaledToCanvas();
      setEditAvatar(canvasScaled.toDataURL()); setCropperFile(null);
    }
  };

  const validateName = (name) => /^[a-zA-Zа-яА-ЯіІїЇєЄґҐ\s'-]+$/.test(name);
  const validateEmail = (mail) => /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,10}$/.test(mail);

  const handlePasswordChange = async () => {
    setPasswordMessage({ type: '', text: '' });
    
    if (!currentPassword || !editPassword || !confirmNewPassword) {
      return setPasswordMessage({ type: 'error', text: 'Заповніть всі поля для пароля!' });
    }
    if (editPassword !== confirmNewPassword) {
      return setPasswordMessage({ type: 'error', text: 'Нові паролі не співпадають!' });
    }
    if (editPassword.length < 6) {
      return setPasswordMessage({ type: 'error', text: 'Пароль має містити мінімум 6 символів!' });
    }

    try {
      const token = localStorage.getItem('token');
      await axios.put('/api/users/profile', {
        currentPassword, password: editPassword
      }, { headers: { Authorization: `Bearer ${token}` } });
      
      showToast('Пароль успішно змінено!', 'success');
      setPasswordMessage({ type: 'success', text: 'Пароль успішно змінено!' });
      setCurrentPassword(''); setEditPassword(''); setConfirmNewPassword('');
      
      setTimeout(() => setPasswordMessage({ type: '', text: '' }), 3000);
    } catch (err) { 
      setPasswordMessage({ type: 'error', text: err.response?.data?.message || 'Помилка зміни пароля. Перевірте поточний пароль.' }); 
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setUpdateMessage({ type: '', text: '' });
    
    if (!validateName(editFirstName)) return setUpdateMessage({ type: 'error', text: "Ім'я може містити лише літери!" });
    if (editLastName && !validateName(editLastName)) return setUpdateMessage({ type: 'error', text: "Прізвище може містити лише літери!" });
    
    if (editDob) {
      const year = editDob.split('-')[0];
      if (year.length > 4 || parseInt(year) > new Date().getFullYear()) {
        return setUpdateMessage({ type: 'error', text: 'Введіть реальний рік народження!' });
      }
    }

    try {
      const token = localStorage.getItem('token');
      const response = await axios.put('/api/users/profile', {
        firstName: editFirstName, lastName: editLastName, dob: editDob, avatarUrl: editAvatar
      }, { headers: { Authorization: `Bearer ${token}` } });
      
      setUser(response.data); 
      showToast('Профіль успішно оновлено!', 'success');
      onClose(); 
    } catch (err) { setUpdateMessage({ type: 'error', text: err.response?.data?.message || 'Помилка оновлення.' }); }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[80] p-2 sm:p-4" onMouseDown={onClose}>
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden transform transition-all flex flex-col 
      max-h-[95vh] sm:max-h-[90vh] animate-in slide-in-from-bottom-4" onMouseDown={(e) => e.stopPropagation()}>
        
        <div className="flex justify-between items-center p-4 sm:p-6 md:p-8 border-b border-slate-100 bg-white shrink-0">
          <h3 className="font-black text-lg sm:text-2xl text-slate-800 flex items-center gap-2 sm:gap-3"><
            UserIcon className="text-indigo-600 bg-indigo-50 p-1.5 rounded-lg" size={28} /> Налаштування</h3>
          <button onClick={onClose} className="bg-slate-100 p-2 rounded-full border-none text-slate-500 hover:bg-slate-200 
          transition-colors cursor-pointer"><X size={20} /></button>
        </div>

        <div className="overflow-y-auto flex flex-col flex-1">
          <div className="p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6">
            
            <form id="profile-form" onSubmit={handleUpdateProfile}>
              {updateMessage.text && <div className={`p-3 rounded-2xl text-xs sm:text-sm text-center font-bold mb-4 ${
                updateMessage.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{
                  updateMessage.text}</div>}
              
              <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-6 bg-slate-50 p-4 sm:p-6 rounded-3xl 
              border border-slate-200 mb-5 sm:mb-6">
                <UserAvatar userData={{ avatarUrl: editAvatar, firstName: user?.firstName, email: user?.email }} 
                size="w-20 h-20 sm:w-24 sm:h-24 border-4 border-white ring-4 ring-indigo-50 text-2xl sm:text-3xl" />
                <div className="text-center sm:text-left w-full sm:w-auto mt-2 sm:mt-0">
                  <label className="cursor-pointer flex items-center justify-center bg-white border-2 border-slate-200 
                  hover:border-indigo-400 hover:text-indigo-700 text-xs sm:text-sm font-black text-slate-700 py-2.5 sm:py-3 px-4 
                  sm:px-6 rounded-xl transition-all shadow-sm w-full sm:w-auto">
                    Оновити фото <input type="file" className="hidden" accept="image/*" onChange={handleAvatarChange} />
                  </label>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 sm:gap-5 mb-5 sm:mb-6">
                <div className="flex-1">
                  <label className="block text-xs sm:text-sm font-black text-slate-700 mb-1 sm:mb-2 ml-1">Ім'я</label>
                  <input type="text" value={editFirstName} onChange={(e) => setEditFirstName(
                    e.target.value.replace(/[^a-zA-Zа-яА-ЯіІїЇєЄґҐ\s'-]/g, ''))} className="w-full px-4 py-3 border-2 
                    border-slate-200 rounded-2xl outline-none bg-slate-50 focus:bg-white focus:border-indigo-400 
                    font-medium transition-colors text-sm" />
                </div>
                <div className="flex-1">
                  <label className="block text-xs sm:text-sm font-black text-slate-700 mb-1 sm:mb-2 ml-1">Прізвище</label>
                  <input type="text" value={editLastName} onChange={(e) => setEditLastName(
                    e.target.value.replace(/[^a-zA-Zа-яА-ЯіІїЇєЄґҐ\s'-]/g, ''))} className="w-full px-4 py-3 border-2 border-slate-200 
                    rounded-2xl outline-none bg-slate-50 focus:bg-white focus:border-indigo-400 font-medium transition-colors text-sm" />
                </div>
              </div>

              <div className="space-y-2 sm:space-y-3 mb-5 sm:mb-6">
                <label className="block text-xs sm:text-sm font-black text-slate-700 ml-1">Електронна пошта</label>
                <div className="flex flex-col sm:flex-row gap-2 relative">
                  <div className="relative flex-1">
                    <Mail className="absolute left-3 sm:left-4 top-1/2 transform -translate-y-1/2 text-slate-400" size={18} />
                    <input type="email" value={editEmail} onChange={(e) => { setEditEmail(e.target.value); setEmailChangeStep('idle'); }} 
                    required className="w-full pl-10 sm:pl-12 pr-4 py-3 border-2 border-slate-200 rounded-2xl outline-none 
                    bg-slate-50 focus:bg-white focus:border-indigo-400 font-medium transition-colors text-sm" />
                  </div>
                  
                  {user?.email !== editEmail && emailChangeStep === 'idle' && (
                    <button type="button" disabled={cooldown > 0} onClick={async () => {
                      if (!validateEmail(editEmail)) return showToast('Введіть коректний email', 'error');
                      try {
                        const token = localStorage.getItem('token');
                        await axios.post('/api/users/request-email-change', { newEmail: editEmail }, { headers: { 
                          Authorization: `Bearer ${token}` } });
                        setEmailChangeStep('sent'); setCooldown(60); showToast('Код надіслано!', 'success');
                      } catch (e) { showToast(e.response?.data?.message || 'Помилка', 'error'); }
                    }} className="bg-indigo-100 text-indigo-700 hover:bg-indigo-200 px-4 py-3 rounded-2xl font-black 
                    transition-colors border-none cursor-pointer disabled:bg-slate-100 disabled:text-slate-400 text-sm">
                      {cooldown > 0 ? `${cooldown}с` : 'Підтвердити'}
                    </button>
                  )}
                </div>

                {user?.email === editEmail && user?.isEmailVerified && (
                  <div className="p-3 rounded-2xl border-2 bg-emerald-50 border-emerald-100 flex items-center gap-2">
                    <ShieldCheck className="text-emerald-500" size={18} />
                    <p className="text-xs sm:text-sm font-black text-emerald-700">Email підтверджено</p>
                  </div>
                )}

                {emailChangeStep === 'sent' && (
                  <div className="flex flex-col sm:flex-row gap-2 p-2 sm:p-3 bg-indigo-50 border border-indigo-100 
                  rounded-2xl animate-in fade-in slide-in-from-top-2">
                    <input type="text" maxLength="6" placeholder="Введіть 6 цифр" value={emailCode} onChange={(e) => setEmailCode(
                      e.target.value)} className="flex-1 px-4 py-2 sm:py-3 border-2 border-indigo-200 rounded-xl outline-none 
                      font-black tracking-widest text-center" />
                    <button type="button" onClick={async () => {
                      try {
                        const token = localStorage.getItem('token');
                        const res = await axios.post('/api/users/confirm-email-change', { newEmail: editEmail, code: emailCode }, { headers: { Authorization: `Bearer ${token}` } });
                        setUser(res.data.user); setEmailChangeStep('idle'); setEmailCode(''); setCooldown(0); showToast('Пошту успішно змінено!', 'success');
                      } catch (e) { showToast('Невірний код', 'error'); }
                    }} className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 sm:py-3 rounded-xl font-black 
                    border-none cursor-pointer text-sm">ОК</button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-black text-slate-700 mb-1 sm:mb-2 ml-1">Дата народження</label>
                <input type="date" max="9999-12-31" value={editDob} onChange={(e) => setEditDob(e.target.value)} className="w-full px-4 
                py-3 border-2 border-slate-200 rounded-2xl outline-none bg-slate-50 focus:bg-white focus:border-indigo-400 font-medium 
                transition-colors text-sm" />
              </div>
            </form>

            <div className="border-t-2 border-slate-100 pt-5 sm:pt-6 mt-6">
              <h4 className="text-sm sm:text-base font-black text-slate-800 mb-3 sm:mb-4 flex items-center gap-2"><KeyRound size={18} className="
              text-slate-400"/> Зміна пароля</h4>
              
              {passwordMessage.text && <div className={`p-3 rounded-2xl text-xs sm:text-sm text-center font-bold mb-4 
                animate-in fade-in ${passwordMessage.type === 'success' ? 'bg-emerald-50 text-emerald-700' 
                  :'bg-rose-50 text-rose-700'}`}>{passwordMessage.text}</div>}

              <div className="space-y-3">
                <input type="password" placeholder="Поточний пароль..." value={currentPassword} onChange={(e) => 
                  setCurrentPassword(e.target.value)} className="w-full px-4 py-3 border-2 border-slate-200 
                  rounded-2xl outline-none bg-slate-50 focus:bg-white focus:border-indigo-400 font-medium transition-colors text-sm" />
                <input type="password" placeholder="Новий пароль..." value={editPassword} onChange={(e) => 
                  setEditPassword(e.target.value)} className="w-full px-4 py-3 border-2 border-slate-200 
                  rounded-2xl outline-none bg-slate-50 focus:bg-white focus:border-indigo-400 font-medium transition-colors text-sm" />
                <input type="password" placeholder="Повторіть новий пароль..." value={confirmNewPassword} 
                onChange={(e) => setConfirmNewPassword(e.target.value)} className="w-full px-4 py-3 border-2 border-slate-200 
                rounded-2xl outline-none bg-slate-50 focus:bg-white focus:border-indigo-400 font-medium transition-colors text-sm" />
                
                <button type="button" onClick={handlePasswordChange} disabled={!currentPassword || !
                  editPassword || !confirmNewPassword} className="w-full py-3 bg-slate-800 hover:bg-slate-900 
                  disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white rounded-xl 
                  font-black transition-colors border-none text-sm mt-2">
                  Оновити пароль
                </button>
              </div>
            </div>
            <div className="mt-8 pt-6 border-t border-slate-100">
              <button 
                  type="button" 
                  onClick={() => setShowDeleteZone(!showDeleteZone)}
                  className="w-full flex items-center justify-between text-left text-sm font-black 
                  text-rose-500 hover:text-rose-600 bg-transparent border-none cursor-pointer transition-colors px-1"
              >
                  <span>Видалити акаунт</span>
                  <span className={`transform transition-transform duration-200 ${showDeleteZone ? 'rotate-180' : ''}`}>▼</span>
              </button>

              {showDeleteZone && (
                  <div className="mt-4 p-4 bg-rose-50 border border-rose-100 rounded-2xl animate-in slide-in-from-top-2 fade-in duration-200">
                      <p className="text-xs text-rose-600 font-bold mb-3">
                          Увага: Цю дію неможливо скасувати. Усі ваші файли будуть назавжди знищені.
                      </p>
                      <div className="flex flex-col sm:flex-row gap-2">
                          <input 
                              type="text" 
                              placeholder="Введіть ВИДАЛИТИ" 
                              value={deletePassword}
                              onChange={(e) => setDeletePassword(e.target.value)}
                              className="flex-1 px-4 py-2.5 border-2 border-rose-200 rounded-xl outline-none 
                              focus:bg-white focus:border-rose-400 font-bold text-xs text-rose-700 placeholder-rose-300 transition-colors"
                          />
                          <button 
                              type="button" 
                              onClick={handleDeleteAccount}
                              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs 
                              font-black rounded-xl border-none cursor-pointer transition-colors shadow-sm whitespace-nowrap"
                          >
                              Підтвердити
                          </button>
                      </div>
                  </div>
              )}
            </div>
          </div>
          
        </div>
        

        <div className="p-4 sm:p-6 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-2 
        sm:gap-3 bg-slate-50 shrink-0 rounded-b-3xl">
          <button type="button" onClick={onClose} className="w-full sm:w-auto bg-white hover:bg-slate-100 border-2 
          border-slate-200 text-slate-700 px-6 py-3 rounded-xl font-black transition-colors cursor-pointer text-sm">Скасувати</button>
          <button type="submit" form="profile-form" className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 
          text-white px-8 py-3 rounded-xl font-black shadow-lg cursor-pointer transition-colors border-none text-sm">Зберегти профіль</button>
        </div>
      </div>
      
      {cropperFile && (
        <div 
            className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center z-[90] p-4"
            onMouseDown={(e) => e.stopPropagation()}
        >
          <div 
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col animate-in zoom-in-95" 
              onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-6 border-b border-slate-100 flex justify-between items-center"><h3 
            className="font-black text-lg">Обрізати фото</h3><button onClick={() => setCropperFile(null)} 
            className="bg-slate-100 p-2 rounded-full cursor-pointer border-none"><X size={20} /></button></div>
            <div className="p-4 sm:p-8 flex flex-col items-center bg-slate-50">
              <div className="ring-4 sm:ring-8 ring-white rounded-3xl shadow-xl overflow-hidden bg-white"><AvatarEditor 
              ref={editorRef} image={cropperFile} width={200} height={200} border={20} borderRadius={100} 
              color={[255, 255, 255, 0.7]} scale={editorScale} rotate={0} /></div>
              <div className="w-full mt-6 px-4 flex items-center gap-4 bg-white p-3 rounded-2xl border">
                  <span className="font-black text-slate-400">-</span>
                  <input type="range" value={editorScale} min="1" max="3" step="0.01" onChange={(e) => setEditorScale(
                    parseFloat(e.target.value))} className="w-full accent-indigo-600" />
                  <span className="font-black text-slate-400">+</span>
              </div>
            </div>
            <div className="p-4 sm:p-6 border-t border-slate-100 flex gap-3"><button onClick={() => setCropperFile(null)} 
            className="flex-1 bg-white border-2 border-slate-200 py-3 rounded-xl font-black cursor-pointer text-sm">Скасувати</button>
            <button onClick={handleSaveCrop} className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-black 
            border-none cursor-pointer text-sm">Готово</button></div>
          </div>
        </div>
      )}
      
    </div>

  );
}