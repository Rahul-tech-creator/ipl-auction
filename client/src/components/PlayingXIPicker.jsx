import { useState } from 'react';
import { Check, Clock, ShieldCheck, Sparkles, ArrowLeftRight } from 'lucide-react';
import { PlayerAvatar } from './PlayerAvatar';

export function PlayingXIPicker({ team, pitch, xiTimer, onLockXI, onAutoPick }) {
  const fullSquad = team?.fullSquad || team?.squad || [];
  const [selectedIds, setSelectedIds] = useState(() => fullSquad.slice(0, 11).map((p) => p.id));
  const [impactSubId, setImpactSubId] = useState(() => fullSquad[11]?.id || '');
  const [error, setError] = useState('');

  if (team?.xiLocked) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center">
        <ShieldCheck className="w-10 h-10 text-amber-400 mx-auto mb-3" />
        <h2 className="text-xl font-black text-white">Playing XI Locked!</h2>
        <p className="text-xs text-zinc-400 mt-1">
          Waiting for the opponent captain to finalize their Playing XI & Impact Sub...
        </p>
      </div>
    );
  }

  const togglePlayer = (id) => {
    setError('');
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 11) {
        setError('Exactly 11 players allowed in Playing XI. Uncheck someone first.');
        return prev;
      }
      if (impactSubId === id) setImpactSubId('');
      return [...prev, id];
    });
  };

  const selectedPlayers = fullSquad.filter((p) => selectedIds.includes(p.id));
  const benchPlayers = fullSquad.filter((p) => !selectedIds.includes(p.id));
  const osCount = selectedPlayers.filter((p) => p.isOverseas).length;
  const wkCount = selectedPlayers.filter((p) => p.role === 'WK').length;

  const isValid = selectedIds.length === 11 && osCount <= 4 && wkCount >= 1;

  const handleConfirm = () => {
    if (selectedIds.length !== 11) return setError('Select exactly 11 players');
    if (osCount > 4) return setError(`Max 4 Overseas allowed in Playing XI (selected ${osCount})`);
    if (wkCount < 1) return setError('Playing XI must include at least 1 Wicketkeeper (WK)');
    onLockXI({ xiIds: selectedIds, impactSubId: impactSubId || benchPlayers[0]?.id || null });
  };

  return (
    <div className="glass-card rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <div className="text-[11px] uppercase tracking-widest text-amber-400 font-black">
            Pitch: {pitch} • {team.code} Squad Selection
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white mt-0.5">
            Select Playing XI & Impact Sub
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onAutoPick}
            className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition"
          >
            <Sparkles className="w-3.5 h-3.5" /> Auto-Pick Best XI
          </button>
          <div className={`w-12 h-12 rounded-xl border-2 flex flex-col items-center justify-center ${
            xiTimer <= 5 ? 'border-red-500 bg-red-600/20 text-red-400 animate-timerPulse' : 'border-white/15 bg-zinc-950/80 text-white'
          }`}>
            <Clock className="w-2.5 h-2.5 opacity-70" />
            <span className="text-base font-black font-mono leading-none">{xiTimer}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px] mb-4">
        <span className={`px-2.5 py-1 rounded-full border font-bold ${selectedIds.length === 11 ? 'bg-amber-500/20 border-amber-400 text-amber-300' : 'bg-white/5 border-white/10 text-zinc-300'}`}>
          XI: {selectedIds.length}/11
        </span>
        <span className={`px-2.5 py-1 rounded-full border font-bold ${osCount <= 4 ? 'bg-white/5 border-white/10 text-zinc-300' : 'bg-red-600/25 border-red-500 text-red-300'}`}>
          Overseas: {osCount}/4
        </span>
        <span className={`px-2.5 py-1 rounded-full border font-bold ${wkCount >= 1 ? 'bg-white/5 border-white/10 text-zinc-300' : 'bg-red-600/25 border-red-500 text-red-300'}`}>
          WK: {wkCount} (min 1)
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
        {fullSquad.map((p) => {
          const checked = selectedIds.includes(p.id);
          const isImpact = !checked && impactSubId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => togglePlayer(p.id)}
              className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-left transition ${
                checked
                  ? 'bg-red-950/35 border-red-500 ring-1 ring-red-500/40'
                  : isImpact
                    ? 'bg-amber-500/15 border-amber-400/60'
                    : 'bg-zinc-950/60 border-white/10 hover:border-white/25'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <PlayerAvatar name={p.name} imageUrl={p.imageUrl} role={p.role} size="xs" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{p.name}</div>
                  <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 mt-0.5">
                    <span className="font-semibold text-zinc-300">{p.role}</span>
                    <span className={p.isOverseas ? 'text-red-400 font-bold' : 'text-zinc-500'}>
                      {p.isOverseas ? 'OS' : 'IND'}
                    </span>
                  </div>
                </div>
              </div>
              <div className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                checked ? 'bg-red-600 border-red-500 text-white' : 'border-white/15 bg-zinc-900'
              }`}>
                {checked && <Check className="w-3.5 h-3.5" />}
              </div>
            </button>
          );
        })}
      </div>

      {benchPlayers.length > 0 && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-2">
            <ArrowLeftRight className="w-3.5 h-3.5" /> Designate Impact Sub (From Bench)
          </div>
          <div className="flex flex-wrap gap-2">
            {benchPlayers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setImpactSubId(p.id)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
                  (impactSubId || benchPlayers[0]?.id) === p.id
                    ? 'bg-amber-500 text-zinc-950 border-amber-400'
                    : 'bg-zinc-950/70 border-white/10 text-zinc-300 hover:border-white/25'
                }`}
              >
                {p.name} ({p.role}{p.isOverseas ? ' • OS' : ''})
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="mt-3 px-3 py-2 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs font-medium">
          {error}
        </div>
      )}

      <button
        type="button"
        disabled={!isValid}
        onClick={handleConfirm}
        className="mt-5 w-full py-3.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-sm transition"
      >
        Lock Playing XI & Impact Sub
      </button>
    </div>
  );
}
