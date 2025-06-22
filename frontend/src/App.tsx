import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import Login from './pages/Login'
import Main from './pages/Main'
import RequestMangement from './pages/RequestMangement'
import ProtectedRoute from './components/ProtectedRoute'
import { initializeAuthFromCookies } from './utils/auth'
import './App.css'

function App() {
  useEffect(() => {
    // Initialize authentication state from cookies when app starts
    initializeAuthFromCookies();
  }, []);

  return (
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
        <Route path="/" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  ) 
}

export default App
