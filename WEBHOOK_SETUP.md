# Meta Webhook Setup Guide

## Overview
This guide will help you set up webhooks for your MarketMate app to receive real-time events from Facebook and Instagram.

## What You Have Now
✅ **Firebase Functions Webhook** (Recommended): `project/functions/src/webhook.ts`
✅ **Express.js Webhook** (Alternative): `project/webhook.js`

## Step 1: Deploy Your Webhook

### Option A: Firebase Functions (Recommended)
```bash
# Deploy to Firebase
cd project
firebase deploy --only functions

# Your webhook URL will be:
# https://us-central1-marketmate-101.cloudfunctions.net/webhook
```

### Option B: Express.js Server
```bash
# Install dependencies
npm install express body-parser

# Run the server
node webhook.js

# Your webhook URL will be:
# http://localhost:3000/webhook (for local testing)
# https://your-domain.com/webhook (for production)
```

## Step 2: Configure Meta Developer Console

1. **Go to Meta Developer Console**: https://developers.facebook.com/
2. **Select your app**: MarketMate
3. **Go to App Settings > Basic**
4. **Note your App Secret** (you'll need this for signature verification)

## Step 3: Set Up Webhook in Meta Console

1. **Go to Products > Webhooks**
2. **Click "Add Callback URL"**
3. **Enter your webhook URL**:
   - Firebase: `https://us-central1-marketmate-101.cloudfunctions.net/webhook`
   - Express: `https://your-domain.com/webhook`
4. **Enter Verify Token**: Choose a secure token (e.g., `marketmate_webhook_2024`)
5. **Click "Verify and Save"**

## Step 4: Update Your Code

### Update Firebase Functions
Edit `project/functions/src/webhook.ts`:
```typescript
// Change this line:
const VERIFY_TOKEN = 'your_webhook_verify_token_here';

// To your actual token:
const VERIFY_TOKEN = 'marketmate_webhook_2024';
```

### Update Express.js (if using)
Edit `project/webhook.js`:
```javascript
// Change these lines:
const VERIFY_TOKEN = 'your_webhook_verify_token_here';
const APP_SECRET = 'your_app_secret_here';

// To your actual values:
const VERIFY_TOKEN = 'marketmate_webhook_2024';
const APP_SECRET = 'your_actual_app_secret_from_meta_console';
```

## Step 5: Subscribe to Events

In Meta Developer Console > Webhooks:

1. **Click on your webhook URL**
2. **Click "Add Subscription"**
3. **Select the following events**:

### For Instagram:
- ✅ `messages` - Direct messages
- ✅ `messaging_postbacks` - Button clicks
- ✅ `message_reactions` - Reactions to messages
- ✅ `story_mentions` - When someone mentions you in stories
- ✅ `story_replies` - Replies to your stories

### For Facebook Pages:
- ✅ `messages` - Direct messages
- ✅ `messaging_postbacks` - Button clicks
- ✅ `message_reactions` - Reactions to messages
- ✅ `feed` - Posts and comments
- ✅ `conversations` - Conversation updates

## Step 6: Test Your Webhook

### Test Verification
1. **Go to your webhook URL in browser**:
   ```
   https://us-central1-marketmate-101.cloudfunctions.net/webhook?hub.mode=subscribe&hub.challenge=test123&hub.verify_token=marketmate_webhook_2024
   ```
2. **You should see**: `test123`

### Test Events
1. **Send a message to your Instagram/Facebook page**
2. **Check your Firebase Functions logs**:
   ```bash
   firebase functions:log --only webhook
   ```
3. **You should see event logs** like:
   ```
   📦 Webhook event received
   💬 Processing messaging event
   📝 Text message received: Hello
   ```

## Step 7: Customize Event Handling

### Auto-Reply Example
In `webhook.ts`, uncomment and customize the auto-reply logic:

```typescript
async function handleTextMessage(text: string, senderId: string, recipientId: string, timestamp: number) {
  const lowerText = text.toLowerCase();
  
  if (lowerText.includes('hello') || lowerText.includes('hi')) {
    // Send auto-reply
    await sendAutoReply(senderId, "Hello! Thanks for reaching out to MarketMate. How can I help you today?");
  }

  if (lowerText.includes('pricing')) {
    await sendAutoReply(senderId, "Our pricing starts at $50/month. Would you like to see our packages?");
  }
}
```

### Store Events in Firestore
Events are automatically stored in the `webhook_events` collection. You can query them:

```typescript
// Get recent events
const events = await db.collection('webhook_events')
  .orderBy('timestamp', 'desc')
  .limit(10)
  .get();
```

## Troubleshooting

### Common Issues:

1. **Verification Fails**:
   - Check your `VERIFY_TOKEN` matches Meta Console
   - Ensure webhook URL is accessible

2. **Events Not Received**:
   - Check Firebase Functions logs
   - Verify event subscriptions in Meta Console
   - Ensure your page is connected to the app

3. **Signature Verification Fails**:
   - Check your `APP_SECRET` is correct
   - Ensure you're using the right signature header

### Debug Commands:
```bash
# View Firebase Functions logs
firebase functions:log --only webhook

# Test webhook locally (if using Express)
curl -X GET "http://localhost:3000/webhook?hub.mode=subscribe&hub.challenge=test&hub.verify_token=your_token"
```

## Security Best Practices

1. **Use Environment Variables**:
   ```typescript
   const VERIFY_TOKEN = process.env.WEBHOOK_VERIFY_TOKEN;
   const APP_SECRET = process.env.FACEBOOK_APP_SECRET;
   ```

2. **Validate Signatures** (already implemented)

3. **Rate Limiting** (consider adding)

4. **HTTPS Only** (Firebase Functions handles this)

## Next Steps

1. **Deploy your webhook**
2. **Configure in Meta Console**
3. **Test with real messages**
4. **Customize event handling**
5. **Add analytics and auto-replies**

Your webhook is now ready to receive real-time events from Facebook and Instagram! 🎉
