import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Target, Zap, TrendingUp, Copy, CheckCircle, AlertCircle, Send, Image as ImageIcon, DollarSign, MapPin, Calendar, Users } from 'lucide-react';
import { generateFacebookAd } from '../api/adGenerator';
import { generateImageDescription, generateImageUrl, publishToFacebookWithImage } from '../api/gemini';
import { createCompleteFacebookAdCampaign } from '../services/facebookAdsService';
import { useAuth } from '../Contexts/AuthContext';
import { getCredential } from '../firebase/firestore';

interface AdResult {
  caption: string;
  hashtags: string[];
  keywords: string[];
  targetingTips: string[];
  imageUrl?: string;
  imageDescription?: string;
}

interface CampaignFormData {
  campaignName: string;
  budget: number;
  budgetType: 'daily' | 'lifetime';
  country: string;
  city: string;
  objective: 'TRAFFIC' | 'ENGAGEMENT' | 'LEADS' | 'SALES';
  startDate: string;
  endDate: string;
}

const FacebookAdGenerator: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const [formData, setFormData] = useState({
    product: '',
    audience: '',
    offer: '',
    goal: 'Conversions'
  });
  const [campaignFormData, setCampaignFormData] = useState<CampaignFormData>({
    campaignName: '',
    budget: 50,
    budgetType: 'daily',
    country: '',
    city: '',
    objective: 'TRAFFIC',
    startDate: '',
    endDate: ''
  });
  const [adResult, setAdResult] = useState<AdResult | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isCreatingAd, setIsCreatingAd] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [storedPageId, setStoredPageId] = useState('');
  const [storedAccessToken, setStoredAccessToken] = useState('');
  const [publishedPostId, setPublishedPostId] = useState('');
  const [createdCampaignId, setCreatedCampaignId] = useState('');
  const [createdAdId, setCreatedAdId] = useState('');

  const adGoals = [
    'Brand Awareness',
    'Traffic/Clicks', 
    'Conversions/Sales',
    'Lead Generation',
    'App Downloads',
    'Engagement',
    'Video Views'
  ];

  const objectives = [
    { value: 'TRAFFIC', label: 'Traffic' },
    { value: 'ENGAGEMENT', label: 'Engagement' },
    { value: 'LEADS', label: 'Lead Generation' },
    { value: 'SALES', label: 'Sales' }
  ];

  const loadCredentials = useCallback(async () => {
    if (!currentUser) return;
    
    try {
      const { success, data } = await getCredential(currentUser.uid, 'facebook');
      if (success && data) {
        setStoredPageId(data.pageId || '');
        setStoredAccessToken(data.accessToken || '');
      }
    } catch (error) {
      console.error('Failed to load credentials:', error);
    }
  }, [currentUser]);

  React.useEffect(() => {
    loadCredentials();
  }, [currentUser, loadCredentials]);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError('');
  };

  const handleCampaignInputChange = (field: keyof CampaignFormData, value: string | number) => {
    setCampaignFormData(prev => ({ ...prev, [field]: value }));
    setError('');
  };

  const validateCampaignForm = (): boolean => {
    if (!campaignFormData.campaignName.trim()) {
      setError('Campaign name is required');
      return false;
    }
    if (campaignFormData.budget <= 0) {
      setError('Budget must be greater than 0');
      return false;
    }
    if (!campaignFormData.country.trim()) {
      setError('Country is required');
      return false;
    }
    if (!campaignFormData.startDate) {
      setError('Start date is required');
      return false;
    }
    if (!campaignFormData.endDate) {
      setError('End date is required');
      return false;
    }
    if (new Date(campaignFormData.startDate) >= new Date(campaignFormData.endDate)) {
      setError('End date must be after start date');
      return false;
    }
    return true;
  };

  const handleGenerate = async () => {
    if (!formData.product.trim() || !formData.audience.trim()) {
      setError('Please fill in at least the product/service and target audience fields');
      return;
    }

    setIsGenerating(true);
    setError('');
    setSuccessMessage('');
    setAdResult(null);
    setPublishedPostId('');
    setCreatedCampaignId('');
    setCreatedAdId('');

    try {
      // Generate ad content
      const result = await generateFacebookAd(formData);
      
      // Generate image description and URL
      const imageDescription = await generateImageDescription(formData.product, 'Business & Marketing');
      const imageUrl = await generateImageUrl(imageDescription);
      
      setAdResult({
        ...result,
        imageUrl,
        imageDescription
      });
      setSuccessMessage('Facebook ad generated successfully!');
    } catch (err: unknown) {
      const error = err as Error;
      setError(error.message || 'Failed to generate Facebook ad');
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Failed to copy text:', err);
    }
  };

  const handlePublishAd = async () => {
    if (!adResult?.caption || !adResult?.imageUrl) {
      setError('No ad content to publish. Please generate an ad first.');
      return;
    }

    if (!storedPageId || !storedAccessToken) {
      setError('No Facebook credentials found. Please add them in the Credential Vault first.');
      return;
    }

    setIsPublishing(true);
    setError('');
    setSuccessMessage('');

    try {
      // Combine caption with hashtags for posting
      const fullCaption = `${adResult.caption}\n\n${adResult.hashtags.join(' ')}`;
      
      const result = await publishToFacebookWithImage(
        fullCaption,
        adResult.imageUrl,
        storedPageId,
        storedAccessToken
      );
      
      if (result.success) {
        setPublishedPostId(result.postId || '');
        setSuccessMessage(`Ad published successfully to Facebook! Post ID: ${result.postId}`);
      } else {
        setError(result.error || 'Failed to publish ad to Facebook');
      }
    } catch (err: unknown) {
      const error = err as Error;
      setError(error.message || 'Failed to publish ad');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCreateAd = async () => {
    if (!validateCampaignForm()) {
      return;
    }

    if (!adResult?.caption || !adResult?.imageUrl) {
      setError('No ad content available. Please generate an ad first.');
      return;
    }

    if (!currentUser) {
      setError('User not authenticated.');
      return;
    }

    setIsCreatingAd(true);
    setError('');
    setSuccessMessage('');

    try {
      const result = await createCompleteFacebookAdCampaign(currentUser.uid, {
        campaignName: campaignFormData.campaignName,
        budget: campaignFormData.budget,
        budgetType: campaignFormData.budgetType,
        location: {
          country: campaignFormData.country,
          city: campaignFormData.city
        },
        objective: campaignFormData.objective,
        startDate: campaignFormData.startDate,
        endDate: campaignFormData.endDate,
        adText: adResult.caption,
        adImage: adResult.imageUrl
      });

      if (result.success) {
        setCreatedCampaignId(result.campaignId || '');
        setCreatedAdId(result.adId || '');
        setSuccessMessage(`Facebook Ad Campaign created successfully! Campaign ID: ${result.campaignId}, Ad ID: ${result.adId}`);
      } else {
        setError(result.error || 'Failed to create Facebook ad campaign');
      }
    } catch (err: unknown) {
      const error = err as Error;
      setError(error.message || 'Failed to create ad campaign');
    } finally {
      setIsCreatingAd(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16">
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 transition-colors mr-6"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Back to Dashboard</span>
            </button>
            <div className="flex items-center">
              <div className="w-8 h-8 bg-gradient-to-r from-pink-500 to-red-600 rounded-lg flex items-center justify-center mr-3">
                <Target className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-xl font-bold text-gray-900">Facebook Ad Generator</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Create High-Converting Facebook Ads</h2>
          <p className="text-gray-600">Generate optimized ad copy, hashtags, and create Facebook ad campaigns with targeting.</p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-lg border bg-red-50 border-red-200">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <p className="text-sm font-medium text-red-800">{error}</p>
            </div>
          </div>
        )}

        {successMessage && (
          <div className="mb-6 p-4 rounded-lg border bg-green-50 border-green-200">
            <div className="flex items-center space-x-2">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <p className="text-sm font-medium text-green-800">{successMessage}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Input Form */}
          <div className="lg:col-span-1 space-y-6">
            {/* Content Generation Form */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center space-x-3 mb-6">
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Zap className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Content Generation</h3>
                  <p className="text-gray-600 text-sm">Generate ad creative</p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="product" className="block text-sm font-medium text-gray-700 mb-2">
                    Product/Service *
                  </label>
                  <textarea
                    id="product"
                    value={formData.product}
                    onChange={(e) => handleInputChange('product', e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 resize-none"
                    placeholder="Describe your product or service"
                  />
                </div>

                <div>
                  <label htmlFor="audience" className="block text-sm font-medium text-gray-700 mb-2">
                    Target Audience *
                  </label>
                  <textarea
                    id="audience"
                    value={formData.audience}
                    onChange={(e) => handleInputChange('audience', e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 resize-none"
                    placeholder="Describe your target audience"
                  />
                </div>

                <div>
                  <label htmlFor="offer" className="block text-sm font-medium text-gray-700 mb-2">
                    Special Offer/CTA
                  </label>
                  <input
                    id="offer"
                    type="text"
                    value={formData.offer}
                    onChange={(e) => handleInputChange('offer', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="e.g., '20% off first order'"
                  />
                </div>

                <div>
                  <label htmlFor="goal" className="block text-sm font-medium text-gray-700 mb-2">
                    Campaign Goal
                  </label>
                  <select
                    id="goal"
                    value={formData.goal}
                    onChange={(e) => handleInputChange('goal', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  >
                    {adGoals.map((goal) => (
                      <option key={goal} value={goal}>{goal}</option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="w-full flex items-center justify-center space-x-2 bg-gradient-to-r from-pink-500 to-red-600 hover:from-pink-600 hover:to-red-700 text-white px-4 py-2 rounded-lg font-semibold transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                >
                  {isGenerating ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <Target className="w-4 h-4" />
                      <span>Generate Ad Creative</span>
                    </>
                  )}
                </button>
              </div>
            </div>

                         {/* Campaign Form */}
             {adResult && (
               <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                 <div className="flex items-center space-x-3 mb-6">
                   <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                     <DollarSign className="w-5 h-5 text-green-600" />
                   </div>
                   <div>
                     <h3 className="text-lg font-bold text-gray-900">Facebook Ad Campaign</h3>
                     <p className="text-gray-600 text-sm">Create a paid advertising campaign</p>
                   </div>
                 </div>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="campaignName" className="block text-sm font-medium text-gray-700 mb-2">
                      Campaign Name *
                    </label>
                    <input
                      id="campaignName"
                      type="text"
                      value={campaignFormData.campaignName}
                      onChange={(e) => handleCampaignInputChange('campaignName', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                      placeholder="My Facebook Ad Campaign"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="budget" className="block text-sm font-medium text-gray-700 mb-2">
                        Budget *
                      </label>
                      <input
                        id="budget"
                        type="number"
                        min="1"
                        value={campaignFormData.budget}
                        onChange={(e) => handleCampaignInputChange('budget', Number(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                        placeholder="50"
                      />
                    </div>
                    <div>
                      <label htmlFor="budgetType" className="block text-sm font-medium text-gray-700 mb-2">
                        Budget Type
                      </label>
                      <select
                        id="budgetType"
                        value={campaignFormData.budgetType}
                        onChange={(e) => handleCampaignInputChange('budgetType', e.target.value as 'daily' | 'lifetime')}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                      >
                        <option value="daily">Daily</option>
                        <option value="lifetime">Lifetime</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="country" className="block text-sm font-medium text-gray-700 mb-2">
                        Country *
                      </label>
                      <input
                        id="country"
                        type="text"
                        value={campaignFormData.country}
                        onChange={(e) => handleCampaignInputChange('country', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                        placeholder="United States"
                      />
                    </div>
                    <div>
                      <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-2">
                        City
                      </label>
                      <input
                        id="city"
                        type="text"
                        value={campaignFormData.city}
                        onChange={(e) => handleCampaignInputChange('city', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                        placeholder="New York"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="objective" className="block text-sm font-medium text-gray-700 mb-2">
                      Objective *
                    </label>
                    <select
                      id="objective"
                      value={campaignFormData.objective}
                      onChange={(e) => handleCampaignInputChange('objective', e.target.value as any)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    >
                      {objectives.map((obj) => (
                        <option key={obj.value} value={obj.value}>{obj.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="startDate" className="block text-sm font-medium text-gray-700 mb-2">
                        Start Date *
                      </label>
                      <input
                        id="startDate"
                        type="date"
                        value={campaignFormData.startDate}
                        onChange={(e) => handleCampaignInputChange('startDate', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                      />
                    </div>
                    <div>
                      <label htmlFor="endDate" className="block text-sm font-medium text-gray-700 mb-2">
                        End Date *
                      </label>
                      <input
                        id="endDate"
                        type="date"
                        value={campaignFormData.endDate}
                        onChange={(e) => handleCampaignInputChange('endDate', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                      />
                    </div>
                  </div>

                  <button
                    onClick={handleCreateAd}
                    disabled={isCreatingAd}
                    className="w-full flex items-center justify-center space-x-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white px-4 py-2 rounded-lg font-semibold transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                  >
                    {isCreatingAd ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        <span>Creating Ad...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Create Ad Campaign</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Facebook Connection Status */}
            {storedPageId ? (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center space-x-2">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <span className="text-green-800 font-medium">Facebook Connected</span>
                </div>
                <p className="text-green-700 text-sm mt-1">Ready to create ads and campaigns</p>
              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div className="flex items-center space-x-2">
                  <AlertCircle className="w-5 h-5 text-amber-600" />
                  <span className="text-amber-800 font-medium">Facebook Not Connected</span>
                </div>
                <p className="text-amber-700 text-sm mt-1">Add credentials in Credential Vault</p>
              </div>
            )}
          </div>

          {/* Results */}
          <div className="lg:col-span-2 space-y-6">
            {adResult && (
              <>
                {/* Ad Image */}
                {adResult.imageUrl && (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                    <h3 className="text-lg font-bold text-gray-900 mb-4">Generated Ad Image</h3>
                    <div className="border border-gray-300 rounded-lg p-4 bg-gray-50">
                      <img 
                        src={adResult.imageUrl} 
                        alt="Generated Ad Image" 
                        className="w-full max-w-md mx-auto rounded-lg shadow-md"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.src = 'https://images.pexels.com/photos/3184360/pexels-photo-3184360.jpeg?auto=compress&cs=tinysrgb&w=800&h=600';
                        }}
                      />
                    </div>
                    {adResult.imageDescription && (
                      <p className="text-xs text-gray-500 mt-2">Image: {adResult.imageDescription}</p>
                    )}
                  </div>
                )}

                {/* Ad Caption */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-gray-900">Ad Caption</h3>
                    <button
                      onClick={() => copyToClipboard(adResult.caption, 'caption')}
                      className="flex items-center space-x-2 text-blue-600 hover:text-blue-700 transition-colors"
                    >
                      {copiedField === 'caption' ? (
                        <CheckCircle className="w-4 h-4" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span className="text-sm">{copiedField === 'caption' ? 'Copied!' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <p className="text-gray-900 whitespace-pre-wrap">{adResult.caption}</p>
                  </div>
                </div>

                {/* Hashtags */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-gray-900">Hashtags</h3>
                    <button
                      onClick={() => copyToClipboard(adResult.hashtags.join(' '), 'hashtags')}
                      className="flex items-center space-x-2 text-blue-600 hover:text-blue-700 transition-colors"
                    >
                      {copiedField === 'hashtags' ? (
                        <CheckCircle className="w-4 h-4" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span className="text-sm">{copiedField === 'hashtags' ? 'Copied!' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {adResult.hashtags.map((hashtag, index) => (
                      <span
                        key={index}
                        className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium"
                      >
                        {hashtag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Keywords */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-gray-900">Targeting Keywords</h3>
                    <button
                      onClick={() => copyToClipboard(adResult.keywords.join(', '), 'keywords')}
                      className="flex items-center space-x-2 text-blue-600 hover:text-blue-700 transition-colors"
                    >
                      {copiedField === 'keywords' ? (
                        <CheckCircle className="w-4 h-4" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span className="text-sm">{copiedField === 'keywords' ? 'Copied!' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {adResult.keywords.map((keyword, index) => (
                      <div
                        key={index}
                        className="bg-green-50 border border-green-200 rounded-lg p-3"
                      >
                        <span className="text-green-800 font-medium">{keyword}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Success Messages */}
                {publishedPostId && (
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
                    <div className="flex items-center space-x-2 mb-2">
                      <CheckCircle className="w-5 h-5 text-blue-600" />
                      <span className="text-blue-800 font-medium">Content Published to Facebook Page!</span>
                    </div>
                    <p className="text-blue-700 text-sm">Post ID: {publishedPostId}</p>
                    <p className="text-blue-600 text-xs mt-1">This is a regular page post, not an ad campaign.</p>
                  </div>
                )}

                {createdCampaignId && (
                  <div className="bg-green-50 border border-green-200 rounded-xl p-6">
                    <div className="flex items-center space-x-2 mb-2">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <span className="text-green-800 font-medium">Facebook Ad Campaign Created Successfully!</span>
                    </div>
                    <p className="text-green-700 text-sm">Campaign ID: {createdCampaignId}</p>
                    {createdAdId && <p className="text-green-700 text-sm">Ad ID: {createdAdId}</p>}
                    <div className="mt-3 p-3 bg-green-100 rounded-lg">
                      <p className="text-green-800 text-sm font-medium">🎯 Your ad campaign is ready!</p>
                      <p className="text-green-700 text-xs mt-1">
                        • Campaign is created in PAUSED status for safety<br/>
                        • Go to Facebook Ads Manager to review and activate<br/>
                        • You can adjust targeting, budget, and scheduling there
                      </p>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="space-y-4">
                    {/* Create Ad Campaign Button */}
                    {adResult && !createdCampaignId && (
                      <button
                        onClick={handleCreateAd}
                        disabled={isCreatingAd}
                        className="w-full flex items-center justify-center space-x-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white px-6 py-3 rounded-lg font-semibold transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                      >
                        {isCreatingAd ? (
                          <>
                            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                            <span>Creating Ad Campaign...</span>
                          </>
                        ) : (
                          <>
                            <DollarSign className="w-5 h-5" />
                            <span>Create Facebook Ad Campaign</span>
                          </>
                        )}
                      </button>
                    )}

                    {/* Publish to Page Button */}
                    {!publishedPostId && storedPageId && (
                      <div className="border-t pt-4">
                        <p className="text-gray-600 text-sm mb-3 text-center">OR publish as a regular page post:</p>
                        <button
                          onClick={handlePublishAd}
                          disabled={isPublishing}
                          className="w-full flex items-center justify-center space-x-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white px-6 py-3 rounded-lg font-semibold transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                        >
                          {isPublishing ? (
                            <>
                              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                              <span>Publishing to Page...</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-5 h-5" />
                              <span>Publish as Page Post</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Optimization Tips */}
                <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-xl p-6">
                  <div className="flex items-center space-x-3 mb-4">
                    <TrendingUp className="w-6 h-6 text-purple-600" />
                    <h3 className="text-lg font-bold text-purple-900">Optimization Tips</h3>
                  </div>
                  <ul className="space-y-2">
                    {adResult.targetingTips.map((tip, index) => (
                      <li key={index} className="flex items-start space-x-2">
                        <div className="w-2 h-2 bg-purple-500 rounded-full mt-2 flex-shrink-0"></div>
                        <span className="text-purple-800 text-sm">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            {!adResult && !isGenerating && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                <div className="flex justify-center space-x-4 mb-4">
                  <Target className="w-12 h-12 text-gray-400" />
                  <ImageIcon className="w-12 h-12 text-gray-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Ready to Generate Your Ad</h3>
                <p className="text-gray-600">Fill in the campaign details and click generate to create your optimized Facebook ad with image.</p>
              </div>
            )}
          </div>
        </div>

                 {/* Information Section */}
         <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-xl p-6 mt-8">
           <div className="flex items-start space-x-3">
             <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
               <span className="text-blue-600 font-bold text-sm">ℹ️</span>
             </div>
             <div>
               <h4 className="text-blue-900 font-semibold mb-3">Understanding the Difference:</h4>
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 <div className="bg-white rounded-lg p-4 border border-blue-200">
                   <h5 className="font-semibold text-green-700 mb-2">🎯 Facebook Ad Campaign</h5>
                   <ul className="text-sm text-gray-700 space-y-1">
                     <li>• Paid advertising with targeting</li>
                     <li>• Reaches new audiences</li>
                     <li>• Controlled budget and scheduling</li>
                     <li>• Appears in news feeds as sponsored content</li>
                     <li>• Requires Facebook Ads Manager access</li>
                   </ul>
                 </div>
                 <div className="bg-white rounded-lg p-4 border border-blue-200">
                   <h5 className="font-semibold text-blue-700 mb-2">📝 Page Post</h5>
                   <ul className="text-sm text-gray-700 space-y-1">
                     <li>• Free organic content</li>
                     <li>• Reaches your existing followers</li>
                     <li>• No targeting or budget control</li>
                     <li>• Appears in your page's timeline</li>
                     <li>• Good for community engagement</li>
                   </ul>
                 </div>
               </div>
             </div>
           </div>
         </div>

         {/* Best Practices */}
         <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mt-6">
           <div className="flex items-start space-x-3">
             <Zap className="w-6 h-6 text-blue-600 mt-0.5" />
             <div>
               <h4 className="text-blue-900 font-semibold mb-2">Facebook Ad Best Practices:</h4>
               <ul className="text-blue-800 text-sm space-y-1 list-disc list-inside">
                 <li>Keep your headline under 25 characters for mobile optimization</li>
                 <li>Use high-quality, eye-catching visuals that stop the scroll</li>
                 <li>Include a clear, compelling call-to-action (CTA)</li>
                 <li>Test multiple ad variations to find what works best</li>
                 <li>Use Facebook Pixel for better conversion tracking</li>
                 <li>Target lookalike audiences based on your best customers</li>
               </ul>
             </div>
           </div>
         </div>
      </main>
    </div>
  );
};

export default FacebookAdGenerator;