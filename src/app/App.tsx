import { useEffect, useState } from 'react';
import { AboutPage } from '../features/about/AboutPage';
import { WatchSettingsPage } from '../features/health/WatchSettingsPage';
import { MicrosPage } from '../features/micros/MicrosPage';
import { InstructionPage } from '../features/money/InstructionPage';
import { MoneyPage } from '../features/money/MoneyPage';
import { ManualTxPage } from '../features/money/ManualTxPage';
import { OpsPage } from '../features/money/OpsPage';
import { ReviewPage } from '../features/money/ReviewPage';
import { StartPage } from '../features/money/StartPage';
import { Navigate, Route, Routes } from 'react-router';
import { Layout } from './Layout';
import { DiaryPage } from '../features/diary/DiaryPage';
import { EntryEditPage } from '../features/diary/EntryEditPage';
import { QuickAddPage } from '../features/diary/QuickAddPage';
import { SearchPage } from '../features/search/SearchPage';
import { FoodPage } from '../features/search/FoodPage';
import { StatsPage } from '../features/stats/StatsPage';
import { ProfilePage } from '../features/profile/ProfilePage';
import { ProfileEditPage } from '../features/profile/ProfileEditPage';
import { NormsSettingsPage } from '../features/profile/NormsSettingsPage';
import { PortionPage } from '../features/profile/PortionPage';
import { Onboarding } from '../features/profile/Onboarding';
import { useProfileData } from '../features/profile/useProfileData';
import { DiagnosticsPage } from '../features/diagnostics/DiagnosticsPage';
import { DataPage } from '../features/backup/DataPage';
import { CustomFoodEditPage, CustomFoodPage } from '../features/foods/CustomFoodPage';
import { MyFoodsPage } from '../features/foods/MyFoodsPage';
import { RecipeEditPage, RecipeNewPage } from '../features/recipes/RecipeEditorPage';
import { RecipesPage } from '../features/recipes/RecipesPage';
import { SetEditPage, SetNewPage } from '../features/sets/SetEditorPage';
import { SetsPage } from '../features/sets/SetsPage';
import { ScanPage } from '../features/scanner/ScanPage';
import { BarcodeLookupPage } from '../features/scanner/BarcodeLookupPage';
import { db } from '../lib/db/db';
import { ensureLocalBase } from '../lib/foods/localBase';
import { ToastProvider } from '../ui/Toast';
import { ErrorScreen } from './ErrorBoundary';
import { UpdateBanner } from './UpdateBanner';
import { useNewDay } from './useNewDay';

const SLOW_START_MS = 8000;

/** Nothing for the first seconds, then a way out if the database does not open. */
function SlowStart() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_START_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!slow) return null;
  return (
    <div className="p-4" style={{ paddingTop: 'max(env(safe-area-inset-top), 1rem)' }}>
      <ErrorScreen error="база данных не отвечает" />
    </div>
  );
}

export function App() {
  const data = useProfileData();
  useNewDay();

  // Load the bundled food base into IndexedDB once per base version (works offline via the SW cache)
  // If the very first start is offline, try again as soon as the network is back.
  useEffect(() => {
    let closed = false; // the base may arrive after the screen is gone
    const load = () =>
      ensureLocalBase(db).then(
        () => {
          if (!closed) window.removeEventListener('online', load);
        },
        (error: unknown) => {
          if (!closed) console.error('Local food base', error);
        },
      );
    window.addEventListener('online', load);
    void load();
    return () => {
      closed = true;
      window.removeEventListener('online', load);
    };
  }, []);

  let content;
  if (data.status === 'loading') {
    content = <SlowStart />; // IndexedDB answers in a few ms; the dark background stays meanwhile
  } else if (!data.profile) {
    content = <Onboarding />;
  } else {
    content = (
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DiaryPage />} />
          <Route path="add" element={<SearchPage />} />
          <Route path="food/new" element={<CustomFoodPage />} />
          <Route path="food/:id" element={<FoodPage />} />
          <Route path="food/:id/edit" element={<CustomFoodEditPage />} />
          <Route path="foods" element={<MyFoodsPage />} />
          <Route path="recipes" element={<RecipesPage />} />
          <Route path="sets" element={<SetsPage />} />
          <Route path="set/new" element={<SetNewPage />} />
          <Route path="set/:id/edit" element={<SetEditPage />} />
          <Route path="recipe/new" element={<RecipeNewPage />} />
          <Route path="recipe/:id/edit" element={<RecipeEditPage />} />
          <Route path="scan" element={<ScanPage />} />
          <Route path="barcode/:code" element={<BarcodeLookupPage />} />
          <Route path="quick" element={<QuickAddPage />} />
          <Route path="entry/:id" element={<EntryEditPage />} />
          <Route path="micros" element={<MicrosPage />} />
          <Route path="stats" element={<StatsPage />} />
          <Route path="money" element={<MoneyPage />} />
          <Route path="money/ops" element={<OpsPage />} />
          <Route path="money/review" element={<ReviewPage />} />
          <Route path="money/instruction" element={<InstructionPage />} />
          <Route path="money/start" element={<StartPage />} />
          <Route path="money/add" element={<ManualTxPage />} />
          <Route path="money/edit/:id" element={<ManualTxPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="profile/edit" element={<ProfileEditPage />} />
          <Route path="profile/norms" element={<NormsSettingsPage />} />
          <Route path="profile/portion" element={<PortionPage />} />
          <Route path="profile/diagnostics" element={<DiagnosticsPage />} />
          <Route path="profile/data" element={<DataPage />} />
          <Route path="profile/about" element={<AboutPage />} />
          <Route path="profile/watch" element={<WatchSettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    );
  }

  return (
    <ToastProvider>
      {content}
      <UpdateBanner />
    </ToastProvider>
  );
}
