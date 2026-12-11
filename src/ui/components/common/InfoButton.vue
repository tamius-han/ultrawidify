<template>
  <div
    ref="root"
    class="relative inline-block ml-2 shrink-0"
    @mouseenter="hovered = true"
    @mouseleave="hovered = false"
  >
    <button
      ref="button"
      type="button"
      class="flex flex-row items-center justify-center p-1 border"
      :class="type === 'warning'
        ? 'border-amber-500 text-amber-400 hover:bg-amber-950/75'
        : 'border-blue-500 text-blue-400 hover:bg-blue-950/75'"
      @click.stop="pinned = !pinned"
    >
      <mdicon :name="type === 'warning' ? 'alert' : 'information'" :size="20" />
    </button>

    <div
      v-if="visible"
      ref="popup"
      class="
        fixed z-[1000] w-72 max-w-full
        px-3 py-2 text-[0.85rem] text-left font-normal normal-case border
      "
      :class="type === 'warning'
        ? 'border-amber-500 text-amber-300 bg-amber-950'
        : 'border-blue-500 text-blue-300 bg-blue-950'"
      :style="popupStyle"
    >
      <slot></slot>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue';

export default defineComponent({
  props: {
    // 'info' (default) or 'warning'
    type: {
      type: String,
      default: 'info',
    },
  },
  data() {
    return {
      hovered: false,
      pinned: false,
      popupStyle: {visibility: 'hidden'} as Record<string, string>,
    };
  },
  computed: {
    visible(): boolean {
      return this.hovered || this.pinned;
    },
  },
  watch: {
    visible(isVisible: boolean) {
      if (isVisible) {
        this.popupStyle = {visibility: 'hidden'};
        this.$nextTick(() => this.positionPopup());
      }
    },
  },
  mounted() {
    document.addEventListener('click', this.onDocumentClick);
  },
  beforeUnmount() {
    document.removeEventListener('click', this.onDocumentClick);
  },
  methods: {
    // places the popup next to the button, but never outside of the window
    positionPopup() {
      const button = this.$refs.button as HTMLElement | undefined;
      const popup = this.$refs.popup as HTMLElement | undefined;
      if (!button || !popup) {
        return;
      }
      const margin = 8;
      const b = button.getBoundingClientRect();
      const p = popup.getBoundingClientRect();

      let left = b.right + margin;
      if (left + p.width > window.innerWidth - margin) {
        left = b.left - margin - p.width;
      }
      left = Math.max(margin, Math.min(left, window.innerWidth - p.width - margin));

      const top = Math.max(margin, Math.min(b.top, window.innerHeight - p.height - margin));

      this.popupStyle = {left: `${left}px`, top: `${top}px`};
    },
    onDocumentClick(event: MouseEvent) {
      if (!this.pinned) {
        return;
      }
      const root = this.$refs.root as HTMLElement | undefined;
      if (!root || !root.contains(event.target as Node)) {
        this.pinned = false;
      }
    },
  },
});
</script>
