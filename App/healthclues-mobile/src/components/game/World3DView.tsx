import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Platform,
  TouchableOpacity,
} from "react-native";
import { colors, fonts } from "@/theme";
import { RefreshCw, AlertCircle } from "lucide-react-native";
import { IslandDiorama, FloatingPins, WorldEngine } from "./world3d";

export interface World3DInteractionEvent {
  type: "INTERACT_NPC" | "INTERACT_LANDMARK" | "INTERACT_BUILDING";
  buildingInstanceId?: string;
  landmarkId?: string;
  actionId?: string;
  npcId?: string;
  name?: string;
  role?: string;
  greeting?: string;
  description?: string;
}

export interface HighlightLandmarkTarget {
  landmarkId?: string | null;
  buildingInstanceId?: string | null;
  actionId?: string | null;
  focusCamera?: boolean;
}

interface World3DViewProps {
  onInteract: (event: World3DInteractionEvent) => void;
  language?: "vi" | "en";
  nickname?: string;
  cameraView?: "overview" | "close";
  highlightLandmark?: HighlightLandmarkTarget | null;
}

export const World3DView: React.FC<World3DViewProps> = ({
  onInteract,
  language = "vi",
  nickname = "Bạn",
  cameraView = "close",
  highlightLandmark = null,
}) => {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const engineRef = useRef<WorldEngine | null>(null);
  const webViewRef = useRef<any>(null);

  // Sync camera view to Three.js scene
  useEffect(() => {
    if (Platform.OS === "web") {
      if (cameraView) {
        engineRef.current?.setCameraView(cameraView === "overview" ? "overview" : "close");
      }
    } else if (webViewRef.current && cameraView) {
      try {
        const msg = JSON.stringify({ type: "SET_CAMERA_VIEW", view: cameraView });
        webViewRef.current.postMessage(msg);
      } catch {}
    }
  }, [cameraView, isLoading]);

  // Sync highlight landmark / building to Three.js scene
  useEffect(() => {
    if (Platform.OS === "web") {
      const targetId =
        highlightLandmark?.landmarkId ||
        highlightLandmark?.buildingInstanceId ||
        highlightLandmark?.actionId ||
        null;

      let matchedPoiId: string | null = null;
      if (targetId) {
        if (targetId.includes("herbal")) matchedPoiId = "herbal";
        else if (targetId.includes("detective")) matchedPoiId = "detective";
        else if (targetId.includes("well")) matchedPoiId = "well";
        else if (targetId.includes("sound")) matchedPoiId = "sound";
        else matchedPoiId = targetId;
      }
      engineRef.current?.highlightLandmark(matchedPoiId);
    } else if (webViewRef.current) {
      try {
        const msg = JSON.stringify({
          type: "HIGHLIGHT_LANDMARK",
          landmarkId: highlightLandmark?.landmarkId ?? null,
          buildingInstanceId: highlightLandmark?.buildingInstanceId ?? null,
          actionId: highlightLandmark?.actionId ?? null,
          focusCamera: highlightLandmark?.focusCamera ?? false,
        });
        webViewRef.current.postMessage(msg);
      } catch {}
    }
  }, [highlightLandmark, isLoading]);

  // Handle POI interaction from direct 3D canvas or speech-bubble pin
  const handlePOIClick = (poiId: string) => {
    switch (poiId) {
      case "herbal":
        onInteract({
          type: "INTERACT_BUILDING",
          buildingInstanceId: "herbal_garden",
          actionId: "OPEN_HERBAL_GARDEN",
          name: language === "en" ? "Herbal House" : "Nhà Thảo Mộc",
        });
        break;
      case "detective":
        onInteract({
          type: "INTERACT_BUILDING",
          buildingInstanceId: "detective",
          name: language === "en" ? "Detective Pavilion" : "Vọng Lâu Phá Án",
        });
        break;
      case "well":
        onInteract({
          type: "INTERACT_LANDMARK",
          landmarkId: "well",
          buildingInstanceId: "well",
          name: language === "en" ? "Source Well" : "Suối Nguồn",
        });
        break;
      case "sound":
        onInteract({
          type: "INTERACT_BUILDING",
          buildingInstanceId: "sound_garden",
          actionId: "OPEN_SOUND_GARDEN",
          name: language === "en" ? "Sound Garden" : "Vườn Âm Thanh",
        });
        break;
    }
  };

  // URL fallback for Native WebView
  const webHost = typeof window !== "undefined" && window.location?.hostname ? window.location.hostname : "localhost";
  const baseUrl = process.env.EXPO_PUBLIC_WORLD_3D_URL?.trim() ||
    (Platform.OS !== "web" ? `http://${webHost}:5173/?mode=player` : null);

  const playerModeUrl = useMemo(() => {
    if (!baseUrl) return null;
    const separator = baseUrl.includes("?") ? "&" : "?";
    return `${baseUrl}${separator}lang=${language}`;
  }, [baseUrl, language]);

  // Handle messages on Native (react-native-webview)
  const handleNativeMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === "WORLD_READY") {
        setIsLoading(false);
        setHasError(false);
      } else if (
        data.type === "INTERACT_NPC" ||
        data.type === "INTERACT_LANDMARK" ||
        data.type === "INTERACT_BUILDING"
      ) {
        onInteract(data);
      }
    } catch (e) {
      console.warn("Failed to parse 3D WebView message:", e);
    }
  };

  const handleRetry = () => {
    setHasError(false);
    setIsLoading(true);
    if (Platform.OS === "web") {
      setIsLoading(false);
    } else if (webViewRef.current) {
      webViewRef.current.reload();
    }
  };

  return (
    <View style={styles.container}>
      {/* Web Platform: Render direct Three.js Canvas IslandDiorama + FloatingPins */}
      {Platform.OS === "web" ? (
        <View style={StyleSheet.absoluteFillObject}>
          <IslandDiorama
            engineRef={engineRef}
            onPOIClick={handlePOIClick}
            onReady={() => {
              setIsLoading(false);
              setHasError(false);
            }}
          />
          <FloatingPins
            engineRef={engineRef}
            onPOIClick={handlePOIClick}
            language={language}
          />
        </View>
      ) : null}

      {/* Native Platform: Platform-specific WebView fallback */}
      {Platform.OS !== "web" && playerModeUrl ? (
        (() => {
          const { WebView } = require("react-native-webview");
          return (
            <WebView
              ref={webViewRef}
              source={{ uri: playerModeUrl }}
              style={styles.webView}
              onMessage={handleNativeMessage}
              onLoadEnd={() => setIsLoading(false)}
              onError={() => {
                setIsLoading(false);
                setHasError(true);
              }}
              javaScriptEnabled
              domStorageEnabled
              allowsInlineMediaPlayback
            />
          );
        })()
      ) : null}

      {/* Loading Overlay */}
      {isLoading && !hasError && (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator size="large" color={colors.emeraldLight} />
          <Text style={styles.loadingTitle}>
            {language === "en" ? "Loading Floating Village 3D..." : "Đang tải Làng Nổi 3D..."}
          </Text>
          <Text style={styles.loadingSubtitle}>
            {language === "en"
              ? "Explore the spring and drifting cloud island"
              : "Hòa mình cùng suối nguồn và đảo mây bồng bềnh"}
          </Text>
        </View>
      )}

      {/* Error / Offline Retry Overlay */}
      {hasError && (
        <View style={styles.errorOverlay}>
          <AlertCircle size={42} color="#f59e0b" />
          <Text style={styles.errorTitle}>
            {language === "en" ? "Unable to connect to the 3D scene" : "Không thể kết nối cảnh 3D"}
          </Text>
          <Text style={styles.errorSubtitle}>
            {language === "en"
              ? "Check the 3D server connection or switch to 2D Overview mode"
              : "Vui lòng kiểm tra kết nối máy chủ 3D hoặc chuyển về chế độ 2D Toàn Cảnh"}
          </Text>
          <TouchableOpacity style={styles.retryButton} onPress={handleRetry}>
            <RefreshCw size={16} color="#051f18" />
            <Text style={styles.retryButtonText}>{language === "en" ? "Retry" : "Thử lại"}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: "100%",
    height: "100%",
    position: "relative",
    backgroundColor: "#020b08",
  },
  webView: {
    flex: 1,
    backgroundColor: "transparent",
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2, 11, 8, 0.55)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 50,
    gap: 8,
    paddingHorizontal: 24,
  },
  loadingTitle: {
    fontFamily: fonts.uiBold,
    fontSize: 15,
    fontWeight: "700",
    color: "#e2e8f0",
    textAlign: "center",
    marginTop: 8,
  },
  loadingSubtitle: {
    fontFamily: fonts.ui,
    fontSize: 12,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 16,
  },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2, 11, 8, 0.9)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 60,
    gap: 12,
    paddingHorizontal: 28,
  },
  errorTitle: {
    fontFamily: fonts.uiBold,
    fontSize: 16,
    fontWeight: "800",
    color: "#f59e0b",
    textAlign: "center",
  },
  errorSubtitle: {
    fontFamily: fonts.ui,
    fontSize: 13,
    color: "rgba(255, 255, 255, 0.75)",
    textAlign: "center",
    lineHeight: 18,
  },
  retryButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.emeraldLight,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    gap: 8,
    marginTop: 4,
  },
  retryButtonText: {
    fontFamily: fonts.uiBold,
    fontSize: 14,
    fontWeight: "700",
    color: "#051f18",
  },
});

export default World3DView;
