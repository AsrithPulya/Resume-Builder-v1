const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const getJson = async (response) => {
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    const detail = data?.detail || response.statusText || 'Request failed';
    throw new Error(detail);
  }
  return data;
};

export const createSession = () =>
  fetch(`${API_BASE_URL}/session`, {
    method: 'POST'
  }).then(getJson);

export const sendChatMessage = ({ sessionId, message }) =>
  fetch(`${API_BASE_URL}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId, message })
  }).then(getJson);

export const uploadResumeFile = ({ sessionId, file }) => {
  const formData = new FormData();
  formData.append('session_id', sessionId);
  formData.append('file', file);

  return fetch(`${API_BASE_URL}/upload`, {
    method: 'POST',
    body: formData
  }).then(getJson);
};

export const generateResumePdf = ({ sessionId, templateKey }) =>
  fetch(`${API_BASE_URL}/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId, template_key: templateKey })
  }).then(getJson);

export { API_BASE_URL };

