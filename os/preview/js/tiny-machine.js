// The computer that v86 plays for the tiny Linux. The saved moment only fits this
// exact computer, so the page and tiny-linux/boot.mjs both take it from here.
export const MACHINE = { memory_size: 48 << 20, vga_memory_size: 1 << 20, virtio_console: true, disable_keyboard: true, disable_mouse: true, disable_speaker: true };
