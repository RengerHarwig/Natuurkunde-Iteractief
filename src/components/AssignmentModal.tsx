import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  isValidExternalUrl,
  PhysicsTopic,
  SimulationLinksMap,
} from '../data/topics';

interface AssignmentModalProps {
  topic: PhysicsTopic | null;
  links: SimulationLinksMap;
  onClose: () => void;
  onRequireTeacherSetup: () => void;
}

export function AssignmentModal({
  topic,
  links,
  onClose,
  onRequireTeacherSetup,
}: AssignmentModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [topic]);

  if (!topic) return null;

  const rawUrl = (links[topic.id] ?? '').trim();
  const hasValidUrl = isValidExternalUrl(rawUrl);

  const handleCopy = async () => {
    const text =
      `Onderzoeksopdracht — ${topic.title}\n\n` + topic.assignment.join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="assignment-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3"
    >
      <div className="bg-slate-900 rounded-2xl border border-slate-700 shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
              Onderzoeksopdracht
            </span>
            <h3
              id="assignment-modal-title"
              className="text-base font-extrabold text-white"
            >
              {topic.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Sluit venster"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-sm text-slate-200">
          {topic.assignment.map((line, index) => (
            <p
              key={index}
              className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 leading-relaxed"
            >
              {line}
            </p>
          ))}
        </div>

        <div className="px-5 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-1.5 text-xs font-semibold bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-200 rounded-lg transition cursor-pointer"
          >
            {copied ? 'Gekopieerd!' : 'Kopieer opdrachttekst'}
          </button>

          <a
            href={hasValidUrl ? rawUrl : '#'}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (!hasValidUrl) {
                e.preventDefault();
                onClose();
                onRequireTeacherSetup();
              }
            }}
            className="px-4 py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition"
          >
            {topic.buttonLabel || 'Open simulatie'} →
          </a>
        </div>
      </div>
    </div>
  );
}
