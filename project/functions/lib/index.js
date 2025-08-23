"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createFacebookAdCampaignFunction = exports.createFacebookAd = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const facebookAds_1 = require("./facebookAds");
admin.initializeApp();
// Wrap your custom functions so they match Firebase's Callable function signature
exports.createFacebookAd = functions.https.onCall(async (request) => {
    return await (0, facebookAds_1.createAdSetAndAd)(request.data, request.context);
});
exports.createFacebookAdCampaignFunction = functions.https.onCall(async (request) => {
    return await (0, facebookAds_1.createFacebookAdCampaign)(request.data, request.context);
});
//# sourceMappingURL=index.js.map