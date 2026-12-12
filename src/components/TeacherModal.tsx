import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Link2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildGoogleSitesEmbedHtml,
  buildOnderwerpenJson,
  formatDutchUnlockTime,
  isValidExternalUrl,
  parseAvailableFrom,
  PhysicsTopic,
  SimulationLinksMap,
  slugifyTopicId,
  TOPIC_DOMAINS,
  TopicDomain,
} from '../data/topics';

type ModalTab = 'links' | 'add';

interface TeacherModalProps {
  isOpen: boolean;
  topics: PhysicsTopic[];
  links: SimulationLinksMap;
  onSaveState: (topics: PhysicsTopic[], links: SimulationLinksMap) => void;
  onClose: () => void;
}

export function TeacherModal({
  isOpen,
  topics,
  links,
  onSaveState,
  onClose,
}: TeacherModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('links');
  const [draftTopics, setDraftTopics] = useState<PhysicsTopic[]>(topics);
  const [draftLinks, setDraftLinks] = useState<SimulationLinksMap>(links);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  // Nieuw onderwerp formulier
  const [newTitle, setNewTitle] = useState('');
  const [newDomain, setNewDomain] = useState<TopicDomain>('Elektriciteit');
  const [newFormula, setNewFormula] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newGoals, setNewGoals] = useState('');
  const [newAssignment, setNewAssignment] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newAvailableFrom, setNewAvailableFrom] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setDraftTopics(topics);
      setDraftLinks({ ...links });
      setActiveTab('links');
      setCopiedEmbed(false);
      setCopiedJson(false);
      setFormError('');
    }
  }, [isOpen, topics, links]);

  if (!isOpen) return null;

  const sanitizeLinks = (raw: SimulationLinksMap): SimulationLinksMap => {
    const cleaned: SimulationLinksMap = {};
    draftTopics.forEach((topic) => {
      cleaned[topic.id] = (raw[topic.id] ?? '').trim();
    });
    return cleaned;
  };

  const handleLinkChange = (topicId: string, value: string) => {
    setDraftLinks((prev) => ({
      ...prev,
      [topicId]: value,
    }));
  };

  const handleAvailableFromChange = (topicId: string, value: string) => {
    setDraftTopics((prev) =>
      prev.map((topic) =>
        topic.id === topicId
          ? { ...topic, availableFrom: value.trim() || undefined }
          : topic,
      ),
    );
  };

  const handleDeleteCustomTopic = (topicId: string) => {
    setDraftTopics((prev) => prev.filter((t) => t.id !== topicId));
    setDraftLinks((prev) => {
      const next = { ...prev };
      delete next[topicId];
      return next;
    });
  };

  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    const formula = newFormula.trim();
    const summary = newSummary.trim();
    const url = newUrl.trim();

    if (!title) {
      setFormError('Vul minimaal een titel in voor het nieuwe onderwerp.');
      return;
    }

    if (url && !isValidExternalUrl(url)) {
      setFormError(
        'De URL moet beginnen met https:// (of laat het veld leeg voor Binnenkort beschikbaar).',
      );
      return;
    }

    const existingIds = new Set(draftTopics.map((t) => t.id));
    const id = slugifyTopicId(title, existingIds);

    const parsedGoals = newGoals
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const parsedAssignment = newAssignment
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const createdTopic: PhysicsTopic = {
      id,
      title,
      domain: newDomain,
      formula: formula || '—',
      status: 'soon',
      summary:
        summary ||
        `Interactieve simulatie en uitleg over ${title.toLowerCase()}.`,
      availableFrom: newAvailableFrom.trim() || undefined,
      goals: parsedGoals,
      assignment: parsedAssignment,
      isCustom: true,
    };

    const nextTopics = [...draftTopics, createdTopic];
    const nextLinks = { ...draftLinks, [id]: url };

    setDraftTopics(nextTopics);
    setDraftLinks(nextLinks);
    onSaveState(nextTopics, nextLinks);

    setNewTitle('');
    setNewFormula('');
    setNewSummary('');
    setNewGoals('');
    setNewAssignment('');
    setNewUrl('');
    setNewAvailableFrom('');
    setFormError('');
    setActiveTab('links');
  };

  const handleSaveAndTest = () => {
    const cleaned = sanitizeLinks(draftLinks);
    onSaveState(draftTopics, cleaned);
    onClose();
  };

  const handleCopyJson = async () => {
    const cleaned = sanitizeLinks(draftLinks);
    onSaveState(draftTopics, cleaned);
    const json = buildOnderwerpenJson(draftTopics, cleaned);
    try {
      await navigator.clipboard.writeText(json);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2400);
    } catch {
      setCopiedJson(false);
    }
  };

  const handleCopyEmbedCode = async () => {
    const cleaned = sanitizeLinks(draftLinks);
    onSaveState(draftTopics, cleaned);
    const fullHtml = buildGoogleSitesEmbedHtml(draftTopics, cleaned);
    try {
      await navigator.clipboard.writeText(fullHtml);
      setCopiedEmbed(true);
      setTimeout(() => setCopiedEmbed(false), 2400);
    } catch {
      setCopiedEmbed(false);
    }
  };

  const getLinkStatus = (topic: PhysicsTopic, rawValue: string) => {
    const trimmed = rawValue.trim();
    if (trimmed && isValidExternalUrl(trimmed)) {
      return {
        kind: 'valid' as const,
        label: 'Gekoppeld (actief)',
      };
    }
    if (trimmed && !isValidExternalUrl(trimmed)) {
      return {
        kind: 'invalid' as const,
        label: 'Gebruik https:// (vereist in Google Sites)',
      };
    }
    if (topic.status === 'active') {
      return {
        kind: 'pending' as const,
        label: 'Nog geen URL',
      };
    }
    return {
      kind: 'soon' as const,
      label: 'Leeg = Binnenkort beschikbaar',
    };
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="teacher-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3"
    >
      <div className="bg-slate-900 rounded-2xl border border-slate-700 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Kop */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
              Docentenmodus
            </span>
            <h3
              id="teacher-modal-title"
              className="text-base font-extrabold text-white"
            >
              Google Sites links &amp; onderwerpen beheren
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

        {/* Tabbladen */}
        <div className="px-5 pt-3 border-b border-slate-800 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('links')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition cursor-pointer ${
              activeTab === 'links'
                ? 'border-blue-500 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Links koppelen ({draftTopics.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('add')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition cursor-pointer ${
              activeTab === 'add'
                ? 'border-blue-500 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nieuw onderwerp</span>
          </button>
        </div>

        {/* Inhoud */}
        <div className="p-5 overflow-y-auto flex-1">
          {activeTab === 'links' ? (
            <div className="space-y-4 text-sm">
              <p className="text-xs text-slate-300 leading-relaxed">
                Plak bij elk onderwerp de volledige URL van je gepubliceerde
                Google Sites-subpagina. Zodra een geldige{' '}
                <code className="font-mono-code text-blue-300">https://</code>
                -link is ingevuld, wordt de kaart automatisch actief op de
                startpagina.
              </p>

              <div className="space-y-3.5">
                {draftTopics.map((topic, index) => {
                  const value = draftLinks[topic.id] ?? '';
                  const status = getLinkStatus(topic, value);

                  return (
                    <div
                      key={topic.id}
                      className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor={`url-${topic.id}`}
                          className="text-xs font-bold text-slate-200 flex items-center gap-2"
                        >
                          <span>
                            {index + 1}. {topic.title}
                          </span>
                          <span className="font-mono-code font-normal text-[11px] text-slate-500">
                            {topic.id}
                          </span>
                        </label>

                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                              status.kind === 'valid'
                                ? 'text-emerald-400'
                                : status.kind === 'invalid'
                                  ? 'text-amber-400'
                                  : 'text-slate-400'
                            }`}
                          >
                            {status.kind === 'valid' && (
                              <Check className="w-3 h-3" />
                            )}
                            {status.kind === 'invalid' && (
                              <AlertTriangle className="w-3 h-3" />
                            )}
                            <span>{status.label}</span>
                          </span>

                          {topic.isCustom && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomTopic(topic.id)}
                              title="Verwijder toegevoegd onderwerp"
                              className="p-1 text-slate-500 hover:text-rose-400 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <input
                        id={`url-${topic.id}`}
                        type="url"
                        value={value}
                        onChange={(e) =>
                          handleLinkChange(topic.id, e.target.value)
                        }
                        placeholder={`https://sites.google.com/view/jouw-site/${topic.id}`}
                        className={`w-full px-3 py-2 text-xs font-mono-code bg-slate-950 border rounded-lg text-slate-100 placeholder-slate-600 focus:outline-none transition ${
                          status.kind === 'invalid'
                            ? 'border-amber-500/70 focus:border-amber-400'
                            : 'border-slate-700 focus:border-blue-500'
                        }`}
                      />

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <label
                          htmlFor={`start-${topic.id}`}
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 shrink-0"
                        >
                          <Clock className="w-3.5 h-3.5 text-amber-400" />
                          <span>Beschikbaar vanaf:</span>
                        </label>
                        <input
                          id={`start-${topic.id}`}
                          type="datetime-local"
                          value={(topic.availableFrom ?? '').slice(0, 16)}
                          onChange={(e) =>
                            handleAvailableFromChange(topic.id, e.target.value)
                          }
                          className="px-2.5 py-1 text-xs font-mono-code bg-slate-950 border border-slate-700 text-slate-100 rounded-lg focus:outline-none focus:border-amber-400"
                        />
                        {topic.availableFrom && (
                          <button
                            type="button"
                            onClick={() =>
                              handleAvailableFromChange(topic.id, '')
                            }
                            className="px-2 py-1 text-[11px] font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition cursor-pointer"
                          >
                            Direct openen
                          </button>
                        )}
                        {(() => {
                          const d = parseAvailableFrom(topic.availableFrom);
                          if (!d) return null;
                          return (
                            <span className="text-[11px] text-amber-300">
                              Slot actief tot {formatDutchUnlockTime(d)}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bg-blue-950/60 border border-blue-800 rounded-xl p-3 text-xs text-blue-200 leading-relaxed space-y-1.5">
                <p>
                  <strong>Automatisch live via GitHub Pages:</strong> Zodra je
                  dit project via AI Studio naar GitHub pusht (of{' '}
                  <code className="font-mono-code text-blue-100">
                    src/data/onderwerpen.json
                  </code>{' '}
                  op GitHub bijwerkt), bouwt GitHub automatisch de
                  leerlingversie zonder <em>Docent</em>-knop en werkt je Google
                  Site vanzelf bij.
                </p>
                <p>
                  <strong>Geen kapotte links voor leerlingen:</strong> In de
                  live leerlingversie worden alleen kaarten met een geldige{' '}
                  <code className="font-mono-code text-blue-100">https://</code>
                  -URL actief getoond; lege velden blijven daar automatisch op{' '}
                  <em>Binnenkort beschikbaar</em> staan.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleAddTopic} className="space-y-3.5 text-sm">
              <p className="text-xs text-slate-300 leading-relaxed">
                Voeg een nieuw onderwerp toe aan de startpagina. Het nieuwe
                onderwerp wordt direct meegenomen in de embedcode voor Google
                Sites.
              </p>

              {formError && (
                <div className="p-2.5 rounded-lg bg-amber-950/60 border border-amber-700/70 text-xs text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-topic-title"
                    className="block text-xs font-bold text-slate-300 mb-1"
                  >
                    Titel onderwerp *
                  </label>
                  <input
                    id="new-topic-title"
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Bijv. Geluid & Golven"
                    className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-slate-100 placeholder-slate-600 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-topic-domain"
                    className="block text-xs font-bold text-slate-300 mb-1"
                  >
                    Domein
                  </label>
                  <select
                    id="new-topic-domain"
                    value={newDomain}
                    onChange={(e) =>
                      setNewDomain(e.target.value as TopicDomain)
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-slate-100 rounded-lg focus:outline-none focus:border-blue-500"
                  >
                    {TOPIC_DOMAINS.map((domain) => (
                      <option key={domain} value={domain}>
                        {domain}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-topic-formula"
                    className="block text-xs font-bold text-slate-300 mb-1"
                  >
                    Formule
                  </label>
                  <input
                    id="new-topic-formula"
                    type="text"
                    value={newFormula}
                    onChange={(e) => setNewFormula(e.target.value)}
                    placeholder="Bijv. v = f × λ"
                    className="w-full px-3 py-2 text-xs font-mono-code bg-slate-950 border border-slate-700 text-slate-100 placeholder-slate-600 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-topic-url"
                    className="block text-xs font-bold text-slate-300 mb-1"
                  >
                    Google Sites URL (optioneel)
                  </label>
                  <input
                    id="new-topic-url"
                    type="url"
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    placeholder="https://sites.google.com/view/..."
                    className="w-full px-3 py-2 text-xs font-mono-code bg-slate-950 border border-slate-700 text-slate-100 placeholder-slate-600 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="new-topic-start"
                  className="block text-xs font-bold text-slate-300 mb-1"
                >
                  Beschikbaar vanaf datum &amp; tijd (optioneel)
                </label>
                <input
                  id="new-topic-start"
                  type="datetime-local"
                  value={newAvailableFrom}
                  onChange={(e) => setNewAvailableFrom(e.target.value)}
                  className="w-full sm:w-auto px-3 py-2 text-xs font-mono-code bg-slate-950 border border-slate-700 text-slate-100 rounded-lg focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label
                  htmlFor="new-topic-summary"
                  className="block text-xs font-bold text-slate-300 mb-1"
                >
                  Korte omschrijving
                </label>
                <textarea
                  id="new-topic-summary"
                  rows={2}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Wat kunnen leerlingen onderzoeken in deze simulatie?"
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-slate-100 placeholder-slate-600 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-topic-goals"
                    className="block text-xs font-bold text-slate-300 mb-1"
                  >
                    Leerdoelen (één per regel)
                  </label>
                  <textarea
                    id="new-topic-goals"
                    rows={3}
                    value={newGoals}
                    onChange={(e) => setNewGoals(e.target.value)}
                    placeholder={'Frequentie en golflengte koppelen\nGolfsnelheid berekenen'}
                    className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-slate-100 placeholder-slate-600 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-topic-assignment"
                    className="block text-xs font-bold text-slate-300 mb-1"
                  >
                    Onderzoeksopdracht (één vraag per regel)
                  </label>
                  <textarea
                    id="new-topic-assignment"
                    rows={3}
                    value={newAssignment}
                    onChange={(e) => setNewAssignment(e.target.value)}
                    placeholder={'1. Verdubbel de frequentie...\n2. Wat gebeurt er met de golflengte?'}
                    className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-slate-100 placeholder-slate-600 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
                  />
                </div>
              </div>

              <div className="pt-1 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Onderwerp toevoegen</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Voettekst */}
        <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSaveAndTest}
            className="px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition cursor-pointer"
          >
            Test in deze weergave
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyJson}
              className="px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 rounded-lg transition cursor-pointer"
            >
              {copiedJson
                ? '✓ onderwerpen.json gekopieerd!'
                : 'Kopieer onderwerpen.json'}
            </button>
            <button
              type="button"
              onClick={handleCopyEmbedCode}
              className="px-4 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition cursor-pointer"
            >
              {copiedEmbed
                ? '✓ Embedcode gekopieerd!'
                : 'Kopieer losse embedcode'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
