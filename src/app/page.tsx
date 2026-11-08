'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ACState } from '@/types/ac';
import { ActiveView } from '@/types/home';
import { INITIAL_DEVICES } from '@/lib/deviceStore';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopHeader } from '@/components/layout/TopHeader';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { OverviewView } from '@/components/views/OverviewView';
import { ClimateView } from '@/components/views/ClimateView';
import { Esp32View } from '@/components/views/Esp32View';
import { SystemMonitorView } from '@/components/views/SystemMonitorView';
import { SettingsView } from '@/components/views/SettingsView';

export default function SmartHomeDashboard() {
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [espOnline, setEspOnline] = useState<boolean>(true);

  // Initialize immediately with the real Comfee AC (ZERO loading delay)
  const [climateDevices, setClimateDevices] = useState<ACState[]>(INITIAL_DEVICES);
  const [selectedClimateId, setSelectedClimateId] = useState<string>(
    INITIAL_DEVICES[0]?.id || 'comfee-real-150633093485098'
  );

  // Ref to track last user interaction time to prevent background poll from overwriting optimistic UI
  const lastUserActionTimeRef = useRef<number>(0);
  // Ref for debouncing rapid temperature adjustments
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pendingUpdatesRef = useRef<Partial<ACState>>({});

  // Fetch real Comfee AC device (supports force query on button click)
  const fetchDevices = useCallback(async (force = false) => {
    try {
      const res = await fetch(`/api/devices${force ? '?force=true' : ''}`);
      const data = await res.json();
      if (data.success && data.devices && data.devices.length > 0) {
        setClimateDevices(data.devices);
        setSelectedClimateId((prev) =>
          data.devices.some((d: ACState) => d.id === prev) ? prev : data.devices[0].id
        );
      }
    } catch (err) {
      console.error('Lỗi tải trạng thái máy lạnh:', err);
    }
  }, []);

  useEffect(() => {
    fetchDevices(false);
  }, [fetchDevices]);

  // Periodic real hardware sync (every 6s) with protection against race condition
  useEffect(() => {
    const interval = setInterval(() => {
      // If user interacted recently (< 5s), pause background overwrite to protect UI state
      if (Date.now() - lastUserActionTimeRef.current < 5000) {
        return;
      }

      fetch('/api/devices')
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.devices && data.devices.length > 0) {
            // Re-check lock just before applying
            if (Date.now() - lastUserActionTimeRef.current >= 5000) {
              setClimateDevices(data.devices);
            }
          }
        })
        .catch(() => {});
    }, 6000);

    return () => clearInterval(interval);
  }, []);

  // Periodic ESP32 connectivity check
  useEffect(() => {
    const checkEsp = () => {
      fetch('/api/esp')
        .then((res) => res.json())
        .then((data) => {
          if (data && data.data) {
            setEspOnline(!!data.data.online);
          }
        })
        .catch(() => setEspOnline(false));
    };
    checkEsp();
    const interval = setInterval(checkEsp, 8000);
    return () => clearInterval(interval);
  }, []);

  // Update AC state (sends real command to backend & real AC with smart debounce)
  const handleUpdateClimate = useCallback((updates: Partial<ACState>) => {
    lastUserActionTimeRef.current = Date.now();

    const activeDevice =
      climateDevices.find((d) => d.id === selectedClimateId) || climateDevices[0];
    if (!activeDevice) return;

    // 1. Optimistic UI update immediately
    setClimateDevices((prev) =>
      prev.map((d) => (d.id === activeDevice.id ? { ...d, ...updates } : d))
    );

    // 2. Accumulate updates
    pendingUpdatesRef.current = { ...pendingUpdatesRef.current, ...updates };

    // Function to flush pending updates to backend
    const flushUpdates = async () => {
      const toSend = { ...pendingUpdatesRef.current };
      pendingUpdatesRef.current = {};

      try {
        const res = await fetch('/api/control', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deviceId: activeDevice.id,
            updates: toSend,
          }),
        });
        const data = await res.json();
        if (data.success && data.device) {
          // Synchronize with the verified device state from backend / hardware
          setClimateDevices((prev) =>
            prev.map((d) => (d.id === activeDevice.id ? { ...d, ...data.device } : d))
          );
        }
      } catch (err) {
        console.error('Lỗi gửi lệnh điều khiển máy lạnh:', err);
      }
    };

    // If update is only temperature, debounce by 350ms to allow smooth rapid clicks
    if (Object.keys(updates).length === 1 && 'targetTemp' in updates) {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(flushUpdates, 350);
    } else {
      // For immediate actions (power, mode, fan), flush right away
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      flushUpdates();
    }
  }, [climateDevices, selectedClimateId]);

  const primaryAC = climateDevices[0] || INITIAL_DEVICES[0];
  const climateOn = !!primaryAC.power;
  const climateOnCount = climateDevices.filter((d) => d.power).length;

  return (
    <div className="whole-home-wrapper">
      {/* 1. Desktop Sidebar Navigation (Hidden on Mobile) */}
      <Sidebar
        activeView={activeView}
        onSelectView={(v) => setActiveView(v)}
        isOpenMobile={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
        connectionType={primaryAC.connectionType}
        climateOnCount={climateOnCount}
        espOnline={espOnline}
      />

      {/* 2. Main Viewport */}
      <div className="main-viewport">
        {/* Compact Top Header Bar */}
        <TopHeader
          activeView={activeView}
          onOpenMobileNav={() => setIsMobileNavOpen(true)}
          onOpenSettings={() => setActiveView('settings')}
          onRefresh={() => fetchDevices(true)}
          outdoorTemp={primaryAC.outdoorTemp || 35.0}
          outdoorHumidity={primaryAC.indoorHumidity || 56}
          realAcPower={primaryAC.power}
          realAcTemp={primaryAC.targetTemp}
        />

        {/* Dynamic View Content */}
        <main className="view-content-container">
          {activeView === 'overview' && (
            <OverviewView
              devices={climateDevices}
              onNavigate={(v) => setActiveView(v)}
              onUpdateDevice={handleUpdateClimate}
              onSelectDevice={(id) => setSelectedClimateId(id)}
              onRefreshDevices={() => fetchDevices(true)}
            />
          )}

          {activeView === 'climate' && (
            <ClimateView
              devices={climateDevices}
              selectedId={selectedClimateId}
              onSelectId={(id) => setSelectedClimateId(id)}
              onUpdateDevice={handleUpdateClimate}
              onOpenAddDevice={() => {}}
              onRefreshDevices={() => fetchDevices(true)}
            />
          )}

          {activeView === 'esp32' && (
            <Esp32View />
          )}

          {activeView === 'system' && (
            <SystemMonitorView />
          )}

          {activeView === 'settings' && (
            <SettingsView
              currentType={primaryAC.connectionType}
              onRefresh={() => fetchDevices(true)}
            />
          )}
        </main>
      </div>

      {/* 3. Mobile Bottom Navigation Bar (Visible only on Mobile) */}
      <MobileBottomNav
        activeView={activeView}
        onSelectView={(v) => setActiveView(v)}
        climateOn={climateOn}
        espOnline={espOnline}
      />
    </div>
  );
}
