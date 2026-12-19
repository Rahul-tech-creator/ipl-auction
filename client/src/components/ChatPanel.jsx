import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';

const REACTIONS = ['🔥', '💀', '🔨', 'STEAL!', 'OVERPAY!'];

export function ChatPanel({ messages, onSendChat, onSendReaction, className = '', onClose }) {
  const [text, setText] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    onSendChat(clean);
    setText('');
  };

  return (
    <div className={`glass-card rounded-2xl flex flex-col overflow-hidden ${className}`}>
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <MessageSquare className="w-4 h-4 text-red-500" />
          <span>War Room Chat</span>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 min-h-[220px]">
        {messages.length === 0 && (
          <p className="text-xs text-zinc-500 text-center py-6">No messages yet. Drop a reaction!</p>
        )}
        {messages.map((msg) => {
          if (msg.type === 'system') {
            return (
              <div key={msg.id} className="text-center">
                <span className="inline-block text-[11px] px-2.5 py-1 rounded-full bg-white/5 text-zinc-400 border border-white/5">
                  {msg.text}
                </span>
              </div>
            );
          }
          if (msg.type === 'reaction') {
            return (
              <div key={msg.id} className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-zinc-300">{msg.senderName}</span>
                {msg.teamCode && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600/20 text-red-400 border border-red-500/30">
                    {msg.teamCode}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-bold border border-amber-500/30">
                  {msg.text}
                </span>
              </div>
            );
          }
          return (
            <div key={msg.id} className="text-xs leading-relaxed">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="font-semibold text-zinc-200">{msg.senderName}</span>
                {msg.teamCode && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/5 text-red-400 border border-white/10">
                    {msg.teamCode}
                  </span>
                )}
              </div>
              <p className="text-zinc-300 break-words bg-zinc-950/50 border border-white/5 rounded-xl px-2.5 py-1.5">
                {msg.text}
              </p>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="px-3 py-2 border-t border-white/10 flex flex-wrap gap-1.5">
        {REACTIONS.map((reaction) => (
          <button
            key={reaction}
            type="button"
            onClick={() => onSendReaction(reaction)}
            className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-zinc-950/70 hover:bg-red-600/25 text-zinc-200 hover:text-white border border-white/10 hover:border-red-500/40 transition active:scale-95"
          >
            {reaction}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="p-2.5 border-t border-white/10 flex items-center gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Trash talk or call a steal..."
          maxLength={200}
          className="flex-1 bg-zinc-950/80 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-red-500/60"
        />
        <button
          type="submit"
          className="p-2 rounded-xl bg-red-600 hover:bg-red-500 text-white transition active:scale-95"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
