import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ShieldCheck, XCircle, Loader2 } from 'lucide-react';

/**
 * @file VerifyEmail.jsx
 * @brief Email verification page using a 6-digit verification code.
 */

/**
 * @brief Email verification page component.
 * @returns {JSX.Element}
 */
export default function VerifyEmail() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const verify = async () => {
      try {
        const response = await axios.get(`/api/users/verify-email/${token}`);
        setStatus('success');
        setMessage(response.data.message);
      } catch (error) {
        setStatus('error');
        setMessage(error.response?.data?.message || 'Помилка підтвердження');
      }
    };
    verify();
  }, [token]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="bg-white p-8 md:p-12 rounded-[40px] shadow-2xl max-w-md w-full text-center animate-in zoom-in-95">
        
        {status === 'loading' && (
          <div className="flex flex-col items-center">
            <Loader2 className="animate-spin text-indigo-500 mb-6" size={64} />
            <h2 className="text-2xl font-black text-slate-800">Перевірка токена...</h2>
            <p className="text-slate-500 font-medium mt-2">Будь ласка, зачекайте</p>
          </div>
        )}

        {status === 'success' && (
          <div className="flex flex-col items-center">
            <div className="w-24 h-24 bg-emerald-50 rounded-full flex items-center justify-center mb-6">
              <ShieldCheck className="text-emerald-500" size={48} />
            </div>
            <h2 className="text-2xl font-black text-slate-800">Успішно!</h2>
            <p className="text-slate-500 font-bold mt-2">{message}</p>
            <button onClick={() => navigate('/dashboard')} 
            className="mt-8 w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black py-4 
            rounded-2xl shadow-lg shadow-indigo-200 transition-all">
              Перейти до Диску
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center">
            <div className="w-24 h-24 bg-rose-50 rounded-full flex items-center justify-center mb-6">
              <XCircle className="text-rose-500" size={48} />
            </div>
            <h2 className="text-2xl font-black text-slate-800">Помилка</h2>
            <p className="text-slate-500 font-bold mt-2">{message}</p>
            <button onClick={() => navigate('/dashboard')} 
            className="mt-8 w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-black py-4 rounded-2xl transition-all border-none">
              Повернутися назад
            </button>
          </div>
        )}

      </div>
    </div>
  );
}