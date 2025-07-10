import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import Button from '../components/Button'
import ActivityFeed from '../components/ActivityFeed'

function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <div style={{ 
      padding: '2rem',
      maxWidth: '1200px',
      margin: '0 auto'
    }}>
      <div style={{
        display: 'grid',
        gridTemplateColumns: window.innerWidth > 768 ? '1fr 400px' : '1fr',
        gap: '2rem',
        alignItems: 'start'
      }}>
        {/* Main content */}
        <div>
          <div style={{
            backgroundColor: '#ffffff',
            padding: '2rem',
            borderRadius: '0.5rem',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
            border: '1px solid #e5e7eb',
            marginBottom: '2rem'
          }}>
            <h1 style={{ margin: '0 0 1rem 0' }}>Dashboard</h1>
            <p style={{ color: '#6b7280', margin: '0 0 2rem 0' }}>
              Welcome to your personal dashboard!
            </p>
            
            {user && (
              <div style={{ 
                backgroundColor: '#f0f9ff', 
                border: '1px solid #bae6fd', 
                padding: '1.5rem', 
                borderRadius: '0.375rem',
                marginBottom: '2rem'
              }}>
                <h3 style={{ margin: '0 0 1rem 0' }}>User Information</h3>
                <div style={{ display: 'grid', gap: '0.5rem' }}>
                  <p style={{ margin: 0 }}><strong>Email:</strong> {user.email}</p>
                  <p style={{ margin: 0 }}><strong>User ID:</strong> {user.id}</p>
                </div>
              </div>
            )}
            
            <div style={{ 
              borderTop: '1px solid #e5e7eb',
              paddingTop: '2rem'
            }}>
              <h3 style={{ margin: '0 0 1rem 0' }}>Quick Actions</h3>
              <div style={{ 
                display: 'flex',
                gap: '1rem',
                flexWrap: 'wrap'
              }}>
                <Button 
                  onClick={() => navigate('/friends')}
                >
                  Find Friends
                </Button>
                <Button 
                  onClick={() => navigate('/profile')}
                >
                  View Profile
                </Button>
                <Button 
                  variant="danger" 
                  onClick={handleLogout}
                >
                  Logout
                </Button>
              </div>
            </div>
          </div>

          {/* Activity Feed */}
          <div>
            <h2 style={{ margin: '0 0 1rem 0' }}>Recent Activity</h2>
            <ActivityFeed feedType="all" limit={10} />
          </div>
        </div>

        {/* Sidebar */}
        <div>
          <div style={{
            backgroundColor: '#ffffff',
            padding: '1.5rem',
            borderRadius: '0.5rem',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
            border: '1px solid #e5e7eb',
            marginBottom: '2rem'
          }}>
            <h3 style={{ margin: '0 0 1rem 0' }}>Friend Activity</h3>
            <ActivityFeed feedType="friends" limit={5} />
          </div>

          <div style={{
            backgroundColor: '#ffffff',
            padding: '1.5rem',
            borderRadius: '0.5rem',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
            border: '1px solid #e5e7eb'
          }}>
            <h3 style={{ margin: '0 0 1rem 0' }}>Community</h3>
            <ActivityFeed feedType="public" limit={5} />
          </div>
        </div>
      </div>
    </div>
  )
}

export default Dashboard