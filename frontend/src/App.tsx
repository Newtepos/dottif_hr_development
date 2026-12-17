import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import Login from './pages/Login'
import Main from './pages/Main'
import RequestMangement from './pages/RequestMangement'
import LeaveApproval from './pages/LeaveApproval'
import AccessDenied from './pages/AccessDenied'
import EmployeeList from './pages/admin/EmployeeList'
import EmployeeForm from './pages/admin/EmployeeForm'
import LeaveBalances from './pages/admin/LeaveBalances'
import Holidays from './pages/admin/Holidays'
import ShiftCredits from './pages/admin/ShiftCredits'
import AuditLog from './pages/admin/AuditLog'
import MyRequests from './pages/MyRequests'
import Account from './pages/Account'
import ProtectedRoute from './components/ProtectedRoute'
import AppLayout from './components/AppLayout'
import { loadSession } from './utils/auth'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './App.css'

function App() {
  const [queryClient] = useState(() => new QueryClient());

  useEffect(() => {
    loadSession();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            <Route path="/main" element={<Main />} />
            <Route path="/leave-request" element={<RequestMangement />} />
            <Route path="/my-requests" element={<MyRequests />} />
            <Route path="/account" element={<Account />} />
            <Route
              path="/leave-approval"
              element={<ProtectedRoute roles={['SUPERVISOR', 'ADMIN']}><LeaveApproval /></ProtectedRoute>}
            />
            <Route
              path="/admin/employees"
              element={<ProtectedRoute roles={['ADMIN']}><EmployeeList /></ProtectedRoute>}
            />
            <Route
              path="/admin/employees/new"
              element={<ProtectedRoute roles={['ADMIN']}><EmployeeForm /></ProtectedRoute>}
            />
            <Route
              path="/admin/employees/:id"
              element={<ProtectedRoute roles={['ADMIN']}><EmployeeForm /></ProtectedRoute>}
            />
            <Route
              path="/admin/leave-balances"
              element={<ProtectedRoute roles={['ADMIN', 'CEO']}><LeaveBalances /></ProtectedRoute>}
            />
            <Route
              path="/admin/holidays"
              element={<ProtectedRoute roles={['ADMIN']}><Holidays /></ProtectedRoute>}
            />
            <Route
              path="/admin/shift-credits"
              element={<ProtectedRoute roles={['ADMIN']}><ShiftCredits /></ProtectedRoute>}
            />
            <Route
              path="/admin/audit-log"
              element={<ProtectedRoute roles={['ADMIN']}><AuditLog /></ProtectedRoute>}
            />
            <Route path="/access-denied" element={<AccessDenied />} />
          </Route>
          <Route path="/" element={<Navigate to="/main" replace />} />
          <Route path="*" element={<Navigate to="/main" replace />} />
        </Routes>
      </Router>
    </QueryClientProvider>
  )
}

export default App
