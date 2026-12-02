import { useEffect } from 'react';
import { useStore } from './scene/store.js';
import { useKeyboard } from './hooks/useKeyboard.js';
import { useT } from './i18n/index.js';
import Canvas from './components/Canvas.jsx';
import TextEditor from './components/TextEditor.jsx';
import Toolbar from './components/Toolbar.jsx';
import MainMenu from './components/MainMenu.jsx';
import PropertiesPanel from './components/PropertiesPanel.jsx';
import Sidebar from './components/Sidebar.jsx';
import Footer from './components/Footer.jsx';
import TopRight, { DrawingName } from './components/TopBar.jsx';
import Welcome from './components/Welcome.jsx';
import HelpDialog from './components/HelpDialog.jsx';
import ExportDialog from './components/ExportDialog.jsx';
import { ConfirmDialog, Toasts, StorageBanner } from './components/Notifications.jsx';

export default function App() {
  const theme = useStore((s) => s.theme);
  const lang = useStore((s) => s.lang);
  const dialog = useStore((s) => s.dialog);
  const tool = useStore((s) => s.tool);
  const t = useT();
  useKeyboard();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#121212' : '#6965db');
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `Lintas — ${t('app.tagline').split('.')[0]}`;
  }, [lang, t]);

  return (
    <div className={`app tool-active-${tool}`}>
      <Canvas />
      <TextEditor />
      <Welcome />
      <div className="layer-ui">
        <div className="top-left">
          <MainMenu />
          <DrawingName />
        </div>
        <Toolbar />
        <TopRight />
        <PropertiesPanel />
        <Footer />
        <Sidebar />
      </div>
      <StorageBanner />
      <Toasts />
      {dialog === 'help' && <HelpDialog />}
      {dialog === 'export' && <ExportDialog />}
      <ConfirmDialog />
    </div>
  );
}
