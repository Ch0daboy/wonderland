import { useState } from 'react'

function Input({ 
  label, 
  type = 'text', 
  name, 
  value, 
  onChange, 
  placeholder, 
  required = false, 
  error,
  disabled = false 
}) {
  const [focused, setFocused] = useState(false)

  return (
    <div style={{ marginBottom: '1rem' }}>
      {label && (
        <label 
          htmlFor={name} 
          style={{ 
            display: 'block', 
            marginBottom: '0.5rem',
            fontWeight: '500',
            color: error ? '#dc2626' : '#374151'
          }}
        >
          {label}
          {required && <span style={{ color: '#dc2626' }}>*</span>}
        </label>
      )}
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          width: '100%',
          padding: '0.75rem',
          border: `2px solid ${error ? '#dc2626' : focused ? '#3b82f6' : '#d1d5db'}`,
          borderRadius: '0.375rem',
          fontSize: '1rem',
          outline: 'none',
          transition: 'border-color 0.2s',
          backgroundColor: disabled ? '#f9fafb' : '#ffffff',
          color: disabled ? '#6b7280' : '#111827'
        }}
      />
      {error && (
        <p style={{ 
          color: '#dc2626', 
          fontSize: '0.875rem', 
          marginTop: '0.25rem' 
        }}>
          {error}
        </p>
      )}
    </div>
  )
}

export default Input