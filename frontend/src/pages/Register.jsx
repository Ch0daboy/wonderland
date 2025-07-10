import { useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import RegisterForm from '../components/RegisterForm'

function Register() {
  const { register, loading, error, isAuthenticated, clearError } = useAuth()
  const navigate = useNavigate()

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard')
    }
  }, [isAuthenticated, navigate])

  // Clear error when component unmounts
  useEffect(() => {
    return () => {
      clearError()
    }
  }, [clearError])

  const handleRegister = async (formData) => {
    const result = await register(formData)
    
    if (result.success) {
      navigate('/dashboard')
    }
  }

  return (
    <div style={{ 
      padding: '2rem',
      minHeight: 'calc(100vh - 4rem)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }}>
      <div style={{ width: '100%', maxWidth: '400px' }}>
        {error && (
          <div style={{ 
            backgroundColor: '#fef2f2', 
            border: '1px solid #fecaca', 
            color: '#dc2626', 
            padding: '1rem', 
            borderRadius: '0.375rem',
            marginBottom: '1rem',
            textAlign: 'center'
          }}>
            {error}
          </div>
        )}
        <div style={{
          backgroundColor: '#ffffff',
          padding: '2rem',
          borderRadius: '0.5rem',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
          border: '1px solid #e5e7eb'
        }}>
          <RegisterForm onSubmit={handleRegister} loading={loading} />
          <div style={{ textAlign: 'center', marginTop: '1rem' }}>
            <p>Already have an account? <Link to="/login" style={{ color: '#3b82f6', textDecoration: 'none' }}>Login here</Link></p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Register