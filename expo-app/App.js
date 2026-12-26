import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import MAP_HTML from './site-content';

const MAP_BASE_URL = 'https://nsbe-maps.vercel.app/';
const MAP_DEV_URL = process.env.EXPO_PUBLIC_MAP_URL;
const MAP_SOURCE = MAP_DEV_URL
  ? { uri: `${MAP_DEV_URL}${MAP_DEV_URL.includes('?') ? '&' : '?'}native=expo` }
  : { html: MAP_HTML, baseUrl: MAP_BASE_URL };

export default function App() {
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const retry = useCallback(() => {
    setError(false);
    setLoading(true);
    setAttempt(value => value + 1);
  }, []);

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor="#030403" />
      <WebView
        key={attempt}
        source={MAP_SOURCE}
        style={styles.webview}
        containerStyle={styles.webviewContainer}
        originWhitelist={MAP_DEV_URL ? ['https://*', 'http://*'] : ['https://*']}
        javaScriptEnabled
        domStorageEnabled
        geolocationEnabled
        allowsBackForwardNavigationGestures
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
        setSupportMultipleWindows={false}
        onLoadStart={() => {
          setLoading(true);
          setError(false);
        }}
        onLoadEnd={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setError(true);
        }}
        onHttpError={event => {
          if (event.nativeEvent.statusCode >= 500) {
            setLoading(false);
            setError(true);
          }
        }}
      />

      {loading && !error && (
        <View style={styles.loading} pointerEvents="none">
          <View style={styles.brandMark}>
            <Text style={styles.brandRit}>RIT</Text>
            <Text style={styles.brandMaps}>MAPS</Text>
          </View>
          <ActivityIndicator color="#00b84d" size="small" />
          <Text style={styles.loadingText}>Opening the campus map</Text>
        </View>
      )}

      {error && (
        <View style={styles.errorScreen}>
          <View style={styles.brandMark}>
            <Text style={styles.brandRit}>RIT</Text>
            <Text style={styles.brandMaps}>MAPS</Text>
          </View>
          <Text style={styles.errorTitle}>Map unavailable</Text>
          <Text style={styles.errorCopy}>
            Check your connection and try loading the campus map again.
          </Text>
          <Pressable accessibilityRole="button" onPress={retry} style={styles.retryButton}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#030403',
  },
  webviewContainer: {
    flex: 1,
    backgroundColor: '#030403',
  },
  webview: {
    flex: 1,
    backgroundColor: '#030403',
  },
  loading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 15,
    backgroundColor: '#030403',
  },
  brandMark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 10,
  },
  brandRit: {
    color: '#f76904',
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -1.4,
  },
  brandMaps: {
    color: '#00b84d',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  loadingText: {
    color: '#aab5ad',
    fontSize: 14,
  },
  errorScreen: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: '#030403',
  },
  errorTitle: {
    marginTop: 22,
    color: '#f4f7f4',
    fontSize: 22,
    fontWeight: '700',
  },
  errorCopy: {
    maxWidth: 280,
    marginTop: 8,
    color: '#9ba69e',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  retryButton: {
    minWidth: 132,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    paddingHorizontal: 22,
    borderRadius: 16,
    backgroundColor: '#00b84d',
  },
  retryText: {
    color: '#031109',
    fontSize: 16,
    fontWeight: '700',
  },
});
