/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  MessageCircle,
  Users,
  Phone,
  User,
  Moon,
  Sun,
  Volume2,
  VolumeX,
  Plus,
  Bookmark,
  Camera,
  Calendar,
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  makeChatId,
  normalizePhone,
  normalizeUsername,
  OperationType,
  testConnection,
} from './lib/firebase';
import { STORY_GRADIENTS } from './lib/mediaAssets';
import { soundEngine } from './lib/soundEngine';
import {
  answerIncomingCall,
  endCallSession,
  startOutgoingCall,
  type ActiveWebRTCHandle,
} from './lib/webrtc';
import type {
  CallSession,
  Chat,
  ContactEntry,
  NavTab,
  Post,
  SongAttachment,
  Story,
  UgandaEvent,
  UserPrivateInfo,
  UserProfile,
} from './types';
import { SplashScreen } from './components/SplashScreen';
import { AuthGate } from './components/AuthGate';
import { KiddsupLogo } from './components/KiddsupLogo';
import { Avatar } from './components/Avatar';
import { FeedView } from './components/FeedView';
import { EventsView } from './components/EventsView';
import { ChatView } from './components/ChatView';
import { ContactsView } from './components/ContactsView';
import { CallsView } from './components/CallsView';
import { ProfileView } from './components/ProfileView';
import { CallOverlay } from './components/CallOverlay';
import { CameraStudio, type CameraPublishResult } from './components/CameraStudio';

const DESKTOP_NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'feed', label: 'Feed', icon: Home },
  { id: 'events', label: 'Events', icon: Calendar },
  { id: 'chats', label: 'Chats', icon: MessageCircle },
  { id: 'contacts', label: 'Friends', icon: Users },
  { id: 'calls', label: 'Calls', icon: Phone },
  { id: 'profile', label: 'Profile', icon: User },
];

const MOBILE_NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'feed', label: 'Feed', icon: Home },
  { id: 'events', label: 'Events', icon: Calendar },
  { id: 'chats', label: 'Chats', icon: MessageCircle },
  { id: 'contacts', label: 'Friends', icon: Users },
  { id: 'profile', label: 'Profile', icon: User },
];

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileChecked, setProfileChecked] = useState(false);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('feed');
  const [composerSignal, setComposerSignal] = useState(0);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<'camera' | 'story'>('camera');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  const [posts, setPosts] = useState<Post[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [ugEvents, setUgEvents] = useState<UgandaEvent[]>([]);
  const [contacts, setContacts] = useState<ContactEntry[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [calls, setCalls] = useState<CallSession[]>([]);
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());

  const [incomingCall, setIncomingCall] = useState<CallSession | null>(null);
  const [activeCall, setActiveCall] = useState<CallSession | null>(null);
  const [callStatusLabel, setCallStatusLabel] = useState('Connecting...');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const rtcHandleRef = useRef<ActiveWebRTCHandle | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('kiddsup-theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => soundEngine.isEnabled());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  // Apply theme to <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('kiddsup-theme', theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  // Boot Firebase connection check + auth listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setPrivateInfo(null);
        setProfileChecked(true);
      }
    });
    return unsub;
  }, []);

  // Load user profile & private info when signed in
  useEffect(() => {
    if (!authReady || !fbUser) return;
    setProfileChecked(false);
    const uid = fbUser.uid;
    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        } else {
          setProfile(null);
        }
        setProfileChecked(true);
      },
      (err) => {
        console.warn('Profile load warning:', err);
        setProfileChecked(true);
      },
    );
    const unsubPriv = onSnapshot(
      doc(db, 'users', uid, 'private', 'info'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserPrivateInfo;
          setPrivateInfo(data);
        }
      },
      (err) => console.warn('Private info listener warning:', err),
    );
    return () => {
      unsubProfile();
      unsubPriv();
    };
  }, [authReady, fbUser?.uid]);

  // Live collections once profile is ready
  useEffect(() => {
    if (!authReady || !fbUser || !profile) return;
    const uid = fbUser.uid;

    const unsubPosts = onSnapshot(
      query(collection(db, 'posts'), where('isPublic', '==', true), limit(40)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Post);
        list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        setPosts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'posts'),
    );

    const unsubStories = onSnapshot(
      query(collection(db, 'stories'), where('isPublic', '==', true), limit(30)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Story);
        list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        setStories(list);
      },
      (err) => console.warn('Stories listener warning:', err),
    );

    const unsubContacts = onSnapshot(
      query(collection(db, 'users', uid, 'contacts'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setContacts(snap.docs.map((d) => d.data() as ContactEntry));
      },
      (err) => console.warn('Contacts listener warning:', err),
    );

    const unsubChats = onSnapshot(
      query(collection(db, 'chats'), where('participants', 'array-contains', uid), limit(30)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Chat);
        list.sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
        setChats(list);
      },
      (err) => console.warn('Chats listener warning:', err),
    );

    const unsubCalls = onSnapshot(
      query(collection(db, 'calls'), where('participants', 'array-contains', uid), limit(20)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CallSession);
        list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        setCalls(list);

        const ringingForMe = list.find(
          (c) => c.calleeId === uid && c.callerId !== uid && c.status === 'ringing',
        );
        if (ringingForMe && !activeCall) {
          setIncomingCall(ringingForMe);
          soundEngine.startRingtone();
        } else {
          setIncomingCall((prev) => {
            if (prev) soundEngine.stopRingtone();
            return null;
          });
        }
      },
      (err) => console.warn('Calls listener warning:', err),
    );

    const unsubEvents = onSnapshot(
      query(collection(db, 'ugEvents'), where('isPublic', '==', true), limit(60)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as UgandaEvent);
        list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        setUgEvents(list);
      },
      (err) => console.warn('Uganda events listener warning:', err),
    );

    return () => {
      unsubPosts();
      unsubStories();
      unsubContacts();
      unsubChats();
      unsubCalls();
      unsubEvents();
      soundEngine.stopRingtone();
    };
  }, [authReady, fbUser?.uid, Boolean(profile), activeCall?.id]);

  // Check liked posts for current user on one-time fetch when posts list updates
  useEffect(() => {
    if (!fbUser || posts.length === 0) return;
    let active = true;
    const checkLikes = async () => {
      const next = new Set<string>();
      await Promise.all(
        posts.slice(0, 20).map(async (p) => {
          try {
            const snap = await getDoc(doc(db, 'posts', p.id, 'likes', fbUser.uid));
            if (snap.exists()) next.add(p.id);
          } catch {
            // ignore individual lookup errors
          }
        }),
      );
      if (active) setLikedPostIds(next);
    };
    void checkLikes();
    return () => {
      active = false;
    };
  }, [fbUser?.uid, posts.length]);

  const handleToggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    soundEngine.playToggle(next === 'dark');
    setTheme(next);
    if (fbUser && profile) {
      updateDoc(doc(db, 'users', fbUser.uid, 'private', 'info'), {
        theme: next,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEngine.setEnabled(next);
    if (next) soundEngine.playToggle(true);
    if (fbUser && profile) {
      updateDoc(doc(db, 'users', fbUser.uid, 'private', 'info'), {
        soundEnabled: next,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const handleGoogleSignIn = async () => {
    soundEngine.playTap();
    await signInWithPopup(auth, googleProvider);
  };

  const handleCompleteOnboarding = async (payload: {
    displayName: string;
    username: string;
    phone: string;
    vibe: string;
    vibeEmoji: string;
  }): Promise<string | null> => {
    if (!fbUser) return 'Not signed in.';
    const uid = fbUser.uid;
    const cleanUser = normalizeUsername(payload.username);
    try {
      const existingUsername = await getDoc(doc(db, 'usernames', cleanUser));
      if (existingUsername.exists() && existingUsername.data().uid !== uid) {
        return 'That @username is already taken. Try another one.';
      }

      if (payload.phone) {
        const existingPhone = await getDoc(doc(db, 'phoneIndex', payload.phone));
        if (existingPhone.exists() && existingPhone.data().uid !== uid) {
          return 'That phone number is already linked to another account.';
        }
      }

      const avatarUrl = fbUser.photoURL || '';
      const phonePreview = payload.phone
        ? `••• ${payload.phone.slice(-4)}`
        : '';

      await setDoc(doc(db, 'users', uid), {
        uid,
        displayName: payload.displayName,
        username: cleanUser,
        bio: '',
        vibe: payload.vibe,
        vibeEmoji: payload.vibeEmoji,
        avatarUrl,
        coverUrl: '',
        showPhone: false,
        phonePreview,
        isOnline: true,
        lastSeen: serverTimestamp(),
        postsCount: 0,
        friendsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'users', uid, 'private', 'info'), {
        uid,
        email: fbUser.email || '',
        phone: payload.phone || '',
        soundEnabled,
        theme,
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'usernames', cleanUser), {
        uid,
        username: cleanUser,
        displayName: payload.displayName,
        avatarUrl,
        createdAt: serverTimestamp(),
      });

      if (payload.phone) {
        await setDoc(doc(db, 'phoneIndex', payload.phone), {
          uid,
          createdAt: serverTimestamp(),
        });
      }

      soundEngine.playSuccess();
      showToast(`Welcome, @${cleanUser}!`);
      return null;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  };

  const handleUpdateProfile = async (updates: {
    displayName: string;
    bio: string;
    vibe: string;
    vibeEmoji: string;
    showPhone: boolean;
    phone: string;
  }) => {
    if (!fbUser || !profile) return;
    const uid = fbUser.uid;
    const oldPhone = privateInfo?.phone ? normalizePhone(privateInfo.phone) : '';
    const newPhone = normalizePhone(updates.phone);

    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName,
      bio: updates.bio,
      vibe: updates.vibe,
      vibeEmoji: updates.vibeEmoji,
      showPhone: updates.showPhone,
      phonePreview: newPhone ? `••• ${newPhone.slice(-4)}` : '',
      updatedAt: serverTimestamp(),
    });

    await setDoc(
      doc(db, 'users', uid, 'private', 'info'),
      {
        uid,
        email: fbUser.email || '',
        phone: newPhone,
        soundEnabled,
        theme,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    if (newPhone && newPhone !== oldPhone) {
      if (oldPhone) {
        await deleteDoc(doc(db, 'phoneIndex', oldPhone)).catch(() => {});
      }
      await setDoc(doc(db, 'phoneIndex', newPhone), {
        uid,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }

    showToast('Profile updated');
  };

  const handleCreatePost = async (payload: {
    caption: string;
    mediaUrl?: string;
    mediaType: 'image' | 'video' | 'text';
    locationLabel?: string;
    filterCss?: string;
    filterName?: string;
    song?: SongAttachment;
  }) => {
    if (!profile) return;
    const postId = `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const docData: Record<string, unknown> = {
      id: postId,
      authorId: profile.uid,
      authorName: profile.displayName,
      authorUsername: profile.username,
      authorAvatar: profile.avatarUrl || '',
      caption: payload.caption,
      mediaType: payload.mediaType,
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      viewsCount: 1,
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (payload.mediaUrl) docData.mediaUrl = payload.mediaUrl;
    if (payload.locationLabel) docData.locationLabel = payload.locationLabel;
    if (payload.filterCss) docData.filterCss = payload.filterCss.slice(0, 400);
    if (payload.filterName) docData.filterName = payload.filterName.slice(0, 60);
    if (payload.song) {
      if (payload.song.songId) docData.songId = payload.song.songId.slice(0, 80);
      if (payload.song.songTitle) docData.songTitle = payload.song.songTitle.slice(0, 100);
      if (payload.song.songArtist) docData.songArtist = payload.song.songArtist.slice(0, 80);
      if (payload.song.songUrl) docData.songUrl = payload.song.songUrl.slice(0, 1200);
      if (typeof payload.song.songStartSec === 'number') docData.songStartSec = payload.song.songStartSec;
      if (typeof payload.song.songDurationSec === 'number') docData.songDurationSec = payload.song.songDurationSec;
    }

    await setDoc(doc(db, 'posts', postId), docData);
    showToast('Post shared to feed');
  };

  const handleDeletePost = async (postId: string) => {
    await deleteDoc(doc(db, 'posts', postId));
    soundEngine.playDeleteTick();
    showToast('Post deleted');
  };

  const handleToggleLike = async (post: Post) => {
    if (!profile) return;
    const likeRef = doc(db, 'posts', post.id, 'likes', profile.uid);
    const postRef = doc(db, 'posts', post.id);
    const alreadyLiked = likedPostIds.has(post.id);

    setLikedPostIds((prev) => {
      const next = new Set(prev);
      if (alreadyLiked) next.delete(post.id);
      else next.add(post.id);
      return next;
    });

    if (alreadyLiked) {
      await deleteDoc(likeRef).catch(() => {});
      await updateDoc(postRef, {
        likesCount: Math.max(0, post.likesCount - 1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    } else {
      await setDoc(likeRef, {
        userId: profile.uid,
        postId: post.id,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      await updateDoc(postRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const handleAddComment = async (post: Post, text: string) => {
    if (!profile) return;
    const commentId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await setDoc(doc(db, 'posts', post.id, 'comments', commentId), {
      id: commentId,
      postId: post.id,
      authorId: profile.uid,
      authorName: profile.displayName,
      authorUsername: profile.username,
      authorAvatar: profile.avatarUrl || '',
      text: text.slice(0, 500),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'posts', post.id), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  };

  const handleSharePost = async (post: Post) => {
    await updateDoc(doc(db, 'posts', post.id), {
      sharesCount: increment(1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/?post=${post.id}`);
      showToast('Post link copied');
    } catch {
      showToast('Shared');
    }
  };

  const handleCreateStory = async (payload: {
    mediaUrl?: string;
    mediaType: 'image' | 'video' | 'text';
    caption: string;
    bgGradient?: string;
    stickers?: string[];
    filterCss?: string;
    filterName?: string;
    song?: SongAttachment;
  }) => {
    if (!profile) return;
    const storyId = `s_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const expiresAt = Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000);
    const data: Record<string, unknown> = {
      id: storyId,
      authorId: profile.uid,
      authorName: profile.displayName,
      authorUsername: profile.username,
      authorAvatar: profile.avatarUrl || '',
      mediaType: payload.mediaType,
      caption: payload.caption.slice(0, 220),
      bgGradient: payload.bgGradient || STORY_GRADIENTS[0],
      stickers: payload.stickers || [],
      viewsCount: 0,
      isPublic: true,
      createdAt: serverTimestamp(),
      expiresAt,
    };
    if (payload.mediaUrl) data.mediaUrl = payload.mediaUrl;
    if (payload.filterCss) data.filterCss = payload.filterCss.slice(0, 400);
    if (payload.filterName) data.filterName = payload.filterName.slice(0, 60);
    if (payload.song) {
      if (payload.song.songId) data.songId = payload.song.songId.slice(0, 80);
      if (payload.song.songTitle) data.songTitle = payload.song.songTitle.slice(0, 100);
      if (payload.song.songArtist) data.songArtist = payload.song.songArtist.slice(0, 80);
      if (payload.song.songUrl) data.songUrl = payload.song.songUrl.slice(0, 1200);
    }
    await setDoc(doc(db, 'stories', storyId), data);
    showToast('Story live for 24 hours');
  };

  const handleOpenCamera = (mode: 'camera' | 'story' = 'camera') => {
    setCameraMode(mode);
    setCameraOpen(true);
  };

  const handleCameraPublishPost = async (res: CameraPublishResult) => {
    await handleCreatePost({
      caption: res.caption,
      mediaUrl: res.mediaUrl,
      mediaType: res.mediaType,
      locationLabel: res.locationLabel,
      filterCss: res.filterCss,
      filterName: res.filterName,
      song: res.song,
    });
    setActiveTab('feed');
  };

  const handleCameraPublishStory = async (res: CameraPublishResult) => {
    await handleCreateStory({
      caption: res.caption,
      mediaUrl: res.mediaUrl,
      mediaType: res.mediaType,
      stickers: res.stickers,
      filterCss: res.filterCss,
      filterName: res.filterName,
      song: res.song,
    });
    setActiveTab('feed');
  };

  const handleViewStory = useCallback(
    (story: Story) => {
      if (!profile || story.authorId === profile.uid) return;
      const viewerRef = doc(db, 'stories', story.id, 'viewers', profile.uid);
      void (async () => {
        try {
          const existing = await getDoc(viewerRef);
          const alreadyViewed = existing.exists();
          await setDoc(viewerRef, {
            viewerId: profile.uid,
            storyId: story.id,
            displayName: profile.displayName,
            username: profile.username,
            avatarUrl: profile.avatarUrl || '',
            viewedAt: serverTimestamp(),
          });
          if (!alreadyViewed) {
            await updateDoc(doc(db, 'stories', story.id), {
              viewsCount: increment(1),
            }).catch(() => {});
          }
        } catch (err) {
          console.warn('Story view tracking warning:', err);
        }
      })();
    },
    [profile],
  );

  const handleDeleteStory = async (storyId: string) => {
    await deleteDoc(doc(db, 'stories', storyId));
    showToast('Story removed');
  };

  const handleCreateEvent = async (payload: {
    title: string;
    description: string;
    city: string;
    venue: string;
    category: string;
    eventDate: string;
    eventTime?: string;
    ticketInfo?: string;
    linkUrl?: string;
  }) => {
    if (!profile) return;
    const eventId = `ev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const data: Record<string, unknown> = {
      id: eventId,
      authorId: profile.uid,
      authorName: profile.displayName,
      authorUsername: profile.username,
      authorAvatar: profile.avatarUrl || '',
      title: payload.title,
      city: payload.city,
      venue: payload.venue,
      category: payload.category,
      eventDate: payload.eventDate,
      isPublic: true,
      createdAt: serverTimestamp(),
    };
    if (payload.description) data.description = payload.description;
    if (payload.eventTime) data.eventTime = payload.eventTime;
    if (payload.ticketInfo) data.ticketInfo = payload.ticketInfo;
    if (payload.linkUrl) data.linkUrl = payload.linkUrl;
    await setDoc(doc(db, 'ugEvents', eventId), data);
    showToast('Event posted to Uganda hub');
  };

  const handleDeleteEvent = async (eventId: string) => {
    await deleteDoc(doc(db, 'ugEvents', eventId));
    showToast('Event removed');
  };

  const handleRefreshFeed = async () => {
    const snap = await getDocs(query(collection(db, 'posts'), where('isPublic', '==', true), limit(40)));
    const list = snap.docs.map((d) => d.data() as Post);
    list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    setPosts(list);
  };

  const handleOpenSelfChat = async () => {
    if (!profile) return;
    const cid = makeChatId(profile.uid, profile.uid);
    const existing = chats.find((c) => c.id === cid);
    if (!existing) {
      await setDoc(doc(db, 'chats', cid), {
        id: cid,
        participants: [profile.uid, profile.uid],
        participantProfiles: {
          [profile.uid]: {
            uid: profile.uid,
            displayName: 'Saved Notes',
            username: profile.username,
            avatarUrl: profile.avatarUrl || '',
          },
        },
        lastMessage: 'Your private cloud notes & file vault',
        lastMessageType: 'text',
        typingUserIds: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    setActiveChatId(cid);
    setActiveTab('chats');
    soundEngine.playTap();
  };

  const handleMessageContact = async (contact: ContactEntry) => {
    if (!profile) return;
    const cid = makeChatId(profile.uid, contact.friendId);
    const existing = chats.find((c) => c.id === cid);
    if (!existing) {
      await setDoc(doc(db, 'chats', cid), {
        id: cid,
        participants: [profile.uid, contact.friendId].sort(),
        participantProfiles: {
          [profile.uid]: {
            uid: profile.uid,
            displayName: profile.displayName,
            username: profile.username,
            avatarUrl: profile.avatarUrl || '',
          },
          [contact.friendId]: {
            uid: contact.friendId,
            displayName: contact.displayName,
            username: contact.username,
            avatarUrl: contact.avatarUrl || '',
          },
        },
        lastMessage: 'Connected on Kiddsup',
        lastMessageType: 'text',
        typingUserIds: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    setActiveChatId(cid);
    setActiveTab('chats');
    soundEngine.playTap();
  };

  const handleStartCall = async (
    target: Pick<UserProfile, 'uid' | 'displayName' | 'avatarUrl'>,
    type: 'voice' | 'video',
  ) => {
    if (!profile) return;
    soundEngine.playCallConnect();
    setCallStatusLabel('Ringing...');
    const sessionDraft: CallSession = {
      id: 'pending',
      callerId: profile.uid,
      calleeId: target.uid,
      callerName: profile.displayName,
      callerAvatar: profile.avatarUrl,
      calleeName: target.displayName,
      calleeAvatar: target.avatarUrl,
      type,
      status: 'ringing',
      participants: [profile.uid, target.uid],
    };
    setActiveCall(sessionDraft);
    try {
      const handle = await startOutgoingCall(
        profile,
        target,
        type,
        (stream) => setRemoteStream(stream),
        (status) => {
          if (status === 'answered') setCallStatusLabel('Connected');
          else if (status === 'ended' || status === 'rejected') {
            rtcHandleRef.current?.cleanup();
            rtcHandleRef.current = null;
            setActiveCall(null);
            setLocalStream(null);
            setRemoteStream(null);
            soundEngine.playCallEnd();
          }
        },
      );
      rtcHandleRef.current = handle;
      setLocalStream(handle.localStream);
      setActiveCall({ ...sessionDraft, id: handle.callId });
    } catch {
      setActiveCall(null);
      showToast('Could not start call');
    }
  };

  const handleAcceptIncoming = async () => {
    if (!incomingCall || !profile) return;
    soundEngine.stopRingtone();
    soundEngine.playCallConnect();
    const call = incomingCall;
    setIncomingCall(null);
    setActiveCall(call);
    setCallStatusLabel('Connected');
    try {
      const handle = await answerIncomingCall(
        call,
        profile.uid,
        (stream) => setRemoteStream(stream),
        (status) => {
          if (status === 'ended' || status === 'rejected') {
            rtcHandleRef.current?.cleanup();
            rtcHandleRef.current = null;
            setActiveCall(null);
            setLocalStream(null);
            setRemoteStream(null);
            soundEngine.playCallEnd();
          }
        },
      );
      rtcHandleRef.current = handle;
      setLocalStream(handle.localStream);
    } catch {
      showToast('Could not answer call');
    }
  };

  const handleRejectIncoming = async () => {
    if (!incomingCall) return;
    soundEngine.stopRingtone();
    soundEngine.playCallEnd();
    const cid = incomingCall.id;
    setIncomingCall(null);
    await endCallSession(cid, 'rejected');
  };

  const handleEndCall = async () => {
    soundEngine.playCallEnd();
    const cid = rtcHandleRef.current?.callId || activeCall?.id;
    rtcHandleRef.current?.cleanup();
    rtcHandleRef.current = null;
    setActiveCall(null);
    setLocalStream(null);
    setRemoteStream(null);
    if (cid && cid !== 'pending') {
      await endCallSession(cid, 'ended');
    }
  };

  const handleSignOut = async () => {
    soundEngine.playTap();
    await signOut(auth);
    setActiveTab('feed');
    setActiveChatId(null);
  };

  // Loading gate while auth or profile initializes
  const isWaiting = !authReady || (fbUser && !profileChecked);

  return (
    <>
      <SplashScreen visible={showSplash} onComplete={() => setShowSplash(false)} />

      {!isWaiting && !fbUser && (
        <AuthGate
          mode="signin"
          theme={theme}
          soundEnabled={soundEnabled}
          onToggleTheme={handleToggleTheme}
          onToggleSound={handleToggleSound}
          onGoogleSignIn={handleGoogleSignIn}
          onCompleteOnboarding={handleCompleteOnboarding}
        />
      )}

      {!isWaiting && fbUser && !profile && (
        <AuthGate
          mode="onboarding"
          initialName={fbUser.displayName || ''}
          initialEmail={fbUser.email || ''}
          theme={theme}
          soundEnabled={soundEnabled}
          onToggleTheme={handleToggleTheme}
          onToggleSound={handleToggleSound}
          onGoogleSignIn={handleGoogleSignIn}
          onCompleteOnboarding={handleCompleteOnboarding}
        />
      )}

      {!isWaiting && fbUser && profile && (
        <div className="min-h-screen kidds-canvas text-slate-900 dark:text-white flex flex-col">
          {/* Mobile Compact Header (strictly <= 56px) */}
          <header className="lg:hidden sticky top-0 z-30 h-14 px-4 liquid-glass-strong border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KiddsupLogo size={30} glow />
              <span className="font-display text-lg font-extrabold tracking-tight">Kiddsup</span>
            </div>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playNavSwitch();
                  setActiveTab('calls');
                }}
                aria-label="Open calls"
                className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  activeTab === 'calls'
                    ? 'text-emerald-600 dark:text-emerald-300 bg-emerald-500/15'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                <Phone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playModalOpen();
                  handleOpenCamera('camera');
                }}
                aria-label="Open camera studio"
                className="w-10 h-10 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-300"
              >
                <Camera className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleToggleSound}
                aria-label="Toggle UI sounds"
                className="w-10 h-10 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label="Toggle dark mode"
                className="w-10 h-10 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </header>

          {/* Desktop 3-column + Mobile Single-column Workspace */}
          <div className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 lg:px-6 pt-4 pb-24 lg:pb-8 grid lg:grid-cols-12 gap-5 items-start">
            {/* Desktop Left Liquid-Glass Navigation Rail */}
            <aside className="hidden lg:flex lg:col-span-3 xl:col-span-2 sticky top-5 flex-col gap-3">
              <div className="liquid-glass rounded-3xl p-4 space-y-5">
                <div className="flex items-center gap-2.5 px-1">
                  <KiddsupLogo size={36} glow />
                  <span className="font-display text-xl font-extrabold tracking-tight">Kiddsup</span>
                </div>

                <nav className="space-y-1">
                  {DESKTOP_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          soundEngine.playNavSwitch();
                          setActiveTab(item.id);
                        }}
                        className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center gap-3 text-sm font-semibold transition-all cursor-pointer ${
                          active
                            ? 'kidds-brand-gradient text-white shadow-md shadow-emerald-600/25'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-white/5'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </motion.button>
                    );
                  })}
                </nav>

                <div className="space-y-2">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    onClick={() => {
                      soundEngine.playModalOpen();
                      handleOpenCamera('camera');
                    }}
                    className="w-full min-h-[42px] rounded-2xl kidds-brand-gradient text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/25 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    Camera
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    onClick={() => {
                      setActiveTab('feed');
                      setComposerSignal((n) => n + 1);
                    }}
                    className="w-full min-h-[42px] rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Create Post
                  </motion.button>
                </div>
              </div>

              <div className="liquid-glass rounded-3xl p-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleToggleTheme}
                  className="flex-1 min-h-[40px] rounded-2xl hover:bg-white/50 dark:hover:bg-white/10 flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  <span>{theme === 'dark' ? 'Light' : 'OLED'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleSound}
                  className="flex-1 min-h-[40px] rounded-2xl hover:bg-white/50 dark:hover:bg-white/10 flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer"
                >
                  {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  <span>{soundEnabled ? 'Sound' : 'Muted'}</span>
                </button>
              </div>
            </aside>

            {/* Main Content Column */}
            <main className={activeTab === 'chats' ? 'lg:col-span-9 xl:col-span-10' : 'lg:col-span-6 xl:col-span-7'}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 26 }}
                >
                  {activeTab === 'feed' && (
                    <FeedView
                      profile={profile}
                      posts={posts}
                      stories={stories}
                      likedPostIds={likedPostIds}
                      onToggleLike={handleToggleLike}
                      onAddComment={handleAddComment}
                      onSharePost={handleSharePost}
                      onCreatePost={handleCreatePost}
                      onDeletePost={handleDeletePost}
                      onCreateStory={handleCreateStory}
                      onViewStory={handleViewStory}
                      onDeleteStory={handleDeleteStory}
                      onRefresh={handleRefreshFeed}
                      onOpenCamera={handleOpenCamera}
                      composerOpenSignal={composerSignal}
                    />
                  )}
                  {activeTab === 'events' && (
                    <EventsView
                      profile={profile}
                      events={ugEvents}
                      onCreateEvent={handleCreateEvent}
                      onDeleteEvent={handleDeleteEvent}
                    />
                  )}
                  {activeTab === 'chats' && (
                    <ChatView
                      profile={profile}
                      chats={chats}
                      contacts={contacts}
                      activeChatId={activeChatId}
                      dark={theme === 'dark'}
                      onSelectChat={setActiveChatId}
                      onStartCall={handleStartCall}
                      onOpenSelfChat={handleOpenSelfChat}
                    />
                  )}
                  {activeTab === 'contacts' && (
                    <ContactsView
                      profile={profile}
                      contacts={contacts}
                      onMessageContact={handleMessageContact}
                      onStartCall={handleStartCall}
                      onOpenSelfChat={handleOpenSelfChat}
                    />
                  )}
                  {activeTab === 'calls' && (
                    <CallsView
                      profile={profile}
                      calls={calls}
                      contacts={contacts}
                      onStartCall={handleStartCall}
                    />
                  )}
                  {activeTab === 'profile' && (
                    <ProfileView
                      profile={profile}
                      privateInfo={privateInfo}
                      posts={posts}
                      friendsCount={contacts.length}
                      theme={theme}
                      soundEnabled={soundEnabled}
                      onToggleTheme={handleToggleTheme}
                      onToggleSound={handleToggleSound}
                      onUpdateProfile={handleUpdateProfile}
                      onSignOut={handleSignOut}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </main>

            {/* Right Contextual Panel on Desktop */}
            {activeTab !== 'chats' && (
              <aside className="hidden lg:flex lg:col-span-3 sticky top-5 flex-col gap-4">
                <div className="liquid-glass rounded-3xl p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <Avatar src={profile.avatarUrl} name={profile.displayName} size="md" storyRing online />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm truncate">{profile.displayName}</div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                        @{profile.username}
                      </div>
                    </div>
                  </div>
                  {profile.vibe && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {profile.vibeEmoji || '✨'} {profile.vibe}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleOpenSelfChat()}
                    className="w-full min-h-[40px] rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    Open Saved Notes
                  </button>
                </div>

                <div className="liquid-glass rounded-3xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-sm">Friends</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('contacts')}
                      className="text-xs font-semibold text-emerald-600 dark:text-emerald-300 cursor-pointer"
                    >
                      Find more
                    </button>
                  </div>
                  {contacts.length > 0 ? (
                    <div className="space-y-2">
                      {contacts.slice(0, 5).map((c) => (
                        <button
                          key={c.friendId}
                          type="button"
                          onClick={() => void handleMessageContact(c)}
                          className="w-full p-2 rounded-2xl hover:bg-white/50 dark:hover:bg-white/5 flex items-center gap-2.5 text-left cursor-pointer"
                        >
                          <Avatar src={c.avatarUrl} name={c.displayName} size="xs" online />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{c.displayName}</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              @{c.username}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Search friends by exact username or phone number to unlock private chats and live calls.
                    </p>
                  )}
                </div>
              </aside>
            )}
          </div>

          {/* Mobile Fixed Bottom Navigation Bar (height 64px, compact liquid glass) */}
          <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 px-2 liquid-glass-strong border-t border-slate-200/70 dark:border-white/10 grid grid-cols-5 items-center">
            {MOBILE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={{ scale: 0.86 }}
                  onClick={() => {
                    soundEngine.playNavSwitch();
                    setActiveTab(item.id);
                  }}
                  className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors ${
                    active ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-semibold tracking-tight">{item.label}</span>
                </motion.button>
              );
            })}
          </nav>

          {/* Floating Call Overlay */}
          <CallOverlay
            incomingCall={incomingCall}
            activeCall={activeCall}
            localStream={localStream}
            remoteStream={remoteStream}
            statusLabel={callStatusLabel}
            onAcceptIncoming={() => void handleAcceptIncoming()}
            onRejectIncoming={() => void handleRejectIncoming()}
            onEndCall={() => void handleEndCall()}
          />

          {/* Camera & Photo/Video Filter Studio */}
          <CameraStudio
            open={cameraOpen}
            initialMode={cameraMode}
            uid={profile.uid}
            onClose={() => setCameraOpen(false)}
            onPublishPost={handleCameraPublishPost}
            onPublishStory={handleCameraPublishStory}
            onToast={showToast}
          />
        </div>
      )}

      {/* Toast Feedback */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.94 }}
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-full bg-slate-900/90 dark:bg-white/95 text-white dark:text-slate-900 text-xs font-semibold shadow-xl backdrop-blur-md"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
