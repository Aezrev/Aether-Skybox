import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/space-grotesk/wght.css';
import { App } from './app/App';
import './ui/studio.css';

createRoot(document.getElementById('root')!).render(<App />);
