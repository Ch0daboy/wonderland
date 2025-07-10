import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Button from '../components/Button'

function Home() {
  const { isAuthenticated, user } = useAuth()

  return (
    <div style={{ 
      padding: '4rem 2rem',
      textAlign: 'center',
      maxWidth: '800px',
      margin: '0 auto'
    }}>
      <h1 style={{ 
        fontSize: '3rem',
        margin: '0 0 1rem 0',
        color: '#1f2937'
      }}>
        Welcome to Wonderland
      </h1>
      
      <p style={{ 
        fontSize: '1.25rem',
        color: '#6b7280',
        margin: '0 0 3rem 0'
      }}>
        A magical place where imagination comes to life.
      </p>

      {isAuthenticated ? (
        <div style={{
          backgroundColor: '#ffffff',
          padding: '2rem',
          borderRadius: '0.5rem',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
          border: '1px solid #e5e7eb'
        }}>
          <h2 style={{ margin: '0 0 1rem 0' }}>Welcome back, {user?.email}!</h2>
          <p style={{ margin: '0 0 2rem 0', color: '#6b7280' }}>
            You're logged in and ready to explore Wonderland.
          </p>
          <Link to="/dashboard">
            <Button variant="primary">
              Go to Dashboard
            </Button>
          </Link>
        </div>
      ) : (
        <div style={{
          backgroundColor: '#ffffff',
          padding: '2rem',
          borderRadius: '0.5rem',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
          border: '1px solid #e5e7eb'
        }}>
          <h2 style={{ margin: '0 0 1rem 0' }}>Get Started</h2>
          <p style={{ margin: '0 0 2rem 0', color: '#6b7280' }}>
            Join Wonderland today and discover endless possibilities.
          </p>
          <div style={{ 
            display: 'flex', 
            gap: '1rem', 
            justifyContent: 'center',
            flexWrap: 'wrap'
          }}>
            <Link to="/register">
              <Button variant="primary">
                Sign Up
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary">
                Sign In
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

export default Home