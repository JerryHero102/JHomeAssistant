'use client';

import React from 'react';
import { LayoutDashboard, Wind, Settings, Server, Cpu } from 'lucide-react';
import { ActiveView } from '@/types/home';
import { sounds } from '@/utils/soundEffects';

interface MobileBottomNavProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  climateOn: boolean;
  espOnline?: boolean;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeView,
  onSelectView,
  climateOn,
  espOnline,
}) => {
  const navTabs: {
    id: ActiveView;
    label: string;
    icon: React.ReactNode;
    badge?: boolean;
  }[] = [
    {
      id: 'overview',
      label: 'Tổng Quan',
      icon: <LayoutDashboard size={19} />,
    },
    {
      id: 'climate',
      label: 'Máy Lạnh',
      icon: <Wind size={19} />,
      badge: climateOn,
    },
    {
      id: 'esp32',
      label: 'ESP32',
      icon: <Cpu size={19} />,
      badge: espOnline,
    },
    {
      id: 'system',
      label: 'Server',
      icon: <Server size={19} />,
    },
    {
      id: 'settings',
      label: 'Cài Đặt',
      icon: <Settings size={19} />,
    },
  ];

  const handleTabClick = (id: ActiveView) => {
    sounds.playTabSwitch();
    onSelectView(id);
  };

  return (
    <nav className="mobile-bottom-nav">
      {navTabs.map((tab) => {
        const isActive = activeView === tab.id;
        return (
          <button
            key={tab.id}
            className={`bottom-nav-item ${isActive ? 'active' : ''}`}
            onClick={() => handleTabClick(tab.id)}
          >
            <div className="bottom-nav-icon-wrapper">
              {tab.icon}
              {tab.badge && <span className="bottom-nav-dot" />}
            </div>
            <span className="bottom-nav-label">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
