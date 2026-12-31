import React, { useState, useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import axios from "axios";
import { Layout } from "../components/Layout.jsx";
import { GlassPanel, GlassCard, GlassButton, GlassInput, GlassDropdown } from "../components/glass/index.js";
import {
  Search, Navigation, MapPin, Star, Clock, Phone, Utensils,
  RefreshCw, X, AlertTriangle
} from "lucide-react";

const CATEGORY_COLORS = {
  academic: "border-[#c2781a] text-[#fbbf24] bg-amber-950/40",
  library: "border-[#c2781a] text-[#fbbf24] bg-amber-950/40",
  food: "border-amber-400/30 text-amber-300 bg-amber-500/10",
  hostel: "border-sky-400/30 text-sky-300 bg-sky-500/10",
  parking: "border-emerald-400/30 text-emerald-300 bg-emerald-500/10",
  washroom: "border-rose-400/30 text-rose-300 bg-rose-500/10",
  atm: "border-emerald-400/30 text-emerald-300 bg-emerald-500/10",
  sports: "border-emerald-400/30 text-emerald-300 bg-emerald-500/10",
  medical: "border-rose-400/30 text-rose-300 bg-rose-500/10",
  emergency: "border-rose-400/40 text-rose-300 bg-rose-500/15",
  services: "border-white/20 text-slate-200 bg-white/10"
};

const MAP_CATEGORIES = [
  "academic",
  "library",
  "food",
  "hostel",
  "parking",
  "washroom",
  "atm",
  "sports",
  "medical",
  "emergency",
  "services"
];

// Custom marker renderer using Leaflet divIcon
const createCustomIcon = (loc, isSelected) => {
  const color = isSelected ? "#10b981" : "#7867d8"; // Mint green for selected, Purple for others
  const size = isSelected ? 32 : 24;

  return L.divIcon({
    html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${color}" width="${size}" height="${size}" class="transition-all duration-300 hover:scale-125 drop-shadow-md">
             <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
           </svg>`,
    className: "custom-leaflet-marker",
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size]
  });
};

// Map controller to programmatic control of map bounds/views
function MapController({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.setView(center, zoom || 17, { animate: true, duration: 1 });
    }
  }, [center, zoom, map]);
  return null;
}

export default function Map() {
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedLocation, setSelectedLocation] = useState(null);

  // Routing State
  const [routeFrom, setRouteFrom] = useState("");
  const [routeTo, setRouteTo] = useState("");
  const [activeRoute, setActiveRoute] = useState(null);
  const [routingError, setRoutingError] = useState("");

  // Review Form State
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewName, setReviewName] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // Map coordinates
  const [mapCenter, setMapCenter] = useState([16.4410, 80.6225]);
  const [mapZoom, setMapZoom] = useState(17);

  useEffect(() => {
    fetchLocations();
  }, []);

  const fetchLocations = async () => {
    try {
      setLoading(true);
      const res = await axios.get("/api/map/locations");
      setLocations(res.data);
      setLoading(false);
    } catch (e) {
      console.error(e);
      setLoading(false);
    }
  };

  const handleSelectLocation = (loc) => {
    setSelectedLocation(loc);
    setMapCenter([loc.latitude, loc.longitude]);
    setMapZoom(18);
    setShowSuggestions(false);
    setSearchQuery("");
  };

  const triggerSearch = (query) => {
    if (!query) return;
    const match = locations.find(loc =>
      loc.name.toLowerCase().includes(query.toLowerCase()) ||
      (loc.description && loc.description.toLowerCase().includes(query.toLowerCase()))
    );
    if (match) {
      handleSelectLocation(match);
    }
  };

  const calculateRouteDirectly = async (fromId, toId) => {
    if (!fromId || !toId) return;
    if (fromId === toId) {
      setRoutingError("Start and destination cannot be the same place.");
      setActiveRoute(null);
      return;
    }
    try {
      setRoutingError("");
      const res = await axios.get(`/api/map/route?from_id=${fromId}&to_id=${toId}`);
      setActiveRoute(res.data);

      if (res.data.path_coords.length > 0) {
        setMapCenter(res.data.path_coords[0]);
        setMapZoom(17);
      }
    } catch (err) {
      setRoutingError("Failed to fetch route. Please try different locations.");
      setActiveRoute(null);
    }
  };

  useEffect(() => {
    if (routeFrom && routeTo) {
      calculateRouteDirectly(routeFrom, routeTo);
    } else {
      setActiveRoute(null);
    }
  }, [routeFrom, routeTo]);

  const handleRouteSearch = () => {
    calculateRouteDirectly(routeFrom, routeTo);
  };

  const handleClearRoute = () => {
    setActiveRoute(null);
    setRouteFrom("");
    setRouteTo("");
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;
    setSubmittingReview(true);
    try {
      const res = await axios.post(`/api/map/locations/${selectedLocation.id}/reviews`, {
        rating: reviewRating,
        comment: reviewComment,
        studentName: reviewName.trim() || "Student"
      });
      if (res.data.status === "success") {
        // Refresh selected location details
        const updatedLocRes = await axios.get("/api/map/locations");
        setLocations(updatedLocRes.data);
        const updatedLoc = updatedLocRes.data.find(l => l.id === selectedLocation.id);

        // Add fresh review directly to local UI state
        setSelectedLocation({
          ...selectedLocation,
          rating: res.data.rating,
          rating_count: res.data.rating_count,
          reviews: updatedLoc ? updatedLoc.reviews : selectedLocation.reviews
        });

        setReviewComment("");
        setReviewName("");
        setReviewRating(5);
      }
    } catch (err) {
      console.error(err);
    }
    setSubmittingReview(false);
  };



  // Helper: calculate Euclidean distances to show nearby locations
  const getNearbyLocations = (currentLoc) => {
    if (!currentLoc) return [];

    const getHaversineDistance = (lat1, lon1, lat2, lon2) => {
      const R = 6371e3; // meters
      const phi1 = lat1 * Math.PI / 180;
      const phi2 = lat2 * Math.PI / 180;
      const deltaPhi = (lat2 - lat1) * Math.PI / 180;
      const deltaLambda = (lon2 - lon1) * Math.PI / 180;
      const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
        Math.cos(phi1) * Math.cos(phi2) *
        Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    };

    return locations
      .filter(loc => loc.id !== currentLoc.id && loc.category !== "washroom")
      .map(loc => {
        const dist = getHaversineDistance(
          currentLoc.latitude, currentLoc.longitude,
          loc.latitude, loc.longitude
        );
        return { ...loc, distance: Math.round(dist) };
      })
      .filter(loc => loc.distance < 180) // 180 meters walking radius
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 4); // Limit to top 4 suggestions
  };

  // Filter coordinates based on search and category selections
  const filteredLocations = locations.filter(loc => {
    if (selectedCategory) return loc.category === selectedCategory;
    return true;
  });

  const searchFilteredLocations = searchQuery.trim()
    ? locations.filter(loc => loc.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : [];



  return (
    <Layout title="Campus Map" subtitle="INTERACTIVE NAVIGATION" width="full">
      <div className="space-y-4">
        {/* Glass Search, Filter & Route Controls */}
        <GlassPanel className="p-4 md:p-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* Search POI */}
            <div className="relative lg:col-span-5">
              <GlassInput
                icon={Search}
                value={searchQuery}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") triggerSearch(searchQuery);
                }}
                placeholder="Search campus blocks, labs, hostels, food..."
              />
              {showSuggestions && searchFilteredLocations.length > 0 && (
                <div className="absolute left-0 right-0 top-12 z-30 max-h-56 overflow-y-auto rounded-2xl border border-white/[0.16] bg-[#121215]/95 p-1.5 shadow-2xl backdrop-blur-2xl custom-scrollbar">
                  {searchFilteredLocations.slice(0, 8).map((loc) => (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => handleSelectLocation(loc)}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-white/[0.09]"
                    >
                      <span className="font-bold text-white truncate">{loc.name}</span>
                      <span className="ml-2 shrink-0 text-[10px] font-bold uppercase text-[#fbbf24]">
                        {loc.category}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Route From / To */}
            <div className="lg:col-span-3">
              <GlassDropdown value={routeFrom} onChange={(e) => setRouteFrom(e.target.value)}>
                <option value="">Route from...</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>{loc.name}</option>
                ))}
              </GlassDropdown>
            </div>
            <div className="lg:col-span-3">
              <GlassDropdown value={routeTo} onChange={(e) => setRouteTo(e.target.value)}>
                <option value="">Route to...</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>{loc.name}</option>
                ))}
              </GlassDropdown>
            </div>
            <div className="lg:col-span-1 flex gap-2">
              {activeRoute ? (
                <GlassButton onClick={handleClearRoute} variant="danger" className="w-full h-11 px-3" title="Clear route">
                  <X size={16} />
                </GlassButton>
              ) : (
                <GlassButton onClick={handleRouteSearch} variant="primary" className="w-full h-11 px-3" title="Find shortest route">
                  <Navigation size={16} />
                </GlassButton>
              )}
            </div>
          </div>

          {/* Category Filter Chips */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition-all ${
                !selectedCategory
                  ? "border-2 border-[#f59e0b] bg-[#eab308] text-[#09090b]"
                  : "border-2 border-[#78350f] bg-[#18181b] text-zinc-300 hover:border-[#c2781a] hover:text-[#fbbf24]"
              }`}
            >
              All
            </button>
            {MAP_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
                className={`px-3 py-1 text-[11px] font-bold capitalize transition-colors ${
                  selectedCategory === cat
                    ? "border-2 border-[#f59e0b] bg-[#eab308] text-[#09090b]"
                    : "border-2 border-[#78350f] bg-[#18181b] text-zinc-300 hover:border-[#c2781a] hover:text-[#fbbf24]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {routingError && (
            <div className="mt-3 flex items-center gap-2 border-2 border-rose-500 bg-rose-950/50 px-3 py-2 text-xs font-bold text-rose-300">
              <AlertTriangle size={14} />
              <span>{routingError}</span>
            </div>
          )}

          {activeRoute && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-2 border-[#f59e0b] bg-amber-950/50 px-4 py-2.5 text-xs font-bold text-[#fbbf24]">
              <span>
                Shortest Path Active • {activeRoute.distance_meters ? `${Math.round(activeRoute.distance_meters)}m` : "Route ready"}
                {activeRoute.estimated_time_minutes ? ` (~${activeRoute.estimated_time_minutes} min walk)` : ""}
              </span>
              <button type="button" onClick={handleClearRoute} className="underline hover:text-[#fafafa]">
                Clear Route
              </button>
            </div>
          )}
        </GlassPanel>

        {/* Interactive Map Container */}
        <GlassPanel className="p-2 overflow-hidden h-[430px] md:h-[540px] relative z-10">
          {loading ? (
            <div className="flex h-full w-full items-center justify-center bg-[#18181b]">
              <div className="flex flex-col items-center gap-2">
                <RefreshCw size={24} className="animate-spin text-[#fbbf24]" />
                <p className="text-xs font-semibold text-zinc-300">Positioning Campus Layout...</p>
              </div>
            </div>
          ) : (
            <MapContainer
              center={mapCenter}
              zoom={mapZoom}
              className="h-full w-full rounded-[22px]"
              zoomControl={true}
              maxBounds={[[16.4350, 80.6170], [16.4460, 80.6270]]}
              maxBoundsViscosity={1.0}
              minZoom={16}
              maxZoom={19}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <MapController center={mapCenter} zoom={mapZoom} />

              {/* Markers */}
              {filteredLocations.map((loc) => {
                const isSelected = selectedLocation && selectedLocation.id === loc.id;
                const isRouteEndpoint = activeRoute && (activeRoute.from === loc.id || activeRoute.to === loc.id);

                if (!isSelected && !isRouteEndpoint) return null;

                return (
                  <Marker
                    key={loc.id}
                    position={[loc.latitude, loc.longitude]}
                    icon={createCustomIcon(loc, isSelected)}
                    eventHandlers={{
                      click: () => {
                        setSelectedLocation(loc);
                      }
                    }}
                  >
                    <Popup>
                      <div className="p-1.5 min-w-[155px]">
                        <p className="font-bold text-[#fafafa] m-0 text-xs">{loc.name}</p>
                        <p className="text-[10px] text-[#fbbf24] font-bold m-0 mt-0.5 capitalize">{loc.category}</p>
                        <div className="flex flex-col gap-1.5 mt-2.5">
                          <button
                            onClick={() => handleSelectLocation(loc)}
                            className="text-[10px] font-bold border-2 border-[#78350f] bg-[#18181b] text-[#fafafa] py-1 px-2 text-center hover:border-[#c2781a] transition-colors"
                          >
                            View Details
                          </button>
                          <div className="flex gap-1">
                            <button
                              onClick={() => setRouteFrom(loc.id)}
                              className={`flex-1 text-[10px] font-bold py-1 px-1.5 text-center transition-colors ${
                                routeFrom === loc.id
                                  ? "bg-[#eab308] text-[#09090b]"
                                  : "border-2 border-[#78350f] bg-[#18181b] text-[#fafafa] hover:border-[#c2781a]"
                              }`}
                            >
                              From Here
                            </button>
                            <button
                              onClick={() => setRouteTo(loc.id)}
                              className={`flex-1 text-[10px] font-bold py-1 px-1.5 text-center transition-colors ${
                                routeTo === loc.id
                                  ? "bg-emerald-400 text-[#09090b]"
                                  : "border-2 border-[#78350f] bg-[#18181b] text-[#fafafa] hover:border-[#c2781a]"
                              }`}
                            >
                              To Here
                            </button>
                          </div>
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}

              {/* Routing Polyline */}
              {activeRoute && (
                <Polyline
                  positions={activeRoute.path_coords}
                  color="#f59e0b"
                  weight={5}
                  opacity={0.95}
                />
              )}
            </MapContainer>
          )}
        </GlassPanel>

        {/* Location Detailed Panel */}
        {selectedLocation && (
          <GlassPanel className="p-5 md:p-6 animate-panel-slide-in">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-white/[0.10] pb-4 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full border ${CATEGORY_COLORS[selectedLocation.category] || CATEGORY_COLORS.services}`}>
                    {selectedLocation.category}
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-black text-white">{selectedLocation.name}</h3>
                <p className="text-xs text-slate-300 leading-relaxed mt-1">{selectedLocation.description}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <GlassButton
                  onClick={() => setRouteFrom(selectedLocation.id)}
                  variant={routeFrom === selectedLocation.id ? "primary" : "glass"}
                >
                  <MapPin size={14} /> From Here
                </GlassButton>
                <GlassButton
                  onClick={() => setRouteTo(selectedLocation.id)}
                  variant={routeTo === selectedLocation.id ? "primary" : "glass"}
                >
                  <Navigation size={14} /> To Here
                </GlassButton>
                <GlassButton onClick={() => setSelectedLocation(null)} variant="subtle">
                  Close
                </GlassButton>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col gap-3.5">
                <h4 className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">Specifications</h4>

                {selectedLocation.opening_hours && (
                  <div className="flex items-center gap-3.5 text-xs text-[#fafafa]">
                    <Clock size={16} className="text-[#fbbf24] shrink-0" />
                    <div>
                      <p className="font-bold text-[10px] text-zinc-400 uppercase">Opening Hours</p>
                      <p className="font-semibold">{selectedLocation.opening_hours}</p>
                    </div>
                  </div>
                )}

                {selectedLocation.contact && (
                  <div className="flex items-center gap-3.5 text-xs text-[#fafafa]">
                    <Phone size={16} className="text-[#fbbf24] shrink-0" />
                    <div>
                      <p className="font-bold text-[10px] text-zinc-400 uppercase">Contact Number</p>
                      <p className="font-semibold">{selectedLocation.contact}</p>
                    </div>
                  </div>
                )}

                {selectedLocation.departments && (
                  <div className="flex items-start gap-3.5 text-xs text-[#fafafa]">
                    <MapPin size={16} className="text-[#fbbf24] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-bold text-[10px] text-zinc-400 uppercase">Departments Inside</p>
                      <p className="font-semibold leading-snug">{selectedLocation.departments}</p>
                    </div>
                  </div>
                )}

                {selectedLocation.category === "food" && selectedLocation.menu && (
                  <div className="border-2 border-[#78350f] bg-[#18181b] p-3.5 mt-1">
                    <div className="flex items-center gap-1.5 mb-2 border-b-2 border-[#78350f] pb-1.5">
                      <Utensils size={14} className="text-[#fbbf24]" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#fafafa]">Menu & Pricing</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {selectedLocation.menu.map((dish, i) => (
                        <div key={i} className="flex justify-between border-b border-[#78350f]/50 pb-1">
                          <span className="font-medium text-zinc-300">{dish.item}</span>
                          <span className="font-bold text-[#fbbf24]">₹{dish.price}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between text-[10px] text-zinc-400 mt-3 font-semibold">
                      <span>Price Range: {selectedLocation.price_range}</span>
                      <span>Peak Hours: {selectedLocation.peak_hours}</span>
                    </div>
                  </div>
                )}

                {selectedLocation.category === "hostel" && (
                  <div className="border-2 border-[#78350f] bg-[#18181b] p-3.5 mt-1 text-xs text-zinc-300 flex flex-col gap-2">
                    <p><strong className="text-[#fafafa]">Visitor Timings:</strong> {selectedLocation.visitor_timings}</p>
                    <p><strong className="text-[#fafafa]">Warden Office:</strong> {selectedLocation.warden_office}</p>
                    <p><strong className="text-[#fafafa]">Laundry:</strong> {selectedLocation.laundry_details}</p>
                    <p><strong className="text-[#fafafa]">Mess Details:</strong> {selectedLocation.mess_details}</p>
                  </div>
                )}

                {getNearbyLocations(selectedLocation).length > 0 && (
                  <div className="mt-2 border-t-2 border-[#78350f] pt-3">
                    <h5 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-2">Nearby Facilities</h5>
                    <div className="grid grid-cols-2 gap-2">
                      {getNearbyLocations(selectedLocation).map((nearby) => (
                        <button
                          key={nearby.id}
                          onClick={() => handleSelectLocation(nearby)}
                          className="flex items-center justify-between border-2 border-[#78350f] bg-[#18181b] p-2.5 text-left hover:border-[#c2781a] hover:bg-[#232329] transition-colors"
                        >
                          <span className="text-[11px] font-bold text-[#fafafa] truncate mr-2">
                            {nearby.name}
                          </span>
                          <span className="text-[9px] font-bold text-[#fbbf24] shrink-0">{nearby.distance}m</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Reviews & Ratings */}
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3 border-2 border-[#78350f] bg-[#18181b] p-3.5">
                  <div className="flex items-center justify-center border-2 border-[#f59e0b] bg-[#eab308] text-[#09090b] p-2.5 shrink-0">
                    <Star size={18} fill="currentColor" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Average Rating</p>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-bold text-[#fafafa]">{selectedLocation.rating}</span>
                      <span className="text-xs text-zinc-400">({selectedLocation.rating_count} review(s))</span>
                    </div>
                  </div>
                </div>

                <div className="flex-1 flex flex-col gap-2.5">
                  <h5 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Student Feedback</h5>

                  <div className="max-h-[150px] overflow-y-auto flex flex-col gap-2 border-2 border-[#78350f] p-3 bg-[#18181b] custom-scrollbar">
                    {selectedLocation.reviews && selectedLocation.reviews.length > 0 ? (
                      selectedLocation.reviews.map((rev) => (
                        <div key={rev.id} className="border-b border-[#78350f]/50 pb-2 last:border-b-0">
                          <div className="flex items-center justify-between text-[10px] mb-1">
                            <span className="font-bold text-[#fafafa]">{rev.student_name}</span>
                            <div className="flex text-[#fbbf24]">
                              {Array.from({ length: rev.rating }).map((_, i) => (
                                <Star key={i} size={9} fill="currentColor" />
                              ))}
                            </div>
                          </div>
                          <p className="text-[11px] text-zinc-300 leading-normal">{rev.comment}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-zinc-400 text-center py-4 italic">No reviews yet. Be the first to add one!</p>
                    )}
                  </div>

                  <form onSubmit={handleReviewSubmit} className="flex flex-col gap-2 mt-1 border-t-2 border-[#78350f] pt-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Your Name..."
                        value={reviewName}
                        onChange={(e) => setReviewName(e.target.value)}
                        className="w-1/2 border-2 border-[#c2781a] bg-[#18181b] px-3 py-1.5 text-xs text-[#fafafa] placeholder:text-zinc-500 outline-none focus:border-[#facc15]"
                      />
                      <div className="flex items-center gap-1.5 w-1/2 justify-end">
                        <span className="text-[10px] text-zinc-400 font-bold">Stars:</span>
                        <select
                          value={reviewRating}
                          onChange={(e) => setReviewRating(Number(e.target.value))}
                          className="border-2 border-[#c2781a] bg-[#18181b] px-2 py-1.5 text-xs font-bold text-[#fafafa]"
                        >
                          <option value="5">5 Stars</option>
                          <option value="4">4 Stars</option>
                          <option value="3">3 Stars</option>
                          <option value="2">2 Stars</option>
                          <option value="1">1 Star</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Review comments..."
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        className="flex-1 border-2 border-[#c2781a] bg-[#18181b] px-3 py-1.5 text-xs text-[#fafafa] placeholder:text-zinc-500 outline-none focus:border-[#facc15]"
                        required
                      />
                      <GlassButton type="submit" disabled={submittingReview} variant="primary" className="px-4 py-1.5">
                        Submit
                      </GlassButton>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </GlassPanel>
        )}
      </div>
    </Layout>
  );
}
