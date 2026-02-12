import { useRef, useState } from 'react';
import {
  Send,
  FileUp,
  Download,
  RefreshCw,
  Sparkles,
  Palette,
  EyeOff,
  Eye,
  MessageCircle
} from 'lucide-react';
import ChatMessages from './components/ChatMessages';
import ResumePreview from './components/ResumePreview';
import TemplateSelector from './components/TemplateSelector';
import StatusBanner from './components/StatusBanner';
import { useResumeSession } from './hooks/useResumeSession';
import { TEMPLATE_OPTIONS } from './config/templates';

const downloadBase64File = (filename, base64Data) => {
  const byteCharacters = atob(base64Data);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i += 1) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  const blob = new Blob([byteArray], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export default function ResumeBuilder() {
  const { state, actions } = useResumeSession();
  const [input, setInput] = useState('');
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('modern_tech');
  const [showTemplateSelector, setShowTemplateSelector] = useState(false);
  const [showChatPanel, setShowChatPanel] = useState(true);
  const [showPreviewPanel, setShowPreviewPanel] = useState(true);
  const fileInputRef = useRef(null);
  const selectedTemplate =
    TEMPLATE_OPTIONS.find((template) => template.key === selectedTemplateKey) ||
    TEMPLATE_OPTIONS[0];

  const handleSendMessage = () => {
    if (!input.trim() || state.initializing) return;
    const message = input;
    setInput('');
    actions.chat(message);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      actions.upload(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDownload = async () => {
    const data = await actions.generate(selectedTemplateKey);
    if (data?.pdf_base64) {
      downloadBase64File(data.filename || 'resume.pdf', data.pdf_base64);
    }
  };

  const handleStartOver = () => actions.reset();

  const chatPanelWidth = showPreviewPanel ? 'w-full lg:w-1/2' : 'w-full';
  const previewPanelWidth = showChatPanel ? 'w-full lg:w-1/2' : 'w-full';

  return (
    <div className="relative min-h-screen bg-[#0f172a] py-6 px-4 overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-600/10 blur-[100px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-indigo-600/10 blur-[100px]" />
      </div>

      <div className="relative z-10 mx-auto flex h-[calc(100vh-3rem)] max-w-[1600px] flex-col gap-6 lg:flex-row animate-fade-in-up">
        {showChatPanel ? (
          <div
            className={`${chatPanelWidth} flex flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-white/95 shadow-2xl backdrop-blur-xl transition-all duration-500 ease-in-out`}
          >
            <div className="relative border-b border-slate-100 bg-white px-6 py-5">
              <div className="relative flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/20">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h1 className="text-lg font-bold text-slate-900">AI Resume Builder</h1>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                      Powered by Jnanakshi Solutions
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleStartOver}
                    className="group flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                    title="Start a new session"
                    type="button"
                  >
                    <RefreshCw className="h-3.5 w-3.5 transition-transform group-hover:rotate-180" />
                    Reset
                  </button>
                  <button
                    onClick={() => setShowTemplateSelector((prev) => !prev)}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                    title="Swap template"
                    type="button"
                  >
                    <Palette className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setShowChatPanel(false)}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                    title="Hide chat workspace"
                    type="button"
                  >
                    <EyeOff className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            {state.mode === 'new' && (
              <div className="w-full h-1.5 bg-slate-100">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 to-green-500 transition-all duration-500 ease-out"
                  style={{ width: `${state.completenessScore || 0}%` }}
                />
              </div>
            )}

            <StatusBanner
              mode={state.mode}
              waitingForUpload={state.waitingForUpload}
              onUploadClick={handleUploadClick}
            />

            <TemplateSelector
              visible={showTemplateSelector}
              selected={selectedTemplateKey}
              templates={TEMPLATE_OPTIONS}
              onSelect={(templateKey) => {
                setSelectedTemplateKey(templateKey);
                setShowTemplateSelector(false);
              }}
              onClose={() => setShowTemplateSelector(false)}
            />

            <div className="flex-1 overflow-y-auto bg-slate-50/50 px-6 pb-4 pt-6 scroll-smooth">
              <ChatMessages
                messages={state.messages}
                loading={state.loading}
                initializing={state.initializing}
              />
            </div>

            <div className="border-t border-slate-100 bg-white p-5">
              <div className="mb-3 flex flex-col gap-2">
                {/* Upload Progress Bar */}
                {state.uploading && (
                  <div className="w-full rounded-full bg-slate-100 h-2.5 mb-2 overflow-hidden">
                    <div className="bg-blue-600 h-2.5 rounded-full animate-progress" style={{ width: '100%' }}></div>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <button
                    onClick={handleUploadClick}
                    disabled={!state.sessionId || state.uploading}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50 hover:shadow disabled:cursor-not-allowed disabled:opacity-50"
                    type="button"
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    {state.uploading
                      ? 'Uploading...'
                      : state.resumeUploaded
                        ? 'Upload another resume'
                        : 'Upload resume'}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  {state.error && <p className="text-xs text-red-500">{state.error}</p>}
                </div>
              </div>
              <div className="flex gap-3 items-end">
                <textarea
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    // Check for "2" or "Option 2" to trigger upload
                    if (state.mode === null && (e.target.value.trim() === '2' || e.target.value.toLowerCase().trim() === 'option 2')) {
                      // Small delay to let user see they typed it, then trigger
                      setTimeout(() => handleUploadClick(), 500);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={
                    state.mode === 'new'
                      ? "Tip: Paste your entire bio or LinkedIN detail to save time! or Answer questions..."
                      : "Reply to the AI..."
                  }
                  className="flex-1 min-h-[50px] max-h-[150px] resize-none rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 transition-all"
                  disabled={state.loading}
                  rows={1}
                />
                <button
                  onClick={handleSendMessage}
                  disabled={state.loading || !input.trim()}
                  className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-500/25 transition-all hover:shadow-blue-500/40 hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 h-[50px]"
                  type="button"
                >
                  <Send className="h-4 w-4" />
                  Send
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            className={`${chatPanelWidth} flex flex-col items-center justify-center rounded-[2rem] border border-dashed border-white/10 bg-white/5 p-10 text-center text-white backdrop-blur-sm transition-all duration-500`}
          >
            <div className="rounded-full bg-white/10 p-4 mb-4">
              <MessageCircle className="h-8 w-8 text-white/70" />
            </div>
            <p className="text-lg font-semibold">Chat workspace hidden</p>
            <p className="mt-2 text-sm text-slate-400">
              Reopen the assistant to continue chatting with the resume coach.
            </p>
            <button
              onClick={() => setShowChatPanel(true)}
              className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-6 py-2.5 text-sm font-semibold transition-all hover:bg-white/20 hover:scale-105"
              type="button"
            >
              <Eye className="h-4 w-4" />
              Reopen chat
            </button>
          </div>
        )}

        {showPreviewPanel && (
          <div
            className={`${previewPanelWidth} relative flex flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-[#1e293b] shadow-2xl transition-all duration-500 ease-in-out`}
          >
            <div className="relative flex items-center justify-between border-b border-white/5 bg-slate-900/50 px-6 py-4 backdrop-blur-md">
              <div>
                <h2 className="flex items-center gap-3 text-sm font-bold text-white">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                  Live Preview
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownload}
                  disabled={state.generating || !state.sessionId}
                  className="flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-900 shadow-lg shadow-white/10 transition-all hover:bg-blue-50 hover:scale-105 disabled:cursor-not-allowed disabled:opacity-60"
                  type="button"
                >
                  <Download className="h-3.5 w-3.5" />
                  {state.generating ? 'Generating...' : 'Download PDF'}
                </button>
                <button
                  onClick={() => setShowPreviewPanel(false)}
                  className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-400 transition-all hover:bg-white/10 hover:text-white"
                  title="Hide preview"
                  type="button"
                >
                  <EyeOff className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="relative flex-1 overflow-y-auto bg-slate-900/50 px-8 py-8">
              <div className="mx-auto max-w-[210mm] shadow-[0_0_50px_rgba(0,0,0,0.3)] transition-transform duration-300">
                <ResumePreview data={state.resumeData} template={selectedTemplate} />
              </div>
            </div>
          </div>
        )}
      </div>
      {!showPreviewPanel && (
        <button
          onClick={() => setShowPreviewPanel(true)}
          className="fixed bottom-8 right-8 z-50 inline-flex items-center gap-2 rounded-full border border-white/20 bg-slate-900/80 px-6 py-3 text-sm font-bold text-white shadow-2xl backdrop-blur-md transition-all hover:scale-105 hover:bg-slate-800"
          type="button"
          aria-label="Show live preview"
        >
          <Eye className="h-4 w-4" />
          Show live preview
        </button>
      )}
    </div>
  );
}
