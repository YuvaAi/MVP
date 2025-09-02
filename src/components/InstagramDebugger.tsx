import React, { useState, useEffect } from 'react';
import { useAuth } from '../Contexts/AuthContext';
import { getCredentials } from '../firebase/firestore';
import { validateInstagramCredentials } from '../api/instagram';
import { UserCredentials } from '../firebase/types';

const InstagramDebugger: React.FC = () => {
  const { currentUser } = useAuth();
  const [credentials, setCredentials] = useState<UserCredentials | null>(null);
  const [validationResult, setValidationResult] = useState<any>(null);
  const [isValidating, setIsValidating] = useState(false);

  useEffect(() => {
    loadCredentials();
  }, [currentUser]);

  const loadCredentials = async () => {
    if (!currentUser) return;

    try {
      const { success, data } = await getCredentials(currentUser.uid);
      if (success && data) {
        const instagramCred = data.find((cred: UserCredentials) => cred.type === 'instagram');
        setCredentials(instagramCred || null);
        console.log('🔍 Instagram credentials found:', instagramCred);
      }
    } catch (error) {
      console.error('Error loading credentials:', error);
    }
  };

  const validateCredentials = async () => {
    if (!credentials) return;

    setIsValidating(true);
    try {
      const result = await validateInstagramCredentials(
        credentials.accessToken,
        credentials.instagramUserId || ''
      );
      setValidationResult(result);
      console.log('✅ Instagram validation result:', result);
    } catch (error) {
      console.error('❌ Instagram validation error:', error);
      setValidationResult({ success: false, error: error });
    } finally {
      setIsValidating(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border p-6 max-w-2xl mx-auto">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">
        Instagram Credentials Debugger
      </h3>
      
      <div className="space-y-4">
        <div className="bg-gray-50 p-4 rounded-lg">
          <h4 className="font-medium text-gray-900 mb-2">Stored Credentials:</h4>
          {credentials ? (
            <div className="space-y-2 text-sm">
              <div><strong>Type:</strong> {credentials.type}</div>
              <div><strong>Has Access Token:</strong> {credentials.accessToken ? '✅ Yes' : '❌ No'}</div>
              <div><strong>Access Token Length:</strong> {credentials.accessToken?.length || 0} characters</div>
              <div><strong>Has Instagram User ID:</strong> {credentials.instagramUserId ? '✅ Yes' : '❌ No'}</div>
              <div><strong>Instagram User ID:</strong> {credentials.instagramUserId || 'Not set'}</div>
            </div>
          ) : (
            <p className="text-red-600">❌ No Instagram credentials found</p>
          )}
        </div>

        {credentials && (
          <div className="bg-blue-50 p-4 rounded-lg">
            <h4 className="font-medium text-gray-900 mb-2">Validation:</h4>
            <button
              onClick={validateCredentials}
              disabled={isValidating}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {isValidating ? 'Validating...' : 'Validate Instagram Credentials'}
            </button>
            
            {validationResult && (
              <div className="mt-4 p-3 rounded-lg bg-white border">
                <div className="font-medium mb-2">
                  Result: {validationResult.success ? '✅ Valid' : '❌ Invalid'}
                </div>
                {validationResult.error && (
                  <div className="text-red-600 text-sm">
                    <strong>Error:</strong> {validationResult.error}
                  </div>
                )}
                {validationResult.missingPermissions && (
                  <div className="text-orange-600 text-sm">
                    <strong>Missing Permissions:</strong> {validationResult.missingPermissions.join(', ')}
                  </div>
                )}
                {validationResult.username && (
                  <div className="text-green-600 text-sm">
                    <strong>Username:</strong> {validationResult.username}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="bg-yellow-50 p-4 rounded-lg">
          <h4 className="font-medium text-gray-900 mb-2">Common Instagram Issues:</h4>
          <ul className="text-sm space-y-1">
            <li>• <strong>Access Token Expired:</strong> Facebook access tokens expire after 60 days</li>
            <li>• <strong>Missing Permissions:</strong> Need instagram_basic and instagram_content_publish</li>
            <li>• <strong>Wrong User ID:</strong> Must be Instagram Business Account ID, not personal account</li>
            <li>• <strong>Account Type:</strong> Must be Instagram Business Account, not personal account</li>
            <li>• <strong>App Review:</strong> Instagram API requires app review for publishing</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default InstagramDebugger;
