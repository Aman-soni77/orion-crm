import React, { useCallback, useRef, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./src/api/queryClient";
import { AuthProvider } from "./src/auth/AuthContext";
import { LaunchAnimation } from "./src/components/LaunchAnimation";
import { RootNavigator } from "./src/navigation/RootNavigator";

export default function App() {
  const played = useRef(false);
  const [showLaunch, setShowLaunch] = useState(true);
  const finishLaunch = useCallback(() => {
    if (played.current) return;
    played.current = true;
    setShowLaunch(false);
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="dark" />
          <RootNavigator />
          {showLaunch ? <LaunchAnimation onFinish={finishLaunch} /> : null}
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
