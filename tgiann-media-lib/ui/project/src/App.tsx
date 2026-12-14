import { useGlobalNui } from "@/app/useGlobalNui";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ToastHost } from "@/components/common/ToastHost";
import ManagerRoot from "@/features/manager";

export default function App() {
  useGlobalNui();

  return (
    <TooltipProvider delayDuration={350} skipDelayDuration={150}>
      <div className="relative size-full">
        <ManagerRoot />
        <ToastHost />
      </div>
    </TooltipProvider>
  );
}
