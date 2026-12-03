import React, { useCallback } from "react";
import { useFocusEffect, useNavigation } from "expo-router";
import { Modal, Platform } from "react-native";
import { playDolphinChirp, playDolphinWhistle } from "../audio/dolphinAudio";
import { getCurrentTourStep } from "../tour/villageTourService";
import { MobileDetectiveGame } from "../../../Gametrinhtham/MobileDetectiveGame";

interface DetectiveWebViewModalProps {
  visible: boolean;
  onClose: () => void;
  caseId?: string;
}

/** Player-facing detective entry. React Native mobile UI only; no iframe/WebView. */
export function DetectiveWebViewModal({ visible, onClose, caseId }: DetectiveWebViewModalProps) {
  const navigation = useNavigation();
  useFocusEffect(useCallback(() => {
    if (!visible || Platform.OS === "web") return;

    // The World entry is inside Tabs. The global entry is already on the root stack.
    const gameStackScreen = navigation.getParent("") ?? navigation;
    gameStackScreen.setOptions({ orientation: "all" });
    return () => gameStackScreen.setOptions({ orientation: "portrait" });
  }, [navigation, visible]));

  const handleClose = () => {
    playDolphinChirp(0.3);
    const tourStep = getCurrentTourStep();
    if (tourStep === "detective_modal" || tourStep === "world_detective_lore" || tourStep === "detective") {
      playDolphinWhistle(0.4);
    }
    onClose();
  };

  if (!visible) return null;
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      supportedOrientations={["portrait", "landscape-left", "landscape-right"]}
      onRequestClose={handleClose}
    >
      <MobileDetectiveGame onClose={handleClose} initialCaseId={caseId} />
    </Modal>
  );
}
