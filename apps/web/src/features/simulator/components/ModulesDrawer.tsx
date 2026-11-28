import { useEffect } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, LogIn, Settings, UserPlus, X } from "lucide-react";
import { ALL_NAV } from "@/app/navigation";
import { NurMark } from "@/components/navigation/NurLogo";
import { useAuth } from "@/stores/auth";

interface ModulesDrawerProps {
  open: boolean;
  onClose: () => void;
}

/** Drawer slide-over elegan untuk mengakses seluruh ekosistem aplikasi NUR tanpa meninggalkan pengalaman imersif. */
export function ModulesDrawer({ open, onClose }: ModulesDrawerProps) {
  const user = useAuth((s) => s.user);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-xs"
            aria-hidden
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Ekosistem Modul NUR"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="sim-glass relative z-10 flex h-full w-full max-w-sm flex-col border-l border-[#d4b26a]/20 bg-[#10171f]/92 text-[#f7f2e8] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <NurMark className="size-8" />
                <div>
                  <p className="text-sm font-bold tracking-[0.24em] text-[#faf5ea]">NUR</p>
                  <p className="text-[11px] text-[#dfd4be]/70">Ekosistem Ibadah Digital</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup menu modul"
                className="inline-flex size-9 items-center justify-center rounded-full text-[#dfd4be]/80 hover:bg-white/10 hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="scrollbar-none flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <div className="grid gap-1.5">
                {ALL_NAV.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className="group flex items-center gap-3 rounded-2xl border border-white/8 bg-white/4 px-3.5 py-2.5 transition-colors hover:border-[#d4b26a]/45 hover:bg-white/10"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#087f5b]/25 text-[#e6c982]">
                      <item.icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[#faf5ea]">{item.label}</span>
                      <span className="block truncate text-xs text-[#dfd4be]/70">{item.description}</span>
                    </span>
                    <ArrowUpRight className="size-4 text-[#dfd4be]/50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#e6c982]" aria-hidden />
                  </Link>
                ))}
              </div>
            </div>

            <div className="border-t border-white/10 p-5">
              {user ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#faf6ed]">{user.name}</p>
                    <p className="truncate text-xs text-[#dfd4be]/70">{user.email}</p>
                  </div>
                  <Link
                    to="/settings"
                    onClick={onClose}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/6 px-3 text-xs font-medium text-[#f5efe2] hover:border-[#d4b26a]/50"
                  >
                    <Settings className="size-3.5" aria-hidden /> Pengaturan
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={onClose}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#d4b26a]/40 bg-white/6 text-xs font-semibold text-[#f5efe2] hover:bg-white/12"
                  >
                    <LogIn className="size-3.5" aria-hidden /> Masuk
                  </Link>
                  <Link
                    to="/register"
                    onClick={onClose}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#ebd7a9] to-[#cfa85e] text-xs font-semibold text-[#12171d]"
                  >
                    <UserPlus className="size-3.5" aria-hidden /> Daftar
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
