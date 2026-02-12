import { useEffect, useMemo, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function ChatMessages({ messages, loading, initializing }) {
  const messagesEndRef = useRef(null);
  const markdownComponents = useMemo(
    () => ({
      p: ({ children }) => <p className="text-sm leading-relaxed">{children}</p>,
      strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
      em: ({ children }) => <em className="italic">{children}</em>,
      ul: ({ children }) => <ul className="ml-4 list-disc space-y-1 text-sm">{children}</ul>,
      ol: ({ children }) => <ol className="ml-4 list-decimal space-y-1 text-sm">{children}</ol>,
      li: ({ children }) => <li>{children}</li>,
      a: ({ href, children }) => (
        <a href={href} className="text-blue-600 underline" target="_blank" rel="noreferrer">
          {children}
        </a>
      ),
      code: ({ children }) => (
        <code className="rounded bg-gray-100 px-1 py-0.5 text-xs font-semibold">{children}</code>
      ),
      br: () => <br />
    }),
    []
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (initializing) {
    return (
      <div className="flex justify-center items-center h-full text-gray-500 text-sm">
        Connecting to AI assistant...
      </div>
    );
  }

  return (
    <>
      {messages.map((msg, idx) => (
        <div
          key={idx}
          className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fadeIn`}
        >
          <div
            className={`max-w-[80%] rounded-2xl px-4 py-3 shadow-sm ${
              msg.role === 'user'
                ? 'bg-gradient-to-br from-blue-600 to-blue-700 text-white'
                : 'bg-gradient-to-br from-gray-50 to-gray-100 text-gray-800 border border-gray-200'
            }`}
          >
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={markdownComponents}
              className="space-y-2 text-sm leading-relaxed text-current"
            >
              {msg.content || ''}
            </ReactMarkdown>
          </div>
        </div>
      ))}

      {loading && (
        <div className="flex justify-start animate-fadeIn">
          <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl px-4 py-3 border border-gray-200">
            <div className="flex gap-2">
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" />
              <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce delay-100" />
              <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce delay-200" />
            </div>
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />
    </>
  );
}

