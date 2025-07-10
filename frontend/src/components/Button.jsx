function Button({ 
  children, 
  type = 'button', 
  onClick, 
  disabled = false, 
  loading = false,
  variant = 'primary',
  fullWidth = false 
}) {
  const getVariantStyles = () => {
    switch (variant) {
      case 'primary':
        return {
          backgroundColor: disabled ? '#9ca3af' : '#3b82f6',
          color: '#ffffff',
          border: 'none'
        }
      case 'secondary':
        return {
          backgroundColor: disabled ? '#f9fafb' : '#ffffff',
          color: disabled ? '#9ca3af' : '#374151',
          border: `2px solid ${disabled ? '#d1d5db' : '#d1d5db'}`
        }
      case 'danger':
        return {
          backgroundColor: disabled ? '#fca5a5' : '#dc2626',
          color: '#ffffff',
          border: 'none'
        }
      default:
        return {
          backgroundColor: disabled ? '#9ca3af' : '#3b82f6',
          color: '#ffffff',
          border: 'none'
        }
    }
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      style={{
        ...getVariantStyles(),
        width: fullWidth ? '100%' : 'auto',
        padding: '0.75rem 1.5rem',
        borderRadius: '0.375rem',
        fontSize: '1rem',
        fontWeight: '500',
        cursor: disabled || loading ? 'not-allowed' : 'pointer',
        transition: 'all 0.2s',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.5rem',
        minHeight: '3rem'
      }}
    >
      {loading && (
        <div style={{
          width: '1rem',
          height: '1rem',
          border: '2px solid transparent',
          borderTop: '2px solid currentColor',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
      )}
      {children}
    </button>
  )
}

export default Button