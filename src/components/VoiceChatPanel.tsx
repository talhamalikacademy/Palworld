import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  HeadphoneOff,
  Headphones,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Users,
  X,
} from 'lucide-react';
import { VoiceChat, useVoiceChat } from '../services/VoiceChatService';

interface VoiceChatPanelProps {
  defaultName: string;
  onClose: () => void;
}

function randomRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `PAL-${suffix}`;
}

export function VoiceChatPanel({ defaultName, onClose }: VoiceChatPanelProps) {
  const voice = useVoiceChat();
  const [roomInput, setRoomInput] = useState(voice.roomCode || 'PALPAGOS-1');
  const [nameInput, setNameInput] = useState(
    voice.displayName && voice.displayName !== 'Explorer' ? voice.displayName : defaultName || 'Explorer'
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (voice.status === 'connected') {
      setRoomInput(voice.roomCode);
    }
  }, [voice.status, voice.roomCode]);

  const isLive = voice.status === 'connected';
  const isConnecting = voice.status === 'connecting';

  const handleJoin = () => {
    void VoiceChat.joinRoom(roomInput, nameInput);
  };

  const handleCopyInvite = async () => {
    const clean = (roomInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'PALPAGOS-1').slice(0, 24);
    const url = new URL(window.location.href);
    url.searchParams.set('voice', clean);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored in locked frames
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-950/80 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                isLive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-sky-500/20 text-sky-300'
              }`}
            >
              <Radio className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white leading-tight">
                Live Player Voice Chat
              </h2>
              <p className="text-[11px] text-slate-400">
                Real-time player-to-player audio room
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice panel"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Room & Display Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Your Name
              </span>
              <input
                type="text"
                maxLength={24}
                value={nameInput}
                disabled={isLive || isConnecting}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Explorer"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 disabled:opacity-60"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Room Code
              </span>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={24}
                  value={roomInput}
                  disabled={isLive || isConnecting}
                  onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                  placeholder="PALPAGOS-1"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-white/15 text-sm font-mono-num text-white uppercase placeholder:text-slate-500 focus:outline-none focus:border-sky-400 disabled:opacity-60"
                />
                {!isLive && !isConnecting && (
                  <button
                    type="button"
                    onClick={() => setRoomInput(randomRoomCode())}
                    title="New Room Code"
                    className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer shrink-0"
                  >
                    New
                  </button>
                )}
              </div>
            </label>
          </div>

          {voice.error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200">
              {voice.error}
            </div>
          )}

          {/* Join / Leave + Share Invite */}
          <div className="flex flex-wrap items-center gap-2">
            {!isLive ? (
              <button
                type="button"
                disabled={isConnecting}
                onClick={handleJoin}
                className="flex-1 min-w-[160px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                {isConnecting ? 'Joining Room...' : 'Join Live Voice'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => VoiceChat.leaveRoom()}
                className="flex-1 min-w-[160px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
                Leave Room
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyInvite}
              className="flex items-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-semibold text-slate-100 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Link Copied' : 'Copy Invite Link'}
            </button>
          </div>

          {/* Audio Controls */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => VoiceChat.toggleMute()}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                voice.muted
                  ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                  : 'bg-slate-950 border-white/10 hover:border-white/25 text-slate-200'
              }`}
            >
              {voice.muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-emerald-400" />}
              <span>{voice.muted ? 'Muted' : 'Mic On'}</span>
            </button>

            <button
              type="button"
              onClick={() => VoiceChat.toggleDeafen()}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                voice.deafened
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                  : 'bg-slate-950 border-white/10 hover:border-white/25 text-slate-200'
              }`}
            >
              {voice.deafened ? <HeadphoneOff className="w-4 h-4" /> : <Headphones className="w-4 h-4 text-sky-400" />}
              <span>{voice.deafened ? 'Deafened' : 'Audio On'}</span>
            </button>

            <button
              type="button"
              onClick={() => VoiceChat.setPushToTalk(!voice.pushToTalk)}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                voice.pushToTalk
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'bg-slate-950 border-white/10 hover:border-white/25 text-slate-200'
              }`}
            >
              <span>{voice.pushToTalk ? 'PTT [G]' : 'Open Mic'}</span>
            </button>
          </div>

          {isLive && voice.pushToTalk && (
            <button
              type="button"
              onMouseDown={() => VoiceChat.setPttActive(true)}
              onMouseUp={() => VoiceChat.setPttActive(false)}
              onMouseLeave={() => VoiceChat.setPttActive(false)}
              onTouchStart={() => VoiceChat.setPttActive(true)}
              onTouchEnd={() => VoiceChat.setPttActive(false)}
              className={`w-full py-2.5 rounded-xl font-semibold text-xs border cursor-pointer transition-colors ${
                voice.pttHeld
                  ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                  : 'bg-slate-800 text-slate-200 border-white/15 hover:bg-slate-700'
              }`}
            >
              Hold [G] or Hold Here to Speak
            </button>
          )}

          {/* Participants List */}
          <div className="bg-slate-950/80 border border-white/10 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300 border-b border-white/10 pb-2">
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                Players in Room ({isLive ? voice.peers.length + 1 : 0})
              </span>
              {isLive && (
                <span className="font-mono-num text-[11px] text-emerald-300">
                  {voice.roomCode}
                </span>
              )}
            </div>

            {!isLive ? (
              <p className="text-xs text-slate-400 py-2">
                Share the same Room Code or Invite Link with friends to talk live while playing together.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {/* Local User */}
                <div
                  className={`flex items-center justify-between px-3 py-2 rounded-lg border ${
                    voice.selfSpeaking
                      ? 'bg-emerald-500/15 border-emerald-400/60'
                      : 'bg-slate-900/75 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        voice.selfSpeaking ? 'bg-emerald-400' : 'bg-slate-500'
                      }`}
                    />
                    <span className="text-xs font-semibold text-white">
                      {voice.displayName} (You)
                    </span>
                  </div>
                  {voice.muted || voice.deafened || (voice.pushToTalk && !voice.pttHeld) ? (
                    <MicOff className="w-3.5 h-3.5 text-rose-400" />
                  ) : (
                    <Mic className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                </div>

                {/* Remote Human Peers */}
                {voice.peers.map((p) => (
                  <div
                    key={p.peerId}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border ${
                      p.speaking
                        ? 'bg-emerald-500/15 border-emerald-400/60'
                        : 'bg-slate-900/75 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          p.speaking ? 'bg-emerald-400' : p.connected ? 'bg-sky-400' : 'bg-amber-400'
                        }`}
                      />
                      <span className="text-xs font-medium text-slate-100">{p.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {!p.connected && (
                        <span className="text-[10px] text-amber-300">Connecting...</span>
                      )}
                      {p.muted ? (
                        <MicOff className="w-3.5 h-3.5 text-rose-400" />
                      ) : (
                        <Mic className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                    </div>
                  </div>
                ))}

                {voice.peers.length === 0 && (
                  <p className="text-[11px] text-slate-400 pt-1">
                    Waiting for another player to join room <span className="font-mono-num text-sky-300">{voice.roomCode}</span>.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
