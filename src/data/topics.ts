import rawOnderwerpen from './onderwerpen.json';

export type PhysicsDomain =
  | 'alle'
  | 'Elektriciteit'
  | 'Elektromagnetisme'
  | 'Mechanica'
  | 'Straling & Licht';

export type TopicDomain = Exclude<PhysicsDomain, 'alle'>;

export type SimulationLinksMap = Record<string, string>;

export interface PhysicsTopic {
  id: string;
  title: string;
  domain: TopicDomain;
  formula: string;
  /** Standaardstatus in preview wanneer er nog geen geldige URL is ingevuld */
  status: 'active' | 'soon';
  /** Optionele URL direct opgeslagen in onderwerpen.json */
  url?: string;
  /** Optionele tekst voor de actieknop (standaard: "Open simulatie") */
  buttonLabel?: string;
  /** Optionele starttijd (YYYY-MM-DDTHH:mm) waarvoor het onderdeel vergrendeld blijft */
  availableFrom?: string;
  summary: string;
  goals: string[];
  assignment: string[];
  isCustom?: boolean;
}

export const IS_PUBLIC_STUDENT_MODE =
  import.meta.env.MODE === 'public' ||
  (typeof window !== 'undefined' &&
    window.location.hostname.endsWith('.github.io'));

export const DOMAINS: { value: PhysicsDomain; label: string }[] = [
  { value: 'alle', label: 'Alle onderwerpen' },
  { value: 'Elektriciteit', label: 'Elektriciteit' },
  { value: 'Elektromagnetisme', label: 'Elektromagnetisme' },
  { value: 'Mechanica', label: 'Mechanica' },
  { value: 'Straling & Licht', label: 'Straling & Licht' },
];

export const TOPIC_DOMAINS: TopicDomain[] = [
  'Elektriciteit',
  'Elektromagnetisme',
  'Mechanica',
  'Straling & Licht',
];

export const DEFAULT_TOPICS: PhysicsTopic[] = (
  rawOnderwerpen as PhysicsTopic[]
).map((topic) => ({
  ...topic,
  goals: Array.isArray(topic.goals) ? topic.goals : [],
  assignment: Array.isArray(topic.assignment) ? topic.assignment : [],
}));

export const DEFAULT_LINKS: SimulationLinksMap = DEFAULT_TOPICS.reduce<
  SimulationLinksMap
>((acc, topic) => {
  acc[topic.id] = (topic.url ?? '').trim();
  return acc;
}, {});

export function isValidExternalUrl(url: string | undefined): boolean {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isTopicActive(
  topic: PhysicsTopic,
  url: string | undefined,
  publicStudentMode = IS_PUBLIC_STUDENT_MODE,
): boolean {
  if (publicStudentMode) {
    return isValidExternalUrl(url);
  }
  return isValidExternalUrl(url) || topic.status === 'active';
}

export function parseAvailableFrom(value: string | undefined): Date | null {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function isTopicTimeLocked(
  availableFrom: string | undefined,
  nowMs: number,
): boolean {
  const unlockDate = parseAvailableFrom(availableFrom);
  if (!unlockDate) return false;
  return nowMs < unlockDate.getTime();
}

export function formatDutchUnlockTime(date: Date): string {
  return new Intl.DateTimeFormat('nl-NL', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatCountdown(msRemaining: number): string {
  const totalSeconds = Math.max(0, Math.ceil(msRemaining / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  if (days > 0) {
    return `${days}d ${pad(hours)}u ${pad(minutes)}m ${pad(seconds)}s`;
  }
  if (hours > 0) {
    return `${pad(hours)}u ${pad(minutes)}m ${pad(seconds)}s`;
  }
  return `${pad(minutes)}m ${pad(seconds)}s`;
}

export function buildOnderwerpenJson(
  topics: PhysicsTopic[],
  links: SimulationLinksMap,
): string {
  const cleanList = topics.map((topic) => ({
    id: topic.id,
    title: topic.title,
    domain: topic.domain,
    formula: topic.formula,
    ...(topic.buttonLabel ? { buttonLabel: topic.buttonLabel } : {}),
    status: topic.status,
    url: (links[topic.id] ?? topic.url ?? '').trim(),
    ...(topic.availableFrom?.trim()
      ? { availableFrom: topic.availableFrom.trim() }
      : {}),
    summary: topic.summary,
    goals: topic.goals,
    assignment: topic.assignment,
  }));
  return JSON.stringify(cleanList, null, 2);
}

export function slugifyTopicId(title: string, existingIds: Set<string>): string {
  const base =
    title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'onderwerp';

  if (!existingIds.has(base)) return base;
  let counter = 2;
  while (existingIds.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

function escapeScriptJson(value: unknown): string {
  return JSON.stringify(value, null, 2).replace(/<\/script/gi, '<\\/script');
}

export function buildGoogleSitesEmbedHtml(
  topics: PhysicsTopic[],
  links: SimulationLinksMap,
): string {
  const orderedLinks: SimulationLinksMap = {};
  topics.forEach((topic) => {
    orderedLinks[topic.id] = (links[topic.id] ?? '').trim();
  });

  const linksJson = escapeScriptJson(orderedLinks);
  const topicsJson = escapeScriptJson(topics);

  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Natuurkunde Interactief — Startpagina</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      color-scheme: dark;
      margin: 0;
      padding: 0;
      width: 100%;
      min-height: 100vh;
      font-family: 'DM Sans', sans-serif;
      background-color: #0f172a;
      color: #f8fafc;
      overflow-x: hidden;
    }
    .font-mono-code { font-family: 'IBM Plex Mono', monospace; }
    .card-hover {
      transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease, border-color 0.2s ease;
    }
    .card-hover:hover {
      transform: translateY(-2px);
      border-color: #3b82f6;
      box-shadow: 0 12px 24px -8px rgba(0, 0, 0, 0.45);
    }
    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
  </style>
</head>
<body class="bg-slate-900 text-slate-100 antialiased">

  <header class="w-full bg-slate-950 border-b border-slate-800 sticky top-0 z-30">
    <div class="w-full px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <div>
          <h1 class="text-base sm:text-lg font-extrabold tracking-tight text-white leading-tight">
            Natuurkunde Interactief
          </h1>
          <p class="text-xs text-slate-400">Interactieve simulaties &amp; uitleg voor in de klas</p>
        </div>
      </div>

      <div class="flex items-center gap-2 w-full sm:w-auto">
        <div class="relative flex-1 sm:w-72">
          <svg class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 1010.5 18a7.5 7.5 0 006.15-3.35z" />
          </svg>
          <input
            id="searchInput"
            type="text"
            placeholder="Zoek op onderwerp of formule..."
            class="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-900 border border-slate-700 text-slate-100 placeholder-slate-500 rounded-lg focus:outline-none focus:bg-slate-800 focus:border-blue-500 transition"
          />
        </div>
      </div>
    </div>

    <div class="w-full px-3 sm:px-5 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar" id="filterBar">
      <button data-domain="alle" class="filter-btn active px-3 py-1 rounded-full text-xs font-semibold bg-blue-600 text-white transition cursor-pointer shrink-0">Alle onderwerpen</button>
      <button data-domain="Elektriciteit" class="filter-btn px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 transition cursor-pointer shrink-0">Elektriciteit</button>
      <button data-domain="Elektromagnetisme" class="filter-btn px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 transition cursor-pointer shrink-0">Elektromagnetisme</button>
      <button data-domain="Mechanica" class="filter-btn px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 transition cursor-pointer shrink-0">Mechanica</button>
      <button data-domain="Straling & Licht" class="filter-btn px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 transition cursor-pointer shrink-0">Straling &amp; Licht</button>
    </div>
  </header>

  <main class="w-full px-3 sm:px-5 py-4">
    <div class="w-full mb-4 bg-gradient-to-r from-blue-600 to-blue-800 rounded-xl p-3.5 sm:p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm">
      <div>
        <h2 class="text-sm sm:text-base font-bold">Kies een simulatie om direct te starten</h2>
        <p class="text-xs text-blue-100">Experimenteer met schuifregelaars, bekijk grafieken en maak de korte onderzoeksopdracht.</p>
      </div>
      <div class="text-xs font-mono-code bg-white/15 px-2.5 py-1 rounded-lg self-start sm:self-center shrink-0">
        <span id="activeCount">0</span> <span id="activeCountLabel">actieve simulaties</span>
      </div>
    </div>

    <div id="cardsGrid" class="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5"></div>

    <div id="emptyState" class="hidden w-full py-12 text-center bg-slate-800 rounded-xl border border-slate-700">
      <p class="text-sm font-semibold text-slate-200">Geen onderwerpen gevonden</p>
      <p class="text-xs text-slate-400 mt-1">Probeer een andere zoekterm of kies 'Alle onderwerpen'.</p>
    </div>
  </main>

  <div id="assignmentModal" class="hidden fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3">
    <div class="bg-slate-900 rounded-2xl border border-slate-700 shadow-xl w-full max-w-lg overflow-hidden">
      <div class="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-wider text-blue-400">Onderzoeksopdracht</span>
          <h3 id="modalTitle" class="text-base font-extrabold text-white">Titel</h3>
        </div>
        <button id="closeAssignmentModal" class="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div class="p-5 space-y-3 text-sm text-slate-200" id="modalBody"></div>
      <div class="px-5 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-2">
        <button id="copyAssignmentBtn" class="px-3 py-1.5 text-xs font-semibold bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-200 rounded-lg transition cursor-pointer">
          Kopieer opdrachttekst
        </button>
        <a id="modalLaunchBtn" href="#" target="_blank" rel="noopener noreferrer" class="px-4 py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition">
          Open simulatie →
        </a>
      </div>
    </div>
  </div>

  <script>
    // =========================================================================
    // BEHEER VIA GOOGLE SITES (alleen bewerkers met schrijfrechten kunnen dit aanpassen)
    // STAP 1: PLAK HIER JE GOOGLE SITES LINKS
    // - Vul een volledige URL in (met https://) om een simulatie actief te maken.
    // - Laat een link leeg ("") voor "Binnenkort beschikbaar".
    // =========================================================================
    /* SIMULATIE_LINKS_START */
    const SIMULATIE_LINKS = ${linksJson};
    /* SIMULATIE_LINKS_END */

    // =========================================================================
    // STAP 2: ONDERWERPEN (alleen aanpassen als je kaarten wilt wijzigen)
    // =========================================================================
    /* TOPICS_START */
    const TOPICS = ${topicsJson};
    /* TOPICS_END */

    let currentDomain = "alle";
    let searchQuery = "";

    const cardsGrid = document.getElementById("cardsGrid");
    const emptyState = document.getElementById("emptyState");
    const searchInput = document.getElementById("searchInput");
    const activeCountEl = document.getElementById("activeCount");
    const activeCountLabelEl = document.getElementById("activeCountLabel");

    function isValidUrl(url) {
      const trimmed = (url || "").trim();
      if (!trimmed) return false;
      try {
        const parsed = new URL(trimmed);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    }

    function parseUnlockDate(val) {
      const trimmed = (val || "").trim();
      if (!trimmed) return null;
      const d = new Date(trimmed);
      return isNaN(d.getTime()) ? null : d;
    }

    function formatUnlockTime(date) {
      return new Intl.DateTimeFormat("nl-NL", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
      }).format(date);
    }

    function formatCountdown(ms) {
      const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      const pad = n => String(n).padStart(2, "0");
      if (days > 0) return days + "d " + pad(hours) + "u " + pad(minutes) + "m " + pad(seconds) + "s";
      if (hours > 0) return pad(hours) + "u " + pad(minutes) + "m " + pad(seconds) + "s";
      return pad(minutes) + "m " + pad(seconds) + "s";
    }

    function escapeHtml(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function renderCards() {
      const nowMs = Date.now();
      const activeTotal = TOPICS.filter(t => isValidUrl(SIMULATIE_LINKS[t.id])).length;
      activeCountEl.textContent = String(activeTotal);
      activeCountLabelEl.textContent = activeTotal === 1 ? "actief onderdeel" : "actieve onderdelen";

      const filtered = TOPICS.filter(t => {
        const matchesDomain = currentDomain === "alle" || t.domain === currentDomain;
        const q = searchQuery.trim().toLowerCase();
        const matchesSearch = !q ||
          t.title.toLowerCase().includes(q) ||
          t.domain.toLowerCase().includes(q) ||
          t.formula.toLowerCase().includes(q) ||
          t.summary.toLowerCase().includes(q);
        return matchesDomain && matchesSearch;
      });

      cardsGrid.innerHTML = "";
      if (filtered.length === 0) {
        emptyState.classList.remove("hidden");
        return;
      }
      emptyState.classList.add("hidden");

      filtered.forEach(topic => {
        const rawUrl = (SIMULATIE_LINKS[topic.id] || "").trim();
        const isActive = isValidUrl(rawUrl);
        const unlockDate = parseUnlockDate(topic.availableFrom);
        const isTimeLocked = Boolean(unlockDate && nowMs < unlockDate.getTime());
        const hasAssignment = Array.isArray(topic.assignment) && topic.assignment.length > 0;

        const card = document.createElement("article");
        card.className = \`bg-slate-800 rounded-xl border \${isActive ? "border-slate-700 card-hover" : "border-slate-800 opacity-70"} p-4 flex flex-col justify-between\`;
        const badgeColor = isActive
          ? "bg-blue-500/15 text-blue-300 border-blue-500/30"
          : "bg-slate-900 text-slate-400 border-slate-700";

        let footerHtml = "";
        if (!isActive) {
          footerHtml = \`<span class="w-full text-center py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-slate-500">Binnenkort beschikbaar</span>\`;
        } else if (isTimeLocked && unlockDate) {
          footerHtml = \`
            <div class="w-full space-y-1.5">
              <div class="w-full px-3 py-2 rounded-lg bg-amber-950/50 border border-amber-700/60 text-amber-200 text-xs flex items-center justify-between gap-2">
                <span class="font-semibold">Beschikbaar vanaf \${escapeHtml(formatUnlockTime(unlockDate))}</span>
                <span class="font-mono-code font-bold text-amber-300 shrink-0">\${escapeHtml(formatCountdown(unlockDate.getTime() - nowMs))}</span>
              </div>
              <button type="button" disabled class="w-full py-2 rounded-lg text-xs font-semibold bg-slate-900 text-slate-400 border border-slate-700 cursor-not-allowed">
                Nog niet beschikbaar
              </button>
            </div>
          \`;
        } else {
          footerHtml = \`
            <a href="\${escapeHtml(rawUrl)}" target="_blank" rel="noopener noreferrer" class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 transition">
              <span>\${escapeHtml(topic.buttonLabel || "Open simulatie")}</span>
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
            </a>
            \${hasAssignment ? \`<button type="button" data-assignment-id="\${escapeHtml(topic.id)}" class="assignment-btn px-3 py-2 rounded-lg text-xs font-semibold text-slate-200 bg-slate-700 hover:bg-slate-600 transition cursor-pointer">Opdracht</button>\` : ""}
          \`;
        }

        card.innerHTML = \`
          <div>
            <div class="flex items-center justify-between gap-2 mb-2.5">
              <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full border \${badgeColor}">\${escapeHtml(topic.domain)}</span>
              <span class="font-mono-code text-xs font-semibold text-blue-300 bg-slate-900 border border-slate-700 px-2 py-0.5 rounded">\${escapeHtml(topic.formula)}</span>
            </div>
            <h3 class="text-base font-extrabold text-white mb-1.5">\${escapeHtml(topic.title)}</h3>
            <p class="text-xs text-slate-300 leading-relaxed mb-3">\${escapeHtml(topic.summary)}</p>
            <div class="space-y-1 mb-4">
              \${(topic.goals || []).map(g => \`<div class="flex items-start gap-1.5 text-[11px] text-slate-400"><span class="text-blue-400 font-bold mt-0.5">✓</span><span>\${escapeHtml(g)}</span></div>\`).join("")}
            </div>
          </div>
          <div class="pt-3 border-t border-slate-700 flex items-center gap-2">
            \${footerHtml}
          </div>
        \`;
        cardsGrid.appendChild(card);
      });

      document.querySelectorAll(".assignment-btn").forEach(btn => {
        btn.addEventListener("click", () => openAssignmentModal(btn.getAttribute("data-assignment-id")));
      });
    }

    document.querySelectorAll(".filter-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".filter-btn").forEach(b => {
          b.classList.remove("bg-blue-600", "text-white");
          b.classList.add("bg-slate-800", "text-slate-300");
        });
        btn.classList.remove("bg-slate-800", "text-slate-300");
        btn.classList.add("bg-blue-600", "text-white");
        currentDomain = btn.getAttribute("data-domain");
        renderCards();
      });
    });

    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderCards();
    });

    const assignmentModal = document.getElementById("assignmentModal");
    let currentAssignmentText = "";

    function openAssignmentModal(topicId) {
      const topic = TOPICS.find(t => t.id === topicId);
      if (!topic) return;
      document.getElementById("modalTitle").textContent = topic.title;
      document.getElementById("modalBody").innerHTML = (topic.assignment || [])
        .map(line => \`<p class="p-2.5 bg-slate-950 rounded-lg border border-slate-800 leading-relaxed">\${escapeHtml(line)}</p>\`)
        .join("");
      currentAssignmentText = \`Onderzoeksopdracht — \${topic.title}\\n\\n\` + (topic.assignment || []).join("\\n\\n");
      const launchBtn = document.getElementById("modalLaunchBtn");
      const url = (SIMULATIE_LINKS[topic.id] || "").trim();
      launchBtn.setAttribute("href", isValidUrl(url) ? url : "#");
      assignmentModal.classList.remove("hidden");
    }

    document.getElementById("closeAssignmentModal").addEventListener("click", () => assignmentModal.classList.add("hidden"));
    document.getElementById("copyAssignmentBtn").addEventListener("click", (e) => {
      navigator.clipboard.writeText(currentAssignmentText).then(() => {
        const btn = e.target;
        const orig = btn.textContent;
        btn.textContent = "Gekopieerd!";
        setTimeout(() => (btn.textContent = orig), 1800);
      });
    });

    assignmentModal.addEventListener("click", (e) => {
      if (e.target === assignmentModal) assignmentModal.classList.add("hidden");
    });

    renderCards();
    setInterval(() => {
      const hasCountdown = TOPICS.some(t => {
        const d = parseUnlockDate(t.availableFrom);
        return d && Date.now() <= d.getTime() + 1500;
      });
      if (hasCountdown) renderCards();
    }, 1000);
  </script>
</body>
</html>`;
}
