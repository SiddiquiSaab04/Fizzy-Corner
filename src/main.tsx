import { createRoot } from 'react-dom/client'
import '@fontsource-variable/anybody/standard.css'
import '@fontsource/instrument-serif/400.css'
import './styles/global.css'
import { App } from './App'

history.scrollRestoration = 'manual'
createRoot(document.getElementById('root')!).render(<App />)
