import { Platform } from 'react-native';
import 'react-native-get-random-values';

if (Platform.OS !== 'web') {
  const {
    installNotificationBackgroundHandlers,
  } = require('./lib/notifications');

  installNotificationBackgroundHandlers();
}

require('expo-router/entry');
