'use client';

import React from 'react';
import { Snowflake, Flame, Droplet, Wind, Cpu } from 'lucide-react';
import { ACState, ACMode } from '@/types/ac';
import { sounds } from '@/utils/soundEffects';

interface ModeSelectorProps {
  device: ACState;
  onUpdate: (updates: Partial<ACState>) => void;
}

export const ModeSelector: React.FC<ModeSelectorProps> = ({ device, onUpdate }) => {
  const modes: { id: ACMode; label: string; icon: React.ReactNode }[] = [
    { id: 'cool', label: 'Cool (Lạnh)', icon: <Snowflake size={20} /> },
    { id: 'auto', label: 'Auto (Tự động)', icon: <Cpu size={20} /> },
    { id: 'dry', label: 'Dry (Hút ẩm)', icon: <Droplet size={20} /> },
    { id: 'heat', label: 'Heat (Sưởi)', icon: <Flame size={20} /> },
    { id: 'fan', label: 'Fan (Quạt)', icon: <Wind size={20} /> },
  ];

  const handleSelectMode = (mode: ACMode) => {
    if (!device.power) {
      onUpdate({ power: true, mode });
    } else {
      onUpdate({ mode });
    }
    sounds.playModeChime();
  };

  return (
    <div className="widget-card">
      <div className="widget-title">
        <Snowflake size={18} color="#38bdf8" />
        <span>Chế Độ Hoạt Động (HVAC Mode)</span>
      </div>

      <div className="modes-grid">
        {modes.map((m) => {
          const isActive = device.power && device.mode === m.id;
          return (
            <button
              key={m.id}
              className={`mode-card-btn ${isActive ? `active ${m.id}` : ''}`}
              onClick={() => handleSelectMode(m.id)}
            >
              {m.icon}
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
