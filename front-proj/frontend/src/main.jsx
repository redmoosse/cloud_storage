import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { GoogleOAuthProvider } from '@react-oauth/google';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <GoogleOAuthProvider clientId="596549591802-i37dqi4guoql9inl37os874jvvdecd46.apps.googleusercontent.com">
      <App />
    </GoogleOAuthProvider>
  </StrictMode>
);