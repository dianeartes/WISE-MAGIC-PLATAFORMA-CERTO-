import React from 'react';
import { StudioWorkspaceV2 } from './StudioWorkspaceV2';

export interface MockupAiStudioAppProps {
  onClose?: () => void;
  onBackToWiseMagic?: () => void;
}

export function MockupAiStudioApp({ onClose, onBackToWiseMagic }: MockupAiStudioAppProps) {
  return (
    <div className="w-full min-h-screen bg-[#181122] text-white">
      <StudioWorkspaceV2 onClose={onClose || onBackToWiseMagic} />
    </div>
  );
}

export default MockupAiStudioApp;
