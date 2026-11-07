import { ACState } from './ac';

export type ActiveView = 'overview' | 'climate' | 'system' | 'settings';

export interface SimplifiedHomeState {
  climateDevices: ACState[];
  activeView: ActiveView;
  outdoorWeather: {
    temp: number;
    humidity: number;
    condition: string;
  };
}
