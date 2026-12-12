'use client';

import { useState, useEffect } from 'react';
import { MapPin, Clock, Battery, BatteryLow, BatteryMedium, BatteryFull, History } from 'lucide-react';

interface LocationData {
  _id: string;
  device_id: string;
  name: string;
  model: string;
  device_class: string;
  battery_level: number;
  battery_status: string | null;
  location: {
    type: string;
    coordinates: [number, number];
  };
  location_data: {
    latitude: number;
    longitude: number;
    accuracy: number;
    position_type: string;
    is_old: boolean;
    location_timestamp: number;
  };
  timestamp: string;
  address?: string;
}

export function LocationTracker() {
  const [locationData, setLocationData] = useState<LocationData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [locationHistory, setLocationHistory] = useState<LocationData[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  useEffect(() => {
    fetchLocation();
    const interval = setInterval(fetchLocation, 60000);
    return () => clearInterval(interval);
  }, []);

  const fetchLocation = async () => {
    try {
      const response = await fetch('/api/location');
      const result = await response.json();

      if (result.success && result.data) {
        const address = await fetchAddress(
          result.data.location_data.latitude,
          result.data.location_data.longitude
        );
        setLocationData({ ...result.data, address });
        setError(null);
      } else {
        setError('No location data available');
      }
    } catch (err) {
      console.error('Error fetching location:', err);
      setError('Failed to fetch location');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAddress = async (lat: number, lon: number): Promise<string> => {
    try {
      await new Promise(resolve => setTimeout(resolve, 100));
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`,
        { headers: { 'User-Agent': 'LocationTracker/1.0' } }
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      return data.display_name || 'Address not available';
    } catch (err) {
      console.error('Error fetching address:', err);
      return 'Address not available';
    }
  };

  const fetchHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const response = await fetch('/api/Location history');
      const result = await response.json();

      if (result.success && result.data) {
        const validItems = result.data.filter((item: LocationData) =>
          item.location_data?.latitude && item.location_data?.longitude
        );

        const historyWithAddresses: LocationData[] = [];
        for (const item of validItems) {
          const address = await fetchAddress(
            item.location_data.latitude,
            item.location_data.longitude
          );
          historyWithAddresses.push({ ...item, address });
        }
        setLocationHistory(historyWithAddresses);
      }
    } catch (err) {
      console.error('Error fetching history:', err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handleShowHistory = () => {
    setShowHistory(true);
    if (locationHistory.length === 0) fetchHistory();
  };

  const getBatteryIcon = (level: number) => {
    if (level < 0.2) return <BatteryLow className="h-3 w-3 text-destructive" />;
    if (level < 0.5) return <BatteryMedium className="h-3 w-3 text-amber-600" />;
    if (level < 0.9) return <BatteryFull className="h-3 w-3 text-emerald-600" />;
    return <Battery className="h-3 w-3 text-emerald-600" />;
  };

  const getTimeAgo = (timestamp: string) => {
    const now = new Date().getTime();
    const then = new Date(timestamp).getTime();
    const diffInMinutes = Math.floor((now - then) / 60000);

    if (diffInMinutes < 1) return 'just now';
    if (diffInMinutes === 1) return '1m ago';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours === 1) return '1h ago';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays === 1) return '1d ago';
    return `${diffInDays}d ago`;
  };

  const openMapLink = () => {
    if (!locationData) return;
    const { latitude, longitude } = locationData.location_data;
    window.open(
      `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
      '_blank'
    );
  };

  // While loading, and when there is nothing to show, render nothing: an empty
  // or error box in the sidebar says less than its absence.
  if (isLoading || error || !locationData) return null;

  if (showHistory) {
    return (
      <div className="space-y-2">
        <div className="rounded-md border border-border bg-background p-3">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-foreground flex items-center gap-1.5">
              <History className="h-3 w-3" />
              Location history
            </span>
            <button
              onClick={() => setShowHistory(false)}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Back
            </button>
          </div>

          {isLoadingHistory ? (
            <span className="text-xs text-muted-foreground">Loading…</span>
          ) : (
            <div className="thin-scroll space-y-2 max-h-[min(400px,40vh)] overflow-y-auto">
              {locationHistory.map((location) => (
                <button
                  key={location._id}
                  className="w-full text-left rounded-md border border-border bg-background p-2 hover:border-border-strong transition-colors"
                  onClick={() => {
                    const { latitude, longitude } = location.location_data;
                    window.open(
                      `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
                      '_blank'
                    );
                  }}
                >
                  <div className="flex items-start gap-1.5">
                    <MapPin className="h-3 w-3 text-muted-foreground mt-0.5 shrink-0" />
                    <p className="text-xs text-muted-foreground break-words">
                      {location.address || 'Loading...'}
                    </p>
                  </div>
                  <div className="flex items-center justify-between mt-1.5 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      {getTimeAgo(location.timestamp)}
                    </span>
                    <span className="flex items-center gap-1">
                      {getBatteryIcon(location.battery_level)}
                      {Math.round(location.battery_level * 100)}%
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    // One card: the map and address open the map, and the footer row carries
    // the timestamp, battery and History. Keeping it compact (short map, two
    // address lines, no separate History button) lets the whole sidebar fit a
    // laptop viewport without scrolling.
    <div className="rounded-md border border-border bg-background p-3">
      <button
        onClick={openMapLink}
        className="block w-full text-left"
        title={locationData.address}
      >
        {/* Map preview: dropped on short viewports, where it would push the
            contact links below the fold. */}
        <div className="relative mb-2.5 h-24 overflow-hidden rounded-sm bg-muted [@media(max-height:800px)]:hidden">
          <iframe
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${locationData.location_data.longitude - 0.005},${locationData.location_data.latitude - 0.004},${locationData.location_data.longitude + 0.005},${locationData.location_data.latitude + 0.004}&layer=mapnik&marker=${locationData.location_data.latitude},${locationData.location_data.longitude}`}
            style={{ border: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
            title="Location Map"
          />
        </div>

        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3 shrink-0" />
          <span className="truncate">{locationData.name}</span>
        </div>

        {locationData.address && (
          <p className="mt-1 line-clamp-2 break-words pl-[18px] text-xs text-muted-foreground">
            {locationData.address}
          </p>
        )}
      </button>

      <div className="mt-1.5 flex items-center gap-3 pl-[18px] text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Clock className="h-2.5 w-2.5" />
          {getTimeAgo(locationData.timestamp)}
        </span>
        <span className="flex items-center gap-1">
          {getBatteryIcon(locationData.battery_level)}
          {Math.round(locationData.battery_level * 100)}%
        </span>
        <button
          onClick={handleShowHistory}
          className="ml-auto flex items-center gap-1 transition-colors hover:text-foreground"
        >
          <History className="h-3 w-3" />
          History
        </button>
      </div>
    </div>
  );
}
