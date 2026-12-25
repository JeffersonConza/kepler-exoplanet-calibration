// Mounts app/App.tsx for the local preview (npm run dev) and the build (npm run build).
import {createRoot} from 'react-dom/client';
import App from '../app/App';

createRoot(document.getElementById('root')!).render(<App />);
