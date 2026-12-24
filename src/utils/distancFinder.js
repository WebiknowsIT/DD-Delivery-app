import { ENV } from "../constants/env";

const GOOGLE_API_KEY = ENV.MAP_API_KEY;

export const getDistanceAndTime = async (origin, destination) => {
  try {
    if (
      !Number.isFinite(Number(origin?.lat)) ||
      !Number.isFinite(Number(origin?.lng)) ||
      !Number.isFinite(Number(destination?.lat)) ||
      !Number.isFinite(Number(destination?.lng))
    ) {
      return null;
    }

    const url =
      `https://maps.googleapis.com/maps/api/distancematrix/json` +
      `?origins=${origin.lat},${origin.lng}` +
      `&destinations=${destination.lat},${destination.lng}` +
      `&mode=driving` +
      `&key=${GOOGLE_API_KEY}`;

    const res = await fetch(url);

    const data = await res.json();

    console.log("Distance Matrix Status:", data?.status);

    if (data?.status !== "OK") {
      console.log("❌ Google Distance Matrix Error:", data);

      return null;
    }

    const element = data?.rows?.[0]?.elements?.[0];

    if (!element) {
      console.log("❌ No element found:", data);

      return null;
    }

    if (element.status !== "OK") {
      console.log("❌ Element status:", element.status);

      return null;
    }

    return {
      distanceText: element.distance?.text || "--",

      durationText: element.duration?.text || "--",

      distanceValue: element.distance?.value || 0,

      durationValue: element.duration?.value || 0,
    };
  } catch (err) {
    console.log("❌ Distance API error:", err);

    return null;
  }
};
