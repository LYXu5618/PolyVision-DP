
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Play, Square, Droplets, Thermometer, Scale, Download, Tag, Settings as SettingsIcon, Bell
} from 'lucide-react';
import html2canvas from 'html2canvas';

import { COLORS, SENSOR_CONFIG } from './constants';
import { downloadExcel, getExcelBuffer } from './utils/math';
import { SerialConfig } from './types';

// 组件导入
import { MetricCard } from './components/MetricCard';
import { MonitorChart } from './components/Charts';
import { SettingsModal } from './components/SettingsModal';
import { FileSettingsModal } from './components/FileSettingsModal';
import { MonitorSettingsModal, MonitorConfig } from './components/MonitorSettingsModal';
import { DeviceStatusCard } from './components/DeviceStatusCard';
import { PortPickerModal } from './components/PortPickerModal';
import { PumpAndTempControl } from './components/PumpAndTempControl';

// 自定义 Hook 导入
import { usePersistentState } from './hooks/usePersistentState';
import { useHardware } from './hooks/useHardware';
import { useViscoProcess } from './hooks/useViscoProcess';

const App: React.FC = () => {
  // --- 持久化配置状态 ---
  const [batchName, setBatchName] = usePersistentState('batchName', 'PM6251217');
  const [savePath, setSavePath] = usePersistentState('savePath', '');
  const [samplingInterval, setSamplingInterval] = usePersistentState('samplingInterval', 1000);
  const [fontScale, setFontScale] = usePersistentState('fontScale', 60);

  const [pumpConfig, setPumpConfig] = usePersistentState<SerialConfig>('pumpConfig', { baudRate: 9600, parity: 'None', slaveId: 1 });
  const [sensorConfig, setSensorConfig] = usePersistentState<SerialConfig>('sensorConfig', { baudRate: 19200, parity: 'Even' });
  const [tempConfig, setTempConfig] = usePersistentState<SerialConfig>('tempConfig', { 
    baudRate: 38400, parity: 'None', slaveId: 1, 
    tempMode: 0, 
    pidP: 1500, pidI: 30, pidD: 800, 
    outputLimit: 60,
    pidStageThreshold: 1.0,
    pidStageLimit: 60
  });

  const [monitorConfig, setMonitorConfig] = usePersistentState<MonitorConfig>('monitorConfig', {
    enabled: false,
    targetViscosity: 1.00,
    soundEnabled: true,
    volume: 2 // Default volume (level 2 = 0.2 gain)
  });

  // --- 应用运行状态 ---
  const [isRunning, setIsRunning] = useState(false);
  const [activeModal, setActiveModal] = useState<'pump' | 'sensor' | 'temp' | 'files' | 'monitor' | null>(null);
  const [alarmTriggered, setAlarmTriggered] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  // --- 硬件连接管理 ---
  const { 
    ports, 
    connectPort, 
    pickerPorts, 
    handlePickerSelect, 
    handlePickerCancel 
  } = useHardware();

  // --- 核心业务逻辑流程 ---
  const {
    pumpSpeed, setPumpSpeed,
    targetTemp, setTargetTemp,
    rawWindow,
    trends,
    allRawDataRef
  } = useViscoProcess({
    isRunning,
    samplingInterval,
    ports,
    configs: { pumpConfig, sensorConfig, tempConfig }
  });

  const displayData = trends.length > 0 ? trends[trends.length - 1] : { viscosity: 0, temperature: 0, density: 0 };
  const windowSize = Math.round(60000 / samplingInterval);

  // --- ALARM LOGIC ---
  const playBeep = useCallback(() => {
    if (!monitorConfig.soundEnabled) return;
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioContextRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      const volumeLevel = (monitorConfig.volume || 2) * 0.1;

      osc.type = 'square';
      osc.frequency.setValueAtTime(880, ctx.currentTime); // A5
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.1);
      
      // Use configured volume
      gain.gain.setValueAtTime(volumeLevel, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch (e) {
      console.error("Audio play failed", e);
    }
  }, [monitorConfig.soundEnabled, monitorConfig.volume]);

  useEffect(() => {
    let interval: any;
    // Check threshold
    if (monitorConfig.enabled && isRunning && !alarmTriggered && displayData.viscosity > 0) {
       // Simple threshold check on trend data (stable)
       if (displayData.viscosity >= monitorConfig.targetViscosity) {
          setAlarmTriggered(true);
       }
    }

    if (alarmTriggered) {
       playBeep();
       interval = setInterval(playBeep, 1000);
    }

    return () => clearInterval(interval);
  }, [displayData.viscosity, monitorConfig, isRunning, alarmTriggered, playBeep]);

  const handleDismissAlarm = () => {
    setAlarmTriggered(false);
    // Optionally disable monitor to prevent immediate re-trigger
    setMonitorConfig(prev => ({ ...prev, enabled: false }));
  };

  const handleExport = async () => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const fileNameBase = `${batchName.replace(/[^a-z0-9]/gi, '_')}_${timestamp}`;
    const element = document.getElementById('main-content-capture');

    if (window.electronAPI && savePath) {
      try {
        const buffer = getExcelBuffer(allRawDataRef.current, trends);
        await window.electronAPI.saveFile({ path: `${savePath}/${fileNameBase}.xlsx`, data: buffer, type: 'buffer' });
        
        if (element) {
          const rect = element.getBoundingClientRect();
          const screenshotData = await window.electronAPI.captureScreen({ x: rect.left, y: rect.top, width: rect.width, height: rect.height });
          await window.electronAPI.saveFile({ path: `${savePath}/${fileNameBase}.png`, data: screenshotData, type: 'base64' });
        }
        alert(`导出成功: ${savePath}`);
      } catch (err: any) { alert(`导出失败: ${err.message}`); }
    } else { 
      downloadExcel(allRawDataRef.current, trends, batchName);
      if (element) {
          try {
              const canvas = await html2canvas(element, { scale: 1.5, useCORS: true, backgroundColor: '#f8fafc' });
              const link = document.createElement('a');
              link.download = `${fileNameBase}.png`;
              link.href = canvas.toDataURL('image/png');
              link.click();
          } catch(e) { console.error("截图失败:", e); }
      }
    }
  };

  return (
    <div className="h-screen w-screen bg-slate-200 flex justify-center overflow-hidden relative">
      {/* Alarm Overlay */}
      {alarmTriggered && (
        <div className="absolute inset-0 z-[200] flex items-center justify-center bg-red-500/90 backdrop-blur-sm animate-pulse">
           <div className="bg-white p-8 rounded-2xl shadow-2xl text-center max-w-lg mx-4 animate-none">
              <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                 <Bell size={40} className="text-red-600 animate-bounce" />
              </div>
              <h2 className="text-3xl font-black text-slate-800 mb-2">TARGET REACHED!</h2>
              <p className="text-xl text-slate-600 mb-6 font-mono font-bold">
                {displayData.viscosity.toFixed(2)} / {monitorConfig.targetViscosity} mPa·s
              </p>
              <button 
                onClick={handleDismissAlarm}
                className="w-full py-4 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-lg shadow-lg shadow-red-200 transition-all"
              >
                DISMISS ALARM
              </button>
           </div>
        </div>
      )}

      <div 
        className="h-full flex flex-col bg-slate-50 shadow-2xl relative transition-all duration-300 ease-in-out"
        style={{ width: `${fontScale}%` }}
      >
        <header className="flex-none bg-white border-b border-slate-200 z-50">
          <div className="px-6 h-[52px] flex items-center justify-between gap-4 relative">
            <div className="flex flex-col justify-center">
              <div className="flex items-center gap-4">
                <div className="flex flex-col justify-center">
                  <h1 className="font-bold text-slate-900 leading-none" style={{ fontSize: '18px' }}>PolyVision-DP</h1>
                  <p className="text-slate-500 leading-none mt-1" style={{ fontSize: '13px' }}>Designed by Lin-Yong Xu</p>
                </div>
                
                {/* 粘度监控设置按钮 - 分离设计 */}
                <div className="h-8 w-px bg-slate-200 mx-1"></div>
                
                <button 
                  onClick={() => setActiveModal('monitor')} 
                  className={`flex items-center gap-2 transition-colors focus:outline-none ${monitorConfig.enabled ? 'text-blue-600' : 'text-slate-300 hover:text-blue-500'}`}
                  title="Monitor Settings"
                >
                  <Bell size={28} strokeWidth={2.5} fill={monitorConfig.enabled ? "currentColor" : "none"} />
                  {monitorConfig.enabled && <span className="text-2xl font-bold leading-none pt-1">{monitorConfig.targetViscosity}</span>}
                </button>
              </div>
            </div>
            
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 hidden xl:flex items-center gap-2 px-3 py-1 rounded-md hover:bg-slate-50 transition-all">
              <Tag size={18} className="text-slate-400" />
              <input type="text" value={batchName} onChange={(e) => setBatchName(e.target.value)} className="bg-transparent border-none p-0 font-bold text-slate-900 w-56 text-center focus:ring-0 placeholder-slate-300" style={{ fontSize: '1.45rem' }} placeholder="Batch Name" />
            </div>
            
            <div className="flex items-center gap-2">
              <button onClick={() => setActiveModal('files')} className="p-2 text-slate-500 hover:text-blue-600 rounded-lg transition-colors"><SettingsIcon size={20} /></button>
              <div className="h-6 w-px bg-slate-200 mx-1"></div>
              <button onClick={handleExport} className="flex items-center gap-2 px-4 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 font-medium transition-colors" style={{ fontSize: '14px' }}><Download size={16} /><span className="hidden sm:inline">Export</span></button>
              <button onClick={() => setIsRunning(!isRunning)} className={`flex items-center gap-2 px-5 py-1.5 rounded-lg text-white font-medium shadow-sm transition-all ${ isRunning ? 'bg-red-500 hover:bg-red600' : 'bg-blue-600 hover:bg-blue-700'}`} style={{ fontSize: '14px' }}>{isRunning ? <Square size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}{isRunning ? 'Stop' : 'Start'}</button>
            </div>
          </div>
        </header>
        
        <main className="flex-1 px-6 py-3 flex flex-col min-h-0">
          <div id="main-content-capture" className="flex flex-col h-full gap-3">
            {/* 顶栏指标卡片 */}
            <div className="flex-none grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
              <div className="h-full flex items-center justify-center w-full">
                <MetricCard 
                  title="Viscosity" 
                  value={displayData.viscosity} 
                  unit="mPa·s" 
                  icon={Droplets} 
                  color={COLORS.viscosity} 
                  decimals={3} 
                  fontScale={100}
                  target={monitorConfig.enabled ? monitorConfig.targetViscosity : undefined}
                />
              </div>
              <div className="h-full flex items-center justify-center w-full">
                <MetricCard title="Temperature" value={displayData.temperature} unit="°C" icon={Thermometer} color={COLORS.temperature} decimals={2} fontScale={100}/>
              </div>
              <div className="h-full flex items-center justify-center w-full">
                <MetricCard title="Density" value={displayData.density} unit="kg/m³" icon={Scale} color={COLORS.density} decimals={3} fontScale={100}/>
              </div>
              <div className="col-span-1 sm:col-span-2 xl:col-span-1 h-full flex items-center justify-center w-full">
                <PumpAndTempControl pumpSpeed={pumpSpeed} setPumpSpeed={setPumpSpeed} pumpDisabled={!ports.pumpPort} isPumpEnabled={!!ports.pumpPort} targetTemp={targetTemp} setTargetTemp={setTargetTemp} tempDisabled={!ports.tempPort} currentSensorTemp={displayData.temperature} isOutputEnabled={isRunning && !!ports.tempPort} fontScale={100}/>
              </div>
              <div className="h-full flex items-center justify-center w-full">
                <DeviceStatusCard 
                  pumpConnected={!!ports.pumpPort} pumpPortName={ports.pumpPortName} onPumpSettings={() => setActiveModal('pump')} 
                  sensorConnected={!!ports.sensorPort} sensorPortName={ports.sensorPortName} onSensorSettings={() => setActiveModal('sensor')} 
                  tempConnected={!!ports.tempPort} tempPortName={ports.tempPortName} onTempSettings={() => setActiveModal('temp')} 
                  fontScale={100} 
                />
              </div>
            </div>

            {/* 图表监控区域 */}
            <div className="flex-1 flex flex-col min-h-0 gap-1">
              <div className="flex-1 grid grid-cols-2 gap-3 min-h-0">
                  <div className="flex flex-col h-full gap-1 min-h-0">
                    <div className="flex-[1.25] min-h-0">
                      <MonitorChart 
                        type="viscosity" 
                        title="Viscosity Trend" 
                        data={trends} 
                        liveData={rawWindow} 
                        isRaw={false} 
                        unit="mPa·s" 
                        hideXAxisTicks={false} 
                        fontScale={100} 
                        showReactionTime={true} 
                        showMidpoint={false} 
                        xAxisLabel="Reaction time"
                      />
                    </div>
                    <div className="flex-1 min-h-0"><MonitorChart type="temperature" title="Temperature Trend" data={trends} liveData={rawWindow} isRaw={false} unit="°C" hideXAxisTicks={false} fontScale={100} showMidpoint={true}/></div>
                  </div>
                  <div className="flex flex-col h-full gap-1 min-h-0">
                    <div className="flex-[1.25] min-h-0"><MonitorChart type="viscosity" title="Real-time Viscosity" subtitle="Statistics window (60 sec)" data={rawWindow} isRaw={true} unit="mPa·s" windowSize={windowSize} hideXAxisTicks={false} fontScale={100} showMidpoint={true}/></div>
                    <div className="flex-1 min-h-0"><MonitorChart type="density" title="Density Trend" data={trends} liveData={rawWindow} isRaw={false} unit="kg/m³" hideXAxisTicks={false} fontScale={100} showMidpoint={true}/></div>
                  </div>
              </div>
            </div>
          </div>
        </main>
      </div>
      
      {/* 弹窗组件 */}
      <SettingsModal isOpen={activeModal === 'pump'} onClose={() => setActiveModal(null)} title="Gear Pump Settings" initialConfig={pumpConfig} isConnected={!!ports.pumpPort} onConnect={() => connectPort('pump')} onSave={setPumpConfig} portName={ports.pumpPortName}/>
      <SettingsModal isOpen={activeModal === 'sensor'} onClose={() => setActiveModal(null)} title="Viscometer Settings" initialConfig={sensorConfig} isConnected={!!ports.sensorPort} onConnect={() => connectPort('sensor')} onSave={setSensorConfig} portName={ports.sensorPortName}/>
      <SettingsModal isOpen={activeModal === 'temp'} onClose={() => setActiveModal(null)} title="Temperature Controller Settings" initialConfig={tempConfig} isConnected={!!ports.tempPort} onConnect={() => connectPort('temp')} onSave={setTempConfig} portName={ports.tempPortName}/>
      
      <FileSettingsModal isOpen={activeModal === 'files'} onClose={() => setActiveModal(null)} savePath={savePath} onSetPath={setSavePath} samplingInterval={samplingInterval} onSetSamplingInterval={setSamplingInterval} fontScale={fontScale} onSetFontScale={setFontScale} />
      
      <MonitorSettingsModal isOpen={activeModal === 'monitor'} onClose={() => setActiveModal(null)} config={monitorConfig} onSave={setMonitorConfig} currentViscosity={displayData.viscosity} />

      {pickerPorts && <PortPickerModal ports={pickerPorts} onSelect={handlePickerSelect} onCancel={handlePickerCancel} />}
    </div>
  );
};

export default App;