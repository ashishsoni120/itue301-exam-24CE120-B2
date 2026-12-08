import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { NavBar } from '@/components/NavBar';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { LoginPage } from '@/pages/LoginPage';
import { BookParcelPage } from '@/pages/BookParcelPage';
import { MyParcelsPage } from '@/pages/MyParcelsPage';

const AgentPanel = lazy(() => import('./pages/AgentPanel'));

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <a href="#main-content" className="sp-skip-link">
          Skip to main content
        </a>

        <div className="flex min-h-screen flex-col text-[#1F2925]">
          <NavBar />

          <main id="main-content" className="flex-1">
            <Routes>
              <Route path="/" element={<LoginPage />} />

              <Route
                path="/book"
                element={
                  <ProtectedRoute>
                    <BookParcelPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/my-parcels"
                element={
                  <ProtectedRoute>
                    <MyParcelsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/agent"
                element={
                  <ProtectedRoute requiredRole="agent">
                    <Suspense
                      fallback={
                        <LoadingScreen
                          label="Loading agent tools…"
                          sublabel="Downloading operations console chunk"
                          compact
                        />
                      }
                    >
                      <AgentPanel />
                    </Suspense>
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
