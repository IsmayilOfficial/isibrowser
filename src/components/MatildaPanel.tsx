import { useEffect, useRef, useState } from 'react';
import {
  Brain,
  Download,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  Send,
  Sliders,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type {
  MatildaChatEntry,
  MatildaMemoryItem,
  MatildaMood,
  MatildaSpeechSettings,
} from '../types/browser';
import type { QuickPromptChip } from '../utils/browserLogic';
import { MatildaMascot } from './MatildaMascot';

interface MatildaPanelProps {
  isOpen: boolean;
  mood: MatildaMood;
  isBusy: boolean;
  statusText: string;
  messages: MatildaChatEntry[];
  speechSettings: MatildaSpeechSettings;
  quickPrompts: QuickPromptChip[];
  memories: MatildaMemoryItem[];
  onAddMemory: (text: string) => void;
  onRemoveMemory: (id: string) => void;
  onExportSummaryMarkdown: (text: string) => void;
  onSendMessage: (text: string) => void;
  onStop: () => void;
  onReset: () => void;
  onConfirmDecision: (confirmId: string, approved: boolean) => void;
  onSpeakText: (text: string) => void;
  onOpenSpeechSettings: () => void;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function MatildaPanel({
  isOpen,
  mood,
  isBusy,
  statusText,
  messages,
  speechSettings,
  quickPrompts,
  memories,
  onAddMemory,
  onRemoveMemory,
  onExportSummaryMarkdown,
  onSendMessage,
  onStop,
  onReset,
  onConfirmDecision,
  onSpeakText,
  onOpenSpeechSettings,
}: MatildaPanelProps) {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memoryDraft, setMemoryDraft] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, statusText]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  if (!isOpen) return null;

  const speechRecCtor =
    typeof window !== 'undefined'
      ? (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition
      : null;

  const submitText = (raw: string) => {
    const clean = raw.trim();
    if (!clean || isBusy) return;
    setInput('');
    onSendMessage(clean);
  };

  const toggleMicrophone = () => {
    if (!speechRecCtor || !speechSettings.sttEnabled) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    try {
      const Ctor = speechRecCtor as new () => SpeechRecognitionLike;
      const recognition = new Ctor();
      recognition.lang =
        speechSettings.recognitionLang === 'auto'
          ? navigator.language || 'en-US'
          : speechSettings.recognitionLang;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          if (speechSettings.autoSubmitVoice) {
            submitText(transcript);
          } else {
            setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
          }
        }
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const subtitle =
    mood === 'thinking'
      ? 'Working on your request…'
      : mood === 'happy'
        ? 'All done!'
        : 'Ready to help you browse';

  return (
    <aside
      className="w-[340px] shrink-0 border-l border-[#2e234e] bg-[#140f24] flex flex-col"
      aria-label="Matilda AI Assistant"
      data-testid="matilda-panel"
    >
      {/* Header with Anime Mascot */}
      <div className="flex items-center gap-3 px-3.5 py-3 border-b border-[#2e234e] bg-gradient-to-b from-[#1b1332] to-[#140f24]">
        <div className="h-16 w-16 rounded-2xl border border-[#4e3885] bg-gradient-to-b from-[#33205f] to-[#170f2b] grid place-items-center shrink-0">
          <MatildaMascot mood={mood} size={58} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-[15px] font-bold text-[#f3e8ff]">Matilda</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMemoryOpen((v) => !v)}
                aria-expanded={memoryOpen}
                title="Matilda Memory"
                aria-label="Matilda Memory"
                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-1 text-[11px] cursor-pointer whitespace-nowrap ${
                  memoryOpen
                    ? 'border-purple-400 bg-purple-600/25 text-white'
                    : 'border-[#2e234e] text-[#a696ca] hover:border-purple-400/50 hover:text-white'
                }`}
              >
                <Brain className="h-3.5 w-3.5" />
                {memories.length > 0 && (
                  <span className="font-mono-tabular text-[10px]">{memories.length}</span>
                )}
              </button>
              <button
                type="button"
                onClick={onOpenSpeechSettings}
                title="Matilda Speech Settings"
                aria-label="Matilda Speech Settings"
                className="rounded-md border border-[#2e234e] p-1 text-[#a696ca] hover:border-purple-400/50 hover:text-white cursor-pointer"
              >
                <Sliders className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onReset}
                title="New chat"
                aria-label="New chat"
                className="inline-flex items-center gap-1 rounded-md border border-[#2e234e] px-2 py-1 text-[11px] text-[#a696ca] hover:border-purple-400/50 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
          </div>
          <p className="mt-0.5 text-xs text-[#a696ca]">{subtitle}</p>
        </div>
      </div>

      {/* Collapsible Matilda Memory Drawer */}
      {memoryOpen && (
        <div
          className="border-b border-[#2e234e] bg-[#100b1e] p-3 space-y-2.5"
          data-testid="matilda-memory-drawer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-purple-200">Saved Memory</span>
            <button
              type="button"
              onClick={() => setMemoryOpen(false)}
              aria-label="Close memory panel"
              className="rounded p-0.5 text-[#8e7dba] hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = memoryDraft.trim();
              if (!clean) return;
              onAddMemory(clean);
              setMemoryDraft('');
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={memoryDraft}
              onChange={(e) => setMemoryDraft(e.target.value)}
              placeholder="Add a preference or note…"
              aria-label="Add Matilda memory"
              maxLength={200}
              className="flex-1 min-w-0 rounded-lg border border-[#2e234e] bg-[#0b0814] px-2.5 py-1 text-xs text-white placeholder-[#7d6da6] outline-none focus:border-purple-500"
            />
            <button
              type="submit"
              disabled={!memoryDraft.trim()}
              aria-label="Save memory"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-purple-600 text-white hover:bg-purple-500 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
          {memories.length === 0 ? (
            <p className="text-[11px] text-[#8d7db5]">
              Nothing saved yet. Tell Matilda &ldquo;remember that…&rdquo; or add a note above.
            </p>
          ) : (
            <ul className="max-h-32 space-y-1.5 overflow-y-auto pr-0.5">
              {memories.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[#261d42] bg-[#161029] px-2.5 py-1.5 text-[11.5px] text-[#e6ddfb]"
                >
                  <span className="break-words min-w-0 flex-1">{item.text}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveMemory(item.id)}
                    aria-label={`Remove memory ${item.text}`}
                    className="rounded p-0.5 text-[#8d7db5] hover:text-rose-300 cursor-pointer shrink-0"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Live Action Status Line */}
      {statusText && (
        <div
          className="px-3 py-1.5 bg-[#221740] border-b border-[#2e234e] text-xs text-purple-200 truncate"
          role="status"
        >
          {statusText}
        </div>
      )}

      {/* Messages & Action Log */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {messages.map((entry) => {
          if (entry.kind === 'user') {
            return (
              <div
                key={entry.id}
                className="ml-auto max-w-[88%] rounded-2xl rounded-br-sm bg-gradient-to-br from-purple-700 to-fuchsia-700 px-3 py-2 text-[13px] leading-relaxed text-white whitespace-pre-wrap break-words"
              >
                {entry.text}
              </div>
            );
          }

          if (entry.kind === 'assistant') {
            return (
              <div
                key={entry.id}
                className="mr-auto max-w-[92%] rounded-2xl rounded-bl-sm border border-[#2e234e] bg-[#1c1533] px-3 py-2 text-[13px] leading-relaxed text-[#f4efff] whitespace-pre-wrap break-words"
              >
                <div>{entry.text}</div>
                <div className="mt-1.5 flex items-center gap-3">
                  {speechSettings.ttsEnabled && (
                    <button
                      type="button"
                      onClick={() => onSpeakText(entry.text)}
                      aria-label="Read reply aloud"
                      className="inline-flex items-center gap-1 text-[11px] text-[#b49fe6] hover:text-white cursor-pointer"
                    >
                      <Volume2 className="h-3 w-3" />
                      Speak
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onExportSummaryMarkdown(entry.text)}
                    aria-label="Export reply as Markdown"
                    className="inline-flex items-center gap-1 text-[11px] text-[#b49fe6] hover:text-white cursor-pointer"
                  >
                    <Download className="h-3 w-3" />
                    Export .md
                  </button>
                </div>
              </div>
            );
          }

          if (entry.kind === 'confirm' && entry.confirmId) {
            const decided = entry.confirmDecision !== null && entry.confirmDecision !== undefined;
            return (
              <div
                key={entry.id}
                className="rounded-xl border border-pink-500/60 bg-[#24193f] p-3 space-y-2"
              >
                <div className="text-xs text-pink-100 leading-relaxed">
                  Matilda asks for permission: {entry.text}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={decided}
                    onClick={() => onConfirmDecision(entry.confirmId!, true)}
                    className="flex-1 rounded-lg bg-emerald-500 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-400 disabled:opacity-45 cursor-pointer"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    disabled={decided}
                    onClick={() => onConfirmDecision(entry.confirmId!, false)}
                    className="flex-1 rounded-lg bg-rose-500 py-1.5 text-xs font-semibold text-rose-950 hover:bg-rose-400 disabled:opacity-45 cursor-pointer"
                  >
                    No
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div
              key={entry.id}
              className={`max-w-[95%] rounded-lg border px-2.5 py-1.5 text-[11.5px] break-words ${
                entry.kind === 'error'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                  : 'border-purple-500/25 bg-purple-500/10 text-purple-200'
              }`}
            >
              {entry.text}
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompt Chips */}
      {quickPrompts.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-1.5 border-t border-[#261d42] bg-[#110c20] px-2.5 py-2"
          aria-label="Quick prompts"
          data-testid="matilda-quick-prompts"
        >
          {quickPrompts.map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={isBusy}
              onClick={() => submitText(chip.prompt)}
              className="rounded-lg border border-[#322657] bg-[#1a1330] px-2.5 py-1 text-[11px] font-medium text-[#d8cbf7] hover:border-purple-400/70 hover:bg-[#231942] hover:text-white disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      {/* Chat Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitText(input);
        }}
        className="border-t border-[#2e234e] bg-[#100b1d] p-2.5 space-y-2"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submitText(input);
            }
          }}
          placeholder="Ask Matilda to browse, search, open settings…"
          aria-label="Message Matilda"
          rows={2}
          className="w-full resize-none rounded-xl border border-[#2e234e] bg-[#0b0814] px-3 py-2 text-[13px] text-white placeholder-[#7d6da6] outline-none focus:border-purple-500"
        />

        <div className="flex items-center justify-between gap-2">
          <div>
            {speechSettings.sttEnabled && Boolean(speechRecCtor) && (
              <button
                type="button"
                onClick={toggleMicrophone}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  isListening
                    ? 'border-pink-500 bg-pink-500/20 text-pink-200'
                    : 'border-[#2e234e] bg-[#18112d] text-[#c7b9e8] hover:border-purple-500/50'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="h-3.5 w-3.5" />
                    Listening…
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5" />
                    Voice
                  </>
                )}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isBusy && (
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop
              </button>
            )}
            <button
              type="submit"
              disabled={isBusy || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </div>
        </div>
      </form>
    </aside>
  );
}
