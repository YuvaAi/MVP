"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createFacebookAdCampaign = exports.createAdSetAndAd = void 0;
const admin = require("firebase-admin");
// Default configuration
const DEFAULT_CONFIG = {
    daily_budget_cents: 20000, // ₹200 in paise (smallest currency unit)
    targeting: {
        countries: ['IN'], // India
        age_min: 18,
        age_max: 35,
        platforms: ['facebook']
    },
    adset_name: 'MarketMate Auto AdSet',
    ad_name: 'MarketMate Auto Ad'
};
exports.createAdSetAndAd = (async (data, context) => {
    console.log('🚀 createAdSetAndAd function triggered');
    console.log('📦 Data received:', JSON.stringify(data, null, 2));
    try {
        // Verify user is authenticated
        if (!context.auth) {
            console.error('❌ User not authenticated');
            throw new Error('User must be authenticated to create ads');
        }
        // Validate required parameters
        if (!data.post_id) {
            console.error('❌ Missing post_id');
            throw new Error('post_id is required');
        }
        console.log('✅ Validation passed, proceeding with ad creation');
        // Load user's Facebook Ads credentials from Firestore
        console.log('📋 Loading user credentials from Firestore...');
        const userId = context.auth.uid;
        const db = admin.firestore();
        // Load Facebook Page credentials: users/{userId}/credentials/facebook
        const facebookCredDoc = await db
            .collection('users')
            .doc(userId)
            .collection('credentials')
            .doc('facebook')
            .get();
        if (!facebookCredDoc.exists) {
            throw new Error('Facebook Page credentials not found. Please add them in Credential Vault.');
        }
        const facebookCreds = facebookCredDoc.data();
        // Load Facebook Ads credentials: users/{userId}/credentials/facebook_ads
        const adsCredDoc = await db
            .collection('users')
            .doc(userId)
            .collection('credentials')
            .doc('facebook_ads')
            .get();
        if (!adsCredDoc.exists) {
            throw new Error('Facebook Ads credentials not found. Please add them in Credential Vault.');
        }
        const adsCreds = adsCredDoc.data();
        // Load Instagram credentials (optional): users/{userId}/credentials/instagram
        const instagramCredDoc = await db
            .collection('users')
            .doc(userId)
            .collection('credentials')
            .doc('instagram')
            .get();
        const instagramCreds = instagramCredDoc.exists ? instagramCredDoc.data() : null;
        console.log('✅ Credentials loaded successfully');
        // Build Facebook config from stored credentials
        const FACEBOOK_CONFIG = {
            ACCESS_TOKEN: (adsCreds === null || adsCreds === void 0 ? void 0 : adsCreds.accessToken) || '',
            CAMPAIGN_ID: (adsCreds === null || adsCreds === void 0 ? void 0 : adsCreds.campaignId) || '',
            AD_ACCOUNT_ID: (adsCreds === null || adsCreds === void 0 ? void 0 : adsCreds.adAccountId) || '',
            PAGE_ID: (facebookCreds === null || facebookCreds === void 0 ? void 0 : facebookCreds.pageId) || '',
            INSTAGRAM_USER_ID: (instagramCreds === null || instagramCreds === void 0 ? void 0 : instagramCreds.instagramUserId) || undefined
        };
        console.log('📊 Using credentials:', {
            adAccountId: FACEBOOK_CONFIG.AD_ACCOUNT_ID,
            campaignId: FACEBOOK_CONFIG.CAMPAIGN_ID,
            pageId: FACEBOOK_CONFIG.PAGE_ID,
            hasInstagram: !!FACEBOOK_CONFIG.INSTAGRAM_USER_ID
        });
        // Step 1: Post to Instagram if image_url and caption are provided
        let instagramPostId;
        // Access token from ads credentials
        const accessToken = FACEBOOK_CONFIG.ACCESS_TOKEN;
        if (data.image_url && data.caption && FACEBOOK_CONFIG.INSTAGRAM_USER_ID) {
            console.log('📸 Attempting Instagram post...');
            const instagramResult = await postToInstagram(accessToken, FACEBOOK_CONFIG.INSTAGRAM_USER_ID, data.image_url, data.caption);
            if (instagramResult.success) {
                instagramPostId = instagramResult.instagram_post_id;
                console.log('✅ Instagram post created:', instagramPostId);
            }
            else {
                console.warn('⚠️ Instagram posting failed, continuing with Facebook ad creation:', instagramResult.error);
            }
        }
        const adAccountId = FACEBOOK_CONFIG.AD_ACCOUNT_ID;
        const pageId = FACEBOOK_CONFIG.PAGE_ID;
        const campaignId = FACEBOOK_CONFIG.CAMPAIGN_ID;
        // Merge with default configuration
        const dailyBudget = data.daily_budget_cents || DEFAULT_CONFIG.daily_budget_cents;
        const targeting = Object.assign(Object.assign({}, DEFAULT_CONFIG.targeting), data.targeting);
        console.log('📊 Configuration:', {
            campaignId,
            dailyBudget,
            targeting,
            postId: data.post_id
        });
        // Step 1: Create Ad Set
        console.log('🎯 Creating Ad Set...');
        const adSetId = await createAdSet(accessToken, adAccountId, campaignId, dailyBudget, targeting);
        console.log('✅ Ad Set created:', adSetId);
        // Step 2: Create Ad using the post as creative
        console.log('🎨 Creating Ad...');
        const adId = await createAd(accessToken, adAccountId, adSetId, data.post_id, pageId);
        console.log('✅ Ad created:', adId);
        const result = {
            success: true,
            campaign_id: campaignId,
            adset_id: adSetId,
            ad_id: adId,
            instagram_post_id: instagramPostId
        };
        console.log('🎉 Ad creation completed successfully:', result);
        return result;
    }
    catch (error) {
        const caughtError = error;
        console.error('🔥 Error in createAdSetAndAd:', caughtError);
        const errorResult = {
            success: false,
            error: caughtError.message || 'Failed to create Facebook ad'
        };
        console.error('❌ Returning error result:', errorResult);
        return errorResult;
    }
});
/**
 * Create a complete Facebook ad campaign using the Meta Marketing API
 */
const createFacebookAdCampaign = async (data, context) => {
    try {
        // Verify user is authenticated
        if (!context.auth) {
            throw new Error('User must be authenticated to create ads');
        }
        const { userId, campaignData } = data;
        if (!userId || !campaignData) {
            throw new Error('Missing required parameters');
        }
        console.log('🚀 Creating Facebook ad campaign:', campaignData.campaignName);
        // Get user credentials
        const db = admin.firestore();
        const userCredsDoc = await db
            .collection('users')
            .doc(userId)
            .collection('credentials')
            .doc('facebook')
            .get();
        if (!userCredsDoc.exists) {
            throw new Error('Facebook credentials not found');
        }
        const credentials = userCredsDoc.data();
        const accessToken = credentials === null || credentials === void 0 ? void 0 : credentials.accessToken;
        const adAccountId = (credentials === null || credentials === void 0 ? void 0 : credentials.adAccountId) || process.env.FACEBOOK_AD_ACCOUNT_ID;
        const pageId = credentials === null || credentials === void 0 ? void 0 : credentials.pageId;
        if (!accessToken || !adAccountId || !pageId) {
            throw new Error('Incomplete Facebook credentials');
        }
        // Step 1: Create campaign
        const campaignId = await createCampaignStep(accessToken, adAccountId, campaignData);
        console.log('✅ Campaign created:', campaignId);
        // Step 2: Create ad set with budget and schedule
        const adSetId = await createAdSetStep(accessToken, adAccountId, campaignId, campaignData);
        console.log('✅ Ad Set created:', adSetId);
        // Step 3: Create ad creative
        const creativeId = await createAdCreativeStep(accessToken, adAccountId, adSetId, pageId, campaignData);
        console.log('✅ Ad Creative created:', creativeId);
        // Step 4: Create ad
        const adId = await createAdStep(accessToken, adAccountId, adSetId, creativeId, campaignData);
        console.log('✅ Ad created:', adId);
        return {
            success: true,
            campaignId,
            adSetId,
            adId
        };
    }
    catch (error) {
        const err = error;
        console.error('❌ Error creating Facebook ad campaign:', err);
        throw new Error(err.message || 'Failed to create Facebook ad campaign');
    }
};
exports.createFacebookAdCampaign = createFacebookAdCampaign;
async function postToInstagram(accessToken, igUserId, imageUrl, caption) {
    var _a, _b;
    try {
        console.log('📸 Creating Instagram media container...');
        // Step 1: Create media container
        const mediaResponse = await fetch(`https://graph.facebook.com/v21.0/${igUserId}/media`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                image_url: imageUrl,
                caption: caption,
                access_token: accessToken
            })
        });
        const mediaResult = await mediaResponse.json();
        console.log('📥 Instagram media creation response:', JSON.stringify(mediaResult, null, 2));
        if (!mediaResponse.ok) {
            console.error('❌ Instagram media creation failed:', mediaResult);
            return {
                success: false,
                error: `Failed to create Instagram media: ${((_a = mediaResult.error) === null || _a === void 0 ? void 0 : _a.message) || 'Unknown error'}`
            };
        }
        const creationId = mediaResult.id;
        console.log('✅ Instagram media container created:', creationId);
        // Step 2: Publish the media
        console.log('📤 Publishing Instagram media...');
        const publishResponse = await fetch(`https://graph.facebook.com/v21.0/${igUserId}/media_publish`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                creation_id: creationId,
                access_token: accessToken
            })
        });
        const publishResult = await publishResponse.json();
        console.log('📥 Instagram publish response:', JSON.stringify(publishResult, null, 2));
        if (!publishResponse.ok) {
            console.error('❌ Instagram publishing failed:', publishResult);
            return {
                success: false,
                error: `Failed to publish Instagram media: ${((_b = publishResult.error) === null || _b === void 0 ? void 0 : _b.message) || 'Unknown error'}`
            };
        }
        const instagramPostId = publishResult.id;
        console.log('✅ Instagram post published successfully:', instagramPostId);
        return {
            success: true,
            instagram_post_id: instagramPostId
        };
    }
    catch (error) {
        const caughtError = error;
        console.error('🔥 Error in Instagram posting:', caughtError);
        return {
            success: false,
            error: caughtError.message || 'Failed to post to Instagram'
        };
    }
}
async function createAdSet(accessToken, adAccountId, campaignId, dailyBudget, targeting) {
    var _a;
    console.log('🎯 Creating Ad Set with params:', {
        adAccountId,
        campaignId,
        dailyBudget,
        targeting
    });
    // Calculate start and end times
    const startTime = new Date(Date.now() + 60000); // 1 minute from now
    const endTime = new Date(Date.now() + (2 * 24 * 60 * 60 * 1000)); // 2 days from now
    console.log('⏰ Ad Set schedule:', {
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString()
    });
    const adSetData = {
        name: `${DEFAULT_CONFIG.adset_name} ${Date.now()}`,
        campaign_id: campaignId,
        daily_budget: dailyBudget.toString(),
        billing_event: 'IMPRESSIONS',
        optimization_goal: 'POST_ENGAGEMENT',
        bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
        status: 'ACTIVE',
        start_time: startTime.toISOString(),
        end_time: endTime.toISOString(),
        targeting: {
            geo_locations: {
                countries: targeting.countries
            },
            age_min: targeting.age_min,
            age_max: targeting.age_max,
            publisher_platforms: targeting.platforms,
            facebook_positions: ['feed', 'story'],
            device_platforms: ['mobile', 'desktop']
        },
        access_token: accessToken
    };
    console.log('📤 Sending Ad Set creation request:', JSON.stringify(adSetData, null, 2));
    const response = await fetch(`https://graph.facebook.com/v19.0/act_${adAccountId}/adsets`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(adSetData)
    });
    const result = await response.json();
    console.log('📥 Ad Set creation response:', JSON.stringify(result, null, 2));
    if (!response.ok) {
        console.error('❌ Ad Set creation failed:', result);
        throw new Error(`Failed to create ad set: ${((_a = result.error) === null || _a === void 0 ? void 0 : _a.message) || 'Unknown error'}`);
    }
    console.log('✅ Ad Set created successfully with ID:', result.id);
    return result.id;
}
async function createAd(accessToken, adAccountId, adSetId, postId, pageId) {
    var _a;
    console.log('🎨 Creating Ad with params:', {
        adAccountId,
        adSetId,
        postId,
        pageId
    });
    // Create object_story_id from page and post
    const objectStoryId = `${pageId}_${postId}`;
    console.log('🔗 Object Story ID:', objectStoryId);
    const adData = {
        name: `${DEFAULT_CONFIG.ad_name} ${Date.now()}`,
        adset_id: adSetId,
        creative: {
            object_story_id: objectStoryId
        },
        status: 'ACTIVE',
        access_token: accessToken
    };
    console.log('📤 Sending Ad creation request:', JSON.stringify(adData, null, 2));
    const response = await fetch(`https://graph.facebook.com/v19.0/act_${adAccountId}/ads`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(adData)
    });
    const result = await response.json();
    console.log('📥 Ad creation response:', JSON.stringify(result, null, 2));
    if (!response.ok) {
        console.error('❌ Ad creation failed:', result);
        throw new Error(`Failed to create ad: ${((_a = result.error) === null || _a === void 0 ? void 0 : _a.message) || 'Unknown error'}`);
    }
    console.log('✅ Ad created successfully with ID:', result.id);
    return result.id;
}
async function createCampaignStep(accessToken, adAccountId, campaignData) {
    var _a;
    const response = await fetch(`https://graph.facebook.com/v21.0/act_${adAccountId}/campaigns`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            name: campaignData.campaignName,
            objective: campaignData.objective,
            status: 'PAUSED',
            special_ad_categories: [],
            access_token: accessToken
        })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(((_a = result.error) === null || _a === void 0 ? void 0 : _a.message) || 'Failed to create campaign');
    }
    return result.id;
}
async function createAdSetStep(accessToken, adAccountId, campaignId, campaignData) {
    var _a;
    const budgetCents = Math.round(campaignData.budget * 100);
    const response = await fetch(`https://graph.facebook.com/v21.0/act_${adAccountId}/adsets`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            name: `${campaignData.campaignName} - Ad Set`,
            campaign_id: campaignId,
            daily_budget: budgetCents,
            billing_event: 'IMPRESSIONS',
            optimization_goal: 'REACH',
            start_time: new Date(campaignData.startDate).toISOString(),
            end_time: new Date(campaignData.endDate).toISOString(),
            status: 'PAUSED',
            access_token: accessToken
        })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(((_a = result.error) === null || _a === void 0 ? void 0 : _a.message) || 'Failed to create ad set');
    }
    return result.id;
}
async function createAdCreativeStep(accessToken, adAccountId, adSetId, pageId, campaignData) {
    var _a, _b, _c, _d;
    // First, upload the image to Facebook
    const imageUploadResponse = await fetch(`https://graph.facebook.com/v21.0/act_${adAccountId}/adimages`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            filename: 'ad_image.jpg',
            url: campaignData.adImage,
            access_token: accessToken
        })
    });
    const imageResult = await imageUploadResponse.json();
    if (!imageUploadResponse.ok) {
        throw new Error(((_a = imageResult.error) === null || _a === void 0 ? void 0 : _a.message) || 'Failed to upload image');
    }
    const imageHash = ((_c = (_b = imageResult.images) === null || _b === void 0 ? void 0 : _b.ad_image) === null || _c === void 0 ? void 0 : _c.hash) || imageResult.hash;
    // Create the ad creative
    const creativeResponse = await fetch(`https://graph.facebook.com/v21.0/act_${adAccountId}/adcreatives`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            name: `Creative for Ad Set ${adSetId}`,
            object_story_spec: {
                page_id: pageId,
                link_data: {
                    message: campaignData.adText,
                    image_hash: imageHash,
                    link: process.env.WEBSITE_URL || 'https://example.com'
                }
            },
            access_token: accessToken
        })
    });
    const creativeResult = await creativeResponse.json();
    if (!creativeResponse.ok) {
        throw new Error(((_d = creativeResult.error) === null || _d === void 0 ? void 0 : _d.message) || 'Failed to create ad creative');
    }
    return creativeResult.id;
}
async function createAdStep(accessToken, adAccountId, adSetId, creativeId, campaignData) {
    var _a;
    const response = await fetch(`https://graph.facebook.com/v21.0/act_${adAccountId}/ads`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            name: `${campaignData.campaignName} - Ad`,
            adset_id: adSetId,
            creative: {
                creative_id: creativeId
            },
            status: 'PAUSED',
            access_token: accessToken
        })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(((_a = result.error) === null || _a === void 0 ? void 0 : _a.message) || 'Failed to create ad');
    }
    return result.id;
}
//# sourceMappingURL=facebookAds.js.map