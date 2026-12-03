import React, { useRef, useState } from "react";
import {
  View,
  StyleSheet,
  PanResponder,
  Platform,
  LayoutChangeEvent,
} from "react-native";

interface VolumeSliderProps {
  value: number; // 0..100
  min?: number;
  max?: number;
  onChange: (nextValue: number) => void;
  accessibilityLabel?: string;
}

export const VolumeSlider: React.FC<VolumeSliderProps> = ({
  value,
  min = 0,
  max = 100,
  onChange,
  accessibilityLabel,
}) => {
  const trackRef = useRef<View>(null);
  const [trackWidth, setTrackWidth] = useState(0);
  const trackLeftRef = useRef(0);
  const trackWidthRef = useRef(0);

  const clampAndEmit = (relativeX: number) => {
    const width = trackWidthRef.current;
    if (width <= 0) return;
    const ratio = Math.max(0, Math.min(1, relativeX / width));
    const next = Math.round(min + ratio * (max - min));
    onChange(next);
  };

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    setTrackWidth(w);
    trackWidthRef.current = w;
  };

  const updateFromPageX = (pageX: number) => {
    if (Platform.OS === "web" && trackRef.current) {
      const node = trackRef.current as unknown as HTMLElement;
      if (typeof node.getBoundingClientRect === "function") {
        const rect = node.getBoundingClientRect();
        trackWidthRef.current = rect.width;
        clampAndEmit(pageX - rect.left);
        return;
      }
    }
    clampAndEmit(pageX - trackLeftRef.current);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        if (Platform.OS !== "web" && trackRef.current?.measureInWindow) {
          trackRef.current.measureInWindow((x, _y, width) => {
            trackLeftRef.current = x;
            if (width > 0) trackWidthRef.current = width;
            updateFromPageX(evt.nativeEvent.pageX);
          });
        } else {
          updateFromPageX(evt.nativeEvent.pageX);
        }
      },
      onPanResponderMove: (evt) => {
        updateFromPageX(evt.nativeEvent.pageX);
      },
    })
  ).current;

  const clamped = Math.max(min, Math.min(max, value));
  const pct = ((clamped - min) / (max - min)) * 100;

  return (
    <View
      ref={trackRef}
      style={[
        styles.touchArea,
        Platform.OS === "web" ? ({ touchAction: "none", cursor: "pointer" } as any) : null,
      ]}
      onLayout={handleLayout}
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min, max, now: clamped }}
      {...panResponder.panHandlers}
    >
      <View style={styles.trackBg}>
        <View style={[styles.trackFill, { width: `${pct}%` }]} />
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.thumb,
          {
            left: trackWidth > 0 ? Math.max(0, Math.min(trackWidth - 14, (pct / 100) * trackWidth - 7)) : undefined,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  touchArea: {
    flex: 1,
    height: 24,
    justifyContent: "center",
    position: "relative",
  },
  trackBg: {
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(148, 163, 184, 0.22)",
    overflow: "hidden",
  },
  trackFill: {
    height: "100%",
    backgroundColor: "#38bdf8",
    borderRadius: 3,
  },
  thumb: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#7dd3fc",
    borderWidth: 2,
    borderColor: "#0c1229",
    shadowColor: "#38bdf8",
    shadowOpacity: 0.45,
    shadowRadius: 4,
    elevation: 3,
  },
});
