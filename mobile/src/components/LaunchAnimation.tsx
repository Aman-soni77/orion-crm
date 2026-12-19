import React, { useRef } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useEventListener } from "expo";
import * as SplashScreen from "expo-splash-screen";
import { useVideoPlayer, VideoView } from "expo-video";
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

const intro = require("../../assets/orion-rhino-intro.mp4");

const NAVY = "#101C2B";
const FADE_MS = 500;

export function LaunchAnimation({ onFinish }: { onFinish: () => void }) {
  const { width, height } = useWindowDimensions();
  const opacity = useSharedValue(1);
  const finished = useRef(false);
  const fading = useRef(false);
  const started = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onFinish();
  };

  const player = useVideoPlayer(intro, (video) => {
    video.muted = true;
    video.loop = false;
  });

  const fadeOut = () => {
    if (fading.current) return;
    fading.current = true;
    opacity.value = withTiming(0, { duration: FADE_MS, easing: Easing.out(Easing.cubic) }, (done) => {
      if (done) runOnJS(finish)();
    });
  };

  useEventListener(player, "statusChange", ({ status }) => {
    if (status === "readyToPlay") {
      void SplashScreen.hideAsync().catch(() => undefined);
      if (started.current) return;
      started.current = true;
      player.play();
      const wait = Math.ceil((player.duration > 0 ? player.duration : 1.1) * 1000) + FADE_MS;
      setTimeout(fadeOut, wait);
    }
    if (status === "error") {
      void SplashScreen.hideAsync().catch(() => undefined);
      finish();
    }
  });

  useEventListener(player, "playToEnd", fadeOut);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View style={[styles.overlay, overlayStyle]} pointerEvents="auto">
      <StatusBar style="light" />
      <VideoView
        player={player}
        style={{ width, height }}
        contentFit="contain"
        nativeControls={false}
        allowsPictureInPicture={false}
        playsInline
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 20,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: NAVY,
  },
});
