import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LabProvider } from './lab/LabContext.jsx';
import App from './App.jsx';
import './styles/tokens.css';
import './styles/app.css';
import './styles/blocks.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LabProvider>
      <App />
    </LabProvider>
  </StrictMode>,
);
