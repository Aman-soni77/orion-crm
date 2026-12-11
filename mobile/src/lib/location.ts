import * as Location from "expo-location";

export async function readDeviceLocation(): Promise<{ latitude: number; longitude: number }> {
  try {
    const current = await Location.getForegroundPermissionsAsync();
    const permission = current.status === "granted" ? current : await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") {
      throw new Error("Location permission was denied. Allow location access to check in or check out.");
    }
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { latitude: position.coords.latitude, longitude: position.coords.longitude };
  } catch (error) {
    if (error instanceof Error && error.message.includes("Location permission")) throw error;
    throw new Error("Could not read GPS location. Turn on location services and try again.");
  }
}
