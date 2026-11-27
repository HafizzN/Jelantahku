import { defineStore } from "pinia";
import { ref } from "vue";

export interface ToastItem {
  id: number;
  title: string;
  detail?: string;
  variant: "success" | "info" | "warning";
}

export const useToastStore = defineStore("toast", () => {
  const toasts = ref<ToastItem[]>([]);
  const celebrating = ref(false);
  let seq = 1;

  function show(
    title: string,
    opts: { detail?: string; variant?: ToastItem["variant"]; celebrate?: boolean; duration?: number } = {}
  ) {
    const id = seq++;
    toasts.value.push({
      id,
      title,
      detail: opts.detail,
      variant: opts.variant || "success",
    });

    if (opts.celebrate) {
      celebrating.value = false;
      setTimeout(() => {
        celebrating.value = true;
        setTimeout(() => (celebrating.value = false), 1400);
      }, 20);
    }

    setTimeout(() => dismiss(id), opts.duration || 3400);
  }

  function dismiss(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  return { toasts, celebrating, show, dismiss };
});
