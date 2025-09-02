import { getCredential } from '../firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';

interface CampaignData {
  campaignName: string;
  budget: number;
  budgetType: 'daily' | 'lifetime';
  location: {
    country: string;
    city: string;
  };
  objective: 'OUTCOME_TRAFFIC' | 'OUTCOME_ENGAGEMENT' | 'OUTCOME_LEADS' | 'OUTCOME_SALES';
  startDate: string;
  endDate: string;
  adText: string;
  adImage: string;
}

interface FacebookAdsCredentials {
  accessToken: string;
  adAccountId: string;
  pageId: string;
}

interface CreateCampaignResponse {
  success: boolean;
  campaignId?: string;
  adSetId?: string;
  adId?: string;
  adAccountId?: string;
  error?: string;
}

interface CreateNewCampaignResponse {
  success: boolean;
  campaignId?: string;
  adAccountId?: string;
  campaignName?: string;
  objective?: string;
  status?: string;
  currency?: string;
  country?: string;
  error?: string;
}

interface FacebookCampaign {
  id: string;
  name: string;
  status: string;
  objective: string;
  created_time: string;
  updated_time: string;
}

interface GetCampaignsResponse {
  success: boolean;
  campaigns?: FacebookCampaign[];
  error?: string;
}

interface CreateAdSetRequest {
  campaignId: string;
  adSetName: string;
  dailyBudget: number;
  startDate: string;
  endDate: string;
  targeting: {
    countries: string[];
    ageMin: number;
    ageMax: number;
    interests?: string[];
    behaviors?: string[];
  };
  optimizationGoal: string;
  billingEvent: string;
  bidStrategy: string;
}

interface CreateAdSetResponse {
  success: boolean;
  adSetId?: string;
  adSetName?: string;
  dailyBudget?: number;
  targeting?: any;
  error?: string;
}

/**
 * Get Facebook Ads credentials for a user
 */
async function getFacebookAdsCredentials(userId: string): Promise<FacebookAdsCredentials | null> {
  try {
    const { success, data } = await getCredential(userId, 'facebook_ads');
    if (!success || !data) {
      throw new Error('Facebook Ads credentials not found');
    }

    // For now, we'll use the regular Facebook access token
    // In a production app, you'd want a separate Marketing API token
    return {
      accessToken: data.accessToken,
      adAccountId: data.adAccountId || import.meta.env.VITE_REACT_APP_FACEBOOK_AD_ACCOUNT_ID || '',
      pageId: data.pageId
    };
  } catch (error) {
    console.error('Failed to get Facebook Ads credentials:', error);
    return null;
  }
}

/**
 * Fetch existing Facebook campaigns
 */
export async function getExistingCampaigns(userId: string): Promise<GetCampaignsResponse> {
  try {
    const credentials = await getFacebookAdsCredentials(userId);
    if (!credentials) {
      return {
        success: false,
        error: 'Facebook Ads credentials not found'
      };
    }

    // Fetch campaigns using Facebook Marketing API
    const response = await fetch(
      `https://graph.facebook.com/v21.0/act_${credentials.adAccountId}/campaigns?fields=id,name,status,objective,created_time,updated_time&access_token=${credentials.accessToken}`
    );

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        error: data.error?.message || 'Failed to fetch campaigns'
      };
    }

    return {
      success: true,
      campaigns: data.data || []
    };
  } catch (error: unknown) {
    const err = error as Error;
    console.error('Error fetching campaigns:', err);
    return {
      success: false,
      error: err.message || 'Failed to fetch campaigns'
    };
  }
}

/**
 * Create a new Facebook campaign and return Ad Account ID and Campaign ID
 */
export async function createNewCampaign(
  userId: string,
  campaignData: {
    campaignName: string;
    objective: string;
    budget: number;
    budgetType: 'daily' | 'lifetime';
    startDate: string;
    endDate: string;
    country: string;
    currency: string;
    status?: 'PAUSED' | 'ACTIVE';
  }
): Promise<CreateNewCampaignResponse> {
  try {
    // Debug: Log the campaign data being sent to Firebase function
    console.log('🔍 DEBUG: Service layer - Campaign data being sent:', campaignData);
    console.log('🔍 DEBUG: Service layer - Status value:', campaignData.status);
    
    const functions = getFunctions();
    const createNewCampaignFunction = httpsCallable(functions, 'createNewCampaignFunction');
    
    const result = await createNewCampaignFunction(campaignData);
    const data = result.data as CreateNewCampaignResponse;
    
    if (data.success) {
      console.log('✅ Campaign created successfully:', data);
      return data;
    } else {
      throw new Error(data.error || 'Failed to create campaign');
    }
  } catch (error: unknown) {
    const err = error as Error;
    console.error('Error creating new campaign:', err);
    
    // Handle Firebase callable function errors
    if (err.message.includes('INTERNAL')) {
      return { success: false, error: 'Internal server error. Please try again.' };
    } else if (err.message.includes('UNAUTHENTICATED')) {
      return { success: false, error: 'Authentication failed. Please log in again.' };
    } else if (err.message.includes('PERMISSION_DENIED')) {
      return { success: false, error: 'Permission denied. Please check your credentials.' };
    } else if (err.message.includes('NOT_FOUND')) {
      return { success: false, error: 'Service not found. Please contact support.' };
    }
    
    return { success: false, error: err.message };
  }
}

/**
 * Create a new Facebook Ad Set and return Ad Account ID and Ad Set ID
 */
export async function createNewAdSet(
  userId: string,
  campaignId: string,
  adSetData: CreateAdSetRequest
): Promise<CreateAdSetResponse> {
  try {
    const credentials = await getFacebookAdsCredentials(userId);
    if (!credentials) {
      return { success: false, error: 'Facebook credentials not found' };
    }

    const functions = getFunctions();
    const createAdSetFunction = httpsCallable(functions, 'createAdSetFunction');

    const result = await createAdSetFunction(adSetData);

    const data = result.data as CreateAdSetResponse;

    if (data.success) {
      console.log('✅ Ad Set created successfully:', data);
      return data;
    } else {
      throw new Error(data.error || 'Failed to create ad set');
    }
  } catch (error: unknown) {
    const err = error as Error;
    console.error('Error creating new ad set:', err);
    
    // Handle Firebase callable function errors
    if (err.message.includes('INTERNAL')) {
      return { success: false, error: 'Internal server error. Please try again.' };
    } else if (err.message.includes('UNAUTHENTICATED')) {
      return { success: false, error: 'Authentication failed. Please log in again.' };
    } else if (err.message.includes('PERMISSION_DENIED')) {
      return { success: false, error: 'Permission denied. Please check your credentials.' };
    } else if (err.message.includes('NOT_FOUND')) {
      return { success: false, error: 'Service not found. Please contact support.' };
    } else if (err.message.includes('Invalid parameter')) {
      return { success: false, error: 'Invalid targeting parameters. Please check your country selection and age range.' };
    }
    
    return { success: false, error: err.message };
  }
}

/**
 * Get user's Facebook Ad Accounts
 */
export async function getAdAccounts(userId: string): Promise<{ success: boolean; adAccounts?: any[]; error?: string }> {
  try {
    const credentials = await getFacebookAdsCredentials(userId);
    if (!credentials) {
      return { success: false, error: 'Facebook credentials not found' };
    }

    const response = await fetch(`https://graph.facebook.com/v21.0/me/adaccounts?access_token=${credentials.accessToken}`);
    const result = await response.json();
    
    if (!response.ok) {
      throw new Error(result.error?.message || 'Failed to get ad accounts');
    }

    return { success: true, adAccounts: result.data };
  } catch (error: unknown) {
    const err = error as Error;
    console.error('Error getting ad accounts:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Create a Facebook campaign using the Meta Marketing API (legacy function)
 */
export async function createCampaign(
  userId: string,
  campaignName: string,
  objective: string,
  budget: number
): Promise<{ success: boolean; campaignId?: string; error?: string }> {
  try {
    const credentials = await getFacebookAdsCredentials(userId);
    if (!credentials) {
      return { success: false, error: 'Facebook credentials not found' };
    }

    const budgetCents = Math.round(budget * 100);

    const response = await fetch(`https://graph.facebook.com/v21.0/act_${credentials.adAccountId}/campaigns`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: campaignName,
        objective: objective,
        status: 'PAUSED', // Start paused for safety
        special_ad_categories: [],
        access_token: credentials.accessToken
      })
    });

    const result = await response.json();
    
    if (!response.ok) {
      throw new Error(result.error?.message || 'Failed to create campaign');
    }

    return { success: true, campaignId: result.id };
  } catch (error: unknown) {
    const err = error as Error;
    console.error('Error creating campaign:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Create an ad set for a campaign
 */
export async function createAdSet(
  userId: string,
  campaignId: string,
  location: { country: string; city: string },
  startDate: string,
  endDate: string,
  budget: number
): Promise<{ success: boolean; adSetId?: string; error?: string }> {
  try {
    const credentials = await getFacebookAdsCredentials(userId);
    if (!credentials) {
      return { success: false, error: 'Facebook credentials not found' };
    }

    const budgetCents = Math.round(budget * 100);

    const response = await fetch(`https://graph.facebook.com/v21.0/act_${credentials.adAccountId}/adsets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: `Ad Set for Campaign ${campaignId}`,
        campaign_id: campaignId,
        daily_budget: budgetCents,
        billing_event: 'IMPRESSIONS',
        optimization_goal: 'LINK_CLICKS',
        bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
        targeting: {
          geo_locations: {
            countries: [location.country],
            cities: location.city ? [{ name: location.city, radius: 25, distance_unit: 'mile' }] : []
          },
          age_min: 18,
          age_max: 65,
          facebook_positions: ['feed', 'stories'],
          instagram_positions: ['feed', 'stories']
        },
        start_time: new Date(startDate).toISOString(),
        end_time: new Date(endDate).toISOString(),
        status: 'PAUSED',
        access_token: credentials.accessToken
      })
    });

    const result = await response.json();
    
    if (!response.ok) {
      throw new Error(result.error?.message || 'Failed to create ad set');
    }

    return { success: true, adSetId: result.id };
  } catch (error: unknown) {
    const err = error as Error;
    console.error('Error creating ad set:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Create an ad creative
 */
export async function createAdCreative(
  userId: string,
  adSetId: string,
  adText: string,
  adImage: string
): Promise<{ success: boolean; creativeId?: string; error?: string }> {
  try {
    const credentials = await getFacebookAdsCredentials(userId);
    if (!credentials) {
      return { success: false, error: 'Facebook credentials not found' };
    }

    // First, upload the image to Facebook
    const imageUploadResponse = await fetch(`https://graph.facebook.com/v21.0/act_${credentials.adAccountId}/adimages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        filename: 'ad_image.jpg',
        url: adImage,
        access_token: credentials.accessToken
      })
    });

    const imageResult = await imageUploadResponse.json();
    
    if (!imageUploadResponse.ok) {
      throw new Error(imageResult.error?.message || 'Failed to upload image');
    }

    const imageHash = imageResult.images?.ad_image?.hash || imageResult.hash;

    // Create the ad creative
    const creativeResponse = await fetch(`https://graph.facebook.com/v21.0/act_${credentials.adAccountId}/adcreatives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: `Creative for Ad Set ${adSetId}`,
        object_story_spec: {
          page_id: credentials.pageId,
          link_data: {
            message: adText,
            image_hash: imageHash,
            link: import.meta.env.VITE_REACT_APP_WEBSITE_URL || 'https://example.com'
          }
        },
        access_token: credentials.accessToken
      })
    });

    const creativeResult = await creativeResponse.json();
    
    if (!creativeResponse.ok) {
      throw new Error(creativeResult.error?.message || 'Failed to create ad creative');
    }

    return { success: true, creativeId: creativeResult.id };
  } catch (error: unknown) {
    const err = error as Error;
    console.error('Error creating ad creative:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Create an ad
 */
export async function createAd(
  userId: string,
  adSetId: string,
  creativeId: string
): Promise<{ success: boolean; adId?: string; error?: string }> {
  try {
    const credentials = await getFacebookAdsCredentials(userId);
    if (!credentials) {
      return { success: false, error: 'Facebook credentials not found' };
    }

    const response = await fetch(`https://graph.facebook.com/v21.0/act_${credentials.adAccountId}/ads`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: `Ad for Ad Set ${adSetId}`,
        adset_id: adSetId,
        creative: {
          creative_id: creativeId
        },
        status: 'PAUSED',
        access_token: credentials.accessToken
      })
    });

    const result = await response.json();
    
    if (!response.ok) {
      throw new Error(result.error?.message || 'Failed to create ad');
    }

    return { success: true, adId: result.id };
  } catch (error: unknown) {
    const err = error as Error;
    console.error('Error creating ad:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Create an enhanced Facebook ad with advanced features
 */
export async function createEnhancedFacebookAd(
  userId: string,
  adData: {
    post_id: string;
    image_url?: string;
    caption?: string;
    daily_budget_cents?: number;
    targeting?: {
      countries?: string[];
      age_min?: number;
      age_max?: number;
      platforms?: string[];
    };
    campaign_id?: string;
    maxLength?: number;
    includeHashtags?: boolean;
    generateOnlyCaption?: boolean;
    imagePromptOnly?: boolean;
    uploadedMedia?: string[];
    generatedHashtags?: string;
    finalPost?: string;
  }
): Promise<{ success: boolean; campaign_id?: string; adset_id?: string; ad_id?: string; instagram_post_id?: string; error?: string }> {
  try {
    console.log('🚀 Creating enhanced Facebook ad with advanced features');
    console.log('📦 Enhanced ad data:', JSON.stringify(adData, null, 2));

    const functions = getFunctions();
    const createEnhancedFacebookAdFunction = httpsCallable(functions, 'createEnhancedFacebookAdFunction');

    const result = await createEnhancedFacebookAdFunction(adData);
    const data = result.data as any;

    if (data.success) {
      console.log('✅ Enhanced Facebook ad created successfully:', data);
      return data;
    } else {
      throw new Error(data.error || 'Failed to create enhanced Facebook ad');
    }
  } catch (error: unknown) {
    const err = error as Error;
    console.error('❌ Error creating enhanced Facebook ad:', err);
    
    // Handle Firebase callable function errors
    if (err.message.includes('INTERNAL')) {
      return { success: false, error: 'Internal server error. Please try again.' };
    } else if (err.message.includes('UNAUTHENTICATED')) {
      return { success: false, error: 'Authentication failed. Please log in again.' };
    } else if (err.message.includes('PERMISSION_DENIED')) {
      return { success: false, error: 'Permission denied. Please check your credentials.' };
    } else if (err.message.includes('NOT_FOUND')) {
      return { success: false, error: 'Service not found. Please contact support.' };
    }
    
    return { success: false, error: err.message };
  }
}

/**
 * Complete Facebook ad campaign creation workflow
 */
export async function createCompleteFacebookAdCampaign(
  userId: string,
  campaignData: CampaignData
): Promise<CreateCampaignResponse> {
  try {
    console.log('🚀 Starting Facebook ad campaign creation:', campaignData.campaignName);
    console.log('📦 Campaign data:', JSON.stringify(campaignData, null, 2));

    // Initialize Firebase Functions
    const functions = getFunctions();
    
    // Create callable function reference
    const createFacebookAdCampaignFunction = httpsCallable(functions, 'createFacebookAdCampaignFunction');

    console.log('📞 Calling Firebase function...');

    // Call the Firebase function
    const result = await createFacebookAdCampaignFunction({
      userId,
      campaignData
    });

    console.log('✅ Firebase function response:', result.data);

    const response = result.data as any;
    
    // Callable functions return the data directly, no need to check response.success
    return {
      success: true,
      campaignId: response.campaignId,
      adSetId: response.adSetId,
      adId: response.adId
    };

  } catch (error: unknown) {
    const err = error as Error;
    console.error('❌ Error in complete campaign creation:', err);
    console.error('❌ Error details:', {
      message: err.message,
      name: err.name,
      stack: err.stack
    });
    
    // Extract error message from Firebase callable function error
    let errorMessage = err.message;
    
    if (err.message.includes('INTERNAL')) {
      errorMessage = 'Internal server error. Please check your Facebook credentials and try again.';
    } else if (err.message.includes('UNAUTHENTICATED')) {
      errorMessage = 'Authentication failed. Please log in again.';
    } else if (err.message.includes('PERMISSION_DENIED')) {
      errorMessage = 'Permission denied. Please check your Facebook credentials.';
    } else if (err.message.includes('NOT_FOUND')) {
      errorMessage = 'Function not found. Please contact support.';
    }
    
    return { success: false, error: errorMessage };
  }
}
