<template>
  <div class="flex flex-col relative w-full">
    <h2 class="text-[1.75em]">Mouse controls</h2>
    <div>
      <div class="field">
        <div class="label">
          Align video on mouse move while holding:
        </div>
        <div class="flex flex-input select">
          <ModifierSelector
            :selectedModifiers="settings.active.mouseOptions.alignment.activation"
            @update:selectedModifiers="updateOptions('alignment', $event)"
          >
          </ModifierSelector>
        </div>
      </div>
      <div class="field">
        <div class="field">
          <div class="label">
            <input type="checkbox"
              v-model="settings.active.mouseOptions.alignment.showOverlay"
              @change="saveSettings()"
            >
          </div>
          <div class="text-left">
            Show video alignment overlay when aligning
          </div>
        </div>
      </div>

      <div class="field">
        <div class="label">
          Pan video on mouse move while holding:
        </div>
        <div class="flex flex-input select">
          <ModifierSelector
            :selectedModifiers="settings.active.mouseOptions.panning.activation"
            @update:selectedModifiers="updateOptions('panning', $event)"
          >
          </ModifierSelector>
        </div>
      </div>

      <div class="field">
        <div class="label">
          <input type="checkbox"
            v-model="settings.active.mouseOptions.invertPan"
            @change="saveSettings()"
          >
        </div>
        <div class="text-left">
          Invert pan direction
        </div>
      </div>

      <div class="field">
        <div class="label">
          Zoom video by scrolling and holding:
        </div>
        <!--
          —————————————— NOTE ——————————————————
          ctrl+scroll is already 'zoom' in all browsers, so we disable that.
          meta+scroll and alt+scroll likewise scroll the page, so we can't use that either.
        -->
        <div class="flex flex-input select">
          <ModifierSelector
            :showCtrlKey="false"
            :showMetaKey="false"
            :showAltKey="false"
            :selectedModifiers="settings.active.mouseOptions.zoom.activation"
            @update:selectedModifiers="updateOptions('zoom', $event)"
          >
          </ModifierSelector>
        </div>
      </div>

      <div class="field">
        <div class="label">
          <input type="checkbox"
            v-model="settings.active.mouseOptions.invertZoom"
            @change="saveSettings()"
          >
        </div>
        <div class="text-left">
          Invert zoom direction
        </div>
      </div>

      <div class="field">
        <div class="label">
          Show in-player controls when moving mouse and holding:
        </div>
        <div class="flex flex-input select">
          <ModifierSelector
            :selectedModifiers="settings.active.ui.inPlayer.activateWithKey"
            @update:selectedModifiers="updatePlayerUIActivator($event)"
          >
          </ModifierSelector>
        </div>
      </div>

    </div>
  </div>
</template>

<script lang="ts">
import ModifierSelector from '@src/ui/components/common/ModifierSelector.vue';
import { defineComponent } from 'vue';
import { computeActivation } from '@src/common/utils/computeMouseModifiers';

export default defineComponent({
  components: {
    ModifierSelector,
  },
  data() {
    return {
      state: null,
    }
  },
  mixins: [
  ],
  props: [
    'settings',      // required for buttons and actions, which are global
  ],
  mounted() {
  },
  methods: {
    reload() {
      this.$nextTick( () => {this.$forceUpdate()});
    },
    updateOptions(optionType: string, value: string[]) {
      this.settings.active.mouseOptions[optionType].activation = value;
      this.settings.active.mouseOptions[optionType].computedActivation = computeActivation(value);
      this.settings.saveWithoutReload();
    },
    updatePlayerUIActivator(value: string[]) {
      this.settings.active.ui.inPlayer.activateWithKey = value;
      this.settings.active.ui.inPlayer.computedActivateWithKey = computeActivation(value);
      this.settings.saveWithoutReload();
    },
    updatePanOptions() {
      // this.settings.active.mouseOptions.ctrlPan = this.optionCache.mousePan.includes('ctrl');
      // this.settings.active.mouseOptions.shiftPan = this.optionCache.mousePan.includes('shift');
      // this.settings.saveWithoutReload();
    },
    resetToDefault() {
      this.settings.active.commands = JSON.parse(JSON.stringify(this.settings.default.commands));
      this.settings.save();
    },
    saveSettings() {
      this.settings.saveWithoutReload();
    }
  }
});
</script>
<style lang="postcss" scoped>
@import '@src/main.css'; /** postcss processor doesn't support aliases */

</style>
