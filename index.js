import { Platform } from 'react-native';
import 'react-native-get-random-values';

if (Platform.OS !== 'web') {
  // Provide Web Crypto (crypto.subtle) for the hybrid payload encryption in
  // api/crypto. Must run before any API call.
  const { install: installQuickCrypto } = require('react-native-quick-crypto');
  const {
    installNotificationBackgroundHandlers,
  } = require('./lib/notifications');

  installQuickCrypto();
  installNotificationBackgroundHandlers();
}

// Expo Router renders the component gallery from app/index.tsx.
require('expo-router/entry');
