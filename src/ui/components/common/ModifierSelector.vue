
<template>
  <div class="
    bg-black border-1 border-stone-500 relative px-4 py-1 min-w-[200px] menu-parent
    hover:border-primary-500 show-dropdown
  ">
    <div>{{ textValue }}</div>
    <div
      class="absolute top-0 left-0 hidden dropdown"
    >
      <div
        class="item"
        @click="clearModifiers()"
      >
        Disable
      </div>
      <div
        class="item"
        v-if="showCtrlKey"
        :class="{ selected: isSelected('ctrlKey') }"
        @click="toggleModifier('ctrlKey')"
      >
        Ctrl
      </div>
      <div
        class="item"
        v-if="showShiftKey"
        :class="{ selected: isSelected('shiftKey') }"
        @click="toggleModifier('shiftKey')"
      >
        Shift
      </div>
      <div
        class="item"
        v-if="showAltKey"
        :class="{ selected: isSelected('altKey') }"
        @click="toggleModifier('altKey')"
      >
        Alt
      </div>
      <div
        class="item"
        v-if="showMetaKey"
        :class="{ selected: isSelected('metaKey') }"
        @click="toggleModifier('metaKey')"
      >
        Meta / Win
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType } from 'vue';

export default defineComponent({
  props: {
    selectedModifiers: {
      type: Array as PropType<string[]>,
      default: () => [],
    },
    showAltKey: {
      type: Boolean,
      default: true
    },
    showCtrlKey: {
      type: Boolean,
      default: true,
    },
    showShiftKey: {
      type: Boolean,
      default: true,
    },
    showMetaKey: {
      type: Boolean,
      default: true,
    }
  },
  emits: [
    'update:selectedModifiers',
  ],
  computed: {
    textValue() {
      if (this.selectedModifiers.length === 0) {
        return 'None';
      }
      return this.selectedModifiers.map(
        x => {
          const key = x.replace('Key', '');
          return key.charAt(0).toUpperCase() + key.slice(1);
        }
      ).join(' + ');
    }
  },
  methods: {
    isSelected(modifier: string) {
      return Boolean(this.selectedModifiers?.includes(modifier));
    },
    toggleModifier(modifier: string) {
      const selectedModifiers = this.selectedModifiers;
      const nextModifiers = selectedModifiers.includes(modifier)
        ? selectedModifiers.filter(x => x !== modifier)
        : [...selectedModifiers, modifier];

      this.$emit('update:selectedModifiers', nextModifiers);
    },
    clearModifiers() {
      this.$emit('update:selectedModifiers', []);
    }
  }
});
</script>

<style lang="postcss" scoped>
@import '@src/main.css'; /** postcss processor doesn't support aliases */

.popup {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;

  width: 100%;
  height: 100%;

  backdrop-filter: saturate(50%) brightness(50%) blur(1rem);
  z-index: 99999;

  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;

  .header {
    font-size: 1.33rem;

    color: #fff;

    &.danger {
      color: rgb(251, 107, 63);
      font-weight: bold;
    }
  }
  .body {
    min-height: 5rem;
  }
}

.show-dropdown:hover {
  .dropdown {
    display: block !important;
  }
}

.dropdown {
  @apply bg-black border-1 border-primary-500 z-[67];

  &.show-dropdown {
    display: block;
  }

  > .item {
    @apply px-4 py-1 pl-8 cursor-pointer hover:bg-stone-500/30;

    &.selected:before {
      position: absolute;
      content: '✔';
      left: 0.5rem;
    }
  }
}
</style>
