export default function TemplateSelector({
  selected,
  onSelect,
  visible,
  onClose,
  templates
}) {
  if (!visible) return null;

  return (
    <div className="px-6 py-4 bg-blue-50 border-b border-blue-100">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-700">Choose Template</h3>
        <button
          onClick={onClose}
          className="text-xs text-gray-500 hover:text-gray-700"
          type="button"
        >
          Close
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {templates.map((template) => (
          <button
            key={template.key}
            onClick={() => onSelect(template.key)}
            className={`text-left px-4 py-3 rounded-xl border transition-all ${
              selected === template.key
                ? 'border-blue-500 bg-white shadow-sm'
                : 'border-gray-200 bg-white hover:border-blue-200'
            }`}
            type="button"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-gray-900">{template.name}</h4>
              {selected === template.key && (
                <span className="text-xs text-blue-600 font-semibold">Selected</span>
              )}
            </div>
            <p className="text-xs text-gray-600 mt-1">{template.description}</p>
            <p className="text-[11px] text-gray-500 mt-2">
              Best for: {template.bestFor.slice(0, 3).join(', ')}
              {template.bestFor.length > 3 ? '…' : ''}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}

