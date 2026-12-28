import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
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
