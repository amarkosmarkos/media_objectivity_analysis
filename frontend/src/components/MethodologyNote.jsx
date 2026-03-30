import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Info, ChevronDown } from "lucide-react";

export default function MethodologyNote({ title, children }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-2">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 text-[11px] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors group"
      >
        <Info className="w-3 h-3 text-[var(--color-ink-faint)] group-hover:text-[var(--color-accent-blue)] transition-colors" />
        <span>{title}</span>
        <ChevronDown
          className={`w-3 h-3 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="mt-2 p-3 rounded-sm bg-[var(--color-paper)] border border-[var(--color-rule)] text-[12px] text-[var(--color-ink-muted)] leading-relaxed space-y-2">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
