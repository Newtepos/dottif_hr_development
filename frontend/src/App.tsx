import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import Login from './pages/Login'
import Main from './pages/Main'
import RequestMangement from './pages/RequestMangement'
import LeaveApproval from './pages/LeaveApproval'
import ProtectedRoute from './components/ProtectedRoute'
import { initializeAuthFromCookies } from './utils/auth'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './App.css'

function App() {
  const queryClient = new QueryClient();

  useEffect(() => {
    initializeAuthFromCookies();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
        <Route 
          path="/main" 
          element={
            <ProtectedRoute>
              <Main />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/leave-request" 
          element={
            <ProtectedRoute>
              <RequestMangement />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/leave-approval" 
          element={
            <ProtectedRoute>
              <LeaveApproval />
            </ProtectedRoute>
          } 
        />
          <Route path="/" element={<Navigate to="/login" replace />} />
        </Routes>
      </Router>
    </QueryClientProvider>
  ) 
}

export default App
