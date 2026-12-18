import type { Timestamp } from 'firebase/firestore';

export type NavTab = 'feed' | 'events' | 'chats' | 'contacts' | 'calls' | 'profile';

export interface UserProfile {
  uid: string;
  displayName: string;
  username: string;
  bio?: string;
  vibe?: string;
  vibeEmoji?: string;
  avatarUrl?: string;
  coverUrl?: string;
  showPhone?: boolean;
  phonePreview?: string;
  isOnline?: boolean;
  lastSeen?: Timestamp | null;
  postsCount?: number;
  friendsCount?: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface UserPrivateInfo {
  uid: string;
  email?: string;
  phone?: string;
  soundEnabled?: boolean;
  theme?: 'light' | 'dark';
  updatedAt?: Timestamp | null;
}

export interface ContactEntry {
  ownerId: string;
  friendId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  vibe?: string;
  addedAt?: Timestamp | null;
}

export interface SongAttachment {
  songId?: string;
  songTitle: string;
  songArtist: string;
  songUrl?: string;
  songStartSec?: number;
  songDurationSec?: number;
}

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar?: string;
  caption?: string;
  mediaUrl?: string;
  mediaType: 'image' | 'video' | 'text';
  locationLabel?: string;
  filterCss?: string;
  filterName?: string;
  songId?: string;
  songTitle?: string;
  songArtist?: string;
  songUrl?: string;
  songStartSec?: number;
  songDurationSec?: number;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  viewsCount: number;
  isPublic: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar?: string;
  text: string;
  createdAt?: Timestamp | null;
}

export interface Story {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar?: string;
  mediaUrl?: string;
  mediaType: 'image' | 'video' | 'text';
  caption?: string;
  bgGradient?: string;
  stickers?: string[];
  filterCss?: string;
  filterName?: string;
  songId?: string;
  songTitle?: string;
  songArtist?: string;
  songUrl?: string;
  viewsCount: number;
  isPublic: boolean;
  createdAt?: Timestamp | null;
  expiresAt?: Timestamp | null;
}

export interface StoryViewer {
  viewerId: string;
  storyId: string;
  displayName: string;
  username: string;
  avatarUrl?: string;
  viewedAt?: Timestamp | null;
}

export type UgandaEventCategory =
  | 'Music & Culture'
  | 'Tech & Startups'
  | 'Sports'
  | 'Community'
  | 'Food & Nightlife'
  | 'Arts & Comedy';

export interface UgandaEvent {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar?: string;
  title: string;
  description?: string;
  city: string;
  venue: string;
  category: UgandaEventCategory | string;
  eventDate: string;
  eventTime?: string;
  ticketInfo?: string;
  linkUrl?: string;
  isPublic: boolean;
  createdAt?: Timestamp | null;
}

export type MessageType = 'text' | 'image' | 'video' | 'audio' | 'file' | 'location';

export interface ParticipantSummary {
  uid: string;
  displayName: string;
  username: string;
  avatarUrl?: string;
}

export interface Chat {
  id: string;
  participants: string[];
  participantProfiles?: Record<string, ParticipantSummary>;
  lastMessage: string;
  lastMessageType: MessageType;
  lastSenderId?: string;
  typingUserIds?: string[];
  unreadBy?: Record<string, number>;
  lastMessageAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  type: MessageType;
  text?: string;
  fileName?: string;
  fileSize?: number;
  fileMime?: string;
  fileUrl?: string;
  audioDuration?: number;
  latitude?: number;
  longitude?: number;
  locationName?: string;
  isLiveLocation?: boolean;
  readBy: string[];
  createdAt?: Timestamp | null;
}

export interface CallSession {
  id: string;
  callerId: string;
  calleeId: string;
  callerName: string;
  callerAvatar?: string;
  calleeName: string;
  calleeAvatar?: string;
  type: 'voice' | 'video';
  status: 'ringing' | 'answered' | 'rejected' | 'ended';
  offer?: { type: string; sdp: string };
  answer?: { type: string; sdp: string };
  participants: string[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}
