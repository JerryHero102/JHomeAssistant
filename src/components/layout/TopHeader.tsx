'use client';

import React from 'react';
import { Sun } from 'lucide-react';
import { ActiveView } from '@/types/home';

interface TopHeaderProps {
  activeView: ActiveView;
  onOpenMobileNav: () => void;
  onOpenSettings: () => void;
  outdoorTemp: number;
  outdoorHumidity?: number;
  realAcPower?: boolean;
  realAcTemp?: number;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeView,
  outdoorTemp,
}) => {
  const getViewTitle = () => {
    switch (activeView) {
      case 'overview': return 'Tổng Quan';
      case 'climate': return 'Máy Lạnh Comfee';
      case 'esp32': return 'ESP32 Smart Hub';
      case 'system': return 'Theo dõi Server';
      case 'settings': return 'Cài Đặt';
    }
  };

  return (
    <header className="top-header-bar">
      <div className="header-left-area">
        <h1 className="header-page-title">{getViewTitle()}</h1>
      </div>

      <div className="top-header-actions">
        {/* Weather Badge */}
        <div className="weather-badge" title="Nhiệt độ ngoài trời">
          <Sun size={14} color="#f59e0b" />
          <span><strong>{outdoorTemp.toFixed(1)}°C</strong></span>
        </div>
      </div>
    </header>
  );
};
