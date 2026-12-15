import { useEffect, useState } from 'react';

export interface VoicePeerInfo {
  peerId: string;
  name: string;
  muted: boolean;
  speaking: boolean;
  connected: boolean;
}

export interface VoiceChatSnapshot {
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  roomCode: string;
  displayName: string;
  myPeerId: string | null;
  muted: boolean;
  deafened: boolean;
  pushToTalk: boolean;
  pttHeld: boolean;
  selfSpeaking: boolean;
  peers: VoicePeerInfo[];
  error: string | null;
}

interface RemotePeerEntry {
  peerId: string;
  name: string;
  muted: boolean;
  speaking: boolean;
  connected: boolean;
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  stream: MediaStream | null;
  analyser: AnalyserNode | null;
  analyserData: Uint8Array<ArrayBuffer> | null;
  sourceNode: MediaStreamAudioSourceNode | null;
  pendingIce: RTCIceCandidateInit[];
  makingOffer: boolean;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function sanitizeRoomCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  return (cleaned || 'PALPAGOS-1').slice(0, 24);
}

function getInitialRoomFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const voiceParam = params.get('voice');
    if (voiceParam) return sanitizeRoomCode(voiceParam);
  } catch {
    // Ignore URL errors
  }
  return 'PALPAGOS-1';
}

function computeRms(analyser: AnalyserNode, buf: Uint8Array<ArrayBuffer>): number {
  analyser.getByteTimeDomainData(buf);
  let sum = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = (buf[i] - 128) / 128;
    sum += v * v;
  }
  return Math.sqrt(sum / buf.length);
}

class VoiceChatManager {
  private ws: WebSocket | null = null;
  private localStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private selfAnalyser: AnalyserNode | null = null;
  private selfData: Uint8Array<ArrayBuffer> | null = null;
  private selfSource: MediaStreamAudioSourceNode | null = null;
  private vadTimer: number | null = null;
  private remotePeers = new Map<string, RemotePeerEntry>();
  private listeners = new Set<() => void>();

  private state: VoiceChatSnapshot = {
    status: 'disconnected',
    roomCode: getInitialRoomFromUrl(),
    displayName: 'Explorer',
    myPeerId: null,
    muted: false,
    deafened: false,
    pushToTalk: false,
    pttHeld: false,
    selfSpeaking: false,
    peers: [],
    error: null,
  };

  public getSnapshot(): VoiceChatSnapshot {
    return this.state;
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    const peers: VoicePeerInfo[] = [];
    for (const p of this.remotePeers.values()) {
      peers.push({
        peerId: p.peerId,
        name: p.name,
        muted: p.muted,
        speaking: p.speaking,
        connected: p.connected,
      });
    }
    this.state = { ...this.state, peers };
    for (const fn of this.listeners) fn();
  }

  private isMicSending(): boolean {
    if (this.state.deafened || this.state.muted) return false;
    if (this.state.pushToTalk && !this.state.pttHeld) return false;
    return true;
  }

  private applyMicTrackEnabled() {
    const send = this.isMicSending();
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = send;
      }
    }
    this.sendSignal({ type: 'voice:state', muted: !send });
  }

  private sendSignal(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public async joinRoom(roomCodeInput: string, displayNameInput: string): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.state = {
        ...this.state,
        status: 'error',
        error: 'Microphone is not supported in this browser.',
      };
      this.emit();
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.state = {
        ...this.state,
        status: 'error',
        error: 'You are offline. Voice chat needs an internet connection, while gameplay continues offline.',
      };
      this.emit();
      return;
    }

    const roomCode = sanitizeRoomCode(roomCodeInput);
    const displayName = (displayNameInput || 'Explorer').trim().slice(0, 24) || 'Explorer';

    this.leaveRoom(false);
    this.state = {
      ...this.state,
      status: 'connecting',
      roomCode,
      displayName,
      error: null,
      myPeerId: null,
      selfSpeaking: false,
    };
    this.emit();

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
    } catch {
      this.state = {
        ...this.state,
        status: 'error',
        error: 'Microphone permission was denied. Allow mic access to talk with friends.',
      };
      this.emit();
      return;
    }

    this.localStream = stream;
    this.applyMicTrackEnabled();
    this.setupSelfAnalyser(stream);

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/voice`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      this.sendSignal({
        type: 'voice:join',
        room: roomCode,
        name: displayName,
        muted: !this.isMicSending(),
      });
    };

    ws.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
      } catch {
        return;
      }
      this.handleSignalingMessage(msg);
    };

    ws.onerror = () => {
      if (this.ws === ws) {
        this.state = {
          ...this.state,
          status: 'error',
          error: 'Could not reach the live voice server.',
        };
        this.emit();
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        const hadError = this.state.status === 'error';
        this.cleanupConnections();
        this.state = {
          ...this.state,
          status: hadError ? 'error' : 'disconnected',
          myPeerId: null,
          selfSpeaking: false,
        };
        this.emit();
      }
    };
  }

  public leaveRoom(emitUpdate = true) {
    if (this.ws) {
      try {
        this.sendSignal({ type: 'voice:leave' });
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    this.cleanupConnections();
    this.state = {
      ...this.state,
      status: 'disconnected',
      myPeerId: null,
      pttHeld: false,
      selfSpeaking: false,
      error: null,
    };
    if (emitUpdate) this.emit();
  }

  public toggleMute() {
    this.state = { ...this.state, muted: !this.state.muted };
    this.applyMicTrackEnabled();
    this.emit();
  }

  public toggleDeafen() {
    const nextDeafened = !this.state.deafened;
    this.state = { ...this.state, deafened: nextDeafened };
    for (const p of this.remotePeers.values()) {
      p.audioEl.muted = nextDeafened;
    }
    this.applyMicTrackEnabled();
    this.emit();
  }

  public setPushToTalk(enabled: boolean) {
    this.state = { ...this.state, pushToTalk: enabled, pttHeld: false };
    this.applyMicTrackEnabled();
    this.emit();
  }

  public setPttActive(held: boolean) {
    if (!this.state.pushToTalk || this.state.pttHeld === held) return;
    this.state = { ...this.state, pttHeld: held };
    this.applyMicTrackEnabled();
    this.emit();
  }

  public setRoomAndName(roomCode: string, displayName: string) {
    this.state = {
      ...this.state,
      roomCode: sanitizeRoomCode(roomCode),
      displayName: displayName.slice(0, 24),
    };
    this.emit();
  }

  private setupSelfAnalyser(stream: MediaStream) {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!this.audioCtx || this.audioCtx.state === 'closed') {
        this.audioCtx = new Ctx();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      this.selfSource = this.audioCtx.createMediaStreamSource(stream);
      this.selfAnalyser = this.audioCtx.createAnalyser();
      this.selfAnalyser.fftSize = 256;
      this.selfSource.connect(this.selfAnalyser);
      this.selfData = new Uint8Array(new ArrayBuffer(this.selfAnalyser.frequencyBinCount));
    } catch {
      // Ignore audio analyser failures
    }

    if (this.vadTimer !== null) window.clearInterval(this.vadTimer);
    this.vadTimer = window.setInterval(() => {
      let changed = false;

      if (this.selfAnalyser && this.selfData) {
        const active = this.isMicSending() && computeRms(this.selfAnalyser, this.selfData) > 0.032;
        if (active !== this.state.selfSpeaking) {
          this.state = { ...this.state, selfSpeaking: active };
          changed = true;
        }
      }

      for (const peer of this.remotePeers.values()) {
        if (peer.analyser && peer.analyserData) {
          const spk = !peer.muted && !this.state.deafened && computeRms(peer.analyser, peer.analyserData) > 0.03;
          if (spk !== peer.speaking) {
            peer.speaking = spk;
            changed = true;
          }
        }
      }

      if (changed) this.emit();
    }, 90);
  }

  private cleanupConnections() {
    if (this.vadTimer !== null) {
      window.clearInterval(this.vadTimer);
      this.vadTimer = null;
    }
    try {
      this.selfSource?.disconnect();
    } catch {
      // Ignore
    }
    this.selfSource = null;
    this.selfAnalyser = null;
    this.selfData = null;

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }

    for (const peerId of Array.from(this.remotePeers.keys())) {
      this.destroyPeer(peerId);
    }
  }

  private destroyPeer(peerId: string) {
    const entry = this.remotePeers.get(peerId);
    if (!entry) return;
    try {
      entry.sourceNode?.disconnect();
    } catch {
      // Ignore
    }
    entry.audioEl.pause();
    entry.audioEl.srcObject = null;
    entry.pc.onicecandidate = null;
    entry.pc.ontrack = null;
    entry.pc.onconnectionstatechange = null;
    entry.pc.close();
    this.remotePeers.delete(peerId);
  }

  private async handleSignalingMessage(msg: Record<string, unknown>) {
    const type = String(msg.type || '');
    if (type === 'voice:error') {
      this.state = {
        ...this.state,
        status: 'error',
        error: String(msg.message || 'Voice room error'),
      };
      this.emit();
      return;
    }

    if (type === 'voice:joined') {
      this.state = {
        ...this.state,
        status: 'connected',
        myPeerId: String(msg.peerId || ''),
        roomCode: String(msg.room || this.state.roomCode),
        error: null,
      };
      const existingPeers = Array.isArray(msg.peers) ? msg.peers : [];
      for (const rawPeer of existingPeers) {
        const p = rawPeer as { peerId: string; name: string; muted?: boolean };
        if (p?.peerId) {
          this.ensurePeer(p.peerId, p.name || 'Explorer', Boolean(p.muted));
        }
      }
      this.emit();
      return;
    }

    if (type === 'voice:peer-joined') {
      const peerId = String(msg.peerId || '');
      if (!peerId || peerId === this.state.myPeerId) return;
      this.ensurePeer(peerId, String(msg.name || 'Explorer'), Boolean(msg.muted));
      this.emit();
      return;
    }

    if (type === 'voice:peer-left') {
      const peerId = String(msg.peerId || '');
      this.destroyPeer(peerId);
      this.emit();
      return;
    }

    if (type === 'voice:peer-state') {
      const peerId = String(msg.peerId || '');
      const entry = this.remotePeers.get(peerId);
      if (entry) {
        entry.muted = Boolean(msg.muted);
        if (entry.muted) entry.speaking = false;
        this.emit();
      }
      return;
    }

    if (type === 'voice:offer') {
      const from = String(msg.from || '');
      const entry = this.ensurePeer(from, String(msg.name || 'Explorer'), false);
      if (!entry || !msg.sdp) return;
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp as RTCSessionDescriptionInit));
        for (const cand of entry.pendingIce.splice(0)) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(cand));
        }
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        this.sendSignal({ type: 'voice:answer', to: from, sdp: entry.pc.localDescription });
      } catch {
        // Ignore transient negotiation race
      }
      return;
    }

    if (type === 'voice:answer') {
      const from = String(msg.from || '');
      const entry = this.remotePeers.get(from);
      if (!entry || !msg.sdp) return;
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp as RTCSessionDescriptionInit));
        for (const cand of entry.pendingIce.splice(0)) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(cand));
        }
      } catch {
        // Ignore transient answer error
      }
      return;
    }

    if (type === 'voice:ice') {
      const from = String(msg.from || '');
      const entry = this.remotePeers.get(from);
      if (!entry || !msg.candidate) return;
      const cand = msg.candidate as RTCIceCandidateInit;
      if (entry.pc.remoteDescription) {
        try {
          await entry.pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch {
          // Ignore stale ICE
        }
      } else {
        entry.pendingIce.push(cand);
      }
    }
  }

  private ensurePeer(peerId: string, name: string, muted: boolean): RemotePeerEntry | null {
    const existing = this.remotePeers.get(peerId);
    if (existing) {
      existing.name = name;
      existing.muted = muted;
      return existing;
    }
    if (!this.localStream || !this.state.myPeerId) return null;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    for (const track of this.localStream.getTracks()) {
      pc.addTrack(track, this.localStream);
    }

    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.setAttribute('playsinline', 'true');
    audioEl.muted = this.state.deafened;

    const entry: RemotePeerEntry = {
      peerId,
      name,
      muted,
      speaking: false,
      connected: false,
      pc,
      audioEl,
      stream: null,
      analyser: null,
      analyserData: null,
      sourceNode: null,
      pendingIce: [],
      makingOffer: false,
    };
    this.remotePeers.set(peerId, entry);

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.sendSignal({ type: 'voice:ice', to: peerId, candidate: ev.candidate });
      }
    };

    pc.onconnectionstatechange = () => {
      entry.connected = pc.connectionState === 'connected';
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        entry.connected = false;
      }
      this.emit();
    };

    pc.ontrack = (ev) => {
      const remoteStream = ev.streams[0] || new MediaStream([ev.track]);
      entry.stream = remoteStream;
      entry.audioEl.srcObject = remoteStream;
      void entry.audioEl.play().catch(() => {
        // Autoplay policy will unlock on user interaction
      });

      if (this.audioCtx && this.audioCtx.state !== 'closed' && !entry.analyser) {
        try {
          entry.sourceNode = this.audioCtx.createMediaStreamSource(remoteStream);
          entry.analyser = this.audioCtx.createAnalyser();
          entry.analyser.fftSize = 256;
          entry.sourceNode.connect(entry.analyser);
          entry.analyserData = new Uint8Array(new ArrayBuffer(entry.analyser.frequencyBinCount));
        } catch {
          // Ignore analyser issues
        }
      }
      this.emit();
    };

    // Deterministic initiator avoids glare between two joining peers
    if (this.state.myPeerId < peerId) {
      void this.initiateOffer(entry);
    }

    return entry;
  }

  private async initiateOffer(entry: RemotePeerEntry) {
    if (entry.makingOffer) return;
    entry.makingOffer = true;
    try {
      const offer = await entry.pc.createOffer();
      await entry.pc.setLocalDescription(offer);
      this.sendSignal({ type: 'voice:offer', to: entry.peerId, sdp: entry.pc.localDescription });
    } catch {
      // Ignore transient offer failure
    } finally {
      entry.makingOffer = false;
    }
  }
}

export const VoiceChat = new VoiceChatManager();

export function useVoiceChat(): VoiceChatSnapshot {
  const [snap, setSnap] = useState<VoiceChatSnapshot>(() => VoiceChat.getSnapshot());
  useEffect(() => {
    setSnap(VoiceChat.getSnapshot());
    return VoiceChat.subscribe(() => setSnap(VoiceChat.getSnapshot()));
  }, []);
  return snap;
}
