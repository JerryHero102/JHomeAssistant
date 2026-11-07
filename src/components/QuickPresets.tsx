'use client';

import React from 'react';
import { Moon, Zap, Leaf, Laptop, Sparkles } from 'lucide-react';
import { ACState, PresetScene } from '@/types/ac';
import { PRESET_SCENES } from '@/lib/deviceStore';
import { sounds } from '@/utils/soundEffects';

interface QuickPresetsProps {
  device: ACState;
  onUpdate: (updates: Partial<ACState>) => void;
}

export const QuickPresets: React.FC<QuickPresetsProps> = ({ device, onUpdate }) => {
  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'Moon': return <Moon size={18} color="#a5b4fc" />;
      case 'Zap': return <Zap size={18} color="#f59e0b" />;
      case 'Leaf': return <Leaf size={18} color="#34d399" />;
      case 'Laptop': return <Laptop size={18} color="#38bdf8" />;
      default: return <Sparkles size={18} />;
    }
  };

  const handleApplyPreset = (preset: PresetScene) => {
    onUpdate({
      power: true,
      targetTemp: preset.targetTemp,
      mode: preset.mode,
      fanSpeed: preset.fanSpeed,
      eco: preset.eco,
      turbo: preset.turbo,
      sleep: preset.sleep,
      screenDisplay: preset.screenDisplay,
    });
    sounds.playModeChime();
  };

  return (
    <div className="widget-card">
      <div className="widget-title">
        <Sparkles size={18} color="#f59e0b" />
        <span>Kịch Bản Nhanh (Smart Presets)</span>
      </div>

      <div className="presets-grid">
        {PRESET_SCENES.map((preset) => {
          return (
            <button
              key={preset.id}
              className="preset-card"
              onClick={() => handleApplyPreset(preset)}
            >
              <div className="preset-icon">
                {getIcon(preset.icon)}
              </div>
              <div className="preset-info">
                <h4>{preset.nameVi}</h4>
                <p>{preset.descriptionVi}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
