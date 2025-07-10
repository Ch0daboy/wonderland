import React from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import './RichTextEditor.css';

const RichTextEditor = ({
  value,
  onChange,
  placeholder = 'Enter text...',
  error = '',
  label = '',
  name = '',
  className = '',
  height = '150px',
  toolbar = 'default'
}) => {
  // Default toolbar configuration
  const defaultToolbar = [
    [{ 'header': [1, 2, 3, false] }],
    ['bold', 'italic', 'underline', 'strike'],
    [{ 'list': 'ordered'}, { 'list': 'bullet' }],
    [{ 'indent': '-1'}, { 'indent': '+1' }],
    ['link'],
    ['clean']
  ];

  // Minimal toolbar for system prompts
  const minimalToolbar = [
    ['bold', 'italic'],
    [{ 'list': 'bullet' }],
    ['clean']
  ];

  const toolbarConfig = toolbar === 'minimal' ? minimalToolbar : defaultToolbar;

  const modules = {
    toolbar: toolbarConfig,
  };

  const formats = [
    'header',
    'bold', 'italic', 'underline', 'strike',
    'list', 'bullet', 'indent',
    'link'
  ];

  const handleChange = (content) => {
    // Create a synthetic event to match the expected onChange signature
    const event = {
      target: {
        name,
        value: content
      }
    };
    onChange(event);
  };

  return (
    <div className={`rich-text-editor ${className}`}>
      {label && (
        <label htmlFor={name} className="rich-text-label">
          {label}
        </label>
      )}
      <div className={`rich-text-wrapper ${error ? 'error' : ''}`}>
        <ReactQuill
          value={value || ''}
          onChange={handleChange}
          modules={modules}
          formats={formats}
          placeholder={placeholder}
          style={{ height }}
          theme="snow"
        />
      </div>
      {error && (
        <span className="error-text">{error}</span>
      )}
    </div>
  );
};

export default RichTextEditor;