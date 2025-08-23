import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { UserCredentials } from '../firebase/types';

export type AnalyticsMetrics = {
  postId: string;
  platform: 'facebook' | 'instagram' | 'linkedin';
  impressions: number;
  reach: number;
  engagement: number;
  likes: number;
  comments: number;
  shares: number;
  clicks: number;
  ctr: number; // 0-100 percentage
  createdAt?: string;
};

export async function fetchFacebookMetrics(postId: string, accessToken: string): Promise<AnalyticsMetrics> {
  try {
    const fields = 'insights.metric(post_impressions,post_impressions_unique,post_engaged_users),shares,comments.summary(true),likes.summary(true),created_time';
    const response = await fetch(`https://graph.facebook.com/v21.0/${postId}?fields=${encodeURIComponent(fields)}&access_token=${accessToken}`);
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || 'Failed to fetch Facebook insights');
    }

    const insights = Array.isArray(data.insights?.data) ? data.insights.data : [];
    const getMetric = (name: string) => insights.find((m: any) => m.name === name)?.values?.[0]?.value ?? 0;

    const impressions = Number(getMetric('post_impressions')) || 0;
    const reach = Number(getMetric('post_impressions_unique')) || 0;
    const engaged = Number(getMetric('post_engaged_users')) || 0;
    const likes = Number(data.likes?.summary?.total_count) || 0;
    const comments = Number(data.comments?.summary?.total_count) || 0;
    const shares = Number(data.shares?.count) || 0;
    const clicks = 0;
    const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;

    return {
      postId,
      platform: 'facebook',
      impressions,
      reach,
      engagement: engaged,
      likes,
      comments,
      shares,
      clicks,
      ctr,
      createdAt: data.created_time,
    };
  } catch (error: unknown) {
    const e = error as Error;
    console.warn('Facebook metrics error:', e.message);
    return {
      postId,
      platform: 'facebook',
      impressions: 0,
      reach: 0,
      engagement: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      clicks: 0,
      ctr: 0,
    };
  }
}

export async function fetchInstagramMetrics(mediaId: string, accessToken: string): Promise<AnalyticsMetrics> {
  try {
    // Instagram insights for media
    const response = await fetch(`https://graph.facebook.com/v21.0/${mediaId}/insights?metric=impressions,reach,engagement,likes,comments,saved&access_token=${accessToken}`);
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || 'Failed to fetch Instagram insights');
    }
    const getMetric = (name: string) => data.data?.find((m: any) => m.name === name)?.values?.[0]?.value ?? 0;
    const impressions = Number(getMetric('impressions')) || 0;
    const reach = Number(getMetric('reach')) || 0;
    const engagement = Number(getMetric('engagement')) || 0;
    const likes = Number(getMetric('likes')) || 0;
    const comments = Number(getMetric('comments')) || 0;
    const clicks = 0;
    const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
    return {
      postId: mediaId,
      platform: 'instagram',
      impressions,
      reach,
      engagement,
      likes,
      comments,
      shares: 0,
      clicks,
      ctr,
    };
  } catch (error: unknown) {
    const e = error as Error;
    console.warn('Instagram metrics error:', e.message);
    return {
      postId: mediaId,
      platform: 'instagram',
      impressions: 0,
      reach: 0,
      engagement: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      clicks: 0,
      ctr: 0,
    };
  }
}

export async function getPublishedPosts(userId: string) {
  const postsRef = collection(db, 'users', userId, 'posts');
  const q = query(postsRef, where('status', '==', 'published'), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as any) }));
}

export async function getCredentialsMap(userId: string): Promise<Record<string, UserCredentials>> {
  const credsRef = collection(db, 'users', userId, 'credentials');
  const snap = await getDocs(credsRef);
  const map: Record<string, UserCredentials> = {} as any;
  snap.forEach(docSnap => {
    map[docSnap.id] = { type: docSnap.id, ...(docSnap.data() as any) } as UserCredentials;
  });
  return map;
}


