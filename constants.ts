
import { PumpSpecs } from './types';

// Hardware Specifications
export const PUMP_SPECS: PumpSpecs = {
  maxFlowRate: 315, 
  maxRPM: 5000,
  voltageMax: 5 
};

export const COLORS = {
  viscosity: '#3b82f6', 
  temperature: '#f43f5e', 
  density: '#f59e0b', 
  grid: '#e5e7eb',
  text: '#374151'
};

export const DEFAULT_CONFIG = {
  samplingInterval: 1000, 
  windowSize: 60, 
};

// Sensor Constants (VLO-C3)
// Updated to use Block Read for better synchronization
export const SENSOR_CONFIG = {
  address: 247,
  // Reading a block from 2012 to 2019 (8 registers = 16 bytes)
  // Layout:
  // 2012-2013: Density (Float32) -> Bytes 0-3
  // 2014-2015: Gap/Reserved   -> Bytes 4-7
  // 2016-2017: Temperature (Float32) -> Bytes 8-11
  // 2018-2019: Viscosity (Float32) -> Bytes 12-15
  registers: {
    blockStart: 2012,
    blockCount: 8,
    // Byte offsets within the data block (not including Modbus header)
    offsetDensity: 0,
    offsetTemp: 8,
    offsetViscosity: 12
  }
};

// SenseFuture Temperature Controller Constants (Modbus RTU)
// Based on "COMMUNICATION PROTOCOL" PDF
// Updated: Hardware is TTL, Baud 38400
export const TEMP_CONTROLLER_CONFIG = {
  defaultBaudRate: 38400, 
  slaveId: 1,          
  registers: {
    targetTemp: 0x1000,    // TG (int32)
    actualTemp: 0x1002,    // TCADJTEMP (int32) - Feedback register
    enable: 0x1100,        // ENABLE (uint16)
    mode: 0x1101,          // MODE (uint16)
    autoTune: 0x1102,      // AUTOTUNE (uint16) - 0:Off, 1:On
    onSensor: 0x110C,      // ONSENSOR (int16) - Sensor protection mode
    outputLimit: 0x110E,   // LIMITED (int16)
    pidP: 0x1200,          // KP (uint32)
    pidI: 0x1202,          // KI (uint32)
    pidD: 0x1204,          // KD (uint32)
    errorCode: 0x0007,     // ERRORCODE (uint16)
  },
  scaleFactor: 100000 
};
