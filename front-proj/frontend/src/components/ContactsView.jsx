import React from 'react';
import { Check, X, Trash2, Users } from 'lucide-react';
import UserAvatar from './UserAvatar';

/**
 * @file ContactsView.jsx
 * @brief Component for viewing, searching, adding, and deleting user contacts.
 */

/**
 * @brief Renders the contacts and incoming contact requests management interface.
 * @param {Object} props - Component props.
 * @returns {JSX.Element}
 */
export default function ContactsView({
  contactSearchEmail, setContactSearchEmail, handleSearchContact, contactSearchLoading,
  contactSearchResult, handleAddContact, contactRequests = [], handleRespondRequest,
  contacts = [], handleDeleteContact
}) {
  return (
    <div className="max-w-4xl animate-in fade-in duration-500">
      <h2 className="text-2xl font-black mb-8 text-slate-800 flex items-center gap-3">
        <Users className="text-indigo-600" size={28} /> Контакти
      </h2>
      
      <div className="flex gap-3 mb-10">
        <input 
          type="email" 
          placeholder="Введіть email для пошуку..." 
          value={contactSearchEmail} 
          onChange={e => setContactSearchEmail(e.target.value)} 
          className="flex-1 px-5 py-3.5 bg-slate-50 border-2 border-slate-100 rounded-2xl outline-none 
          text-sm focus:border-indigo-400 font-bold transition-all shadow-inner" 
        />
        <button 
          onClick={handleSearchContact} 
          disabled={contactSearchLoading} 
          className="bg-indigo-600 hover:bg-indigo-700 text-white border-none px-8 py-3.5 rounded-2xl 
          text-sm font-black transition-all shadow-lg shadow-indigo-100 disabled:opacity-50"
        >
          {contactSearchLoading ? 'Пошук...' : 'Знайти'}
        </button>
      </div>

      {contactSearchResult && (
        <div className="flex items-center justify-between p-5 bg-indigo-50 border-2 border-indigo-100 rounded-3xl mb-10 animate-in zoom-in-95">
          <div className="flex items-center gap-4">
            <UserAvatar userData={contactSearchResult} size="w-12 h-12 text-lg" />
            <div>
              <p className="text-base font-black text-indigo-900">{contactSearchResult.firstName} {contactSearchResult.lastName || ''}</p>
              <p className="text-xs font-bold text-indigo-400">{contactSearchResult.email}</p>
            </div>
          </div>
          <button 
            onClick={() => handleAddContact(contactSearchResult.id)} 
            className="bg-indigo-600 text-white border-none px-6 py-2.5 rounded-xl text-xs font-black 
            hover:bg-indigo-700 transition-all shadow-md"
          >
            Додати в контакти
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="space-y-4">
          <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Вхідні запити ({contactRequests?.length || 0})</h3>
          {(!contactRequests || contactRequests.length === 0) ? (
            <div className="p-6 text-center bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200 
            text-slate-400 font-bold text-sm">Нові запити відсутні</div>
          ) : contactRequests.map(req => (
            <div key={req.requestId} className="flex justify-between items-center p-4 bg-white border-2 border-slate-50 
            hover:border-indigo-100 rounded-2xl shadow-sm transition-all group">
              <div className="flex items-center gap-3">
                <UserAvatar userData={req.user} size="w-10 h-10 text-sm" />
                <p className="text-sm font-black text-slate-700">{req.user?.firstName}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleRespondRequest(req.requestId, 'ACCEPT')} className="p-2 text-emerald-600 
                bg-emerald-50 hover:bg-emerald-500 hover:text-white rounded-xl transition-all border-none"><Check size={20}/></button>
                <button onClick={() => handleRespondRequest(req.requestId, 'REJECT')} className="p-2 text-rose-600 
                bg-rose-50 hover:bg-rose-500 hover:text-white rounded-xl transition-all border-none"><X size={20}/></button>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Список контактів ({contacts?.length || 0})</h3>
          {(!contacts || contacts.length === 0) ? (
            <div className="p-6 text-center bg-slate-50 rounded-3xl border-2 border-dashed
             border-slate-200 text-slate-400 font-bold text-sm">Список порожній</div>
          ) : contacts.map(c => (
            <div key={c.id} className="flex justify-between items-center p-4 bg-white border-2
             border-slate-50 hover:border-slate-200 rounded-2xl shadow-sm transition-all group">
              <div className="flex items-center gap-3">
                <UserAvatar userData={c} size="w-10 h-10 text-sm" />
                <div>
                  <p className="text-sm font-black text-slate-800 leading-none">{c?.firstName} {c?.lastName || ''}</p>
                  <p className="text-[10px] font-bold text-slate-400 mt-1">{c?.email}</p>
                </div>
              </div>
              <button onClick={() => handleDeleteContact(c.id)} className="p-2 text-slate-300 hover:text-rose-600
               hover:bg-rose-50 rounded-xl opacity-0 group-hover:opacity-100 transition-all border-none bg-transparent"><Trash2 size={18}/></button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}