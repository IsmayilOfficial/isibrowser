import { useEffect, useRef, useState } from 'react';
import {
  Brain,
  Check,
  Download,
  Globe,
  Mic,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Sliders,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  BrowserSettings,
  MatildaMemoryItem,
  ReaderFontSize,
  ReaderMeasure,
  ReaderTheme,
  ResponseStyle,
  SearchEngineId,
  SettingsSectionId,
  StartupBehavior,
  TabDensity,
  ThemeAccent,
} from '../types/browser';
import {
  DEFAULT_SETTINGS,
  SEARCH_ENGINES,
  buildSearchUrl,
  isValidCustomSearchTemplate,
} from '../utils/browserLogic';

interface SettingsViewProps {
  settings: BrowserSettings;
  activeSection: SettingsSectionId;
  onSectionChange: (section: SettingsSectionId) => void;
  onUpdateSettings: (next: BrowserSettings) => void;
  onResetDefaults: () => void;
  onClearHistory: () => void;
  onClearBookmarks: () => void;
  onClearMemories: () => void;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => { ok: boolean; message: string };
  memories: MatildaMemoryItem[];
  onAddMemory: (text: string) => void;
  onRemoveMemory: (id: string) => void;
  historyCount: number;
  bookmarkCount: number;
}

interface ToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ id, label, description, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-6 py-4 border-b border-[#2a2048] last:border-b-0">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-medium text-[#f4efff] cursor-pointer">
          {label}
        </label>
        <p className="mt-0.5 text-xs text-[#a696ca] leading-relaxed">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-400 ${
          checked
            ? 'bg-purple-600 border-purple-400'
            : 'bg-[#1a132e] border-[#3d2f66]'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

const SECTIONS: Array<{
  id: SettingsSectionId;
  label: string;
  subtitle: string;
  icon: typeof Search;
}> = [
  {
    id: 'search',
    label: 'Search Engine',
    subtitle: 'Default provider & queries',
    icon: Search,
  },
  {
    id: 'speech',
    label: 'Matilda & Speech',
    subtitle: 'Voice output, STT & style',
    icon: Volume2,
  },
  {
    id: 'preferences',
    label: 'Browser Preferences',
    subtitle: 'Startup, tabs & appearance',
    icon: Sliders,
  },
  {
    id: 'privacy',
    label: 'Privacy & Data',
    subtitle: 'History, bookmarks & reset',
    icon: Shield,
  },
];

export function SettingsView({
  settings,
  activeSection,
  onSectionChange,
  onUpdateSettings,
  onResetDefaults,
  onClearHistory,
  onClearBookmarks,
  onClearMemories,
  onExportBackup,
  onImportBackup,
  memories,
  onAddMemory,
  onRemoveMemory,
  historyCount,
  bookmarkCount,
}: SettingsViewProps) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isTestingVoice, setIsTestingVoice] = useState(false);
  const [speechNotice, setSpeechNotice] = useState('');
  const [confirmAction, setConfirmAction] = useState<
    null | 'history' | 'bookmarks' | 'reset'
  >(null);
  const [customUrlDraft, setCustomUrlDraft] = useState(settings.search.customEngineUrl);
  const [customUrlError, setCustomUrlError] = useState('');
  const [backupNotice, setBackupNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const [memoryDraft, setMemoryDraft] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = onImportBackup(text);
      setBackupNotice(result);
    } catch {
      setBackupNotice({ ok: false, message: 'Could not read the selected file.' });
    } finally {
      e.target.value = '';
    }
  };

  useEffect(() => {
    setCustomUrlDraft(settings.search.customEngineUrl);
  }, [settings.search.customEngineUrl]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, []);

  const updateSearch = (patch: Partial<BrowserSettings['search']>) => {
    onUpdateSettings({
      ...settings,
      search: { ...settings.search, ...patch },
    });
  };

  const updateMatilda = (patch: Partial<BrowserSettings['matilda']>) => {
    onUpdateSettings({
      ...settings,
      matilda: { ...settings.matilda, ...patch },
    });
  };

  const updatePreferences = (patch: Partial<BrowserSettings['preferences']>) => {
    onUpdateSettings({
      ...settings,
      preferences: { ...settings.preferences, ...patch },
    });
  };

  const handleCustomTemplateChange = (val: string) => {
    setCustomUrlDraft(val);
    if (!val.trim()) {
      setCustomUrlError('Enter a URL containing %s for the search term.');
      return;
    }
    if (!isValidCustomSearchTemplate(val)) {
      setCustomUrlError('Must be an http(s) URL containing "%s" (e.g. https://kagi.com/search?q=%s).');
      return;
    }
    setCustomUrlError('');
    updateSearch({ customEngineUrl: val.trim() });
  };

  const handleTestVoice = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechNotice('Speech synthesis is unavailable in this browser environment.');
      return;
    }

    if (isTestingVoice) {
      window.speechSynthesis.cancel();
      setIsTestingVoice(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      'Hi! I am Matilda, your assistant in исиBrowser. Everything is ready to browse!'
    );
    const selectedVoice = voices.find((v) => v.voiceURI === settings.matilda.voiceURI);
    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }
    utterance.rate = settings.matilda.rate;
    utterance.pitch = settings.matilda.pitch;
    utterance.volume = settings.matilda.volume;
    utterance.onend = () => setIsTestingVoice(false);
    utterance.onerror = () => {
      setIsTestingVoice(false);
      setSpeechNotice('Could not play audio preview on this device.');
    };

    setSpeechNotice('');
    setIsTestingVoice(true);
    window.speechSynthesis.speak(utterance);
  };

  const previewSearchUrl = buildSearchUrl(
    'cats playing piano',
    settings.search.defaultEngine,
    settings.search.customEngineUrl
  );

  const sttSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  return (
    <div
      className="h-full w-full overflow-y-auto bg-[#0d0919] text-[#f4efff]"
      data-testid="settings-view"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-8 lg:flex-row lg:gap-10">
        {/* Left Navigation Rail */}
        <aside className="w-full shrink-0 lg:w-64">
          <div className="mb-6">
            <h1 className="text-xl font-semibold tracking-tight text-white">Settings</h1>
            <p className="mt-1 text-xs text-[#a696ca]">
              Configure search, Matilda speech, and browser behavior.
            </p>
          </div>

          <nav aria-label="Settings sections" className="flex flex-row gap-1.5 overflow-x-auto lg:flex-col">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setConfirmAction(null);
                    onSectionChange(sec.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#231942] text-white border border-purple-500/40'
                      : 'text-[#b5a7d6] hover:bg-[#17112b] hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0 text-purple-400" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium leading-tight">{sec.label}</div>
                    <div className="hidden lg:block text-[11px] text-[#8d7db5] truncate mt-0.5">
                      {sec.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Settings Content */}
        <div className="flex-1 min-w-0">
          {activeSection === 'search' && (
            <section aria-labelledby="heading-search" className="space-y-6">
              <div>
                <h2 id="heading-search" className="text-lg font-semibold text-white">
                  Default Search Engine
                </h2>
                <p className="mt-1 text-sm text-[#a696ca]">
                  Choose which search engine handles queries typed into the address bar or New Tab search box.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {SEARCH_ENGINES.map((engine) => {
                  const selected = settings.search.defaultEngine === engine.id;
                  return (
                    <button
                      key={engine.id}
                      type="button"
                      onClick={() => updateSearch({ defaultEngine: engine.id })}
                      aria-pressed={selected}
                      className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#21173f] border-purple-500 text-white'
                          : 'bg-[#140f25] border-[#2a2048] text-[#d9cff2] hover:border-[#453573] hover:bg-[#191230]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{engine.name}</span>
                        {selected ? (
                          <Check className="h-4 w-4 text-purple-400 shrink-0" />
                        ) : (
                          <Globe className="h-3.5 w-3.5 text-[#7f6fa8] shrink-0" />
                        )}
                      </div>
                      <span className="mt-1 text-xs text-[#a696ca] leading-relaxed">
                        {engine.description}
                      </span>
                      <span className="mt-2.5 text-[11px] font-mono-tabular text-[#8d7db5]">
                        {engine.domain}
                      </span>
                    </button>
                  );
                })}

                {/* Custom Engine Option */}
                <button
                  type="button"
                  onClick={() => updateSearch({ defaultEngine: 'custom' })}
                  aria-pressed={settings.search.defaultEngine === 'custom'}
                  className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors cursor-pointer sm:col-span-2 ${
                    settings.search.defaultEngine === 'custom'
                      ? 'bg-[#21173f] border-purple-500 text-white'
                      : 'bg-[#140f25] border-[#2a2048] text-[#d9cff2] hover:border-[#453573] hover:bg-[#191230]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-semibold">
                      Custom Search Engine ({settings.search.customEngineName})
                    </span>
                    {settings.search.defaultEngine === 'custom' && (
                      <Check className="h-4 w-4 text-purple-400 shrink-0" />
                    )}
                  </div>
                  <span className="mt-1 text-xs text-[#a696ca]">
                    Use any search provider URL with %s where your query belongs.
                  </span>
                </button>
              </div>

              {settings.search.defaultEngine === 'custom' && (
                <div className="rounded-xl border border-[#2e234e] bg-[#140f25] p-5 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="custom-engine-name"
                        className="block text-xs font-medium text-[#d6cbef] mb-1.5"
                      >
                        Engine Display Name
                      </label>
                      <input
                        id="custom-engine-name"
                        type="text"
                        value={settings.search.customEngineName}
                        onChange={(e) => updateSearch({ customEngineName: e.target.value })}
                        placeholder="My Search Engine"
                        className="w-full rounded-lg border border-[#342859] bg-[#0b0814] px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="custom-engine-url"
                        className="block text-xs font-medium text-[#d6cbef] mb-1.5"
                      >
                        Search URL Template (%s = query)
                      </label>
                      <input
                        id="custom-engine-url"
                        type="text"
                        value={customUrlDraft}
                        onChange={(e) => handleCustomTemplateChange(e.target.value)}
                        placeholder="https://example.com/search?q=%s"
                        className="w-full rounded-lg border border-[#342859] bg-[#0b0814] px-3 py-2 text-sm font-mono-tabular text-white outline-none focus:border-purple-500"
                      />
                      {customUrlError && (
                        <p className="mt-1.5 text-xs text-rose-400">{customUrlError}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-[#2a2048] bg-[#140f25] px-5 py-4">
                <div className="text-xs font-medium text-[#a696ca]">Live Address Bar Preview</div>
                <div className="mt-1.5 truncate font-mono-tabular text-xs text-purple-300">
                  {previewSearchUrl}
                </div>
              </div>

              <div className="rounded-xl border border-[#2a2048] bg-[#140f25] px-5">
                <ToggleRow
                  id="toggle-search-newtab"
                  label="Open address bar searches in a new tab"
                  description="Keep your current page open whenever you search from the toolbar."
                  checked={settings.search.openSearchInNewTab}
                  onChange={(val) => updateSearch({ openSearchInNewTab: val })}
                />
                <ToggleRow
                  id="toggle-search-suggestions"
                  label="Show quick engine switcher on New Tab"
                  description="Display one-click engine pills below the New Tab search box."
                  checked={settings.search.showSearchSuggestions}
                  onChange={(val) => updateSearch({ showSearchSuggestions: val })}
                />
              </div>
            </section>
          )}

          {activeSection === 'speech' && (
            <section aria-labelledby="heading-speech" className="space-y-6">
              <div>
                <h2 id="heading-speech" className="text-lg font-semibold text-white">
                  Matilda Speech &amp; Assistant Settings
                </h2>
                <p className="mt-1 text-sm text-[#a696ca]">
                  Customize how Matilda speaks responses aloud, listens to voice commands, and confirms sensitive actions.
                </p>
              </div>

              {/* Text-to-Speech Configuration */}
              <div className="rounded-xl border border-[#2a2048] bg-[#140f25] p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2a2048] pb-4">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Text-to-Speech Voice</h3>
                    <p className="text-xs text-[#a696ca] mt-0.5">
                      Configure Matilda&apos;s spoken voice, speed, pitch, and playback volume.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleTestVoice}
                    disabled={!settings.matilda.ttsEnabled}
                    className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-purple-500 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isTestingVoice ? (
                      <>
                        <VolumeX className="h-3.5 w-3.5" />
                        Stop Preview
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        Test Matilda&apos;s Voice
                      </>
                    )}
                  </button>
                </div>

                {speechNotice && (
                  <p className="text-xs text-amber-300" role="status">
                    {speechNotice}
                  </p>
                )}

                <div className="px-1">
                  <ToggleRow
                    id="toggle-tts-enabled"
                    label="Enable Matilda voice output"
                    description="Show audio playback buttons on Matilda's chat messages."
                    checked={settings.matilda.ttsEnabled}
                    onChange={(val) => updateMatilda({ ttsEnabled: val })}
                  />
                  <ToggleRow
                    id="toggle-auto-speak"
                    label="Auto-speak Matilda's replies"
                    description="Automatically read Matilda's response aloud as soon as she finishes a task."
                    checked={settings.matilda.autoSpeakReplies}
                    onChange={(val) => updateMatilda({ autoSpeakReplies: val })}
                  />
                </div>

                <div className="grid grid-cols-1 gap-5 pt-2 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="matilda-voice-select"
                      className="block text-xs font-medium text-[#d6cbef] mb-1.5"
                    >
                      System Voice
                    </label>
                    <select
                      id="matilda-voice-select"
                      value={settings.matilda.voiceURI}
                      onChange={(e) => updateMatilda({ voiceURI: e.target.value })}
                      disabled={!settings.matilda.ttsEnabled}
                      className="w-full rounded-lg border border-[#342859] bg-[#0b0814] px-3 py-2 text-sm text-white outline-none focus:border-purple-500 disabled:opacity-45"
                    >
                      <option value="">System Default Voice</option>
                      {voices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <label htmlFor="speech-rate" className="font-medium text-[#d6cbef]">
                        Speech Rate
                      </label>
                      <span className="font-mono-tabular text-purple-300">
                        {settings.matilda.rate.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      id="speech-rate"
                      type="range"
                      min="0.6"
                      max="1.8"
                      step="0.05"
                      value={settings.matilda.rate}
                      onChange={(e) => updateMatilda({ rate: Number(e.target.value) })}
                      disabled={!settings.matilda.ttsEnabled}
                      className="w-full accent-purple-500 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <label htmlFor="speech-pitch" className="font-medium text-[#d6cbef]">
                        Voice Pitch
                      </label>
                      <span className="font-mono-tabular text-purple-300">
                        {settings.matilda.pitch.toFixed(2)}
                      </span>
                    </div>
                    <input
                      id="speech-pitch"
                      type="range"
                      min="0.7"
                      max="1.5"
                      step="0.05"
                      value={settings.matilda.pitch}
                      onChange={(e) => updateMatilda({ pitch: Number(e.target.value) })}
                      disabled={!settings.matilda.ttsEnabled}
                      className="w-full accent-purple-500 cursor-pointer"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <label htmlFor="speech-volume" className="font-medium text-[#d6cbef]">
                        Voice Volume
                      </label>
                      <span className="font-mono-tabular text-purple-300">
                        {Math.round(settings.matilda.volume * 100)}%
                      </span>
                    </div>
                    <input
                      id="speech-volume"
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={settings.matilda.volume}
                      onChange={(e) => updateMatilda({ volume: Number(e.target.value) })}
                      disabled={!settings.matilda.ttsEnabled}
                      className="w-full accent-purple-500 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Speech Recognition (Voice Commands) */}
              <div className="rounded-xl border border-[#2a2048] bg-[#140f25] p-5 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <Mic className="h-4 w-4 text-pink-400" />
                    <h3 className="text-sm font-semibold text-white">Voice Commands (Speech Recognition)</h3>
                  </div>
                  <span className="text-xs text-[#a696ca]">
                    {sttSupported ? 'Supported in this browser' : 'Unavailable in current runtime'}
                  </span>
                </div>

                <div>
                  <ToggleRow
                    id="toggle-stt-enabled"
                    label="Enable microphone button in Matilda chat"
                    description="Dictate browser commands hands-free using speech recognition."
                    checked={settings.matilda.sttEnabled}
                    onChange={(val) => updateMatilda({ sttEnabled: val })}
                  />
                  <ToggleRow
                    id="toggle-auto-submit-voice"
                    label="Auto-send after speaking"
                    description="Immediately send your spoken command to Matilda when speech recognition finishes."
                    checked={settings.matilda.autoSubmitVoice}
                    onChange={(val) => updateMatilda({ autoSubmitVoice: val })}
                  />
                </div>

                <div>
                  <label
                    htmlFor="recognition-lang"
                    className="block text-xs font-medium text-[#d6cbef] mb-1.5"
                  >
                    Recognition Language
                  </label>
                  <select
                    id="recognition-lang"
                    value={settings.matilda.recognitionLang}
                    onChange={(e) => updateMatilda({ recognitionLang: e.target.value })}
                    disabled={!settings.matilda.sttEnabled}
                    className="w-full rounded-lg border border-[#342859] bg-[#0b0814] px-3 py-2 text-sm text-white outline-none focus:border-purple-500 disabled:opacity-45"
                  >
                    <option value="auto">Auto (Browser Language)</option>
                    <option value="en-US">English (en-US)</option>
                    <option value="ru-RU">Russian (ru-RU)</option>
                    <option value="tr-TR">Turkish (tr-TR)</option>
                    <option value="es-ES">Spanish (es-ES)</option>
                    <option value="de-DE">German (de-DE)</option>
                    <option value="ja-JP">Japanese (ja-JP)</option>
                  </select>
                </div>
              </div>

              {/* Assistant Response & Safety */}
              <div className="rounded-xl border border-[#2a2048] bg-[#140f25] p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">Assistant Behavior</h3>
                  <p className="text-xs text-[#a696ca] mt-0.5">
                    Control reply verbosity and safety confirmation prompts.
                  </p>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#d6cbef] mb-2">
                    Reply Length
                  </span>
                  <div className="inline-flex rounded-lg border border-[#2e234e] bg-[#0b0814] p-1">
                    {(['concise', 'balanced', 'detailed'] as ResponseStyle[]).map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => updateMatilda({ responseStyle: style })}
                        aria-pressed={settings.matilda.responseStyle === style}
                        className={`rounded-md px-3.5 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                          settings.matilda.responseStyle === style
                            ? 'bg-purple-600 text-white'
                            : 'text-[#a696ca] hover:text-white'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>

                <ToggleRow
                  id="toggle-confirm-sensitive"
                  label="Ask confirmation before sensitive actions"
                  description="Require Yes/No approval in chat before logins, purchases, deletions, or sending messages."
                  checked={settings.matilda.confirmSensitiveActions}
                  onChange={(val) => updateMatilda({ confirmSensitiveActions: val })}
                />
              </div>

              {/* Matilda Memory */}
              <div className="rounded-xl border border-[#2a2048] bg-[#140f25] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Brain className="h-4 w-4 text-purple-400" />
                    <div>
                      <h3 className="text-sm font-semibold text-white">Matilda Memory</h3>
                      <p className="text-xs text-[#a696ca] mt-0.5">
                        Short preferences and facts saved locally so Matilda remembers them across chats.
                      </p>
                    </div>
                  </div>
                  {memories.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearMemories}
                      className="rounded-lg border border-[#3d2e66] bg-[#1b1431] px-3 py-1.5 text-xs text-[#e9dfff] hover:border-rose-400/60 hover:text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Clear All
                    </button>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const clean = memoryDraft.trim();
                    if (!clean) return;
                    onAddMemory(clean);
                    setMemoryDraft('');
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={memoryDraft}
                    onChange={(e) => setMemoryDraft(e.target.value)}
                    placeholder="e.g. Prefer bullet-point summaries in English"
                    aria-label="New Matilda memory"
                    maxLength={200}
                    className="flex-1 min-w-0 rounded-lg border border-[#342859] bg-[#0b0814] px-3 py-2 text-sm text-white placeholder-[#7d6da6] outline-none focus:border-purple-500"
                  />
                  <button
                    type="submit"
                    disabled={!memoryDraft.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-purple-500 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </form>

                {memories.length === 0 ? (
                  <p className="text-xs text-[#8d7db5]">
                    No saved memories yet. Ask Matilda to remember a preference or add one here.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {memories.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-[#2a2048] bg-[#100b1d] px-3.5 py-2 text-xs text-[#ece4ff]"
                      >
                        <span className="break-words min-w-0 flex-1">{item.text}</span>
                        <button
                          type="button"
                          onClick={() => onRemoveMemory(item.id)}
                          aria-label={`Delete memory ${item.text}`}
                          className="rounded p-1 text-[#8d7db5] hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer shrink-0"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}

          {activeSection === 'preferences' && (
            <section aria-labelledby="heading-preferences" className="space-y-6">
              <div>
                <h2 id="heading-preferences" className="text-lg font-semibold text-white">
                  Browser Preferences
                </h2>
                <p className="mt-1 text-sm text-[#a696ca]">
                  Configure startup behavior, homepage toolbar controls, tab layout, and accent theme.
                </p>
              </div>

              {/* Startup & Homepage */}
              <div className="rounded-xl border border-[#2a2048] bg-[#140f25] p-5 space-y-4">
                <h3 className="text-sm font-semibold text-white">On Startup &amp; Home</h3>

                <div className="space-y-2.5">
                  {(
                    [
                      {
                        value: 'newtab',
                        title: 'Open the New Tab page',
                        desc: 'Start cleanly with quick links and search.',
                      },
                      {
                        value: 'restore',
                        title: 'Continue where I left off',
                        desc: 'Restore previously open tabs when opening исиBrowser.',
                      },
                      {
                        value: 'specific',
                        title: 'Open a specific page',
                        desc: 'Launch directly into a chosen URL.',
                      },
                    ] as Array<{ value: StartupBehavior; title: string; desc: string }>
                  ).map((opt) => (
                    <label
                      key={opt.value}
                      className="flex items-start gap-3 rounded-lg border border-[#2a2048] bg-[#100b1d] p-3 cursor-pointer hover:border-[#41326b]"
                    >
                      <input
                        type="radio"
                        name="startupBehavior"
                        value={opt.value}
                        checked={settings.preferences.startupBehavior === opt.value}
                        onChange={() => updatePreferences({ startupBehavior: opt.value })}
                        className="mt-0.5 accent-purple-500"
                      />
                      <div>
                        <div className="text-sm font-medium text-white">{opt.title}</div>
                        <div className="text-xs text-[#a696ca]">{opt.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>

                {settings.preferences.startupBehavior === 'specific' && (
                  <div>
                    <label
                      htmlFor="startup-url-input"
                      className="block text-xs font-medium text-[#d6cbef] mb-1.5"
                    >
                      Startup Page URL
                    </label>
                    <input
                      id="startup-url-input"
                      type="url"
                      value={settings.preferences.startupUrl}
                      onChange={(e) => updatePreferences({ startupUrl: e.target.value })}
                      placeholder="https://en.wikipedia.org"
                      className="w-full rounded-lg border border-[#342859] bg-[#0b0814] px-3 py-2 text-sm font-mono-tabular text-white outline-none focus:border-purple-500"
                    />
                  </div>
                )}

                <ToggleRow
                  id="toggle-home-btn"
                  label="Show Home button in toolbar"
                  description="Add a quick Home button next to Reload for jumping to your home page."
                  checked={settings.preferences.showHomeButton}
                  onChange={(val) => updatePreferences({ showHomeButton: val })}
                />

                {settings.preferences.showHomeButton && (
                  <div>
                    <label
                      htmlFor="home-url-input"
                      className="block text-xs font-medium text-[#d6cbef] mb-1.5"
                    >
                      Home Button Destination
                    </label>
                    <input
                      id="home-url-input"
                      type="text"
                      value={settings.preferences.homeUrl}
                      onChange={(e) => updatePreferences({ homeUrl: e.target.value })}
                      placeholder="isi://newtab or https://duckduckgo.com"
                      className="w-full rounded-lg border border-[#342859] bg-[#0b0814] px-3 py-2 text-sm font-mono-tabular text-white outline-none focus:border-purple-500"
                    />
                  </div>
                )}
              </div>

              {/* Appearance & Tabs */}
              <div className="rounded-xl border border-[#2a2048] bg-[#140f25] p-5 space-y-4">
                <h3 className="text-sm font-semibold text-white">Appearance &amp; Tabs</h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <span className="block text-xs font-medium text-[#d6cbef] mb-2">
                      Purple Accent Palette
                    </span>
                    <div className="inline-flex rounded-lg border border-[#2e234e] bg-[#0b0814] p-1">
                      {(
                        [
                          { id: 'royal', label: 'Royal Violet' },
                          { id: 'plum', label: 'Midnight Plum' },
                          { id: 'berry', label: 'Berry Orchid' },
                        ] as Array<{ id: ThemeAccent; label: string }>
                      ).map((accent) => (
                        <button
                          key={accent.id}
                          type="button"
                          onClick={() => updatePreferences({ themeAccent: accent.id })}
                          aria-pressed={settings.preferences.themeAccent === accent.id}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            settings.preferences.themeAccent === accent.id
                              ? 'bg-purple-600 text-white'
                              : 'text-[#a696ca] hover:text-white'
                          }`}
                        >
                          {accent.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[#d6cbef] mb-2">
                      Tab Strip Density
                    </span>
                    <div className="inline-flex rounded-lg border border-[#2e234e] bg-[#0b0814] p-1">
                      {(['standard', 'compact'] as TabDensity[]).map((density) => (
                        <button
                          key={density}
                          type="button"
                          onClick={() => updatePreferences({ tabDensity: density })}
                          aria-pressed={settings.preferences.tabDensity === density}
                          className={`rounded-md px-3.5 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                            settings.preferences.tabDensity === density
                              ? 'bg-purple-600 text-white'
                              : 'text-[#a696ca] hover:text-white'
                          }`}
                        >
                          {density}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <ToggleRow
                  id="toggle-links-newtab"
                  label="Open bookmarks and page links in a new tab"
                  description="Prevent replacing your current tab when clicking saved bookmarks or external links."
                  checked={settings.preferences.openLinksInNewTab}
                  onChange={(val) => updatePreferences({ openLinksInNewTab: val })}
                />

                <ToggleRow
                  id="toggle-quick-links"
                  label="Show quick links on New Tab page"
                  description="Display curated shortcuts for DuckDuckGo, YouTube, Google, GitHub, and Wikipedia."
                  checked={settings.preferences.showQuickLinksOnNewTab}
                  onChange={(val) => updatePreferences({ showQuickLinksOnNewTab: val })}
                />
              </div>

              {/* Reader Typography Defaults */}
              <div className="rounded-xl border border-[#2a2048] bg-[#140f25] p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">Reader Typography Defaults</h3>
                  <p className="text-xs text-[#a696ca] mt-0.5">
                    Set the default reading theme, font size, and column width used when reading web articles.
                  </p>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#d6cbef] mb-2">
                    Default Reading Theme
                  </span>
                  <div className="inline-flex rounded-lg border border-[#2e234e] bg-[#0b0814] p-1">
                    {(
                      [
                        { id: 'violet', label: 'Dark Violet' },
                        { id: 'sepia', label: 'Sepia' },
                        { id: 'light', label: 'Soft Light' },
                      ] as Array<{ id: ReaderTheme; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updatePreferences({ readerTheme: opt.id })}
                        aria-pressed={settings.preferences.readerTheme === opt.id}
                        className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          settings.preferences.readerTheme === opt.id
                            ? 'bg-purple-600 text-white'
                            : 'text-[#a696ca] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <span className="block text-xs font-medium text-[#d6cbef] mb-2">
                      Default Reader Font Size
                    </span>
                    <div className="inline-flex rounded-lg border border-[#2e234e] bg-[#0b0814] p-1">
                      {(
                        [
                          { id: 'sm', label: 'Small' },
                          { id: 'md', label: 'Medium' },
                          { id: 'lg', label: 'Large' },
                          { id: 'xl', label: 'XL' },
                        ] as Array<{ id: ReaderFontSize; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updatePreferences({ readerFontSize: opt.id })}
                          aria-pressed={settings.preferences.readerFontSize === opt.id}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            settings.preferences.readerFontSize === opt.id
                              ? 'bg-purple-600 text-white'
                              : 'text-[#a696ca] hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[#d6cbef] mb-2">
                      Default Reading Width
                    </span>
                    <div className="inline-flex rounded-lg border border-[#2e234e] bg-[#0b0814] p-1">
                      {(
                        [
                          { id: 'narrow', label: 'Narrow' },
                          { id: 'normal', label: 'Normal' },
                          { id: 'wide', label: 'Wide' },
                        ] as Array<{ id: ReaderMeasure; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updatePreferences({ readerMeasure: opt.id })}
                          aria-pressed={settings.preferences.readerMeasure === opt.id}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            settings.preferences.readerMeasure === opt.id
                              ? 'bg-purple-600 text-white'
                              : 'text-[#a696ca] hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeSection === 'privacy' && (
            <section aria-labelledby="heading-privacy" className="space-y-6">
              <div>
                <h2 id="heading-privacy" className="text-lg font-semibold text-white">
                  Privacy &amp; Browsing Data
                </h2>
                <p className="mt-1 text-sm text-[#a696ca]">
                  Control history recording, tracker filtering, and local storage cleanup.
                </p>
              </div>

              <div className="rounded-xl border border-[#2a2048] bg-[#140f25] px-5">
                <ToggleRow
                  id="toggle-save-history"
                  label="Save browsing history"
                  description="Record visited URLs locally so you can revisit them from the Library drawer."
                  checked={settings.preferences.saveHistory}
                  onChange={(val) => updatePreferences({ saveHistory: val })}
                />
                <ToggleRow
                  id="toggle-block-trackers"
                  label="Strip tracking parameters from URLs"
                  description="Automatically strip common utm_* and click-tracking query parameters when navigating."
                  checked={settings.preferences.blockTrackers}
                  onChange={(val) => updatePreferences({ blockTrackers: val })}
                />
              </div>

              {/* Backup & Restore (JSON) */}
              <div className="rounded-xl border border-[#2a2048] bg-[#140f25] p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">Backup &amp; Restore (JSON)</h3>
                  <p className="text-xs text-[#a696ca] mt-0.5">
                    Export your settings, bookmarks, browsing history, and Matilda memories to a local JSON file, or restore a previous backup.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onExportBackup();
                      setBackupNotice({ ok: true, message: 'Backup JSON download started.' });
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-purple-500 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Backup (.json)
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportFile}
                    className="hidden"
                    aria-label="Import backup JSON file"
                    data-testid="backup-file-input"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#3d2e66] bg-[#1b1431] px-3.5 py-2 text-xs font-medium text-[#e9dfff] hover:border-purple-400 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import Backup (.json)
                  </button>
                </div>

                {backupNotice && (
                  <p
                    role="status"
                    className={`text-xs ${
                      backupNotice.ok ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {backupNotice.message}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-[#2a2048] bg-[#140f25] p-5 space-y-4">
                <h3 className="text-sm font-semibold text-white">Manage Local Data</h3>

                <div className="flex flex-wrap items-center justify-between gap-4 py-2 border-b border-[#2a2048]">
                  <div>
                    <div className="text-sm font-medium text-white">Browsing History</div>
                    <div className="text-xs text-[#a696ca] font-mono-tabular">
                      {historyCount} saved entries
                    </div>
                  </div>
                  {confirmAction === 'history' ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClearHistory();
                          setConfirmAction(null);
                        }}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 cursor-pointer"
                      >
                        Confirm Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="rounded-lg border border-[#3a2d61] px-3 py-1.5 text-xs text-[#c7b9e8] hover:bg-[#1e1635] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('history')}
                      disabled={historyCount === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#3d2e66] bg-[#1b1431] px-3.5 py-2 text-xs font-medium text-[#e9dfff] hover:border-rose-400/60 hover:text-rose-200 disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear History
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 py-2 border-b border-[#2a2048]">
                  <div>
                    <div className="text-sm font-medium text-white">Saved Bookmarks</div>
                    <div className="text-xs text-[#a696ca] font-mono-tabular">
                      {bookmarkCount} saved bookmarks
                    </div>
                  </div>
                  {confirmAction === 'bookmarks' ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClearBookmarks();
                          setConfirmAction(null);
                        }}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 cursor-pointer"
                      >
                        Confirm Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="rounded-lg border border-[#3a2d61] px-3 py-1.5 text-xs text-[#c7b9e8] hover:bg-[#1e1635] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('bookmarks')}
                      disabled={bookmarkCount === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#3d2e66] bg-[#1b1431] px-3.5 py-2 text-xs font-medium text-[#e9dfff] hover:border-rose-400/60 hover:text-rose-200 disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear Bookmarks
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <div>
                    <div className="text-sm font-medium text-white">Reset All Settings</div>
                    <div className="text-xs text-[#a696ca]">
                      Restore {DEFAULT_SETTINGS.search.defaultEngine} search, speech defaults, and preferences.
                    </div>
                  </div>
                  {confirmAction === 'reset' ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResetDefaults();
                          setConfirmAction(null);
                        }}
                        className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-purple-500 cursor-pointer"
                      >
                        Confirm Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="rounded-lg border border-[#3a2d61] px-3 py-1.5 text-xs text-[#c7b9e8] hover:bg-[#1e1635] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('reset')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#3d2e66] bg-[#1b1431] px-3.5 py-2 text-xs font-medium text-[#e9dfff] hover:border-purple-400 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Defaults
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
