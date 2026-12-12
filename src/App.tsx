import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProgressProvider } from './state/ProgressContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Learn from './pages/Learn';
import LessonPlayer from './pages/LessonPlayer';
import Play from './pages/Play';
import Puzzles from './pages/Puzzles';
import Openings from './pages/Openings';
import Analysis from './pages/Analysis';
import Progress from './pages/Progress';
import SettingsPage from './pages/Settings';

// HashRouter: hoạt động trên mọi hosting tĩnh (Vercel, GitHub Pages…) không cần cấu hình rewrite.
export default function App() {
  return (
    <ProgressProvider>
      <HashRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/learn" element={<Learn />} />
            <Route path="/learn/:lessonId" element={<LessonPlayer />} />
            <Route path="/play" element={<Play />} />
            <Route path="/puzzles" element={<Puzzles />} />
            <Route path="/openings" element={<Openings />} />
            <Route path="/analysis" element={<Analysis />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </HashRouter>
    </ProgressProvider>
  );
}
