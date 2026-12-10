import { useState } from "react";
import { ProjectsLibrary } from "@/components/studio/ProjectsLibrary";
import { Editor } from "@/components/studio/Editor";
import { Toaster } from "@/components/ui/sonner";

export interface StudioMoldesAppProps {
  onClose?: () => void;
  initialProjectId?: string | null;
}

export function StudioMoldesApp({ onClose, initialProjectId = null }: StudioMoldesAppProps) {
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(initialProjectId);

  return (
    <div className="studio-moldes-app dark relative min-h-screen w-full bg-[#0a0514] text-white font-sans selection:bg-pink-500 selection:text-white">
      {currentProjectId ? (
        <Editor
          key={currentProjectId}
          projectId={currentProjectId}
          onBack={() => setCurrentProjectId(null)}
          onBackToWiseMagic={onClose}
        />
      ) : (
        <ProjectsLibrary
          onOpenProject={(id) => setCurrentProjectId(id)}
          onBackToWiseMagic={onClose}
        />
      )}
      <Toaster position="top-right" richColors />
    </div>
  );
}

export default StudioMoldesApp;
