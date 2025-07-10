import { Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Friends from './pages/Friends'
import Profile from './pages/Profile'
import Notifications from './pages/Notifications'
import NotFound from './pages/NotFound'
import RequireAuth from './components/RequireAuth'
import Navigation from './components/Navigation'
import CampaignsList from './components/CampaignsList'
import MultiStepCampaignForm from './components/MultiStepCampaignForm'
import CampaignDetail from './components/CampaignDetail'
import PartyDashboard from './components/PartyDashboard'
import InvitationAccept from './components/InvitationAccept'
import { NotificationProvider } from './context/NotificationContext'
import NotificationToast from './components/NotificationToast'
import './App.css'

function App() {
  return (
    <NotificationProvider>
      <div>
        <Navigation />
        
        <main style={{ 
          minHeight: 'calc(100vh - 4rem)',
          backgroundColor: '#f9fafb'
        }}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={
            <RequireAuth>
              <Dashboard />
            </RequireAuth>
          } />
          <Route path="/friends" element={
            <RequireAuth>
              <Friends />
            </RequireAuth>
          } />
          <Route path="/profile" element={
            <RequireAuth>
              <Profile />
            </RequireAuth>
          } />
          <Route path="/profile/:userId" element={
            <RequireAuth>
              <Profile />
            </RequireAuth>
          } />
          <Route path="/notifications" element={
            <RequireAuth>
              <Notifications />
            </RequireAuth>
          } />
          <Route path="/campaigns" element={
            <RequireAuth>
              <CampaignsList />
            </RequireAuth>
          } />
          <Route path="/campaigns/create" element={
            <RequireAuth>
              <MultiStepCampaignForm />
            </RequireAuth>
          } />
          <Route path="/campaigns/:id" element={
            <RequireAuth>
              <CampaignDetail />
            </RequireAuth>
          } />
          <Route path="/campaigns/:id/dashboard" element={
            <RequireAuth>
              <PartyDashboard />
            </RequireAuth>
          } />
          <Route path="/invitation/:token" element={<InvitationAccept />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <NotificationToast />
    </div>
    </NotificationProvider>
  )
}

export default App
