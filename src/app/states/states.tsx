import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/fonts.css';
import '../styles/themes.css';
import '../styles/global.css';
import { StatesPage } from './StatesPage';

const root = document.getElementById('root');
if (!root) {
    throw new Error('states.html has no element with the id "root"');
}

createRoot(root).render(
    <StrictMode>
        <StatesPage />
    </StrictMode>
);
