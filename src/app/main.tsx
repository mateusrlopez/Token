import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/themes.css';
import './styles/global.css';
import { App } from './App';

const root = document.getElementById('root');
if (!root) {
    throw new Error('index.html has no element with the id "root"');
}

createRoot(root).render(
    <StrictMode>
        <App />
    </StrictMode>
);
