import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../Contexts/AuthContext';
import { getPublishedPosts, getCredentialsMap, fetchFacebookMetrics, fetchInstagramMetrics, AnalyticsMetrics } from '../api/analytics';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  RadialBarChart,
  RadialBar,
  ComposedChart,
} from 'recharts';
import { TrendingUp, Eye, Users, Heart, MessageCircle, Share2, MousePointer, BarChart3 } from 'lucide-react';

const AnalyticsTab: React.FC = () => {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [metrics, setMetrics] = useState<AnalyticsMetrics[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const run = async () => {
      if (!currentUser) return;
      setLoading(true);
      setError(null);
      try {
        const [posts, creds] = await Promise.all([
          getPublishedPosts(currentUser.uid),
          getCredentialsMap(currentUser.uid),
        ]);

        const tasks = posts.map(async (p: any) => {
          if (p.platform === 'facebook') {
            const token = creds.facebook?.accessToken || '';
            if (!token || !p.postId) return null;
            return fetchFacebookMetrics(p.postId, token);
          }
          if (p.platform === 'instagram') {
            const token = creds.instagram?.accessToken || '';
            const mediaId = p.postId || p.mediaId;
            if (!token || !mediaId) return null;
            return fetchInstagramMetrics(mediaId, token);
          }
          // LinkedIn metrics not implemented – return minimal
          return {
            postId: p.postId || p.id,
            platform: 'linkedin',
            impressions: 0,
            reach: 0,
            engagement: 0,
            likes: 0,
            comments: 0,
            shares: 0,
            clicks: 0,
            ctr: 0,
          } as AnalyticsMetrics;
        });

        const results = (await Promise.all(tasks)).filter(Boolean) as AnalyticsMetrics[];
        setMetrics(results);
      } catch (e: unknown) {
        const err = e as Error;
        setError(err.message || 'Failed to load analytics');
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [currentUser]);

  const chartData = useMemo(() => {
    return metrics.map(m => ({
      post: m.postId?.slice(0, 6),
      impressions: m.impressions,
      reach: m.reach,
      engagement: m.engagement,
      likes: m.likes,
      comments: m.comments,
      shares: m.shares,
      clicks: m.clicks,
      ctr: Number(m.ctr.toFixed(2)),
    }));
  }, [metrics]);

  const engagementData = useMemo(() => {
    const totalLikes = metrics.reduce((sum, m) => sum + m.likes, 0);
    const totalComments = metrics.reduce((sum, m) => sum + m.comments, 0);
    const totalShares = metrics.reduce((sum, m) => sum + m.shares, 0);
    
    return [
      { name: 'Likes', value: totalLikes, color: '#3b82f6' },
      { name: 'Comments', value: totalComments, color: '#f59e0b' },
      { name: 'Shares', value: totalShares, color: '#ef4444' },
    ];
  }, [metrics]);

  const performanceData = useMemo(() => {
    return metrics.map((m, index) => ({
      post: `Post ${index + 1}`,
      impressions: m.impressions,
      reach: m.reach,
      engagement: m.engagement,
      clicks: m.clicks,
    }));
  }, [metrics]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-4 border border-gray-200 rounded-lg shadow-lg">
          <p className="font-semibold text-gray-800">{`${label}`}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} style={{ color: entry.color }} className="text-sm">
              {`${entry.name}: ${entry.value.toLocaleString()}`}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  if (!currentUser) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">Sign in to view analytics.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <span className="text-gray-600">Loading analytics...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-red-600 text-xl">!</span>
          </div>
          <p className="text-red-600">{error}</p>
        </div>
      </div>
    );
  }

  if (metrics.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <BarChart3 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">No analytics yet. Publish a post to see insights.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 p-6 bg-gradient-to-br from-gray-50 to-white min-h-screen">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl p-6 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100 text-sm font-medium">Total Impressions</p>
              <p className="text-2xl font-bold">
                {metrics.reduce((sum, m) => sum + m.impressions, 0).toLocaleString()}
              </p>
            </div>
            <Eye className="w-8 h-8 text-blue-200" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-green-500 to-green-600 rounded-xl p-6 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-green-100 text-sm font-medium">Total Reach</p>
              <p className="text-2xl font-bold">
                {metrics.reduce((sum, m) => sum + m.reach, 0).toLocaleString()}
              </p>
            </div>
            <Users className="w-8 h-8 text-green-200" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-purple-500 to-purple-600 rounded-xl p-6 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-purple-100 text-sm font-medium">Total Engagement</p>
              <p className="text-2xl font-bold">
                {metrics.reduce((sum, m) => sum + m.engagement, 0).toLocaleString()}
              </p>
            </div>
            <Heart className="w-8 h-8 text-purple-200" />
          </div>
        </div>

        <div className="bg-gradient-to-r from-orange-500 to-orange-600 rounded-xl p-6 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-orange-100 text-sm font-medium">Avg CTR</p>
              <p className="text-2xl font-bold">
                {(metrics.reduce((sum, m) => sum + m.ctr, 0) / metrics.length).toFixed(2)}%
              </p>
            </div>
            <MousePointer className="w-8 h-8 text-orange-200" />
          </div>
        </div>
      </div>

      {/* Performance Overview */}
      <div className="bg-white rounded-2xl shadow-lg p-6">
        <div className="flex items-center mb-6">
          <TrendingUp className="w-6 h-6 text-indigo-600 mr-3" />
          <h3 className="text-xl font-bold text-gray-900">Performance Overview</h3>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={performanceData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <defs>
                <linearGradient id="impressionsGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.1}/>
                </linearGradient>
                <linearGradient id="reachGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.1}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="post" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} />
              <Tooltip content={<CustomTooltip />} />
              <Legend />
              <Area type="monotone" dataKey="impressions" stroke="#3b82f6" fill="url(#impressionsGradient)" strokeWidth={3} />
              <Area type="monotone" dataKey="reach" stroke="#10b981" fill="url(#reachGradient)" strokeWidth={3} />
              <Line type="monotone" dataKey="clicks" stroke="#f59e0b" strokeWidth={3} dot={{ fill: '#f59e0b', strokeWidth: 2, r: 6 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Engagement Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-2xl shadow-lg p-6">
          <div className="flex items-center mb-6">
            <Heart className="w-6 h-6 text-red-500 mr-3" />
            <h3 className="text-xl font-bold text-gray-900">Engagement Breakdown</h3>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <defs>
                  <linearGradient id="likesGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={1}/>
                    <stop offset="95%" stopColor="#1d4ed8" stopOpacity={1}/>
                  </linearGradient>
                  <linearGradient id="commentsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={1}/>
                    <stop offset="95%" stopColor="#d97706" stopOpacity={1}/>
                  </linearGradient>
                  <linearGradient id="sharesGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={1}/>
                    <stop offset="95%" stopColor="#dc2626" stopOpacity={1}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="post" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <Bar dataKey="likes" fill="url(#likesGradient)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="comments" fill="url(#commentsGradient)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="shares" fill="url(#sharesGradient)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg p-6">
          <div className="flex items-center mb-6">
            <MessageCircle className="w-6 h-6 text-purple-500 mr-3" />
            <h3 className="text-xl font-bold text-gray-900">Engagement Distribution</h3>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={engagementData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={120}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {engagementData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Click-through Rate */}
      <div className="bg-white rounded-2xl shadow-lg p-6">
        <div className="flex items-center mb-6">
          <MousePointer className="w-6 h-6 text-indigo-500 mr-3" />
          <h3 className="text-xl font-bold text-gray-900">Click-through Rate Performance</h3>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <defs>
                <linearGradient id="ctrGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={1}/>
                  <stop offset="95%" stopColor="#7c3aed" stopOpacity={1}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="post" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} />
              <Tooltip content={<CustomTooltip />} />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="ctr" 
                stroke="url(#ctrGradient)" 
                strokeWidth={4}
                dot={{ fill: '#8b5cf6', strokeWidth: 3, r: 8 }}
                activeDot={{ r: 12, stroke: '#8b5cf6', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsTab;


