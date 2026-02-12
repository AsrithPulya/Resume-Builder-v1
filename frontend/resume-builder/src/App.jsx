import { ArrowRight, CheckCircle2, GraduationCap, Sparkles, MessageCircle, Eye, Download } from 'lucide-react';
import { useState } from 'react';
import ResumeBuilder from './ResumeBuilder';

const features = [
  {
    title: 'Guided by AI career coach',
    description: 'Chat in plain English and let the assistant rewrite your bullet points and summaries for you.'
  },
  {
    title: 'Perfect for busy students',
    description: 'Upload an existing resume or start from scratch—no templates to wrestle with, no formatting drama.'
  },
  {
    title: 'Industry-ready templates',
    description: 'Switch between modern, professional and creative looks that hiring managers already love.'
  }
];

function LandingPage({ onStart }) {
  return (
    <div className="relative min-h-screen bg-[#030712] text-white overflow-hidden selection:bg-indigo-500/30 flex flex-col font-sans">
      {/* Subtle Ambient Background */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-900/10 via-[#030712] to-[#030712]" />
      <div className="absolute top-[-20%] left-[20%] h-[500px] w-[500px] rounded-full bg-blue-600/5 blur-[120px]" />
      <div className="absolute bottom-[-20%] right-[20%] h-[500px] w-[500px] rounded-full bg-indigo-600/5 blur-[120px]" />

      <div className="relative z-10 mx-auto w-full max-w-5xl px-6 py-12 flex-1 flex flex-col justify-center text-center">

        {/* Header Badge */}
        <div className="animate-fade-in-down mx-auto mb-8 inline-flex items-center gap-2 rounded-full border border-indigo-500/20 bg-indigo-500/10 px-4 py-1.5 text-sm font-medium text-indigo-300">
          <Sparkles className="h-4 w-4" />
          <span>AI-Powered Resume Builder</span>
        </div>

        {/* Hero Title */}
        <h1 className="animate-fade-in-up font-extrabold tracking-tight text-6xl sm:text-7xl lg:text-8xl mb-6">
          Build Your <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-br from-white via-blue-100 to-indigo-200">
            Dream Career.
          </span>
        </h1>

        {/* Hero Subtitle */}
        <p className="animate-fade-in-up delay-100 mx-auto max-w-2xl text-lg sm:text-xl text-slate-400 leading-relaxed mb-10">
          Stop wrestling with templates. Just chat with our AI to build a professional, ATS-friendly resume in minutes.
        </p>

        {/* CTA Section */}
        <div className="animate-fade-in-up delay-200 flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
          <button
            onClick={onStart}
            className="group relative inline-flex items-center justify-center gap-3 rounded-2xl bg-white px-8 py-4 text-lg font-bold text-slate-900 shadow-2xl transition-all hover:scale-105 hover:bg-slate-50 active:scale-95"
          >
            Build My Resume
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </button>
        </div>

        {/* Feature Grid - Clean & Minimal */}
        <div className="animate-fade-in-up delay-300 grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8 mx-auto max-w-4xl text-left">
          {[
            { icon: MessageCircle, title: "Chat to Build", desc: "No forms. Just conversation." },
            { icon: CheckCircle2, title: "ATS Friendly", desc: "Optimized for robots & humans." },
            { icon: Download, title: "Instant PDF", desc: "Download & apply immediately." },
          ].map((item, i) => (
            <div key={i} className="group p-6 rounded-3xl border border-white/5 bg-white/5 hover:bg-white/10 transition-colors backdrop-blur-sm">
              <div className="h-10 w-10 rounded-2xl bg-indigo-500/20 flex items-center justify-center text-indigo-400 mb-4 group-hover:scale-110 transition-transform">
                <item.icon className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-xl text-white mb-2">{item.title}</h3>
              <p className="text-sm text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>

      </div>

      {/* Footer / Trust Badge */}
      <div className="py-8 text-center text-xs text-slate-600">
        <p>Trusted by students from top universities</p>
      </div>
    </div>
  );
}

export default function App() {
  const [showBuilder, setShowBuilder] = useState(false);

  if (showBuilder) {
    return <ResumeBuilder />;
  }

  return <LandingPage onStart={() => setShowBuilder(true)} />;
}
