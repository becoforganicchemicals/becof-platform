// Map locations typed or pasted by an admin: plain coordinates
// ("-1.2921, 36.8219") or a Google Maps link containing them.

export type LatLng = { latitude: number; longitude: number };

export const parseLocation = (input: string): LatLng | null => {
  const text = input.trim();
  if (!text) return null;
  const patterns = [
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/, // maps URL: …/@-1.29,36.82,15z
    /[?&](?:q|query|ll|destination)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i, // ?q=-1.29,36.82
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/, // place URL data
    /^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/, // "-1.29, 36.82"
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (!m) continue;
    const latitude = Number(m[1]);
    const longitude = Number(m[2]);
    if (Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) return { latitude, longitude };
  }
  return null;
};

export const formatLocation = (lat: number | null | undefined, lng: number | null | undefined) =>
  lat != null && lng != null ? `${lat}, ${lng}` : "";
