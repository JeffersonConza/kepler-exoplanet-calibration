// Mounts app/App.tsx for the local preview and the GitHub Pages build.
import {createRoot} from 'react-dom/client';
import App from '../app/App';

createRoot(document.getElementById('root')!).render(<App />);
