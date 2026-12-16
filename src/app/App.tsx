import { Navigate, Route, Routes } from 'react-router';
import { Layout } from './Layout';
import { DiaryPage } from '../features/diary/DiaryPage';
import { SearchPage } from '../features/search/SearchPage';
import { StatsPage } from '../features/stats/StatsPage';
import { ProfilePage } from '../features/profile/ProfilePage';
import { ProfileEditPage } from '../features/profile/ProfileEditPage';
import { NormsSettingsPage } from '../features/profile/NormsSettingsPage';
import { Onboarding } from '../features/profile/Onboarding';
import { useProfileData } from '../features/profile/useProfileData';
import { DiagnosticsPage } from '../features/diagnostics/DiagnosticsPage';
import { UpdateBanner } from './UpdateBanner';

export function App() {
  const data = useProfileData();

  let content;
  if (data.status === 'loading') {
    content = null; // IndexedDB answers in a few ms; the dark background stays meanwhile
  } else if (!data.profile) {
    content = <Onboarding />;
  } else {
    content = (
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DiaryPage />} />
          <Route path="add" element={<SearchPage />} />
          <Route path="stats" element={<StatsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="profile/edit" element={<ProfileEditPage />} />
          <Route path="profile/norms" element={<NormsSettingsPage />} />
          <Route path="profile/diagnostics" element={<DiagnosticsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    );
  }

  return (
    <>
      {content}
      <UpdateBanner />
    </>
  );
}
