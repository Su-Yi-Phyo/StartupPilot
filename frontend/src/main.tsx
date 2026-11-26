import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './projects.css';
import './account.css';
import './dashboard.css';
import './mvp.css';
import './roadmap.css';
import './canvas.css';
import './validation.css';
import './responsive.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
