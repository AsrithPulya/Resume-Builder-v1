import { FileUp } from 'lucide-react';

export default function StatusBanner({ mode, waitingForUpload, onUploadClick }) {
  if (!mode && !waitingForUpload) return null;

  const messages = {
    new: 'Creating a brand-new resume.',
    transform: 'Transform mode: tailoring your resume for a new role.',
    update: 'Update mode: refreshing your existing resume.'
  };

  return (
    <div className="px-6 py-3 bg-blue-50 border-b border-blue-100 text-sm text-blue-800 flex items-center gap-3 flex-wrap">
      {waitingForUpload ? 'Please upload your existing resume to continue.' : messages[mode]}
      {waitingForUpload && (
        <button
          onClick={onUploadClick}
          className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold bg-white border border-blue-200 rounded-full text-blue-600 hover:bg-blue-600/10"
          type="button"
        >
          <FileUp className="w-3.5 h-3.5" />
          Upload resume
        </button>
      )}
    </div>
  );
}

