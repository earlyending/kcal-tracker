import { Navigate, Route, Routes } from 'react-router';
import { Layout } from './Layout';
import { DiaryPage } from '../features/diary/DiaryPage';
import { SearchPage } from '../features/search/SearchPage';
import { StatsPage } from '../features/stats/StatsPage';
import { ProfilePage } from '../features/profile/ProfilePage';
import { DiagnosticsPage } from '../features/diagnostics/DiagnosticsPage';
import { UpdateBanner } from './UpdateBanner';

export function App() {
  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DiaryPage />} />
          <Route path="add" element={<SearchPage />} />
          <Route path="stats" element={<StatsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="profile/diagnostics" element={<DiagnosticsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <UpdateBanner />
    </>
  );
}
