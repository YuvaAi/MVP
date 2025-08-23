import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { createAdSetAndAd, createFacebookAdCampaign } from './facebookAds';

admin.initializeApp();

// Wrap your custom functions so they match Firebase's Callable function signature
export const createFacebookAd = functions.https.onCall(async (request) => {
  return await createAdSetAndAd(request.data, request.auth); // request.auth gives user info if logged in
});

export const createFacebookAdCampaignFunction = functions.https.onCall(async (request) => {
  return await createFacebookAdCampaign(request.data, request.auth);
});

