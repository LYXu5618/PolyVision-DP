

export interface SensorData {
  timestamp: number;
  viscosity: number; 
  temperature: number; 
  density: number; 
}

export interface TrendData {
  timestamp: number;
  viscosity: number;
  temperature: number;
  density: number;
}

// Fix: Added missing MetricType used by charts
export type MetricType = 'viscosity' | 'temperature' | 'density';

// Fix: Added missing PumpSpecs interface
export interface PumpSpecs {
  maxFlowRate: number;
  maxRPM: number;
  voltageMax: number;
}

export interface SerialConfig {
  baudRate: number;
  parity: 'None' | 'Even' | 'Odd';
  slaveId?: number;
  // Advanced Temp Controller settings
  tempMode?: 0 | 1 | 2; // 0: Bipolar, 1: Cooling, 2: Heating
  pidP?: number;
  pidI?: number;
  pidD?: number;
  outputLimit?: number; // 0-90 (Global Max / Fast Stage Max)
  // Two-Stage Strategy Config
  pidStageThreshold?: number; // Error delta to switch stages (e.g., 1.0 deg)
  pidStageLimit?: number;     // Output limit during fine-tuning stage (e.g., 60%)
}

// Fix: Added manufacturer, vendorId, and productId fields to ElectronPort
export interface ElectronPort {
  portId: string;
  portName: string;
  displayName?: string;
  manufacturer?: string;
  vendorId?: string;
  productId?: string;
}

declare global {
  interface Navigator {
    serial: any;
  }
  
  interface Window {
    electronAPI?: {
      selectFolder: () => Promise<string | null>;
      saveFile: (data: { path: string; data: any; type: 'buffer' | 'base64' }) => Promise<{ success: boolean; error?: string }>;
      captureScreen: (rect: { x: number; y: number; width: number; height: number }) => Promise<string>;
      onSerialPorts: (callback: (ports: ElectronPort[]) => void) => void;
      selectSerialPort: (portId: string) => void;
      cancelSerialPort: () => void;
      // New Graceful Shutdown APIs
      onAppClosing: (callback: () => void) => void;
      sendAppClosed: () => void;
    }
  }
}