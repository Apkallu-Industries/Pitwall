import BrakeThrottleTrace from './BrakeThrottleTrace.jsx';
import GMeter from './GMeter.jsx';
import SuspensionWidget from './SuspensionWidget.jsx';
import WheelSlipRatio from './WheelSlipRatio.jsx';
import SteeringWidget from './SteeringWidget.jsx';
import RpmGearWidget from './RpmGearWidget.jsx';
import SpeedTrace from './SpeedTrace.jsx';

export const WIDGET_REGISTRY = {
  brakeThrottle: {
    component: BrakeThrottleTrace,
    label: 'Brake/Throttle',
    category: 'Inputs'
  },
  gMeter: {
    component: GMeter,
    label: 'G‑Meter',
    category: 'Motion'
  },
  suspension: {
    component: SuspensionWidget,
    label: 'Suspension',
    category: 'Chassis'
  },
  wheelSlip: {
    component: WheelSlipRatio,
    label: 'Wheel Slip',
    category: 'Chassis'
  },
  steering: {
    component: SteeringWidget,
    label: 'Steering',
    category: 'Inputs'
  },
  rpmGear: {
    component: RpmGearWidget,
    label: 'Engine/Gear',
    category: 'Engine'
  },
  speed: {
    component: SpeedTrace,
    label: 'Speed Trace',
    category: 'Motion'
  },
};
