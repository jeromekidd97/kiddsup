import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PhoneOff,
  Phone,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  SwitchCamera,
  Minimize2,
  Maximize2,
  Video,
  VideoOff,
} from 'lucide-react';
import type { CallSession } from '../types';
import { Avatar } from './Avatar';
import { soundEngine } from '../lib/soundEngine';

interface CallOverlayProps {
  incomingCall: CallSession | null;
  activeCall: CallSession | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  statusLabel: string;
  onAcceptIncoming: () => void;
  onRejectIncoming: () => void;
  onEndCall: () => void;
}

export function CallOverlay({
  incomingCall,
  activeCall,
  localStream,
  remoteStream,
  statusLabel,
  onAcceptIncoming,
  onRejectIncoming,
  onEndCall,
}: CallOverlayProps) {
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [camOff, setCamOff] = useState(false);
  const [pip, setPip] = useState(false);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [elapsed, setElapsed] = useState(0);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, pip, activeCall?.id]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, pip, activeCall?.id]);

  useEffect(() => {
    if (!activeCall) {
      setElapsed(0);
      return;
    }
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [activeCall?.id]);

  const toggleMute = () => {
    const next = !muted;
    soundEngine.playToggle(!next);
    setMuted(next);
    localStream?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleCamera = () => {
    const next = !camOff;
    soundEngine.playToggle(!next);
    setCamOff(next);
    localStream?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const flipCamera = async () => {
    if (!localStream) return;
    const nextFacing = facing === 'user' ? 'environment' : 'user';
    setFacing(nextFacing);
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing },
      });
      const newTrack = nextStream.getVideoTracks()[0];
      const oldTrack = localStream.getVideoTracks()[0];
      if (oldTrack) {
        localStream.removeTrack(oldTrack);
        oldTrack.stop();
      }
      if (newTrack) {
        localStream.addTrack(newTrack);
        if (localVideoRef.current) localVideoRef.current.srcObject = localStream;
      }
    } catch {
      // single-camera device
    }
  };

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  return (
    <>
      {/* Incoming Call Banner */}
      <AnimatePresence>
        {incomingCall && !activeCall && (
          <motion.div
            initial={{ y: -90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 22 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-24px)] max-w-md liquid-glass-strong rounded-3xl p-4 shadow-2xl border border-cyan-400/35 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Avatar src={incomingCall.callerAvatar} name={incomingCall.callerName} size="md" storyRing />
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                  {incomingCall.callerName}
                </div>
                <div className="text-xs text-cyan-600 dark:text-cyan-300">
                  Incoming {incomingCall.type === 'video' ? 'HD video' : 'voice'} call...
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                onClick={onRejectIncoming}
                aria-label="Decline call"
                className="w-11 h-11 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-md cursor-pointer"
              >
                <PhoneOff className="w-5 h-5" />
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                onClick={onAcceptIncoming}
                aria-label="Answer call"
                className="w-11 h-11 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md cursor-pointer"
              >
                <Phone className="w-5 h-5" />
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Call Overlay (Full or Picture-in-Picture) */}
      <AnimatePresence>
        {activeCall && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className={
              pip
                ? 'fixed bottom-24 right-4 z-[60] w-48 h-64 rounded-3xl overflow-hidden shadow-2xl border border-white/25 bg-slate-950 text-white flex flex-col justify-between p-3'
                : 'fixed inset-0 z-[60] bg-slate-950/88 backdrop-blur-2xl flex items-center justify-center p-4 text-white'
            }
          >
            {pip ? (
              <>
                {activeCall.type === 'video' && localStream ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 kidds-brand-gradient opacity-60" />
                )}
                <div className="relative z-10 flex items-center justify-between">
                  <span className="text-[11px] font-mono tabular-nums bg-black/45 px-2 py-0.5 rounded-full">
                    {mm}:{ss}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPip(false)}
                    aria-label="Expand call"
                    className="w-8 h-8 rounded-full bg-black/50 flex items-center justify-center"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="relative z-10 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={onEndCall}
                    className="w-11 h-11 rounded-full bg-rose-500 flex items-center justify-center shadow-lg"
                  >
                    <PhoneOff className="w-5 h-5" />
                  </button>
                </div>
              </>
            ) : (
              <div className="relative w-full max-w-2xl h-[82vh] max-h-[700px] rounded-[36px] overflow-hidden border border-white/20 bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950 shadow-2xl flex flex-col justify-between p-6">
                {/* Remote video background */}
                {activeCall.type === 'video' && remoteStream && (
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    muted={!speaker}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}

                {/* Top bar */}
                <div className="relative z-10 flex items-center justify-between">
                  <div>
                    <div className="font-display text-xl font-bold">{activeCall.calleeName}</div>
                    <div className="text-xs text-cyan-300 font-mono tabular-nums">
                      {statusLabel} · {mm}:{ss}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPip(true)}
                    aria-label="Picture in picture"
                    className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center hover:bg-white/25 cursor-pointer"
                  >
                    <Minimize2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Center avatar or local camera preview */}
                <div className="relative z-10 flex-1 flex flex-col items-center justify-center gap-4">
                  {activeCall.type === 'video' && localStream ? (
                    <video
                      ref={localVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className="w-56 sm:w-72 aspect-[3/4] rounded-3xl object-cover border border-white/25 shadow-2xl"
                    />
                  ) : (
                    <div className="relative flex items-center justify-center">
                      <div className="absolute w-40 h-40 rounded-full border border-cyan-400/50 animate-ripple-slow" />
                      <Avatar
                        src={activeCall.calleeAvatar}
                        name={activeCall.calleeName}
                        size="xl"
                        storyRing
                      />
                    </div>
                  )}
                </div>

                {/* Bottom Controls */}
                <div className="relative z-10 flex items-center justify-center gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
                    className={`w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md cursor-pointer ${
                      muted ? 'bg-white text-slate-900' : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  </button>

                  {activeCall.type === 'video' && (
                    <>
                      <button
                        type="button"
                        onClick={toggleCamera}
                        aria-label={camOff ? 'Enable camera' : 'Disable camera'}
                        className={`w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md cursor-pointer ${
                          camOff ? 'bg-white text-slate-900' : 'bg-white/15 text-white hover:bg-white/25'
                        }`}
                      >
                        {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => void flipCamera()}
                        aria-label="Flip camera"
                        className="w-12 h-12 rounded-full bg-white/15 text-white hover:bg-white/25 flex items-center justify-center backdrop-blur-md cursor-pointer"
                      >
                        <SwitchCamera className="w-5 h-5" />
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setSpeaker((s) => !s)}
                    aria-label={speaker ? 'Mute speaker' : 'Unmute speaker'}
                    className={`w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md cursor-pointer ${
                      !speaker ? 'bg-white text-slate-900' : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    {speaker ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                  </button>

                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    type="button"
                    onClick={onEndCall}
                    aria-label="End call"
                    className="w-14 h-14 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-xl shadow-rose-500/35 cursor-pointer"
                  >
                    <PhoneOff className="w-6 h-6" />
                  </motion.button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
