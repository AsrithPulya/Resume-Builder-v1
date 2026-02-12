import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createSession,
  generateResumePdf,
  sendChatMessage,
  uploadResumeFile
} from '../services/resumeApi';

const emptyResume = () => ({
  contact: { name: '', email: '', phone: '', location: '', linkedin: '' },
  target_role: '',
  summary: '',
  experience: [],
  education: [],
  skills: [],
  projects: [],
  technical_skills: {},
  achievements: [],
  custom_sections: []
});

const formatResumeData = (resumeState = {}) => {
  const collected = resumeState.collected_data || {};
  const contact =
    collected.contact ||
    collected.contact_info || {
      name: '',
      email: '',
      phone: '',
      location: '',
      linkedin: ''
    };

  return {
    contact,
    target_role: resumeState.target_role || collected.target_role || '',
    summary: collected.summary || collected.professional_summary || '',
    experience: collected.experience || [],
    education: collected.education || [],
    skills: collected.skills || [],
    projects: collected.projects || [],
    technical_skills: collected.technical_skills || {},
    achievements: collected.achievements || [],
    custom_sections: collected.custom_sections || []
  };
};

export function useResumeSession() {
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [resumeData, setResumeData] = useState(emptyResume());
  const [mode, setMode] = useState(null);
  const [waitingForUpload, setWaitingForUpload] = useState(false);
  const [resumeUploaded, setResumeUploaded] = useState(false);

  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);

  const [completenessScore, setCompletenessScore] = useState(0);

  const syncSessionSnapshot = (snapshot) => {
    if (snapshot.messages) {
      setMessages(snapshot.messages);
    }
    if (snapshot.resume_data) {
      setResumeData(formatResumeData(snapshot.resume_data));
    }
    if (typeof snapshot.waiting_for_upload === 'boolean') {
      setWaitingForUpload(snapshot.waiting_for_upload);
    }
    if (typeof snapshot.resume_uploaded === 'boolean') {
      setResumeUploaded(snapshot.resume_uploaded);
    }
    if (snapshot.mode) {
      setMode(snapshot.mode);
    }
    if (typeof snapshot.completeness_score === 'number') {
      setCompletenessScore(snapshot.completeness_score);
    }
  };

  const initializeSession = useCallback(async () => {
    setInitializing(true);
    setError(null);

    try {
      const data = await createSession();
      setSessionId(data.session_id);
      setMessages([{ role: 'assistant', content: data.assistant_message }]);
      setMode(data.mode || null);
      setWaitingForUpload(false);
      setResumeUploaded(false);
      setResumeData(emptyResume());
    } catch (err) {
      setError(err.message || 'Unable to connect to backend');
      setMessages([
        {
          role: 'assistant',
          content: '❌ Unable to connect to the AI service. Please ensure the backend is running.'
        }
      ]);
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    initializeSession();
  }, [initializeSession]);

  const chat = useCallback(
    async (message) => {
      if (!sessionId || !message.trim()) return;
      setError(null);
      setMessages((prev) => [...prev, { role: 'user', content: message }]);
      setLoading(true);

      try {
        const snapshot = await sendChatMessage({ sessionId, message });
        syncSessionSnapshot(snapshot);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: '❌ Something went wrong. Please try again.' }
        ]);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [sessionId]
  );

  const upload = useCallback(
    async (file) => {
      if (!sessionId || !file) return;
      setUploading(true);
      setError(null);

      try {
        const { analysis_message, resume_uploaded, resume_data } = await uploadResumeFile({
          sessionId,
          file
        });

        if (analysis_message) {
          setMessages((prev) => [...prev, { role: 'assistant', content: analysis_message }]);
        }

        if (resume_data) {
          setResumeData(formatResumeData(resume_data));
        }
        setResumeUploaded(resume_uploaded);
        setWaitingForUpload(false);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: '❌ Failed to analyze resume. Please try again.' }
        ]);
        setError(err.message);
      } finally {
        setUploading(false);
      }
    },
    [sessionId]
  );

  const generate = useCallback(
    async (templateKey) => {
      if (!sessionId) return null;
      setGenerating(true);
      setError(null);

      try {
        const data = await generateResumePdf({ sessionId, templateKey });
        return data;
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: '❌ Unable to generate the PDF yet. Please ensure enough data is provided.'
          }
        ]);
        setError(err.message);
        return null;
      } finally {
        setGenerating(false);
      }
    },
    [sessionId]
  );

  const state = useMemo(
    () => ({
      sessionId,
      messages,
      resumeData,
      mode,
      waitingForUpload,
      resumeUploaded,
      initializing,
      loading,
      uploading,
      generating,
      error,
      completenessScore
    }),
    [
      sessionId,
      messages,
      resumeData,
      mode,
      waitingForUpload,
      resumeUploaded,
      initializing,
      loading,
      uploading,
      generating,
      error,
      completenessScore
    ]
  );

  const actions = useMemo(
    () => ({
      chat,
      upload,
      generate,
      reset: initializeSession,
      clearError: () => setError(null)
    }),
    [chat, upload, generate, initializeSession]
  );

  return { state, actions };
}

