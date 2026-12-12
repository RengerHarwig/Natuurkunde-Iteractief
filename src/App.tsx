/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, Lock, Search, Settings, Zap } from 'lucide-react';
import { AssignmentModal } from './components/AssignmentModal';
import { TeacherModal } from './components/TeacherModal';
import {
  DEFAULT_LINKS,
  DEFAULT_TOPICS,
  DOMAINS,
  formatCountdown,
  formatDutchUnlockTime,
  IS_PUBLIC_STUDENT_MODE,
  isTopicActive,
  isTopicTimeLocked,
  isValidExternalUrl,
  parseAvailableFrom,
  PhysicsDomain,
  PhysicsTopic,
  SimulationLinksMap,
} from './data/topics';

const STORAGE_KEY_V2 = 'natuurkunde_interactief_state_v2';
const LEGACY_STORAGE_KEY_V1 = 'natuurkunde_interactief_urls_v1';

interface SavedAppState {
  topics: PhysicsTopic[];
  links: SimulationLinksMap;
}

function loadSavedState(): SavedAppState {
  if (IS_PUBLIC_STUDENT_MODE) {
    return {
      topics: DEFAULT_TOPICS,
      links: DEFAULT_LINKS,
    };
  }

  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<SavedAppState>;
      const savedTopics = Array.isArray(parsed.topics) ? parsed.topics : [];
      const savedById = new Map(savedTopics.map((t) => [t.id, t]));
      const defaultIds = new Set(DEFAULT_TOPICS.map((t) => t.id));
      const mergedDefaults = DEFAULT_TOPICS.map((topic) => {
        const local = savedById.get(topic.id);
        return {
          ...topic,
          availableFrom:
            (topic.availableFrom ?? '').trim() ||
            (local?.availableFrom ?? '').trim() ||
            undefined,
        };
      });
      const customSavedTopics = savedTopics.filter(
        (t) => t.isCustom && !defaultIds.has(t.id),
      );
      const topics = [...mergedDefaults, ...customSavedTopics];
      const savedLinks = parsed.links ?? {};
      const links: SimulationLinksMap = { ...DEFAULT_LINKS };
      topics.forEach((topic) => {
        const fromFile = (DEFAULT_LINKS[topic.id] ?? '').trim();
        const fromLocal = (savedLinks[topic.id] ?? '').trim();
        links[topic.id] = fromFile || fromLocal;
      });
      return { topics, links };
    }

    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY_V1);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1) as {
        ohmUrl?: string;
        trafoUrl?: string;
      };
      return {
        topics: DEFAULT_TOPICS,
        links: {
          ...DEFAULT_LINKS,
          ohm:
            parsedV1.ohmUrl && !parsedV1.ohmUrl.startsWith('#')
              ? parsedV1.ohmUrl
              : '',
          trafo:
            parsedV1.trafoUrl && !parsedV1.trafoUrl.startsWith('#')
              ? parsedV1.trafoUrl
              : '',
        },
      };
    }
  } catch {
    // Gebruik standaardwaarden bij leesfouten
  }

  return {
    topics: DEFAULT_TOPICS,
    links: DEFAULT_LINKS,
  };
}

export default function App() {
  const [initialState] = useState<SavedAppState>(loadSavedState);
  const [topics, setTopics] = useState<PhysicsTopic[]>(initialState.topics);
  const [links, setLinks] = useState<SimulationLinksMap>(initialState.links);
  const [currentDomain, setCurrentDomain] = useState<PhysicsDomain>('alle');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAssignment, setSelectedAssignment] =
    useState<PhysicsTopic | null>(null);
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasFutureUnlock = useMemo(
    () => topics.some((t) => isTopicTimeLocked(t.availableFrom, nowMs)),
    [topics, nowMs],
  );

  useEffect(() => {
    if (!hasFutureUnlock) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasFutureUnlock]);

  const activeCount = useMemo(
    () => topics.filter((t) => isTopicActive(t, links[t.id])).length,
    [topics, links],
  );

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return topics.filter((topic) => {
      const matchesDomain =
        currentDomain === 'alle' || topic.domain === currentDomain;
      const matchesSearch =
        !q ||
        topic.title.toLowerCase().includes(q) ||
        topic.domain.toLowerCase().includes(q) ||
        topic.formula.toLowerCase().includes(q) ||
        topic.summary.toLowerCase().includes(q);
      return matchesDomain && matchesSearch;
    });
  }, [topics, currentDomain, searchQuery]);

  const handleSaveState = (
    nextTopics: PhysicsTopic[],
    nextLinks: SimulationLinksMap,
  ) => {
    setTopics(nextTopics);
    setLinks(nextLinks);
    try {
      localStorage.setItem(
        STORAGE_KEY_V2,
        JSON.stringify({ topics: nextTopics, links: nextLinks }),
      );
    } catch {
      // Negeer opslagfouten in strikte iframe-omgevingen
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedAssignment(null);
        setTeacherModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen w-full bg-slate-900 text-slate-100 antialiased">
      {/* Topbalk: Volledige breedte zonder buitenmarges */}
      <header className="w-full bg-slate-950 border-b border-slate-800 sticky top-0 z-30">
        <div className="w-full px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Zap className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white leading-tight">
                Natuurkunde Interactief
              </h1>
              <p className="text-xs text-slate-400">
                Interactieve simulaties &amp; uitleg voor in de klas
              </p>
            </div>
          </div>

          {/* Zoekbalk + Docentenknop */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Zoek op onderwerp of formule..."
                aria-label="Zoek op onderwerp of formule"
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-900 border border-slate-700 text-slate-100 placeholder-slate-500 rounded-lg focus:outline-none focus:bg-slate-800 focus:border-blue-500 transition"
              />
            </div>

            {!IS_PUBLIC_STUDENT_MODE && (
              <button
                type="button"
                onClick={() => setTeacherModalOpen(true)}
                title="Docentenmodus: links & embedcode instellen"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition shrink-0 cursor-pointer"
              >
                <Settings className="w-4 h-4 text-blue-400" />
                <span>Docent</span>
              </button>
            )}
          </div>
        </div>

        {/* Domeinfilter-balk */}
        <div className="w-full px-3 sm:px-5 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {DOMAINS.map((domain) => {
            const isSelected = currentDomain === domain.value;
            return (
              <button
                key={domain.value}
                type="button"
                onClick={() => setCurrentDomain(domain.value)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer shrink-0 whitespace-nowrap ${
                  isSelected
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {domain.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Hoofdinhoud: Full-bleed zonder brede zijmarges */}
      <main className="w-full px-3 sm:px-5 py-4">
        {/* Compacte welkomstbanner */}
        <div className="w-full mb-4 bg-gradient-to-r from-blue-600 to-blue-800 rounded-xl p-3.5 sm:p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm">
          <div>
            <h2 className="text-sm sm:text-base font-bold">
              Kies een simulatie of quiz om direct te starten
            </h2>
            <p className="text-xs text-blue-100">
              Experimenteer met schuifregelaars, bekijk grafieken, maak
              onderzoeksopdrachten of test je kennis met een FlitsQuiz.
            </p>
          </div>
          <div className="text-xs font-mono-code tabular-nums bg-white/15 px-2.5 py-1 rounded-lg self-start sm:self-center shrink-0">
            <span>{activeCount}</span>{' '}
            {activeCount === 1 ? 'actief onderdeel' : 'actieve onderdelen'}
          </div>
        </div>

        {/* Kaartenraster of lege staat */}
        {filteredTopics.length === 0 ? (
          <div className="w-full py-12 text-center bg-slate-800 rounded-xl border border-slate-700">
            <p className="text-sm font-semibold text-slate-200">
              Geen onderwerpen gevonden
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Probeer een andere zoekterm of kies &apos;Alle onderwerpen&apos;.
            </p>
          </div>
        ) : (
          <div className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredTopics.map((topic) => {
              const rawUrl = (links[topic.id] ?? '').trim();
              const hasValidUrl = isValidExternalUrl(rawUrl);
              const isActive = isTopicActive(topic, rawUrl);
              const unlockDate = parseAvailableFrom(topic.availableFrom);
              const isTimeLocked = Boolean(
                unlockDate && nowMs < unlockDate.getTime(),
              );
              const hasAssignment = topic.assignment.length > 0;

              return (
                <article
                  key={topic.id}
                  className={`bg-slate-800 rounded-xl border p-4 flex flex-col justify-between transition duration-200 ${
                    isActive
                      ? 'border-slate-700 hover:-translate-y-0.5 hover:border-blue-500 hover:shadow-xl hover:shadow-black/40'
                      : 'border-slate-800 opacity-70'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                          isActive
                            ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                            : 'bg-slate-900 text-slate-400 border-slate-700'
                        }`}
                      >
                        {topic.domain}
                      </span>
                      <span className="font-mono-code text-xs font-semibold text-blue-300 bg-slate-900 border border-slate-700 px-2 py-0.5 rounded">
                        {topic.formula}
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-white mb-1.5">
                      {topic.title}
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed mb-3">
                      {topic.summary}
                    </p>

                    {topic.goals.length > 0 && (
                      <div className="space-y-1 mb-4">
                        {topic.goals.map((goal) => (
                          <div
                            key={goal}
                            className="flex items-start gap-1.5 text-[11px] text-slate-400"
                          >
                            <span className="text-blue-400 font-bold mt-0.5">
                              ✓
                            </span>
                            <span>{goal}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-700 flex items-center gap-2">
                    {!isActive ? (
                      <span className="w-full text-center py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-slate-500">
                        Binnenkort beschikbaar
                      </span>
                    ) : isTimeLocked && unlockDate ? (
                      <div className="w-full space-y-2">
                        <div className="w-full px-3 py-2 rounded-lg bg-amber-950/50 border border-amber-700/60 text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold">
                            <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>
                              Start op {formatDutchUnlockTime(unlockDate)}
                            </span>
                          </span>
                          <span className="font-mono-code font-bold tabular-nums text-amber-300 shrink-0">
                            {formatCountdown(unlockDate.getTime() - nowMs)}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-slate-400 border border-slate-700 cursor-not-allowed"
                        >
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>Nog niet beschikbaar</span>
                        </button>
                      </div>
                    ) : (
                      <>
                        <a
                          href={hasValidUrl ? rawUrl : '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            if (!hasValidUrl) {
                              e.preventDefault();
                              if (!IS_PUBLIC_STUDENT_MODE) {
                                setTeacherModalOpen(true);
                              }
                            }
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 transition whitespace-nowrap"
                        >
                          <span>{topic.buttonLabel || 'Open simulatie'}</span>
                          <ArrowRight
                            className="w-3.5 h-3.5"
                            strokeWidth={2.2}
                          />
                        </a>
                        {hasAssignment && (
                          <button
                            type="button"
                            onClick={() => setSelectedAssignment(topic)}
                            className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-200 bg-slate-700 hover:bg-slate-600 transition cursor-pointer whitespace-nowrap"
                          >
                            Opdracht
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <AssignmentModal
        topic={selectedAssignment}
        links={links}
        onClose={() => setSelectedAssignment(null)}
        onRequireTeacherSetup={() => {
          if (!IS_PUBLIC_STUDENT_MODE) {
            setTeacherModalOpen(true);
          }
        }}
      />

      {!IS_PUBLIC_STUDENT_MODE && (
        <TeacherModal
          isOpen={teacherModalOpen}
          topics={topics}
          links={links}
          onSaveState={handleSaveState}
          onClose={() => setTeacherModalOpen(false)}
        />
      )}
    </div>
  );
}
