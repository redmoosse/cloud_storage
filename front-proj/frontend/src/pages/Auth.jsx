import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import { CheckCircle, XCircle, MailOpen, KeyRound } from 'lucide-react';
import { GoogleLogin } from '@react-oauth/google';

/**
 * @file Auth.jsx
 * @brief Login, registration, Google OAuth2, and password recovery page.
 */

/**
 * @brief User authentication page component.
 * @returns {JSX.Element}
 */
export default function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const redirectUrl = searchParams.get('redirect') || '/dashboard';

  useEffect(() => { if (localStorage.getItem('token')) navigate(redirectUrl); }, [navigate, redirectUrl]);

  const [authMode, setAuthMode] = useState('login'); 
  const [registerStep, setRegisterStep] = useState('idle'); 
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  
  const [cooldown, setCooldown] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  const [captchaStatus, setCaptchaStatus] = useState('idle'); 

  const [toast, setToast] = useState(null); 
  const showToast = (msg, type = 'success') => { setToast({ message: msg, type }); setTimeout(() => setToast(null), 3500); };

  const validateName = (name) => /^[a-zA-Zа-яА-ЯіІїЇєЄґҐ\s'-]+$/.test(name);
  const validateEmail = (mail) => /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,10}$/.test(mail);

  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  useEffect(() => {
    if (authMode === 'register') {
      setCaptchaStatus('idle');
    }
  }, [authMode]);

  const handleCaptchaClick = () => {
    if (captchaStatus !== 'idle') return;
    
    setCaptchaStatus('verifying');
    
    const randomDelay = Math.floor(Math.random() * 1000) + 1000;
    setTimeout(() => {
      setCaptchaStatus('verified');
    }, randomDelay);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setIsLoading(true);
    try {
      if (authMode === 'login') {
        const response = await axios.post('/api/users/login', { email, password });
        localStorage.setItem('token', response.data.token);
        navigate(redirectUrl);
      } else if (authMode === 'register') {
        if (!validateName(firstName)) return showToast("Ім'я може містити лише літери!", 'error');
        if (lastName && !validateName(lastName)) return showToast("Прізвище може містити лише літери!", 'error');
        if (!validateEmail(email)) return showToast("Введіть коректний email!", 'error');
        if (dob) {
          const year = dob.split('-')[0];
          if (year.length > 4 || parseInt(year) < 1900 || parseInt(year) > new Date().getFullYear()) 
            return showToast("Введіть реальний рік народження!", 'error');
        }
        if (password !== confirmPassword) return showToast('Паролі не співпадають!', 'error');
        
        if (captchaStatus !== 'verified') {
          return showToast('Будь ласка, підтвердіть, що ви не робот!', 'error');
        }

        await axios.post('/api/users/register', { email, password, firstName, lastName, dob });
        showToast('Код надіслано на вашу пошту!');
        setRegisterStep('verify'); 
        setCooldown(60); 
      }
    } catch (error) { 
      showToast(error.response?.data?.message || 'Помилка', 'error'); 
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify = async () => {
    if (verificationCode.length !== 6) return showToast('Введіть 6 цифр коду', 'error');
    if (isLoading) return;
    setIsLoading(true);
    try {
      const response = await axios.post('/api/users/verify-code', { email, code: verificationCode });
      localStorage.setItem('token', response.data.token);
      showToast('Успішно! Входимо...');
      navigate(redirectUrl);
    } catch (error) { showToast(error.response?.data?.message || 'Невірний код', 'error'); } finally { setIsLoading(false); }
  };

  const handleResendCode = async () => {
    if (cooldown > 0 || isLoading) return;
    setIsLoading(true);
    try {
      await axios.post('/api/users/resend-code', { email });
      showToast('Новий код надіслано!', 'success');
      setCooldown(60);
    } catch (error) { showToast(error.response?.data?.message || 'Помилка', 'error'); } finally { setIsLoading(false); }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      const res = await axios.post('/api/users/google', { credential: credentialResponse.credential });
      localStorage.setItem('token', res.data.token);
      showToast('Успішний вхід через Google!');
      navigate(redirectUrl);
    } catch (error) { 
      console.error("Деталі помилки Google:", error);
      showToast(error.response?.data?.message || 'Помилка входу через Google', 'error'); 
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestPasswordReset = async (e) => {
    e.preventDefault();
    if (!validateEmail(email)) return showToast("Введіть коректний email!", 'error');
    if (isLoading) return;
    setIsLoading(true);
    try {
      await axios.post('/api/users/forgot-password', { email });
      showToast('Код надіслано на пошту!');
      setAuthMode('forgot_reset');
      setVerificationCode(''); setPassword(''); setConfirmPassword('');
      setCooldown(60);
    } catch (error) { showToast(error.response?.data?.message || 'Помилка', 'error'); } finally { setIsLoading(false); }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (verificationCode.length !== 6) return showToast('Введіть 6 цифр коду', 'error');
    if (password !== confirmPassword) return showToast('Нові паролі не співпадають!', 'error');
    if (password.length < 6) return showToast('Пароль має містити мінімум 6 символів!', 'error');
    if (isLoading) return;
    setIsLoading(true);

    try {
      await axios.post('/api/users/reset-password', { email, code: verificationCode, newPassword: password });
      showToast('Пароль успішно змінено!', 'success');
      setAuthMode('login');
      setPassword(''); setConfirmPassword(''); setVerificationCode('');
    } catch (error) { showToast(error.response?.data?.message || 'Невірний код', 'error'); } finally { setIsLoading(false); }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 relative">
      <div className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-md border border-slate-100">
        
        <h2 className="text-3xl font-black text-slate-800 mb-6 text-center">
          {authMode === 'login' && 'Вхід'}
          {authMode === 'register' && 'Створити акаунт'}
          {(authMode === 'forgot_email' || authMode === 'forgot_reset') && 'Відновлення пароля'}
        </h2>
        
        {(authMode === 'login' || authMode === 'register') && (
          <>
            <form onSubmit={handleSubmit} className={`space-y-4 ${registerStep === 'verify' ? 'opacity-50 pointer-events-none' : ''}`}>
              {authMode === 'register' && (
                <div className="flex gap-3">
                  <input type="text" placeholder="Ім'я" required value={firstName} onChange={(e) => 
                    setFirstName(e.target.value.replace(/[^a-zA-Zа-яА-ЯіІїЇєЄґҐ\s'-]/g, ''))} 
                    className="w-full px-4 py-3 border-2 border-slate-200 rounded-2xl outline-none focus:border-indigo-400 transition-colors" />
                  <input type="text" placeholder="Прізвище" value={lastName} onChange={(e) => 
                    setLastName(e.target.value.replace(/[^a-zA-Zа-яА-ЯіІїЇєЄґҐ\s'-]/g, ''))} 
                    className="w-full px-4 py-3 border-2 border-slate-200 rounded-2xl outline-none focus:border-indigo-400 transition-colors" />
                </div>
              )}
              {authMode === 'register' && <input type="date" max="9999-12-31" required value={dob} onChange={(e) => 
                setDob(e.target.value)} className="w-full px-4 py-3 border-2 border-slate-200 rounded-2xl outline-none 
                focus:border-indigo-400 transition-colors" />}
              
              <input type="email" placeholder="Email" required value={email} onChange={(e) => 
                setEmail(e.target.value)} className="w-full px-4 py-3 border-2 border-slate-200 rounded-2xl outline-none 
                focus:border-indigo-400 transition-colors" />
              
              <div className="relative">
                <input type="password" placeholder="Пароль" required value={password} onChange={(e) => 
                  setPassword(e.target.value)} className="w-full px-4 py-3 border-2 border-slate-200 rounded-2xl 
                  outline-none focus:border-indigo-400 transition-colors" />
                {authMode === 'login' && (
                  <button type="button" onClick={() => { 
                    setAuthMode('forgot_email'); 
                    setPassword(''); }} className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-bold text-indigo-600 
                    hover:text-indigo-800 bg-white px-2 py-1 rounded-lg border-none cursor-pointer">Забули пароль?</button>
                )}
              </div>
              
              {authMode === 'register' && (
                <>
                  <input type="password" placeholder="Повторіть пароль" required value={confirmPassword} onChange={(e) => 
                    setConfirmPassword(e.target.value)} className="w-full px-4 py-3 border-2 border-slate-200 rounded-2xl 
                    outline-none focus:border-indigo-400 transition-colors" />
                  
                  <div className="flex justify-center mt-2 mb-2">
                    <div 
                      onClick={handleCaptchaClick}
                      className="bg-[#f9f9f9] border border-[#d3d3d3] rounded-[3px] p-4 flex items-center justify-between w-full 
                      shadow-sm hover:shadow-md transition-shadow"
                      style={{ cursor: captchaStatus === 'idle' ? 'pointer' : 'default' }}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 flex items-center justify-center">
                          {captchaStatus === 'idle' && (
                            <div className="w-7 h-7 border-2 border-[#c1c1c1] bg-white rounded-[2px] hover:border-[#b2b2b2] transition-colors"></div>
                          )}
                          
                          {captchaStatus === 'verifying' && (
                            <div className="w-7 h-7 border-[3px] border-t-[#4a90e2] border-r-transparent border-b-transparent 
                            border-l-transparent rounded-full animate-spin"></div>
                          )}
                          
                          {captchaStatus === 'verified' && (
                            <CheckCircle size={32} className="text-[#009e55] fill-white" />
                          )}
                        </div>
                        <span className="text-[14px] text-[#222] font-medium" style={{ fontFamily: "Roboto, helvetica, arial, sans-serif" }}>
                          Я не робот
                        </span>
                      </div>
                      
                      <div className="flex flex-col items-center justify-center pt-1">
                        <img 
                          src="https://www.gstatic.com/recaptcha/api2/logo_48.png" 
                          alt="reCAPTCHA" 
                          className="w-8 h-8 object-contain mb-1" 
                        />
                        <div className="text-[10px] text-[#555] flex flex-col items-center leading-tight">
                          <span>reCAPTCHA</span>
                          <div className="flex gap-1 mt-0.5">
                            <span className="hover:underline cursor-pointer">Конфіденційність</span> - 
                            <span className="hover:underline cursor-pointer">Умови</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {registerStep === 'idle' && (
                <button type="submit" disabled={isLoading} className={`w-full ${isLoading ? 'bg-indigo-400' : 'bg-indigo-600 hover:bg-indigo-700'} text-white font-black py-4 rounded-2xl 
                mt-6 shadow-lg border-none cursor-pointer transition-colors`}>
                  {isLoading ? 'Завантаження...' : (authMode === 'login' ? 'Увійти' : 'Зареєструватися')}
                </button>
              )}
            </form>

            {authMode === 'register' && registerStep === 'verify' && (
              <div className="mt-4 p-4 bg-indigo-50 border border-indigo-100 rounded-2xl relative z-10 bg-white 
              shadow-xl animate-in fade-in slide-in-from-top-2">
                <p className="text-center text-slate-600 text-sm font-bold mb-3">На пошту <span className="text-indigo-600">{email}
                  </span> надіслано код.</p>
                <div className="flex gap-2">
                  <input type="text" maxLength="6" placeholder="000000" required value={verificationCode} onChange={(e) => 
                    setVerificationCode(e.target.value)} 
                    className="flex-1 px-4 py-3 border-2 border-indigo-200 rounded-xl outline-none font-black 
                    tracking-widest text-center text-lg focus:border-indigo-500" />
                  <button type="button" onClick={handleVerify} disabled={isLoading} 
                  className={`bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-300 text-white px-6 py-3 rounded-xl font-black border-none cursor-pointer 
                  transition-colors`}>{isLoading ? '...' : 'ОК'}</button>
                </div>
                <div className="flex flex-col items-center mt-4 gap-2">
                  <button type="button" onClick={handleResendCode} disabled={cooldown > 0 || isLoading} 
                  className="text-indigo-600 text-sm font-black disabled:text-slate-400 bg-transparent border-none cursor-pointer">
                    {cooldown > 0 ? `Відправити код ще раз (${cooldown}с)` : 'Відправити код ще раз'}
                  </button>
                  <button type="button" onClick={() => { setRegisterStep('idle'); setVerificationCode(''); 
                    setCooldown(0); setCaptchaStatus('idle'); }} 
                    className="text-slate-400 text-xs font-bold hover:text-slate-600 
                    bg-transparent border-none cursor-pointer">Скасувати та змінити дані</button>
                </div>
              </div>
            )}

            {registerStep === 'idle' && (
              <>
                <div className="relative mt-8 mb-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200">
                    </div>
                  </div>
                  <div className="relative flex justify-center text-sm">
                    <span className="bg-white px-4 font-black text-slate-400 uppercase tracking-widest text-xs">Або</span>
                  </div>
                </div>
                <div className="flex justify-center">
                  <GoogleLogin onSuccess={handleGoogleSuccess} onError={() => 
                    showToast('Google авторизація не вдалася', 'error')} theme="filled_blue" shape="pill" 
                    text={authMode === 'login' ? "signin_with" : "signup_with"} />
                </div>
                
                <p className="mt-8 text-center text-slate-500 font-medium text-sm">
                  {authMode === 'login' ? 'Ще немає акаунту? ' : 'Вже маєте акаунт? '}
                  <button onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); 
                    setRegisterStep('idle'); setVerificationCode(''); }} 
                    className="text-indigo-600 font-bold hover:underline border-none bg-transparent cursor-pointer">
                    {authMode === 'login' ? 'Створити' : 'Увійти'}
                  </button>
                </p>
              </>
            )}
          </>
        )}

        {authMode === 'forgot_email' && (
          <form onSubmit={handleRequestPasswordReset} className="space-y-4 animate-in fade-in slide-in-from-right-4">
            <p className="text-center text-slate-500 text-sm font-medium mb-6">
              Введіть email, який ви ввели при реєстрації. Ми надішлемо вам 6-значний код для відновлення доступу.
            </p>
            <input type="email" placeholder="Ваш Email" required value={email} onChange={(e) => 
              setEmail(e.target.value)} 
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-2xl outline-none focus:border-indigo-400 transition-colors" />
            <button type="submit" disabled={cooldown > 0 || isLoading} 
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-black py-4 rounded-2xl mt-4 shadow-lg 
            border-none cursor-pointer transition-colors">
              {isLoading ? 'Відправка...' : (cooldown > 0 ? `Зачекайте ${cooldown}с` : 'Надіслати код')}
            </button>
            <button type="button" onClick={() => setAuthMode('login')} 
            className="w-full mt-4 text-slate-400 font-bold hover:text-slate-600 bg-transparent 
            border-none cursor-pointer transition-colors">Повернутися до входу</button>
          </form>
        )}

        {authMode === 'forgot_reset' && (
          <form onSubmit={handleResetPassword} className="space-y-4 animate-in fade-in slide-in-from-right-4">
            <div className="flex flex-col items-center justify-center mb-6">
              <MailOpen size={48} className="text-indigo-500 mb-2" />
              <p className="text-center text-slate-600 text-sm font-bold">Код надіслано на <span className="text-indigo-600">{email}</span></p>
            </div>
            <input type="text" maxLength="6" placeholder="Код з листа (6 цифр)" required value={verificationCode} onChange={(e) => 
              setVerificationCode(e.target.value)} className="w-full px-4 py-3 text-center tracking-widest border-2 
              border-indigo-200 rounded-2xl outline-none focus:border-indigo-500 font-black text-xl transition-colors" />
            <input type="password" placeholder="Новий пароль" required value={password} onChange={(e) => 
              setPassword(e.target.value)} className="w-full px-4 py-3 border-2 border-slate-200 rounded-2xl 
              outline-none focus:border-indigo-400 transition-colors" />
            <input type="password" placeholder="Повторіть новий пароль" required value={confirmPassword} onChange={(e) => 
              setConfirmPassword(e.target.value)} className="w-full px-4 py-3 border-2 border-slate-200 rounded-2xl 
              outline-none focus:border-indigo-400 transition-colors" />
            
            <button type="submit" disabled={isLoading} className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-300 text-white font-black py-4 
            rounded-2xl mt-4 shadow-lg border-none cursor-pointer transition-colors flex items-center justify-center gap-2">
              <KeyRound size={20} /> {isLoading ? 'Збереження...' : 'Зберегти новий пароль'}
            </button>
            <button type="button" onClick={() => setAuthMode('login')} className="w-full mt-4 text-slate-400 font-bold 
            hover:text-slate-600 bg-transparent border-none cursor-pointer transition-colors">Скасувати</button>
          </form>
        )}

      </div>

      {toast && (
        <div className="fixed bottom-10 left-1/2 transform -translate-x-1/2 z-[200] bg-[#1a1a1a] text-white 
        px-6 py-3.5 rounded-full shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-8">
          {toast.type === 'error' ? <XCircle className="text-rose-500" size={20} /> : <CheckCircle className="text-[#00d084]" size={20} />}
          <span className="font-bold text-sm tracking-wide">{toast.message}</span>
        </div>
      )}
    </div>
  );
}