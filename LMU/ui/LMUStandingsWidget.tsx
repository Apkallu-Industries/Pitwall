// widgets/lmu/LMUStandingsWidget.tsx
// Wrapper exporting the existing placeholder StandingsWidget under LMU prefix for
// backward compatibility with example imports.
import React from 'react';
import { StandingsWidget as BaseStandingsWidget } from './StandingsWidget';

export const StandingsWidget: React.FC = () => <BaseStandingsWidget />;
export default StandingsWidget;
