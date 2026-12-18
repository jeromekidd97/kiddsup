import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { CallSession, UserProfile } from '../types';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: ['stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] },
  ],
};

export interface ActiveWebRTCHandle {
  callId: string;
  pc: RTCPeerConnection;
  localStream: MediaStream | null;
  remoteStream: MediaStream;
  cleanup: () => void;
}

export async function startOutgoingCall(
  caller: UserProfile,
  callee: Pick<UserProfile, 'uid' | 'displayName' | 'avatarUrl'>,
  type: 'voice' | 'video',
  onRemoteStream: (stream: MediaStream) => void,
  onStatusChange: (status: CallSession['status']) => void,
): Promise<ActiveWebRTCHandle> {
  const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const pc = new RTCPeerConnection(RTC_CONFIG);
  const remoteStream = new MediaStream();
  let localStream: MediaStream | null = null;

  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: type === 'video' ? { facingMode: 'user' } : false,
    });
    localStream.getTracks().forEach((track) => pc.addTrack(track, localStream!));
  } catch (err) {
    console.warn('Media capture unavailable, continuing signaling only:', err);
  }

  pc.ontrack = (event) => {
    event.streams[0]?.getTracks().forEach((t) => remoteStream.addTrack(t));
    onRemoteStream(remoteStream);
  };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  const callRef = doc(db, 'calls', callId);
  const participants = Array.from(new Set([caller.uid, callee.uid]));
  const finalParticipants = participants.length === 1 ? [caller.uid, caller.uid] : participants;

  try {
    await setDoc(callRef, {
      id: callId,
      callerId: caller.uid,
      calleeId: callee.uid,
      callerName: caller.displayName,
      callerAvatar: caller.avatarUrl || '',
      calleeName: callee.displayName,
      calleeAvatar: callee.avatarUrl || '',
      type,
      status: 'ringing',
      offer: { type: offer.type, sdp: offer.sdp || '' },
      participants: finalParticipants,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    localStream?.getTracks().forEach((t) => t.stop());
    pc.close();
    handleFirestoreError(error, OperationType.CREATE, `calls/${callId}`);
  }

  const unsubs: Unsubscribe[] = [];
  const candidatesRef = collection(db, 'calls', callId, 'candidates');

  pc.onicecandidate = (event) => {
    if (!event.candidate) return;
    void addDoc(candidatesRef, {
      senderId: caller.uid,
      candidate: event.candidate.toJSON(),
      createdAt: serverTimestamp(),
    }).catch(() => {});
  };

  unsubs.push(
    onSnapshot(
      callRef,
      async (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as CallSession;
        onStatusChange(data.status);
        if (!pc.currentRemoteDescription && data.answer?.sdp) {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(data.answer as RTCSessionDescriptionInit));
          } catch {
            // ignore duplicate answer
          }
        }
      },
      (err) => console.warn('Call snapshot warning:', err),
    ),
  );

  unsubs.push(
    onSnapshot(
      candidatesRef,
      (snap) => {
        snap.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const c = change.doc.data();
            if (c.senderId !== caller.uid && c.candidate) {
              pc.addIceCandidate(new RTCIceCandidate(c.candidate)).catch(() => {});
            }
          }
        });
      },
      (err) => console.warn('ICE snapshot warning:', err),
    ),
  );

  return {
    callId,
    pc,
    localStream,
    remoteStream,
    cleanup: () => {
      unsubs.forEach((u) => u());
      localStream?.getTracks().forEach((t) => t.stop());
      pc.close();
    },
  };
}

export async function answerIncomingCall(
  call: CallSession,
  currentUid: string,
  onRemoteStream: (stream: MediaStream) => void,
  onStatusChange: (status: CallSession['status']) => void,
): Promise<ActiveWebRTCHandle> {
  const pc = new RTCPeerConnection(RTC_CONFIG);
  const remoteStream = new MediaStream();
  let localStream: MediaStream | null = null;

  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: call.type === 'video' ? { facingMode: 'user' } : false,
    });
    localStream.getTracks().forEach((track) => pc.addTrack(track, localStream!));
  } catch (err) {
    console.warn('Media capture unavailable:', err);
  }

  pc.ontrack = (event) => {
    event.streams[0]?.getTracks().forEach((t) => remoteStream.addTrack(t));
    onRemoteStream(remoteStream);
  };

  const callRef = doc(db, 'calls', call.id);
  const candidatesRef = collection(db, 'calls', call.id, 'candidates');

  pc.onicecandidate = (event) => {
    if (!event.candidate) return;
    void addDoc(candidatesRef, {
      senderId: currentUid,
      candidate: event.candidate.toJSON(),
      createdAt: serverTimestamp(),
    }).catch(() => {});
  };

  if (call.offer?.sdp) {
    await pc.setRemoteDescription(new RTCSessionDescription(call.offer as RTCSessionDescriptionInit));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await updateDoc(callRef, {
      answer: { type: answer.type, sdp: answer.sdp || '' },
      status: 'answered',
      updatedAt: serverTimestamp(),
    });
  } else {
    await updateDoc(callRef, {
      status: 'answered',
      updatedAt: serverTimestamp(),
    });
  }

  const unsubs: Unsubscribe[] = [];
  unsubs.push(
    onSnapshot(
      callRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as CallSession;
        onStatusChange(data.status);
      },
      (err) => console.warn('Call snapshot warning:', err),
    ),
  );

  unsubs.push(
    onSnapshot(
      candidatesRef,
      (snap) => {
        snap.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const c = change.doc.data();
            if (c.senderId !== currentUid && c.candidate) {
              pc.addIceCandidate(new RTCIceCandidate(c.candidate)).catch(() => {});
            }
          }
        });
      },
      (err) => console.warn('ICE snapshot warning:', err),
    ),
  );

  return {
    callId: call.id,
    pc,
    localStream,
    remoteStream,
    cleanup: () => {
      unsubs.forEach((u) => u());
      localStream?.getTracks().forEach((t) => t.stop());
      pc.close();
    },
  };
}

export async function endCallSession(callId: string, status: 'ended' | 'rejected' = 'ended'): Promise<void> {
  try {
    await updateDoc(doc(db, 'calls', callId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Could not update ended call status:', err);
  }
}
