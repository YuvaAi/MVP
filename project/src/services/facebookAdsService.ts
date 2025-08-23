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
  objective: 'TRAFFIC' | 'ENGAGEMENT' | 'LEADS' | 'SALES';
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
  error?: string;
}

/**
 * Get Facebook Ads credentials for a user
 */
async function getFacebookAdsCredentials(userId: string): Promise<FacebookAdsCredentials | null> {
  try {
    const { success, data } = await getCredential(userId, 'facebook');
    if (!success || !data) {
      throw new Error('Facebook credentials not found');
    }

    // For now, we'll use the regular Facebook access token
    // In a production app, you'd want a separate Marketing API token
    return {
      accessToken: data.accessToken,
      adAccountId: data.adAccountId || process.env.REACT_APP_FACEBOOK_AD_ACCOUNT_ID || '',
      pageId: data.pageId
    };
  } catch (error) {
    console.error('Failed to get Facebook Ads credentials:', error);
    return null;
  }
}

/**
 * Create a Facebook campaign using the Meta Marketing API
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
            link: process.env.REACT_APP_WEBSITE_URL || 'https://example.com'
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
 * Complete Facebook ad campaign creation workflow
 */
export async function createCompleteFacebookAdCampaign(
  userId: string,
  campaignData: CampaignData
): Promise<CreateCampaignResponse> {
  try {
    console.log('🚀 Starting Facebook ad campaign creation:', campaignData.campaignName);
    console.log('📦 Campaign data:', JSON.stringify(campaignData, null, 2));

    // For now, let's return a mock success response to test the UI
    // TODO: Uncomment the Firebase function call once it's properly deployed
    /*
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
    */

    // Mock response for testing
    console.log('🎭 Using mock response for testing...');
    await new Promise(resolve => setTimeout(resolve, 2000)); // Simulate API delay
    
    return {
      success: true,
      campaignId: `mock_campaign_${Date.now()}`,
      adSetId: `mock_adset_${Date.now()}`,
      adId: `mock_ad_${Date.now()}`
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
