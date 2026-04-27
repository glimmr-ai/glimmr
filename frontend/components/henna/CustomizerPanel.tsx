'use client';

import { useState } from 'react';

// ── Zone definitions by body part ──
const ZONES_BY_BODY_PART: Record<string, { id: string; label: string; desc: string }[]> = {
  hands: [
    { id: 'fingertip_dip', label: 'Fingertip Dip', desc: 'Solid dark dip — full top phalanx to first knuckle' },
    { id: 'finger_middle', label: 'Finger Middle Segment', desc: 'Middle phalanx — detail band' },
    { id: 'finger_base', label: 'Finger Base Segment', desc: 'Base phalanx down to knuckle line' },
    { id: 'thumb', label: 'Thumb', desc: 'Thumb dip + detail column' },
    { id: 'knuckle_line', label: 'Knuckle Line', desc: 'Border where fingers meet hand' },
    { id: 'palm_center', label: 'Palm Center Motif', desc: 'Main motif — e.g. peacock, mandala, lotus' },
    { id: 'palm_fill', label: 'Palm Fill', desc: 'Radiating florals/paisleys around the motif' },
    { id: 'back_center', label: 'Back of Hand — Center', desc: 'Main motif on dorsal side' },
    { id: 'back_fill', label: 'Back of Hand — Fill', desc: 'Surrounding fill on dorsal side' },
    { id: 'wrist', label: 'Wrist', desc: 'Wrist band/cuff area' },
  ],
  arms: [
    { id: 'wrist', label: 'Wrist', desc: 'Wrist band/cuff area' },
    { id: 'forearm', label: 'Forearm', desc: 'Wrist to elbow' },
    { id: 'elbow', label: 'Elbow', desc: 'Elbow joint area' },
    { id: 'upper_arm', label: 'Upper Arm', desc: 'Elbow to shoulder' },
  ],
  feet: [
    { id: 'toes', label: 'Toes', desc: 'Toe tips and pads' },
    { id: 'top_of_foot', label: 'Top of Foot', desc: 'Dorsal surface' },
    { id: 'ankle', label: 'Ankle', desc: 'Ankle band area' },
    { id: 'sole', label: 'Sole', desc: 'Bottom of foot' },
  ],
  legs: [
    { id: 'ankle', label: 'Ankle', desc: 'Ankle band area' },
    { id: 'shin', label: 'Shin', desc: 'Front of lower leg' },
    { id: 'calf', label: 'Calf', desc: 'Back of lower leg' },
    { id: 'knee', label: 'Knee', desc: 'Around the knee' },
  ],
};

// ── Pattern options ──
const PATTERNS = [
  { id: 'mandala', label: 'Mandala', emoji: '🔘' },
  { id: 'paisley', label: 'Paisley', emoji: '🥭' },
  { id: 'lotus', label: 'Lotus', emoji: '🪷' },
  { id: 'peacock', label: 'Peacock', emoji: '🦚' },
  { id: 'elephant', label: 'Elephant', emoji: '🐘' },
  { id: 'mango', label: 'Mango', emoji: '🥭' },
  { id: 'sun', label: 'Sun', emoji: '☀️' },
  { id: 'moon', label: 'Moon & Stars', emoji: '🌙' },
  { id: 'butterfly', label: 'Butterfly', emoji: '🦋' },
  { id: 'bird', label: 'Bird', emoji: '🕊️' },
  { id: 'vine', label: 'Vines', emoji: '🌿' },
  { id: 'floral', label: 'Floral', emoji: '🌸' },
  { id: 'rose', label: 'Rose', emoji: '🌹' },
  { id: 'bells', label: 'Bells', emoji: '🔔' },
  { id: 'fish', label: 'Fish', emoji: '🐟' },
  { id: 'kalash', label: 'Kalash', emoji: '🏺' },
  { id: 'geometric', label: 'Geometric', emoji: '◆' },
  { id: 'dots', label: 'Dots/Circles', emoji: '⊙' },
  { id: 'leaves', label: 'Leaves', emoji: '🍃' },
  { id: 'arabic_trail', label: 'Arabic Trail', emoji: '〰️' },
  { id: 'swirl', label: 'Swirls', emoji: '🌀' },
  { id: 'checks', label: 'Checkered', emoji: '🔲' },
  { id: 'jaali', label: 'Jaali/Mesh', emoji: '🔳' },
];

const DENSITY_OPTIONS = [
  { value: 'minimal', label: 'Minimal', desc: 'Light, airy, lots of skin showing' },
  { value: 'moderate', label: 'Moderate', desc: 'Balanced patterns and space' },
  { value: 'dense', label: 'Dense', desc: 'Heavy coverage, little skin showing' },
  { value: 'bridal_full', label: 'Bridal Full', desc: 'Maximum — no gaps at all' },
];

const STYLE_OPTIONS = [
  { value: 'traditional', label: 'Traditional Indian' },
  { value: 'arabic', label: 'Arabic / Gulf' },
  { value: 'moroccan', label: 'Moroccan' },
  { value: 'indo_arabic', label: 'Indo-Arabic Fusion' },
  { value: 'modern', label: 'Modern / Contemporary' },
  { value: 'minimalist', label: 'Minimalist' },
];

interface CustomizerPanelProps {
  onCustomize: (customization: CustomizationData) => void;
  isGenerating: boolean;
  bodyPart?: string;
  currentDesign?: {
    title?: string;
    description?: string;
    patterns?: string[];
    culturalOrigin?: string;
    complexity?: string;
  };
}

export interface CustomizationData {
  zones: Record<string, string[]>;
  density: string;
  styles: string[];
  customText: string;
}

function resolveBodyPartKey(bodyPart: string | undefined): string {
  if (!bodyPart) return 'hands';
  const bp = bodyPart.toLowerCase();
  if (bp.includes('hand') || bp.includes('palm') || bp.includes('finger')) return 'hands';
  if (bp.includes('arm') || bp.includes('elbow') || bp.includes('forearm')) return 'arms';
  if (bp.includes('foot') || bp.includes('feet') || bp.includes('toe') || bp.includes('ankle') || bp.includes('sole')) return 'feet';
  if (bp.includes('leg') || bp.includes('shin') || bp.includes('calf') || bp.includes('knee') || bp.includes('thigh')) return 'legs';
  return 'hands';
}

export default function CustomizerPanel({ onCustomize, isGenerating, bodyPart, currentDesign }: CustomizerPanelProps) {
  const [zones, setZones] = useState<Record<string, string[]>>({});
  const [customZoneInputs, setCustomZoneInputs] = useState<Record<string, string>>({});
  const [density, setDensity] = useState('moderate');
  const [selectedStyles, setSelectedStyles] = useState<string[]>(
    currentDesign?.culturalOrigin ? [currentDesign.culturalOrigin] : ['traditional']
  );
  const [customText, setCustomText] = useState('');
  const [activeZone, setActiveZone] = useState<string | null>(null);

  const bodyPartKey = resolveBodyPartKey(bodyPart);
  const zoneDefinitions = ZONES_BY_BODY_PART[bodyPartKey] || ZONES_BY_BODY_PART.hands;

  const toggleStyle = (style: string) => {
    setSelectedStyles(prev =>
      prev.includes(style) ? prev.filter(s => s !== style) : [...prev, style]
    );
  };

  const toggleZonePattern = (zoneId: string, pattern: string) => {
    setZones(prev => {
      const current = prev[zoneId] || [];
      const updated = current.includes(pattern)
        ? current.filter(p => p !== pattern)
        : [...current, pattern];
      return { ...prev, [zoneId]: updated };
    });
  };

  const addCustomZonePattern = (zoneId: string) => {
    const value = (customZoneInputs[zoneId] || '').trim();
    if (!value) return;
    // Use "custom:" prefix so backend knows it's user-entered text
    const customId = `custom:${value}`;
    setZones(prev => {
      const current = prev[zoneId] || [];
      if (current.includes(customId)) return prev;
      return { ...prev, [zoneId]: [...current, customId] };
    });
    setCustomZoneInputs(prev => ({ ...prev, [zoneId]: '' }));
  };

  const handleApply = () => {
    onCustomize({
      zones,
      density,
      styles: selectedStyles,
      customText,
    });
  };

  const hasZoneCustomization = Object.values(zones).some(z => z.length > 0);

  return (
    <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-xl border border-orange-200 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 bg-gradient-to-r from-orange-100 to-amber-100 border-b border-orange-200">
        <h3 className="text-lg font-bold text-gray-900">Design Studio</h3>
        <p className="text-sm text-gray-600 mt-0.5">Customize zones, density, and style — then apply</p>
      </div>

      <div className="p-5 space-y-6">

        {/* ── Density ── */}
        <div>
          <label className="block text-sm font-semibold text-gray-800 mb-2">Density</label>
          <div className="grid grid-cols-2 gap-2">
            {DENSITY_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => setDensity(opt.value)}
                className={`px-3 py-2 rounded-lg text-sm text-left transition-all ${
                  density === opt.value
                    ? 'bg-orange-500 text-white shadow-md'
                    : 'bg-white border border-gray-200 text-gray-700 hover:border-orange-300'
                }`}
              >
                <div className="font-medium">{opt.label}</div>
                <div className={`text-xs mt-0.5 ${density === opt.value ? 'text-orange-100' : 'text-gray-400'}`}>
                  {opt.desc}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* ── Style ── */}
        <div>
          <label className="block text-sm font-semibold text-gray-800 mb-2">Style</label>
          <div className="flex flex-wrap gap-2">
            {STYLE_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => toggleStyle(opt.value)}
                className={`px-3 py-1.5 rounded-full text-sm transition-all ${
                  selectedStyles.includes(opt.value)
                    ? 'bg-orange-500 text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:border-orange-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Zone Patterns ── */}
        <div>
          <label className="block text-sm font-semibold text-gray-800 mb-2">Zone Patterns</label>
          <p className="text-xs text-gray-500 mb-3">Pick patterns for specific areas — zones left empty stay unchanged</p>
          <div className="space-y-2">
            {zoneDefinitions.map(zone => {
              const zonePatterns = zones[zone.id] || [];
              const isActive = activeZone === zone.id;
              return (
                <div key={zone.id} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                  <button
                    onClick={() => setActiveZone(isActive ? null : zone.id)}
                    className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-gray-50 transition-colors"
                  >
                    <div>
                      <span className="font-medium text-gray-900 text-sm">{zone.label}</span>
                      <span className="ml-1.5 text-xs text-gray-400">{zone.desc}</span>
                      {zonePatterns.length > 0 && (
                        <span className="ml-2 text-xs text-orange-600">
                          {zonePatterns.map(p => p.startsWith('custom:') ? '✨' : (PATTERNS.find(pp => pp.id === p)?.emoji || p)).join(' ')}
                        </span>
                      )}
                    </div>
                    <svg
                      className={`w-4 h-4 text-gray-400 transition-transform ${isActive ? 'rotate-180' : ''}`}
                      fill="none" stroke="currentColor" viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  {isActive && (
                    <div className="px-4 pb-3 flex flex-wrap gap-1.5">
                      {PATTERNS.map(p => (
                        <button
                          key={p.id}
                          onClick={() => toggleZonePattern(zone.id, p.id)}
                          className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-all ${
                            zonePatterns.includes(p.id)
                              ? 'bg-orange-100 text-orange-800 border border-orange-300'
                              : 'bg-gray-50 text-gray-500 border border-gray-100 hover:border-orange-200'
                          }`}
                        >
                          <span>{p.emoji}</span>
                          <span>{p.label}</span>
                        </button>
                      ))}
                      {/* Custom patterns already added to this zone */}
                      {zonePatterns.filter(p => p.startsWith('custom:')).map(p => (
                        <button
                          key={p}
                          onClick={() => toggleZonePattern(zone.id, p)}
                          className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-purple-100 text-purple-800 border border-purple-300 transition-all"
                        >
                          <span>✨</span>
                          <span>{p.replace('custom:', '')}</span>
                          <span className="ml-0.5 text-purple-400">×</span>
                        </button>
                      ))}
                      {/* Custom pattern input */}
                      <div className="w-full flex gap-1.5 mt-1.5">
                        <input
                          type="text"
                          value={customZoneInputs[zone.id] || ''}
                          onChange={(e) => setCustomZoneInputs(prev => ({ ...prev, [zone.id]: e.target.value }))}
                          onKeyDown={(e) => { if (e.key === 'Enter') addCustomZonePattern(zone.id); }}
                          placeholder="Type your own, e.g. dragon, om symbol..."
                          className="flex-1 px-2 py-1 rounded border border-dashed border-gray-300 text-xs text-gray-700 placeholder-gray-400 focus:outline-none focus:border-orange-400"
                        />
                        <button
                          onClick={() => addCustomZonePattern(zone.id)}
                          className="px-2 py-1 rounded bg-orange-100 text-orange-700 text-xs font-medium hover:bg-orange-200 transition-colors"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Custom Instructions ── */}
        <div>
          <label className="block text-sm font-semibold text-gray-800 mb-2">Custom Instructions</label>
          <textarea
            value={customText}
            onChange={(e) => setCustomText(e.target.value.slice(0, 500))}
            placeholder="e.g. Make the center mandala larger, add more peacock motifs on the fingers, keep wrist band minimal..."
            className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-300 resize-none"
            rows={3}
            maxLength={500}
          />
          <p className="text-xs text-gray-400 mt-1 text-right">{customText.length}/500</p>
        </div>

        {/* ── Apply Button ── */}
        <button
          onClick={handleApply}
          disabled={isGenerating}
          className={`w-full py-3 rounded-xl font-bold text-white transition-all ${
            isGenerating
              ? 'bg-orange-300 cursor-wait animate-pulse'
              : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 shadow-lg hover:shadow-xl'
          }`}
        >
          {isGenerating ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Editing Design...
            </span>
          ) : (
            `Apply Changes${hasZoneCustomization ? ' (Zone Custom)' : ''}`
          )}
        </button>
      </div>
    </div>
  );
}
