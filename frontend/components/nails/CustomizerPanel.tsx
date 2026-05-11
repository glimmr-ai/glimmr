'use client';

import { useState } from 'react';

// ── Nail zones (per-finger + overall areas) ──
const NAIL_ZONES = [
  { id: 'thumb', label: 'Thumb', desc: 'Accent nail' },
  { id: 'index', label: 'Index', desc: 'Index finger nail' },
  { id: 'middle', label: 'Middle', desc: 'Middle finger nail' },
  { id: 'ring', label: 'Ring', desc: 'Ring finger nail' },
  { id: 'pinky', label: 'Pinky', desc: 'Pinky finger nail' },
  { id: 'tips', label: 'Nail Tips', desc: 'Free edge of all nails' },
  { id: 'base', label: 'Nail Base', desc: 'Near cuticle area' },
  { id: 'all_nails', label: 'All Nails', desc: 'Apply to every nail' },
];

// ── Nail art / pattern options ──
const NAIL_ARTS = [
  { id: 'french', label: 'French Tip', emoji: '🤍' },
  { id: 'ombre', label: 'Ombre/Gradient', emoji: '🌅' },
  { id: 'marble', label: 'Marble', emoji: '🪨' },
  { id: 'floral', label: 'Floral', emoji: '🌸' },
  { id: 'geometric', label: 'Geometric', emoji: '◆' },
  { id: 'glitter', label: 'Glitter', emoji: '✨' },
  { id: 'chrome', label: 'Chrome', emoji: '🪩' },
  { id: 'matte', label: 'Matte', emoji: '🟫' },
  { id: 'rhinestones', label: 'Rhinestones', emoji: '💎' },
  { id: 'foil', label: 'Foil', emoji: '🪙' },
  { id: 'abstract', label: 'Abstract', emoji: '🎨' },
  { id: 'animal_print', label: 'Animal Print', emoji: '🐆' },
  { id: 'stars', label: 'Stars/Celestial', emoji: '⭐' },
  { id: 'hearts', label: 'Hearts', emoji: '❤️' },
  { id: 'stripes', label: 'Stripes', emoji: '📏' },
  { id: 'dots', label: 'Dots', emoji: '⊙' },
  { id: 'swirls', label: 'Swirls', emoji: '🌀' },
  { id: 'negative_space', label: 'Negative Space', emoji: '🔲' },
  { id: 'cat_eye', label: 'Cat Eye', emoji: '🐱' },
  { id: 'holographic', label: 'Holographic', emoji: '🌈' },
  { id: 'butterfly', label: 'Butterfly', emoji: '🦋' },
  { id: 'lace', label: 'Lace', emoji: '🎀' },
  { id: 'minimalist_line', label: 'Fine Lines', emoji: '〰️' },
];

// ── Nail shape options ──
const SHAPE_OPTIONS = [
  { value: 'round', label: 'Round' },
  { value: 'square', label: 'Square' },
  { value: 'oval', label: 'Oval' },
  { value: 'almond', label: 'Almond' },
  { value: 'stiletto', label: 'Stiletto' },
  { value: 'coffin', label: 'Coffin/Ballerina' },
  { value: 'squoval', label: 'Squoval' },
];

// ── Finish options ──
const FINISH_OPTIONS = [
  { value: 'glossy', label: 'Glossy', desc: 'High shine' },
  { value: 'matte', label: 'Matte', desc: 'Flat, no shine' },
  { value: 'shimmer', label: 'Shimmer', desc: 'Subtle sparkle' },
  { value: 'chrome', label: 'Chrome', desc: 'Mirror-like metallic' },
  { value: 'glitter', label: 'Glitter', desc: 'Sparkle particles' },
  { value: 'holographic', label: 'Holographic', desc: 'Rainbow shift' },
];

// ── Length options ──
const LENGTH_OPTIONS = [
  { value: 'natural', label: 'Natural', desc: 'Short, close to fingertip' },
  { value: 'short', label: 'Short', desc: 'Slightly past fingertip' },
  { value: 'medium', label: 'Medium', desc: 'Moderate extension' },
  { value: 'long', label: 'Long', desc: 'Dramatic length' },
  { value: 'extra_long', label: 'Extra Long', desc: 'Maximum length' },
];

// ── Style presets ──
const STYLE_OPTIONS = [
  { value: 'classic', label: 'Classic' },
  { value: 'minimalist', label: 'Minimalist' },
  { value: 'maximalist', label: 'Maximalist' },
  { value: 'bridal', label: 'Bridal' },
  { value: 'party', label: 'Party/Glam' },
  { value: 'everyday', label: 'Everyday' },
  { value: 'artistic', label: 'Artistic' },
  { value: 'gothic', label: 'Gothic' },
  { value: 'kawaii', label: 'Kawaii/Cute' },
  { value: 'vintage', label: 'Vintage' },
];

interface NailCustomizerPanelProps {
  onCustomize: (customization: NailCustomizationData) => void;
  isGenerating: boolean;
  currentDesign?: {
    title?: string;
    description?: string;
    colorPalette?: string[];
    techniques?: string[];
    style?: string;
  };
}

export interface NailCustomizationData {
  zones: Record<string, string[]>;
  shape: string;
  finish: string;
  length: string;
  styles: string[];
  customText: string;
}

export default function NailCustomizerPanel({ onCustomize, isGenerating, currentDesign }: NailCustomizerPanelProps) {
  const [zones, setZones] = useState<Record<string, string[]>>({});
  const [customZoneInputs, setCustomZoneInputs] = useState<Record<string, string>>({});
  const [shape, setShape] = useState('');
  const [finish, setFinish] = useState('');
  const [length, setLength] = useState('');
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
  const [customText, setCustomText] = useState('');
  const [activeZone, setActiveZone] = useState<string | null>(null);

  const toggleStyle = (style: string) => {
    setSelectedStyles(prev =>
      prev.includes(style) ? prev.filter(s => s !== style) : [...prev, style]
    );
  };

  const toggleZoneArt = (zoneId: string, art: string) => {
    setZones(prev => {
      const current = prev[zoneId] || [];
      const updated = current.includes(art)
        ? current.filter(a => a !== art)
        : [...current, art];
      return { ...prev, [zoneId]: updated };
    });
  };

  const addCustomZoneArt = (zoneId: string) => {
    const value = (customZoneInputs[zoneId] || '').trim();
    if (!value) return;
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
      shape,
      finish,
      length,
      styles: selectedStyles,
      customText,
    });
  };

  const hasZoneCustomization = Object.values(zones).some(z => z.length > 0);

  return (
    <div className="bg-gradient-to-br from-pink-50 to-purple-50 rounded-xl border border-pink-200 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 bg-gradient-to-r from-pink-100 to-purple-100 border-b border-pink-200">
        <h3 className="text-lg font-bold text-gray-900">Nail Design Studio</h3>
        <p className="text-sm text-gray-600 mt-0.5">Customize shape, finish, art, and style — then apply</p>
      </div>

      <div className="p-5 space-y-6">

        {/* ── Shape ── */}
        <div>
          <label className="block text-sm font-semibold text-gray-800 mb-2">Nail Shape</label>
          <div className="flex flex-wrap gap-2">
            {SHAPE_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => setShape(shape === opt.value ? '' : opt.value)}
                className={`px-3 py-1.5 rounded-full text-sm transition-all ${
                  shape === opt.value
                    ? 'bg-pink-500 text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:border-pink-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Length ── */}
        <div>
          <label className="block text-sm font-semibold text-gray-800 mb-2">Length</label>
          <div className="flex flex-wrap gap-2">
            {LENGTH_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => setLength(length === opt.value ? '' : opt.value)}
                className={`px-3 py-1.5 rounded-lg text-sm transition-all ${
                  length === opt.value
                    ? 'bg-pink-500 text-white shadow-md'
                    : 'bg-white border border-gray-200 text-gray-700 hover:border-pink-300'
                }`}
              >
                <span className="font-medium">{opt.label}</span>
                <span className={`ml-1 text-xs ${length === opt.value ? 'text-pink-100' : 'text-gray-400'}`}>
                  {opt.desc}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* ── Finish ── */}
        <div>
          <label className="block text-sm font-semibold text-gray-800 mb-2">Finish</label>
          <div className="grid grid-cols-2 gap-2">
            {FINISH_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => setFinish(finish === opt.value ? '' : opt.value)}
                className={`px-3 py-2 rounded-lg text-sm text-left transition-all ${
                  finish === opt.value
                    ? 'bg-pink-500 text-white shadow-md'
                    : 'bg-white border border-gray-200 text-gray-700 hover:border-pink-300'
                }`}
              >
                <div className="font-medium">{opt.label}</div>
                <div className={`text-xs mt-0.5 ${finish === opt.value ? 'text-pink-100' : 'text-gray-400'}`}>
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
                    ? 'bg-pink-500 text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:border-pink-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Per-nail / Zone Art ── */}
        <div>
          <label className="block text-sm font-semibold text-gray-800 mb-2">Nail Art by Zone</label>
          <p className="text-xs text-gray-500 mb-3">Pick art for specific nails — zones left empty stay unchanged</p>
          <div className="space-y-2">
            {NAIL_ZONES.map(zone => {
              const zoneArts = zones[zone.id] || [];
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
                      {zoneArts.length > 0 && (
                        <span className="ml-2 text-xs text-pink-600">
                          {zoneArts.map(a => a.startsWith('custom:') ? '✨' : (NAIL_ARTS.find(na => na.id === a)?.emoji || a)).join(' ')}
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
                      {NAIL_ARTS.map(a => (
                        <button
                          key={a.id}
                          onClick={() => toggleZoneArt(zone.id, a.id)}
                          className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-all ${
                            zoneArts.includes(a.id)
                              ? 'bg-pink-100 text-pink-800 border border-pink-300'
                              : 'bg-gray-50 text-gray-500 border border-gray-100 hover:border-pink-200'
                          }`}
                        >
                          <span>{a.emoji}</span>
                          <span>{a.label}</span>
                        </button>
                      ))}
                      {/* Custom arts already added */}
                      {zoneArts.filter(a => a.startsWith('custom:')).map(a => (
                        <button
                          key={a}
                          onClick={() => toggleZoneArt(zone.id, a)}
                          className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-purple-100 text-purple-800 border border-purple-300 transition-all"
                        >
                          <span>✨</span>
                          <span>{a.replace('custom:', '')}</span>
                          <span className="ml-0.5 text-purple-400">×</span>
                        </button>
                      ))}
                      {/* Custom art input */}
                      <div className="w-full flex gap-1.5 mt-1.5">
                        <input
                          type="text"
                          value={customZoneInputs[zone.id] || ''}
                          onChange={(e) => setCustomZoneInputs(prev => ({ ...prev, [zone.id]: e.target.value }))}
                          onKeyDown={(e) => { if (e.key === 'Enter') addCustomZoneArt(zone.id); }}
                          placeholder="Type your own, e.g. cherry blossoms, evil eye..."
                          className="flex-1 px-2 py-1 rounded border border-dashed border-gray-300 text-xs text-gray-700 placeholder-gray-400 focus:outline-none focus:border-pink-400"
                        />
                        <button
                          onClick={() => addCustomZoneArt(zone.id)}
                          className="px-2 py-1 rounded bg-pink-100 text-pink-700 text-xs font-medium hover:bg-pink-200 transition-colors"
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
            placeholder="e.g. Make the ring finger an accent nail with gold foil, add tiny stars on the pinky, keep thumb simple..."
            className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-pink-300 focus:border-pink-300 resize-none"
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
              ? 'bg-pink-300 cursor-wait animate-pulse'
              : 'bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600 shadow-lg hover:shadow-xl'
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
