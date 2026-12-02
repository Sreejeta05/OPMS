import { Navigate, Route, Routes } from 'react-router-dom';
import { LoadingSpinner } from './components/LoadingSpinner';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ToastProvider } from './hooks/useToast';
import DashboardLayout from './layouts/DashboardLayout';
import AttendancePage from './pages/AttendancePage';
import DashboardPage from './pages/DashboardPage';
import EmployeeProfilePage from './pages/EmployeeProfilePage';
import EmployeesPage from './pages/EmployeesPage';
import LeavesPage from './pages/LeavesPage';
import LoginPage from './pages/LoginPage';
import PaymentsPage from './pages/PaymentsPage';
import PayrollProcessingPage from './pages/PayrollProcessingPage';
import PayrollSettingsPage from './pages/PayrollSettingsPage';
import PayslipsPage from './pages/PayslipsPage';
import RegisterPage from './pages/RegisterPage';
import { EmployeeHome, MyProfile, MyAttendance, MyLeaves } from "./pages/EmployeePortal";
import ReportsPage from './pages/ReportsPage';

function ProtectedRoute({ children, adminOnly = false, employeeOnly = false }) {
  const { session, loading, isAdmin, profile, backendError, signOut, refreshProfile, verifying } = useAuth();

  if (loading || verifying) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingSpinner label="Verifying OPMS session..." />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (!profile) return <div className="p-8 space-y-4"><h1 className="text-xl font-bold">Unable to verify your account</h1><p>{backendError || 'Account profile unavailable'}</p><button onClick={refreshProfile}>Retry connection</button><button className="ml-4" onClick={signOut}>Sign out</button></div>;
  if (adminOnly && !isAdmin) {
    return <Navigate to="/employee" replace />;
  }
  if (employeeOnly && isAdmin) return <Navigate to="/" replace />;

  return children;
}

function PublicOnlyRoute({ children }) {
  const { session, loading, verifying } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingSpinner label="Loading OPMS..." />
      </div>
    );
  }
  if (session && !verifying) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <RegisterPage />
              </PublicOnlyRoute>
            }
          />

          <Route
            path="/"
            element={
              <ProtectedRoute adminOnly>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route
              path="employees"
              element={
                <ProtectedRoute adminOnly>
                  <EmployeesPage />
                </ProtectedRoute>
              }
            />
            <Route path="employees/:id" element={<EmployeeProfilePage />} />
            <Route path="attendance" element={<AttendancePage />} />
            <Route path="leaves" element={<LeavesPage />} />
            <Route
              path="payroll/settings"
              element={
                <ProtectedRoute adminOnly>
                  <PayrollSettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="payroll/process"
              element={
                <ProtectedRoute adminOnly>
                  <PayrollProcessingPage />
                </ProtectedRoute>
              }
            />
            <Route path="payslips" element={<PayslipsPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="reports" element={<ReportsPage />} />
          </Route>

          <Route path="/employee" element={<ProtectedRoute employeeOnly><DashboardLayout /></ProtectedRoute>}>
            <Route index element={<EmployeeHome />} />
            <Route path="profile" element={<MyProfile />} />
            <Route path="attendance" element={<MyAttendance />} />
            <Route path="leaves" element={<MyLeaves />} />
            <Route path="payslips" element={<PayslipsPage />} />
            <Route path="payments" element={<PaymentsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}
